import { expect, test } from "vitest";

import { formatByteProgress } from "src/formatting/formatByteProgress";

test("progress counts exact bytes, of a total only when one is known", () => {
  expect(formatByteProgress({ transferred: 1_048_575, total: 1_048_576 })).toBe(
    "1048575 of 1048576 B",
  );
  expect(formatByteProgress({ transferred: 42, total: null })).toBe("42 B");
});
