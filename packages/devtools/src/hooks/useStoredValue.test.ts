import { createRoot } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { useStoredValue } from "src/hooks/useStoredValue";
import type { StoredValue } from "src/types/internal/StoredValue";

afterEach(() => {
  localStorage.clear();
});

const parseCount = (raw: StoredValue) => {
  if (typeof raw !== "number") {
    return 0;
  }

  return raw;
};

test("reads the stored value, writes updates, and follows other tabs", () => {
  localStorage.setItem("count", "3");
  localStorage.setItem("broken", "{");

  createRoot((dispose) => {
    const [count, setCount] = useStoredValue("count", parseCount, 0);
    const [broken] = useStoredValue("broken", parseCount, 7);

    expect(count()).toBe(3);
    expect(broken()).toBe(7);

    setCount(4);
    expect(localStorage.getItem("count")).toBe("4");

    localStorage.setItem("count", "9");
    window.dispatchEvent(new StorageEvent("storage", { key: "count" }));
    expect(count()).toBe(9);

    window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    expect(count()).toBe(9);
    dispose();
  });
});

test("a storage that refuses every access falls back on read and still updates on write", () => {
  const refuse = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };

  vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);

  createRoot((dispose) => {
    const [count, setCount] = useStoredValue("count", parseCount, 5);

    expect(count()).toBe(5);

    setCount(6);
    expect(count()).toBe(6);
    dispose();
  });
});

test("a disposed owner stops following other tabs", () => {
  localStorage.setItem("count", "1");

  let read = () => 0;

  createRoot((dispose) => {
    const [count] = useStoredValue("count", parseCount, 0);

    read = count;
    dispose();
  });
  localStorage.setItem("count", "5");
  window.dispatchEvent(new StorageEvent("storage", { key: "count" }));

  expect(read()).toBe(1);
});
