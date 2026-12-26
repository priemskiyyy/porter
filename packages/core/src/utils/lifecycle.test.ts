import { getEventListeners } from "node:events";
import { expect, test } from "vitest";

import { createTestClock } from "src/mock/createTestClock";
import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";
import type { PorterErrorCode } from "src/types/PorterErrorCode";
import type { Transfer } from "src/types/Transfer";
import type { TransferState } from "src/types/TransferState";
import type { WriteMode } from "src/types/WriteMode";
import type { WriteOperation } from "src/types/WriteOperation";
import { METADATA } from "src/utils/porter.fixture";
import { Porter } from "src/utils/Porter";
import { PorterError } from "src/utils/PorterError";
import { source } from "src/utils/source";

const SEEDS = 1500;
const STEPS = 60;
const ATTEMPTS = 3;
const CONCURRENCY = 2;
const QUEUE = 2;
const MAXIMUM_WRITES = 40;
const KEY_PREFIX = "secret-key-";
const RETRYABLE: PorterErrorCode[] = ["NETWORK", "RATE_LIMITED", "UNAVAILABLE"];

const CODES: PorterErrorCode[] = [
  "NETWORK",
  "NETWORK",
  "RATE_LIMITED",
  "UNAVAILABLE",
  "UNAUTHORIZED",
  "PROVIDER",
  "ALREADY_EXISTS",
];

const OPERATIONS = [
  "write",
  "write",
  "write",
  "cancel",
  "abort",
  "advance",
  "advance",
  "settle",
  "settle",
  "settle",
  "settle",
  "settle",
  "confirm",
  "confirm",
  "chatter",
  "chatter",
  "late",
  "dispose",
];

const REACTIONS = [
  "cancel-self",
  "cancel-other",
  "dispose",
  "write",
  "unsubscribe",
  "abort",
];

const TERMINAL_EVENTS = [
  "transfer-succeeded",
  "transfer-failed",
  "transfer-cancelled",
];

// mulberry32: the same seed always plays the same scenario.
const createRandom = (seed: number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let value = state;

    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
};

type Session = {
  key: string;
  mode: WriteMode;
  runs: number;
  open: number;
  openConfirms: number;
  disposals: number;
  committed: boolean;
  fatal: boolean;
  offeredConfirm: boolean;
  carriedUnknown: boolean;
};

type Attempt = {
  session: Session;
  context: AttemptContext;
  settled: boolean;
  tolerant: boolean;
  resolve: (commit: AdapterCommit) => void;
  reject: (error: PorterError) => void;
};

type Confirm = {
  session: Session;
  settled: boolean;
  resolve: () => void;
  reject: (error: PorterError) => void;
};

type Tracked = {
  transfer: Transfer;
  key: string;
  deadline: number | null;
  signal: AbortSignal | null;
  broken: boolean;
  terminal: TransferState | null;
  reachedCommitted: boolean;
  results: number;
  resultValue: TransferState | null;
};

const isEnded = (state: TransferState) =>
  state.status === "succeeded" ||
  state.status === "failed" ||
  state.status === "cancelled";

const runScenario = async (seed: number) => {
  const random = createRandom(seed);
  const violations: string[] = [];
  const log: string[] = [];
  const clock = createTestClock();
  const sessions = new Map<string, Session>();
  const attempts: Attempt[] = [];
  const confirms: Confirm[] = [];
  const tracked = new Map<string, Tracked>();
  const controllers: AbortController[] = [];
  const events = new Map<string, string[]>();
  const brokenKeys = new Set<string>();
  let writes = 0;
  let disposed = false;
  let disposedEvents = 0;

  const violate = (message: string) => {
    violations.push(message);
  };

  const chance = (probability: number) => random() < probability;

  const pick = <TItem>(items: TItem[]) =>
    items[Math.floor(random() * items.length)];

  const drain = async () => {
    for (let turn = 0; turn < 60; turn += 1) {
      await Promise.resolve();
    }
  };

  const getCode = () => pick(CODES) ?? "NETWORK";

  const history = pick([0, 1, 3, 50]) ?? 50;

  const operation: WriteOperation<"bytes", WriteMode> = {
    sources: ["bytes"],
    modes: ["create", "upsert"],
    createSession: (request) => {
      if (chance(0.08)) {
        brokenKeys.add(request.key);

        throw new Error("The adapter could not create a session.");
      }

      const session: Session = {
        key: request.key,
        mode: request.mode,
        runs: 0,
        open: 0,
        openConfirms: 0,
        disposals: 0,
        committed: false,
        fatal: false,
        offeredConfirm: false,
        carriedUnknown: false,
      };

      sessions.set(request.key, session);

      return {
        run: (context) =>
          new Promise<AdapterCommit>((resolve, reject) => {
            const owner = tracked.get(request.key);

            session.runs += 1;
            session.open += 1;

            if (owner === undefined || isEnded(owner.transfer.state.get())) {
              violate(`${request.key}: run for a transfer that had ended`);
            }

            if (disposed) {
              violate(`${request.key}: run after dispose`);
            }

            if (session.committed) {
              violate(`${request.key}: run after the commit`);
            }

            if (session.fatal) {
              violate(
                `${request.key}: run after a failure no attempt survives`,
              );
            }

            if (session.runs > ATTEMPTS) {
              violate(`${request.key}: more attempts than the budget`);
            }

            if (
              session.mode === "create" &&
              session.runs > 1 &&
              owner?.transfer.state.get().effect === "unknown"
            ) {
              violate(`${request.key}: a create replayed after unknown`);
            }

            const attempt: Attempt = {
              session,
              context,
              settled: false,
              tolerant: chance(0.3),
              resolve: (commit) => {
                if (attempt.settled) {
                  return;
                }

                attempt.settled = true;
                session.open -= 1;
                session.committed = true;
                resolve(commit);
              },
              reject: (error) => {
                if (attempt.settled) {
                  return;
                }

                const state = owner?.transfer.state.get();

                if (state?.status === "running" && state.effect === "unknown") {
                  session.carriedUnknown = true;
                }

                attempt.settled = true;
                session.open -= 1;

                if (!RETRYABLE.includes(error.code)) {
                  session.fatal = true;
                }

                reject(error);
              },
            };

            if (!attempt.tolerant) {
              context.signal.addEventListener("abort", () => {
                attempt.reject(new PorterError({ code: "CANCELLED" }));
              });
            }

            attempts.push(attempt);
          }),
        dispose: () => {
          session.disposals += 1;

          if (session.open > 0 || session.openConfirms > 0) {
            violate(`${request.key}: disposed while work was in flight`);
          }
        },
      };
    },
  };

  const porter = new Porter({
    storages: {
      custom: {
        name: "custom",
        native: null,
        operations: { write: operation },
      },
    },
    limits: { concurrency: CONCURRENCY, queue: QUEUE, history },
    retry: { attempts: ATTEMPTS },
    clock,
  });

  const custom = porter.storage("custom");

  const listen = (subscribe: (listener: () => void) => () => void) => {
    if (!chance(0.5)) {
      return;
    }

    const fireOn = 1 + Math.floor(random() * 8);
    const name = pick(REACTIONS) ?? "cancel-self";
    let seen = 0;

    const off = subscribe(() => {
      seen += 1;

      if (seen === fireOn) {
        react(name, null, () => off());
      }
    });
  };

  porter.diagnostics.events.subscribe((event) => {
    if (JSON.stringify(event).includes(KEY_PREFIX)) {
      violate(`an event carries a key: ${JSON.stringify(event)}`);
    }

    if (event.type === "porter-disposed") {
      disposedEvents += 1;

      return;
    }

    if (!("transfer" in event)) {
      return;
    }

    const seen = events.get(event.transfer.id) ?? [];

    if (seen.some((type) => TERMINAL_EVENTS.includes(type))) {
      violate(`transfer ${event.transfer.id}: ${event.type} after its end`);
    }

    seen.push(event.type);
    events.set(event.transfer.id, seen);
  });

  const react = (name: string, self: Transfer | null, off: () => void) => {
    log.push(`  reaction ${name}`);

    if (name === "cancel-self") {
      self?.cancel();
    }

    if (name === "cancel-other") {
      pick([...tracked.values()])?.transfer.cancel();
    }

    if (name === "dispose") {
      disposed = true;
      porter.dispose();
    }

    if (name === "write") {
      startWrite();
    }

    if (name === "unsubscribe") {
      off();
    }

    if (name === "abort") {
      pick(controllers)?.abort();
    }
  };

  const track = (
    transfer: Transfer,
    timeout: number | null,
    signal: AbortSignal | null,
  ) => {
    const entry: Tracked = {
      transfer,
      key: transfer.key,
      deadline: timeout === null ? null : clock.now() + timeout,
      signal,
      broken: brokenKeys.has(transfer.key),
      terminal: null,
      reachedCommitted: false,
      results: 0,
      resultValue: null,
    };

    tracked.set(transfer.key, entry);

    transfer.result.then(
      (state) => {
        entry.results += 1;
        entry.resultValue = state;
      },
      () => {
        violate(`${entry.key}: result rejected`);
      },
    );

    const seen = transfer.state.get();

    if (isEnded(seen)) {
      entry.terminal = seen;
    }

    transfer.state.subscribe(() => {
      if (entry.terminal !== null) {
        violate(`${entry.key}: notified after its terminal state`);
      }

      const state = transfer.state.get();

      if (isEnded(state) && entry.terminal === null) {
        entry.terminal = state;
      }
    });

    if (chance(0.35)) {
      const fireOn = 1 + Math.floor(random() * 6);
      const name = pick(REACTIONS) ?? "cancel-self";
      let seen = 0;

      const off = transfer.state.subscribe(() => {
        seen += 1;

        if (seen === fireOn) {
          react(name, transfer, () => off());
        }
      });
    }
  };

  const startWrite = () => {
    if (writes >= MAXIMUM_WRITES) {
      return;
    }

    writes += 1;

    const key = `${KEY_PREFIX}${writes}`;
    const mode: WriteMode = chance(0.5) ? "create" : "upsert";
    const size = Math.floor(random() * 20);
    const timeout = chance(0.3) ? 50 + Math.floor(random() * 2_000) : null;
    const controller = chance(0.3) ? new AbortController() : null;
    const maximum = chance(0.1) ? Math.max(0, size - 1) : null;

    if (controller !== null) {
      controllers.push(controller);
    }

    log.push(
      `write ${key} ${mode} size=${size} timeout=${timeout} signal=${controller !== null} maximum=${maximum}`,
    );

    const transfer = custom
      .file(key)
      .write(source.bytes(new Uint8Array(size)), {
        mode,
        ...(timeout === null ? {} : { timeout }),
        ...(controller === null ? {} : { signal: controller.signal }),
        ...(maximum === null ? {} : { validation: { size: { maximum } } }),
      });

    track(transfer, timeout, controller?.signal ?? null);
  };

  const settle = (attempt: Attempt, finish: boolean) => {
    const roll = random();

    if (roll < 0.35) {
      log.push("settle: commit");
      attempt.resolve({ metadata: METADATA });

      return;
    }

    if (roll < 0.55) {
      log.push("settle: commit with a confirmation");
      attempt.session.offeredConfirm = true;
      attempt.resolve({
        metadata: METADATA,
        confirm: () =>
          new Promise((resolve, reject) => {
            const { session } = attempt;

            const held: Confirm = {
              session,
              settled: false,
              resolve: () => {
                held.settled = true;
                session.openConfirms -= 1;
                resolve(METADATA);
              },
              reject: (error) => {
                held.settled = true;
                session.openConfirms -= 1;
                reject(error);
              },
            };

            session.openConfirms += 1;
            confirms.push(held);
          }),
      });

      return;
    }

    if (roll < 0.9 || finish) {
      const code = getCode();

      log.push(`settle: fail ${code}`);

      if (chance(0.6)) {
        attempt.context.effect(chance(0.5) ? "unknown" : "none");
      }

      const retryAfter = chance(0.2)
        ? pick([0, 5, 400, 90_000_000])
        : undefined;

      attempt.reject(new PorterError({ code, retryAfter }));

      return;
    }

    log.push("settle: chatter only");
    attempt.context.stage("transferring");
    attempt.context.progress(Math.floor(random() * 30), 20);
  };

  const settleConfirm = (held: Confirm) => {
    if (chance(0.6)) {
      log.push("confirm: resolve");
      held.resolve();

      return;
    }

    const code = getCode();

    log.push(`confirm: reject ${code}`);
    held.reject(new PorterError({ code }));
  };

  const apply = (name: string) => {
    if (name === "write") {
      startWrite();
    }

    if (name === "cancel") {
      const entry = pick([...tracked.values()]);

      log.push(`cancel ${entry?.key}`);
      entry?.transfer.cancel();
    }

    if (name === "abort") {
      const controller = pick(controllers);

      log.push("abort a signal");
      controller?.abort();
    }

    if (name === "advance") {
      const milliseconds = pick([1, 20, 300, 2_000, 60_000]) ?? 1;

      log.push(`advance ${milliseconds}`);
      clock.advance(milliseconds);
    }

    if (name === "settle") {
      const attempt = pick(attempts.filter((entry) => !entry.settled));

      if (attempt !== undefined) {
        settle(attempt, false);
      }
    }

    if (name === "confirm") {
      const held = pick(confirms.filter((entry) => !entry.settled));

      if (held !== undefined) {
        settleConfirm(held);
      }
    }

    if (name === "chatter") {
      const attempt = pick(attempts.filter((entry) => !entry.settled));

      log.push("chatter");
      attempt?.context.stage("transferring");
      attempt?.context.progress(Math.floor(random() * 30), 20);
      attempt?.context.effect(chance(0.5) ? "unknown" : "none");
    }

    if (name === "late") {
      const attempt = pick(attempts.filter((entry) => entry.settled));

      log.push("late report");
      attempt?.context.progress(999, 20);
      attempt?.context.effect("none");
      attempt?.context.stage("finalizing");
    }

    if (name === "dispose" && !disposed && chance(0.2)) {
      log.push("dispose");
      disposed = true;
      porter.dispose();
    }
  };

  const check = () => {
    const load = porter.diagnostics.get().queue;
    const entries = [...tracked.values()];

    const openJobs =
      attempts.filter((attempt) => !attempt.settled).length +
      confirms.filter((held) => !held.settled).length;

    let waiting = 0;
    let owed = 0;
    let allowed = 0;

    for (const entry of entries) {
      const state = entry.transfer.state.get();
      const session = sessions.get(entry.key);

      const listeners =
        entry.signal === null
          ? 0
          : getEventListeners(entry.signal, "abort").length;

      if (entry.terminal !== null && state !== entry.terminal) {
        violate(`${entry.key}: its terminal state changed`);
      }

      if (isEnded(state) && entry.terminal === null) {
        violate(`${entry.key}: ended without a notification`);
      }

      if (!Object.isFrozen(state) || !Object.isFrozen(state.progress)) {
        violate(`${entry.key}: a state that is not frozen`);
      }

      if (state.attempt > ATTEMPTS) {
        violate(`${entry.key}: attempt ${state.attempt} passes the budget`);
      }

      if (entry.reachedCommitted && state.effect !== "committed") {
        violate(`${entry.key}: the effect left committed`);
      }

      if (state.effect === "committed") {
        entry.reachedCommitted = true;
      }

      if (
        session?.carriedUnknown === true &&
        !session.committed &&
        state.effect === "none"
      ) {
        violate(`${entry.key}: a later refusal cleared an earlier unknown`);
      }

      if (state.status === "queued") {
        waiting += 1;
      }

      if (isEnded(state) && listeners !== 0) {
        violate(`${entry.key}: left a listener on the caller's signal`);
      }

      if (!isEnded(state)) {
        if (entry.deadline !== null) {
          owed += 1;
          allowed += 1;
        }

        if (state.status === "retrying") {
          owed += 1;
          allowed += 1;
        }

        if (state.status === "running") {
          allowed += 1;
        }
      }

      if (disposed && !isEnded(state)) {
        violate(`${entry.key}: still ${state.status} after dispose`);
      }

      if (
        entry.deadline !== null &&
        clock.now() >= entry.deadline &&
        !isEnded(state)
      ) {
        violate(`${entry.key}: outlived its deadline`);
      }
    }

    if (clock.pending() < owed || clock.pending() > allowed) {
      violate(
        `${clock.pending()} timers are running, but live transfers own ${owed} to ${allowed}`,
      );
    }

    if (load.running !== openJobs) {
      violate(`queue runs ${load.running}, but ${openJobs} jobs are open`);
    }

    if (load.running > CONCURRENCY) {
      violate(`queue runs ${load.running}, past the limit`);
    }

    if (load.waiting !== waiting) {
      violate(`queue holds ${load.waiting}, but ${waiting} transfers wait`);
    }

    const listed = porter.transfers.get().map((transfer) => transfer.key);

    const live = entries.filter(
      (entry) => !isEnded(entry.transfer.state.get()),
    );

    const ended = entries.length - live.length;
    const listedEnded = listed.length - live.length;

    if (new Set(listed).size !== listed.length) {
      violate(`the list repeats a transfer: [${listed.join()}]`);
    }

    if (listed.some((key) => !tracked.has(key))) {
      violate(`the list holds a transfer nobody wrote: [${listed.join()}]`);
    }

    if (live.some((entry) => !listed.includes(entry.key))) {
      violate(`the list lost a live transfer: [${listed.join()}]`);
    }

    if (listedEnded !== Math.min(history, ended)) {
      violate(
        `the list [${listed.join()}] holds ${listedEnded} ended transfers, not min(${history}, ${ended}); statuses ${entries.map((entry) => `${entry.key}=${entry.transfer.state.get().status}`).join()}`,
      );
    }

    for (const session of sessions.values()) {
      if (session.disposals > 1) {
        violate(`${session.key}: disposed ${session.disposals} times`);
      }
    }
  };

  listen((listener) => porter.diagnostics.events.subscribe(listener));
  listen(porter.diagnostics.subscribe);
  listen(porter.transfers.subscribe);

  for (let step = 0; step < STEPS; step += 1) {
    const name = pick(OPERATIONS) ?? "write";

    log.push(`step ${step}: ${name}`);
    apply(name);
    await drain();
    check();
  }

  for (let round = 0; round < 80; round += 1) {
    log.push(`drain round ${round}`);
    clock.advance(10_000_000);

    for (const attempt of attempts) {
      if (!attempt.settled) {
        settle(attempt, true);
      }
    }

    for (const held of confirms) {
      if (!held.settled) {
        settleConfirm(held);
      }
    }

    await drain();
    check();

    if (
      [...tracked.values()].every((entry) =>
        isEnded(entry.transfer.state.get()),
      ) &&
      attempts.every((attempt) => attempt.settled) &&
      confirms.every((held) => held.settled)
    ) {
      break;
    }
  }

  await drain();
  check();

  for (const entry of tracked.values()) {
    const state = entry.transfer.state.get();
    const session = sessions.get(entry.key);
    const seen = events.get(entry.transfer.id) ?? [];
    const last = seen.at(-1) ?? "";

    if (!isEnded(state)) {
      violate(`${entry.key}: never ended, stuck ${state.status}`);
    }

    if (entry.results !== 1 || entry.resultValue !== state) {
      violate(`${entry.key}: result settled ${entry.results} times`);
    }

    if (seen[0] !== "transfer-queued" || !TERMINAL_EVENTS.includes(last)) {
      violate(`${entry.key}: events ${seen.join(",")}`);
    }

    if (seen.filter((type) => type === "transfer-queued").length !== 1) {
      violate(`${entry.key}: queued more than once: ${seen.join(",")}`);
    }

    if (
      seen.filter((type) => TERMINAL_EVENTS.includes(type)).length !== 1 ||
      last !== `transfer-${state.status}`
    ) {
      violate(`${entry.key}: the ending event ${last} is not ${state.status}`);
    }

    if (
      seen.filter((type) => type === "attempt-started").length !== state.attempt
    ) {
      violate(
        `${entry.key}: attempt-started events differ from ${state.attempt}`,
      );
    }

    seen.forEach((type, index) => {
      if (type === "retry-scheduled" && seen[index - 1] !== "attempt-failed") {
        violate(`${entry.key}: a retry not preceded by a failed attempt`);
      }
    });

    if (entry.broken) {
      if (state.status !== "failed" || state.error.code !== "PROVIDER") {
        violate(`${entry.key}: a broken adapter did not fail PROVIDER`);
      }

      if (session !== undefined) {
        violate(`${entry.key}: a session exists for a failed createSession`);
      }

      continue;
    }

    if (session === undefined) {
      if (state.status === "succeeded") {
        violate(`${entry.key}: succeeded without ever creating a session`);
      }

      continue;
    }

    if (session.disposals !== 1) {
      violate(`${entry.key}: disposed ${session.disposals} times`);
    }

    if (state.status === "succeeded") {
      const expected = session.offeredConfirm ? "application" : "provider";

      if (state.effect !== "committed" || !session.committed) {
        violate(`${entry.key}: succeeded without a commit`);
      }

      if (state.result.completion !== expected) {
        violate(`${entry.key}: completion ${state.result.completion}`);
      }
    }

    if (state.effect === "committed" && !session.committed) {
      violate(`${entry.key}: committed without a commit`);
    }
  }

  if (clock.pending() !== 0) {
    violate(`${clock.pending()} timers were left running`);
  }

  if (disposedEvents > 1 || (disposed && disposedEvents !== 1)) {
    violate(`${disposedEvents} porter-disposed events`);
  }

  if (porter.diagnostics.get().queue.running !== 0) {
    violate("the queue still runs work after every transfer ended");
  }

  return { violations, log };
};

test("random interleavings of writes, cancels, disposal, timers, adapter answers and reentrant listeners keep every lifecycle invariant", async () => {
  const kinds = new Map<string, string>();

  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const { violations, log } = await runScenario(seed);

    for (const violation of violations) {
      const kind = violation
        .replaceAll(/secret-key-\d+/g, "K")
        .replaceAll(/\d+/g, "N");

      if (!kinds.has(kind)) {
        kinds.set(kind, `seed ${seed}: ${violation}\n${log.join("\n")}`);
      }
    }
  }

  expect([...kinds.keys()], [...kinds.values()].join("\n\n----\n\n")).toEqual(
    [],
  );
});
