import { createTestClock } from "src/mock/createTestClock";
import type { OperationContext } from "src/types/OperationContext";
import type { PorterClock } from "src/types/PorterClock";
import { Porter } from "src/utils/Porter";
import { flush, METADATA, note } from "src/utils/porter.fixture";
import { expect, test } from "vitest";

// Reads what it keeps in every method, so none of them works without its object.
class SteppingClock implements PorterClock {
  #inner = createTestClock({ now: 1_000 });
  #drawn = 0;

  now() {
    return this.#inner.now();
  }

  monotonic() {
    return this.#inner.monotonic();
  }

  setTimer(callback: () => void, delay: number) {
    return this.#inner.setTimer(callback, delay);
  }

  random() {
    this.#drawn += 1;

    return this.#drawn / 10;
  }

  advance(milliseconds: number) {
    this.#inner.advance(milliseconds);
  }
}

type Reading = {
  now: number;
  monotonic: number;
  random: number;
};

// Takes the methods off the clock, as an adapter that hands one of them to its SDK does.
const read = ({ clock }: OperationContext): Reading => {
  const { now, monotonic, random } = clock;

  return { now: now(), monotonic: monotonic(), random: random() };
};

test("an adapter can call each method of a clock that is a class without the clock, in an attempt, in its confirmation and in a read", async () => {
  const clock = new SteppingClock();
  const readings: Reading[] = [];

  const porter = new Porter({
    storages: {
      remote: {
        name: "remote",
        native: null,
        operations: {
          stat: async (_key: string, context: OperationContext) => {
            readings.push(read(context));

            return null;
          },
          write: {
            sources: ["bytes"],
            modes: ["create"],
            createSession: () => ({
              run: async (context) => {
                readings.push(read(context));

                return {
                  metadata: METADATA,
                  confirm: async (confirmation) => {
                    readings.push(read(confirmation));

                    return METADATA;
                  },
                };
              },
            }),
          },
        },
      },
    },
    clock,
  });

  const file = porter.storage("remote").file("note.txt");

  expect(await file.write(note(), { mode: "create" }).result).toMatchObject({
    status: "succeeded",
  });
  clock.advance(250);
  expect(await file.stat()).toEqual({ status: "missing" });
  expect(readings).toEqual([
    { now: 1_000, monotonic: 0, random: 0.1 },
    { now: 1_000, monotonic: 0, random: 0.2 },
    { now: 1_250, monotonic: 250, random: 0.3 },
  ]);
});

test("a timer set without its clock fires once after its delay, and its cancel stops it", async () => {
  const clock = new SteppingClock();
  const fired: string[] = [];

  const porter = new Porter({
    storages: {
      remote: {
        name: "remote",
        native: null,
        operations: {
          stat: async (_key: string, context: OperationContext) => {
            const { setTimer } = context.clock;

            setTimer(() => fired.push("kept"), 100);

            const cancel = setTimer(() => fired.push("cancelled"), 100);

            cancel();

            return null;
          },
        },
      },
    },
    clock,
  });

  await porter.storage("remote").file("note.txt").stat();
  clock.advance(99);
  expect(fired).toEqual([]);
  clock.advance(1);
  clock.advance(1_000);
  expect(fired).toEqual(["kept"]);
});

test("a method replaced on the clock later is the one that Porter and its adapters call", async () => {
  const clock = { ...createTestClock() };
  const readings: number[] = [];

  const porter = new Porter({
    storages: {
      remote: {
        name: "remote",
        native: null,
        operations: {
          stat: async (_key: string, context: OperationContext) => {
            readings.push(context.clock.now());

            return null;
          },
        },
      },
    },
    clock,
  });

  const file = porter.storage("remote").file("note.txt");

  await file.stat();
  clock.now = () => 7;
  await file.stat();
  await flush();

  expect(readings).toEqual([0, 7]);
});
