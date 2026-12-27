import { differs, oracleProperty, pass } from "@tanstack/oracles";
import type { Observation } from "@tanstack/oracles";
import fc from "fast-check";
import { foldWrite, KEPT } from "src/laws/foldWrite.fixture";
import type { Ending, Outcome, Plan } from "src/laws/foldWrite.fixture";
import { settle } from "src/laws/settle.fixture";
import { createTestClock } from "src/mock/createTestClock";
import type { FileMetadata } from "src/types/FileMetadata";
import { Porter } from "src/utils/Porter";
import { METADATA, note } from "src/utils/porter.fixture";
import { PorterError } from "src/utils/PorterError";

/*
 * How one write ends, how often its bytes are sent, and how long it waits in between.
 *
 *   create: busy, busy, kept            // -> stored by the third attempt, after two waits
 *   create: lost                        // -> failed at once, `unknown`: it may be there already
 *   upsert: lost, kept, and confirm: lost, yes   // -> sent twice, asked twice, confirmed
 *
 * How the oracle knows: `foldWrite` is the page about retries in one loop.
 *
 * Not here: stops, deadlines and other writes, which orders.test.ts and races.tear.ts play.
 */
const LAWS = {
  ending: "a write ends as the outcomes, the mode and the attempts say",
  requests: "nothing is sent or asked more often than the docs allow",
  waits:
    "each retry waits for as long as the docs say, and not a millisecond less",
};

const STATES = [
  "succeeded: provider",
  "succeeded: application",
  "failed: none",
  "failed: unknown",
  "failed: committed",
  "waited for a Retry-After",
  "waited for the backoff",
];

const describe = ({ status, completion, effect }: Ending) =>
  `${status}: ${status === "succeeded" ? completion : effect}`;

const playWrite = async ({
  mode,
  attempts,
  base,
  maximum,
  outcomes,
  confirmations,
}: Plan): Promise<Ending> => {
  const clock = createTestClock({ random: () => 0.5 });
  const waits: number[] = [];
  let sent = 0;
  let asked = 0;

  const confirm = async (): Promise<FileMetadata> => {
    const answer = confirmations?.[asked] ?? "yes";

    asked += 1;

    if (answer === "yes") {
      return METADATA;
    }

    throw new PorterError({
      code: answer === "lost" ? "NETWORK" : "UNAUTHORIZED",
    });
  };

  const porter = new Porter({
    storages: {
      files: {
        name: "files",
        native: null,
        operations: {
          write: {
            sources: ["bytes"],
            modes: ["create", "upsert"],
            createSession: () => ({
              run: async ({ effect }) => {
                const outcome = outcomes[sent] ?? KEPT;

                sent += 1;
                effect("unknown");
                await Promise.resolve();

                if (outcome.kind === "kept") {
                  if (confirmations === null) {
                    return { metadata: METADATA };
                  }

                  return { metadata: METADATA, confirm };
                }

                if (outcome.kind === "lost") {
                  throw new PorterError({ code: "NETWORK" });
                }

                effect("none");

                throw outcome.kind === "busy"
                  ? new PorterError({
                      code: "RATE_LIMITED",
                      retryAfter: outcome.wait ?? undefined,
                    })
                  : new PorterError({ code: "UNAUTHORIZED" });
              },
            }),
          },
        },
      },
    },
    retry: { attempts, delay: { base, maximum } },
    clock,
  });

  const transfer = porter
    .storage("files")
    .file("a.txt")
    .write(note(), { mode });

  await settle();

  for (
    let state = transfer.state.get();
    state.status === "retrying";
    state = transfer.state.get()
  ) {
    const wait = state.next.at - clock.now();

    waits.push(wait);

    // One millisecond before nothing may happen.
    if (wait > 0) {
      clock.advance(wait - 1);
      await settle();

      if (transfer.state.get() !== state) {
        waits.push(-1);
      }

      clock.advance(1);
    } else {
      clock.advance(0);
    }

    await settle();
  }

  const state = transfer.state.get();

  if (state.status !== "succeeded" && state.status !== "failed") {
    throw new Error(`The write stopped as ${state.status}.`);
  }

  return {
    status: state.status,
    completion: state.status === "succeeded" ? state.result.completion : null,
    code: state.status === "failed" ? state.error.code : null,
    effect: state.effect,
    attempt: state.attempt,
    sent,
    asked,
    waits,
  };
};

// A trace in which one answer is another one.
const replace =
  (checkpoint: string, value: object | string) =>
  (trace: Iterable<Observation>) =>
    [...trace].map((observation) => {
      if (observation.checkpoint !== checkpoint) {
        return observation;
      }

      return { checkpoint, value };
    });

const outcome = fc.record<Outcome>({
  kind: fc.constantFrom("kept", "busy", "lost", "refused"),
  wait: fc.constantFrom(null, 0, 1, 400, 999, 1_000, 1_001, 90_000),
});

oracleProperty({
  id: "porter/retries",
  law: {
    statement: `${LAWS.ending}. ${LAWS.requests}. ${LAWS.waits}.`,
    authority: "docs/retries-and-cancellation.md, docs/mental-model.md",
    limits: "One write alone, which nobody stops, and a jitter of a half.",
  },
  owns: [
    "src/utils/internal/transfers/TransferExecution.ts",
    "src/utils/internal/transfers/getRetryDelay.ts",
    "src/utils/constants/errors.ts",
  ],
  histories: {
    arbitrary: fc.record<Plan>({
      mode: fc.constantFrom("create", "upsert"),
      attempts: fc.integer({ min: 1, max: 5 }),
      base: fc.constantFrom(0, 1, 500),
      maximum: fc.constantFrom(0, 1_000, 30_000),
      outcomes: fc.array(outcome, { maxLength: 5 }),
      confirmations: fc.option(
        fc.array(fc.constantFrom("yes", "lost", "no"), { maxLength: 4 }),
      ),
    }),
    runs: 500,
    fixedSeeds: [20_261_227],
    states: STATES,
    constructed: [
      {
        name: "kept at once",
        enters: ["succeeded: provider"],
        build: (plan) => ({ ...plan, outcomes: [], confirmations: null }),
      },
      {
        name: "refused at once",
        enters: ["failed: none"],
        build: (plan) => ({
          ...plan,
          outcomes: [{ kind: "refused", wait: null }],
        }),
      },
      {
        name: "a create without an answer",
        enters: ["failed: unknown"],
        build: (plan) => ({
          ...plan,
          mode: "create",
          outcomes: [{ kind: "lost", wait: null }],
        }),
      },
      {
        name: "your backend says no",
        enters: ["failed: committed"],
        build: (plan) => ({ ...plan, outcomes: [], confirmations: ["no"] }),
      },
      {
        name: "busy once",
        enters: ["waited for a Retry-After"],
        build: (plan) => ({
          ...plan,
          attempts: 3,
          base: 1,
          maximum: 1_000,
          outcomes: [{ kind: "busy", wait: 400 }],
        }),
      },
      {
        name: "asked twice",
        enters: ["succeeded: application", "waited for the backoff"],
        build: (plan) => ({
          ...plan,
          attempts: 2,
          base: 500,
          maximum: 30_000,
          outcomes: [],
          confirmations: ["lost"],
        }),
      },
    ],
  },
  model: foldWrite,
  reached: (_plan, _trace, expected) => {
    const ending = describe(expected);

    return STATES.filter(
      (state) =>
        state === ending ||
        (state === "waited for a Retry-After" &&
          expected.waits.some((wait) => wait === 400 || wait === 999)) ||
        (state === "waited for the backoff" &&
          expected.waits.some((wait) => wait === 250)),
    );
  },
  driver: async (plan, observe) => {
    const { sent, asked, waits, ...ending } = await playWrite(plan);

    observe("ending", ending);
    observe("requests", { sent, asked });
    observe("waits", waits);
  },
  check: (_plan, trace, { sent, asked, waits, ...ending }) => {
    const seen = new Map(
      [...trace].map(({ checkpoint, value }) => [checkpoint, value]),
    );

    return (
      differs("requests", LAWS.requests, seen.get("requests"), {
        sent,
        asked,
      }) ??
      differs("ending", LAWS.ending, seen.get("ending"), ending) ??
      differs("waits", LAWS.waits, seen.get("waits"), waits) ??
      pass
    );
  },
  calibrations: [
    {
      name: "a file is sent once more than told",
      law: LAWS.requests,
      history: { constructed: "busy once" },
      corrupt: replace("requests", { sent: 9, asked: 0 }),
    },
    {
      name: "what your backend never confirmed is told as confirmed",
      law: LAWS.ending,
      history: { constructed: "asked twice" },
      corrupt: replace("ending", "succeeded"),
    },
    {
      name: "a retry comes at once",
      law: LAWS.waits,
      history: { constructed: "busy once" },
      corrupt: replace("waits", [0]),
    },
  ],
});
