import { formatStorageLine } from "src/formatting/formatStorageLine";
import { expect, test } from "vitest";

test("a storage's line names its adapter and its operations in order, or says it has none", () => {
  expect(
    formatStorageLine({ adapter: "s3", operations: ["write", "stat"] }),
  ).toBe("s3 · write, stat");
  expect(formatStorageLine({ adapter: "empty", operations: [] })).toBe(
    "empty · no operations",
  );
});
