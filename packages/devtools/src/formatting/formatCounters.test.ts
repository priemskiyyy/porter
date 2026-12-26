import { expect, test } from "vitest";

import { formatCounters } from "src/formatting/formatCounters";

test("the header counts the transfers running and the transfers waiting", () => {
  expect(formatCounters({ running: 1, waiting: 0 })).toBe(
    "1 running · 0 waiting",
  );
  expect(formatCounters({ running: 3, waiting: 12 })).toBe(
    "3 running · 12 waiting",
  );
});
