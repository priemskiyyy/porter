import { ATTEMPTS, CONCURRENCY, HISTORY } from "src/laws/World.fixture";
import type { World } from "src/laws/World.fixture";
import { ENDED_STATUSES } from "src/utils/constants/states";

type Law = { says: string; holds: (world: World) => boolean };

const listSent = ({ sent }: World, write: number) =>
  sent.filter((request) => request.write === write);

/** What the docs promise at every moment, each in the words of a reader. */
const LAWS: Law[] = [
  {
    // docs/mental-model.md: the provider acknowledged the write.
    says: "what is told as stored is stored",
    holds: ({ writes, stored }) =>
      writes.every(({ transfer }, write) => {
        const { status, effect } = transfer.state.get();

        return (
          (effect === "committed") <= stored.includes(write) &&
          (status === "succeeded") <= (effect === "committed")
        );
      }),
  },
  {
    // docs/mental-model.md: no byte that could change the destination left, or the provider said it kept nothing.
    says: "where nothing can have been stored nothing was, and nothing is on its way",
    holds: (world) =>
      world.writes.every(
        ({ transfer }, write) =>
          transfer.state.get().effect !== "none" ||
          listSent(world, write).every(({ fate }) => fate === "refused"),
      ),
  },
  {
    // docs/mental-model.md, "Three facts": the second never implies the third.
    says: "only what your backend confirmed is told as confirmed",
    holds: ({ writes, confirmed }) =>
      writes.every(({ transfer, confirms }, write) => {
        const state = transfer.state.get();

        return (
          state.status !== "succeeded" ||
          (state.result.completion === "application"
            ? confirmed.has(write)
            : !confirms)
        );
      }),
  },
  {
    // docs/retries-and-cancellation.md: a create whose bytes may have arrived is never replayed.
    says: "a create is sent again only when the server kept nothing of it",
    holds: (world) =>
      world.writes.every(
        ({ mode }, write) =>
          mode === "upsert" ||
          listSent(world, write)
            .slice(0, -1)
            .every(({ fate }) => fate === "refused"),
      ),
  },
  {
    // docs/retries-and-cancellation.md: once the provider committed the file, Porter never asks the adapter to send it again.
    says: "nothing is sent again after it was committed, nor more often than the attempts allow",
    holds: (world) =>
      world.writes.every(({ transfer }, write) => {
        const sent = listSent(world, write);

        const isAnswered = world.confirmations.some(
          (confirmation) => confirmation.write === write,
        );

        return (
          sent.length <= ATTEMPTS &&
          transfer.state.get().attempt <= ATTEMPTS &&
          (!isAnswered || sent.at(-1)?.isSettled === true)
        );
      }),
  },
  {
    // docs/transfers.md: a transfer ends exactly once, and the result is the state it holds.
    says: "a transfer that ended does not change any more",
    holds: ({ writes }) =>
      writes.every(({ transfer, ended, result }) => {
        const state = transfer.state.get();

        if (!ENDED_STATUSES[state.status]) {
          return ended === null && result === null;
        }

        return state === ended && state === result;
      }),
  },
  {
    // docs/retries-and-cancellation.md: cancel() ends the transfer synchronously.
    says: "whoever stopped a transfer never hears that it was undone",
    holds: ({ writes }) =>
      writes.every(
        ({ transfer, wasStopped }) =>
          !wasStopped ||
          // An adapter that stops it while Porter ends it for a failure comes too late, and it ends all the same.
          ["cancelled", "failed"].includes(transfer.state.get().status),
      ),
  },
  {
    // docs/transfers.md: every running transfer and the ended ones that ended last, in the order they were written.
    says: "the list holds everything that runs, no more history than asked for, and in the order it was written",
    holds: ({ porter, writes }) => {
      const listed = porter.transfers.get();

      const known = writes.flatMap(({ transfer }) => {
        if (listed.includes(transfer)) {
          return [transfer];
        }

        return [];
      });

      const ended = listed.filter(
        ({ state }) => ENDED_STATUSES[state.get().status],
      );

      return (
        writes.every(
          ({ transfer }) =>
            listed.includes(transfer) ||
            ENDED_STATUSES[transfer.state.get().status],
        ) &&
        ended.length <= HISTORY &&
        listed.length === known.length &&
        listed.every((transfer, index) => transfer === known[index])
      );
    },
  },
  {
    // docs/diagnostics.md: the snapshot of what Porter is doing.
    says: "the list of transfers, the diagnostics and each transfer say the same",
    holds: ({ porter }) => {
      const listed = porter.transfers.get();
      const { transfers } = porter.diagnostics.get();

      return (
        transfers.length === listed.length &&
        transfers.every((summary, index) => {
          const state = listed[index]?.state.get();

          return (
            summary.id === listed[index]?.id &&
            summary.status === state?.status &&
            summary.effect === state.effect &&
            summary.attempt === state.attempt
          );
        })
      );
    },
  },
  {
    // docs/transfers.md: a snapshot changes when something changed, and who subscribed hears it.
    says: "who listens has heard what a read answers",
    holds: ({ writes }) =>
      writes.every(({ transfer, heard }) => heard === transfer.state.get()),
  },
  {
    // PorterOptions: writes running at once, and work in flight that keeps its slot.
    says: "no more runs at once than allowed, and nothing waits while a slot is free",
    holds: (world) => {
      const { queue } = world.porter.diagnostics.get();
      const inFlight = world.countInFlight();

      return (
        inFlight <= CONCURRENCY &&
        queue.running === inFlight &&
        (queue.waiting === 0 || queue.running === CONCURRENCY)
      );
    },
  },
  {
    // PorterOptions: a queue of n refuses only what would wait beyond it.
    says: "a write is refused as too many only when there was no room",
    holds: ({ writes }) =>
      writes.every(({ transfer, hadRoom }) => {
        const state = transfer.state.get();

        return (
          state.status !== "failed" ||
          state.error.code !== "QUEUE_FULL" ||
          !hadRoom
        );
      }),
  },
  {
    // docs/writing-an-adapter.md: `dispose` runs once, after the last attempt settled.
    says: "a session is released once, when nothing of its transfer runs any more",
    holds: (world) =>
      world.writes.every(({ transfer, sessions, disposals }, write) => {
        const isWorking =
          listSent(world, write).some(({ isSettled }) => !isSettled) ||
          world.confirmations.some(
            (confirmation) =>
              confirmation.write === write && !confirmation.isSettled,
          );

        const isOver =
          ENDED_STATUSES[transfer.state.get().status] && !isWorking;

        return sessions <= 1 && disposals === (isOver ? sessions : 0);
      }),
  },
  {
    // docs/retries-and-cancellation.md: dispose() cancels every transfer, synchronously.
    says: "after the end nothing runs, waits or is timed",
    holds: ({ isDisposed, writes, clock, sent, confirmations, porter }) =>
      !isDisposed ||
      (clock.pending() === 0 &&
        porter.diagnostics.get().queue.waiting === 0 &&
        writes.every(
          ({ transfer }) => ENDED_STATUSES[transfer.state.get().status],
        ) &&
        sent.every(
          ({ isSettled, context }) => isSettled || context.signal.aborted,
        ) &&
        confirmations.every(
          ({ isSettled, signal }) => isSettled || signal.aborted,
        )),
  },
  {
    // docs/diagnostics.md: `porter-disposed` comes after the end of everything that was asked for before.
    says: "the end is announced last, after the end of each write that it ended",
    holds: ({ announcedLate }) => announcedLate.length === 0,
  },
];

/** The first promise this world saw broken, or `null`. */
export const findBroken = (world: World): string | null =>
  world.problems[0] ?? LAWS.find(({ holds }) => !holds(world))?.says ?? null;
