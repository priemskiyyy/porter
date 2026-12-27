import { settle } from "src/laws/settle.fixture";
import { createTestClock } from "src/mock/createTestClock";
import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";
import type { FileMetadata } from "src/types/FileMetadata";
import type { PorterDiagnosticEvent } from "src/types/PorterDiagnosticEvent";
import type { PorterErrorCode } from "src/types/PorterErrorCode";
import type { StorageAdapter } from "src/types/StorageAdapter";
import type { TerminalTransferState } from "src/types/TerminalTransferState";
import type { Transfer } from "src/types/Transfer";
import type { TransferState } from "src/types/TransferState";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";
import type { WriteRequest } from "src/types/WriteRequest";
import { createDeferred } from "src/utils/common/createDeferred";
import { ENDED_STATUSES } from "src/utils/constants/states";
import { Porter } from "src/utils/Porter";
import { METADATA } from "src/utils/porter.fixture";
import { PorterError } from "src/utils/PorterError";
import { source } from "src/utils/source";

/** What can happen: an application asks, a server answers, and time passes. Everything is about one key. */
export type Act =
  | "create"
  | "upsert"
  | "create and confirm"
  | "create in a hurry"
  | "cancel the first"
  | "cancel the last"
  | "report progress"
  | "store the first"
  | "answer the first"
  | "lose the first"
  | "refuse the first"
  | "confirm"
  | "fail to confirm"
  | "pass"
  | "dispose";

export const CONCURRENCY = 1;
export const CAPACITY = 1;
export const HISTORY = 1;
export const ATTEMPTS = 3;

const KEY = "a.txt";

const isEnded = (state: TransferState): state is TerminalTransferState =>
  ENDED_STATUSES[state.status];

/** One request that left. What the server does with it does not wait for whoever sent it. */
type Sent = {
  write: number;
  mode: WriteMode;
  context: AttemptContext;
  /** What the server did, which only an answer tells. */
  fate: "on the wire" | "stored" | "refused";
  isSettled: boolean;
  answer: (commit: AdapterCommit) => void;
  fail: (code: PorterErrorCode) => void;
};

type Confirmation = {
  write: number;
  signal: AbortSignal;
  isSettled: boolean;
  resolve: () => void;
  reject: () => void;
};

/** One write as the application knows it, beside what it was promised. */
type Written = {
  transfer: Transfer;
  mode: WriteMode;
  confirms: boolean;
  /** The first terminal state anybody saw, and what the promise answered. */
  ended: TransferState | null;
  result: TransferState | null;
  heard: TransferState;
  /** Set when the application stopped it while it had not ended. */
  wasStopped: boolean;
  /** Whether a slot or a place in the queue was free when it was asked for. */
  hadRoom: boolean;
  sessions: number;
  disposals: number;
};

type Storage = StorageAdapter<
  null,
  { write: WriteOperation<"bytes", WriteMode> }
>;

type WorldOptions = {
  /** The callback of this number does something itself. */
  inside?: { at: number; act: Act } | null;
};

/**
 * One application over one key of one server, which keeps a truth of its own:
 * which bytes it has, whoever heard of it. The application listens to
 * everything Porter can tell it.
 */
export class World {
  clock = createTestClock({ random: () => 0.5 });
  sent: Sent[] = [];
  confirmations: Confirmation[] = [];
  writes: Written[] = [];
  /** The writes whose bytes the server stored, in order. */
  stored: number[] = [];
  confirmed = new Set<number>();
  problems: string[] = [];
  /** What was announced of a write from before the end once the end itself had been. */
  announcedLate: string[] = [];
  callbacks = 0;
  isDisposed = false;
  #inside: { at: number; act: Act } | null;
  #planned: Act | null = null;
  // A listener of the list may write before the write it heard of has returned.
  #next = 0;
  /** How many writes had been asked for when the Porter was disposed. */
  #asked = 0;
  #isOver = false;
  // Work that gave up in this turn, because it was told to stop. Porter hears of it in the next one, and keeps its slot until then.
  #leaving = 0;
  porter: Porter<{ files: Storage }>;

  constructor({ inside = null }: WorldOptions = {}) {
    this.#inside = inside;
    this.porter = new Porter({
      storages: { files: this.#createStorage() },
      limits: { concurrency: CONCURRENCY, queue: CAPACITY, history: HISTORY },
      retry: { attempts: ATTEMPTS },
      clock: this.clock,
    });
    this.porter.transfers.subscribe(this.handleCallback);
    this.porter.diagnostics.subscribe(this.handleCallback);
    this.porter.diagnostics.events.subscribe(this.handleCallback);
    // After the one that acts, since whoever comes later hears what it did first.
    this.porter.diagnostics.events.subscribe(this.#handleEvent);
  }

  /** The next callback does this. */
  plan = (act: Act) => {
    this.#planned = act;
  };

  handleCallback = () => {
    const at = this.callbacks;

    this.callbacks += 1;

    if (this.#inside?.at === at) {
      this.perform(this.#inside.act);
    }

    const planned = this.#planned;

    if (planned !== null) {
      this.#planned = null;
      this.perform(planned);
    }
  };

  #handleEvent = (event: PorterDiagnosticEvent) => {
    if (event.type === "porter-disposed") {
      this.#isOver = true;

      return;
    }

    if (
      this.#isOver &&
      "transfer" in event &&
      Number.parseInt(event.transfer.id, 10) <= this.#asked
    ) {
      this.announcedLate.push(event.type);
    }
  };

  /** What the adapter still works on, which is what holds a slot. */
  countInFlight = () =>
    this.sent.filter(({ isSettled }) => !isSettled).length +
    this.confirmations.filter(({ isSettled }) => !isSettled).length;

  // An honest adapter: it says what may have happened before it does, and what the server answered when it did.
  #createStorage = (): Storage => ({
    name: "files",
    native: null,
    operations: {
      write: {
        sources: ["bytes"],
        modes: ["create", "upsert"],
        createSession: (request: WriteRequest<"bytes">) => {
          const write = request.source.bytes[0] ?? 0;
          const written = this.writes[write];

          if (written !== undefined) {
            written.sessions += 1;
          }

          this.handleCallback();

          return {
            run: (context: AttemptContext) =>
              this.#send(write, request.mode, context),
            dispose: () => {
              if (
                this.sent.some((one) => one.write === write && !one.isSettled)
              ) {
                this.problems.push("a session was disposed while it worked");
              }

              if (written !== undefined) {
                written.disposals += 1;
              }

              this.handleCallback();
            },
          };
        },
      },
    },
  });

  #send = (write: number, mode: WriteMode, context: AttemptContext) => {
    const { promise, resolve } = createDeferred<AdapterCommit>();
    const failure = createDeferred<PorterErrorCode>();

    const settle = (tell: () => void) => {
      if (request.isSettled) {
        return;
      }

      request.isSettled = true;
      tell();
    };

    const request: Sent = {
      write,
      mode,
      context,
      fate: "on the wire",
      isSettled: false,
      answer: (commit) => settle(() => resolve(commit)),
      fail: (code) => settle(() => failure.resolve(code)),
    };

    context.stage("transferring");

    if (context.signal.aborted) {
      return Promise.reject(new PorterError({ code: "CANCELLED" }));
    }

    context.effect("unknown");
    this.sent.push(request);

    // An upsert's provider does not stop, as an SDK that ignores the abort.
    context.signal.addEventListener("abort", () => {
      if (mode === "create") {
        this.#leaving += request.isSettled ? 0 : 1;
        request.fail("CANCELLED");
      }

      this.handleCallback();
    });

    return Promise.race([
      promise,
      failure.promise.then((code) => {
        throw new PorterError({ code });
      }),
    ]);
  };

  #confirm = (write: number, signal: AbortSignal) =>
    new Promise<FileMetadata>((resolve, reject) => {
      const settle = (tell: () => void) => {
        if (!confirmation.isSettled) {
          confirmation.isSettled = true;
          tell();
        }
      };

      const confirmation: Confirmation = {
        write,
        signal,
        isSettled: false,
        resolve: () =>
          settle(() => {
            this.confirmed.add(write);
            resolve(METADATA);
          }),
        reject: () =>
          settle(() => reject(new PorterError({ code: "NETWORK" }))),
      };

      this.confirmations.push(confirmation);
      signal.addEventListener("abort", () => {
        this.#leaving += confirmation.isSettled ? 0 : 1;
        confirmation.reject();
      });
      this.handleCallback();
    });

  // Whether one more would find a free slot or a place to wait, beside `own` writes that wait already.
  #hasRoom = (own: number) => {
    const queued = this.porter.transfers
      .get()
      .filter(({ state }) => state.get().status === "queued").length;

    // A retry is back in the queue a moment before its state says so.
    const waiting = Math.max(
      queued,
      this.porter.diagnostics.get().queue.waiting,
    );

    // Between the commit and its confirmation nothing is asked of anybody, and the write runs all the same.
    const running = this.porter.transfers
      .get()
      .filter(({ state }) => state.get().status === "running").length;

    const working = Math.max(running, this.countInFlight() + this.#leaving);
    const free = Math.max(0, CONCURRENCY - working);

    return waiting - own < CAPACITY + free;
  };

  #write = (
    mode: WriteMode,
    {
      confirms = false,
      timeout,
    }: { confirms?: boolean; timeout?: number } = {},
  ) => {
    const number = this.#next;

    this.#next += 1;

    const hadRoom = this.#hasRoom(0);

    const transfer = this.porter
      .storage("files")
      .file(KEY)
      .write(source.bytes(Uint8Array.of(number)), { mode, timeout });

    const written: Written = {
      transfer,
      mode,
      confirms,
      ended: null,
      result: null,
      heard: transfer.state.get(),
      wasStopped: false,
      hadRoom,
      sessions: 0,
      disposals: 0,
    };

    this.writes[number] = written;

    // It gets in line on the next turn, and who came in this one is ahead: another write of a listener, or a retry.
    queueMicrotask(() => {
      const own = transfer.state.get().status === "queued" ? 1 : 0;

      written.hadRoom = written.hadRoom && this.#hasRoom(own);
    });

    const look = () => {
      const state = transfer.state.get();

      written.heard = state;

      if (written.ended === null && isEnded(state)) {
        written.ended = state;
      }
    };

    look();
    transfer.state.subscribe(() => {
      look();
      this.handleCallback();
    });
    transfer.result.then((state) => {
      written.result = state;
    });
  };

  #cancel = (written: Written | undefined) => {
    if (written === undefined || isEnded(written.transfer.state.get())) {
      return;
    }

    written.wasStopped = true;
    written.transfer.cancel();
  };

  // The server may get a request after nobody waits for it any more.
  #store = (request: Sent | undefined) => {
    if (request === undefined || request.fate !== "on the wire") {
      return;
    }

    if (request.mode === "create" && this.stored.length > 0) {
      request.fate = "refused";

      return;
    }

    request.fate = "stored";
    this.stored.push(request.write);
  };

  #getOpen = () => this.sent.find(({ isSettled }) => !isSettled);

  #answer = () => {
    const request = this.#getOpen();

    if (request === undefined) {
      return;
    }

    this.#store(request);

    if (request.fate === "refused") {
      request.context.effect("none");
      request.fail("ALREADY_EXISTS");

      return;
    }

    const { write } = request;

    request.answer({
      metadata: METADATA,
      ...(this.writes[write]?.confirms === true
        ? { confirm: ({ signal }) => this.#confirm(write, signal) }
        : {}),
    });
  };

  // The server is down: it answers for a request that it never took, and cannot answer for one it did.
  #refuse = () => {
    const request = this.#getOpen();

    if (request === undefined) {
      return;
    }

    if (request.fate === "on the wire") {
      request.fate = "refused";
      request.context.effect("none");
    }

    request.fail("UNAVAILABLE");
  };

  #getConfirmation = () =>
    this.confirmations.find(({ isSettled }) => !isSettled);

  #acts: Record<Act, () => void> = {
    create: () => this.#write("create"),
    upsert: () => this.#write("upsert"),
    "create and confirm": () => this.#write("create", { confirms: true }),
    "create in a hurry": () => this.#write("create", { timeout: 900 }),
    "cancel the first": () =>
      this.#cancel(
        this.writes.find(({ transfer }) => !isEnded(transfer.state.get())),
      ),
    "cancel the last": () => this.#cancel(this.writes.at(-1)),
    "report progress": () => this.sent.at(-1)?.context.progress(1, 1),
    "store the first": () =>
      this.#store(this.sent.find(({ fate }) => fate === "on the wire")),
    "answer the first": this.#answer,
    "lose the first": () => this.#getOpen()?.fail("NETWORK"),
    "refuse the first": this.#refuse,
    confirm: () => this.#getConfirmation()?.resolve(),
    "fail to confirm": () => this.#getConfirmation()?.reject(),
    pass: () => this.clock.advance(1_000),
    dispose: () => {
      if (!this.isDisposed) {
        this.isDisposed = true;
        this.#asked = this.#next;
      }

      this.porter.dispose();
    },
  };

  perform = (act: Act) => {
    this.#acts[act]();
  };

  /** Lets everything that follows from the last act happen. */
  rest = async () => {
    await settle();
    this.#leaving = 0;
  };
}
