import { ACTS } from "src/laws/constants.fixture";
import { playStory } from "src/laws/playStory.fixture";
import type { Story } from "src/laws/playStory.fixture";
import type { Act } from "src/laws/World.fixture";
import { expect, test } from "vitest";

/*
 * Every short order, and not only the ones that a generator likes: lifecycle.test.ts plays long random
 * stories against what Porter keeps, and this one plays all short ones against what the server has,
 * also with one thing more inside of each callback.
 *
 *   create, store, lose, pass          // -> stored, and told as `unknown`: a create is not sent again
 *   upsert, lose, pass, answer         // -> sent twice, stored, and told once
 *   create, cancel, store              // -> cancelled, `unknown`, and nothing says otherwise later
 *
 * PORTER_DEPTH says how long the orders are. Each step more takes about fifteen times longer.
 */
const DEPTH = Number.parseInt(process.env["PORTER_DEPTH"] ?? "2", 10);

/** The orders of the night take minutes. */
const PATIENCE = { timeout: 1_800_000 };

/** Where the short orders begin: a story of two steps alone hardly gets to an answer. */
const BEGINNINGS: { acts: Act[] }[] = [
  { acts: [] },
  { acts: ["create"] },
  { acts: ["upsert", "lose the first"] },
  { acts: ["create", "refuse the first", "pass"] },
  { acts: ["create and confirm", "answer the first"] },
  { acts: ["upsert", "create and confirm"] },
];

const listOrders = (depth: number): Act[][] => {
  if (depth === 0) {
    return [[]];
  }

  return listOrders(depth - 1).flatMap((order) =>
    ACTS.map((act) => [...order, act]),
  );
};

const expectPromises = async (story: Story) => {
  const { broken, callbacks } = await playStory(story);

  if (broken !== null) {
    expect.fail(`${broken}: ${JSON.stringify(story)}`);
  }

  return callbacks;
};

test.each(BEGINNINGS)(
  "every order after $acts keeps every promise",
  PATIENCE,
  async ({ acts }) => {
    for (const order of listOrders(DEPTH)) {
      await expectPromises({ acts: [...acts, ...order], inside: null });
    }
  },
);

test.each(BEGINNINGS)(
  "whatever is done inside of any callback after $acts keeps every promise",
  PATIENCE,
  async ({ acts }) => {
    for (const order of listOrders(DEPTH - 1)) {
      const story = [...acts, ...order];
      const callbacks = await expectPromises({ acts: story, inside: null });

      for (let at = 0; at < callbacks; at += 1) {
        for (const act of ACTS) {
          await expectPromises({ acts: story, inside: { at, act } });
        }
      }
    }
  },
);
