import { expect, test } from "vitest";

import { formatTransferId } from "src/formatting/formatTransferId";

test("a transfer id is shortened for the row, and absent when the event has none", () => {
  expect(formatTransferId("5f0c1c9e-6b1e-4a53-9d0e-2f6a1d0c7b11")).toBe(
    "5f0c1c9e",
  );
  expect(formatTransferId("12")).toBe("12");
  expect(formatTransferId(null)).toBe("");
});
