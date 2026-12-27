import { assert, choice, host, test } from "@anomaly/tear/mbt";
import { ACTS } from "src/laws/constants.fixture";
import { findBroken } from "src/laws/findBroken.fixture";
import { World } from "src/laws/World.fixture";
import type { Act } from "src/laws/World.fixture";

/*
 * Who answers first. A server stores and loses its answer, or answers for what nobody waits for any
 * more, while writes to the same key wait, retry, are stopped and run out of time, also from inside of
 * a callback.
 *
 * `orders.test.ts` plays every short story with the same promises. This one plays long ones, and Tear
 * shortens what fails.
 */

type Move = { act: Act; inside: boolean };

const observe = (world: World) => {
  const states = world.writes.map(({ transfer }) => transfer.state.get());

  return {
    broken: findBroken(world),
    isDisposed: world.isDisposed,
    isStoredUntold: states.some(
      ({ status, effect }, write) =>
        status === "failed" &&
        effect === "unknown" &&
        world.stored.includes(write),
    ),
    isStoredTwice: new Set(world.stored).size < world.stored.length,
    isStoppedAndStored: world.writes.some(
      ({ wasStopped }, write) => wasStopped && world.stored.includes(write),
    ),
    isConfirmed: world.confirmed.size > 0,
    isRetrying: states.some(({ status }) => status === "retrying"),
  };
};

const application = host<World, Move, null, ReturnType<typeof observe>>({
  open: () => new World(),
  act: async (world, { act, inside }) => {
    if (inside) {
      world.plan(act);
    } else {
      world.perform(act);
    }

    await world.rest();

    return null;
  },
  observe,
  close: (world) => world.porter.dispose(),
});

// The end ends all of it, and without answers a story hardly gets anywhere.
const WEIGHTS: Partial<Record<Act, number>> = {
  dispose: 1,
  "answer the first": 14,
  "lose the first": 12,
  "store the first": 12,
  confirm: 10,
  pass: 14,
};

const CHOICES = ACTS.flatMap((act) => [
  choice<Move>({ act, inside: false }, WEIGHTS[act] ?? 6),
  choice<Move>({ act, inside: true }, 1),
]);

export default test<Move, undefined, { application: typeof application }>({
  id: "who-answers-first",
  description:
    "Lost and late answers, retries, stops and deadlines of several writes to one key, in any order, also from inside of a callback: every promise of the docs holds after each of them.",
  maxSteps: 40,
  hosts: { application },
  cover: {
    "a file was stored and nobody knows": 5,
    "an upsert was stored twice": 1,
    "a stopped write was stored": 5,
    "a backend confirmed": 3,
    "a write waited for its retry": 20,
    "it ended": 5,
  },
  choices: () => CHOICES,
  act: ({ hosts }, move) => {
    hosts.application.send(move);
  },
  check: (world) => {
    const seen = world.snapshots.application;

    if (seen.isStoredUntold) {
      world.collect("a file was stored and nobody knows");
    }

    if (seen.isStoredTwice) {
      world.collect("an upsert was stored twice");
    }

    if (seen.isStoppedAndStored) {
      world.collect("a stopped write was stored");
    }

    if (seen.isConfirmed) {
      world.collect("a backend confirmed");
    }

    if (seen.isRetrying) {
      world.collect("a write waited for its retry");
    }

    if (seen.isDisposed) {
      world.collect("it ended");
    }

    assert(
      seen.broken === null,
      `every promise holds, and not: ${seen.broken ?? ""}`,
    );
  },
});
