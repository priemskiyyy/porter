import { expect, test } from "vitest";

import { ValueStore } from "src/utils/common/ValueStore";

test("a listener hears every change after it subscribed, and none at once", () => {
  const store = new ValueStore(1);
  const seen: number[] = [];

  store.subscribe(() => {
    seen.push(store.get());
  });

  expect(seen).toEqual([]);

  store.set(2);
  store.set(2);
  store.set(3);

  expect(seen).toEqual([2, 3]);
});

test("a listener that sets a newer value ends the pass that was delivering the old one", () => {
  const store = new ValueStore(0);
  const seen: string[] = [];

  store.subscribe(() => {
    seen.push(`first:${store.get()}`);

    if (store.get() === 1) {
      store.set(2);
    }
  });
  store.subscribe(() => {
    seen.push(`second:${store.get()}`);
  });

  store.set(1);

  expect(seen).toEqual(["first:1", "first:2", "second:2"]);
});

test("unsubscribing during a pass stops that listener at once", () => {
  const store = new ValueStore(0);
  const seen: string[] = [];

  const stopSecond = store.subscribe(() => {
    seen.push("second");
  });

  store.subscribe(() => {
    seen.push("first");
    stopSecond();
  });

  store.set(1);
  store.set(2);

  expect(seen).toEqual(["second", "first", "first"]);
});

test("the observable view has no way to set", () => {
  const store = new ValueStore(0);

  expect(Object.keys(store.observable).sort()).toEqual(["get", "subscribe"]);
  expect(Object.isFrozen(store.observable)).toBe(true);
});
