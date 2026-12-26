import { expect, test } from "vitest";

import { getRetryDelay } from "src/utils/internal/transfers/getRetryDelay";

test("a backoff of zero stays zero however many attempts came before", () => {
  const policy = { attempts: 5_000, delay: { base: 0, maximum: 0 } };

  expect(getRetryDelay(1_030, policy, () => 0.5)).toBe(0);
});

test("the step doubles per attempt and stops at the maximum", () => {
  const policy = { attempts: 5_000, delay: { base: 100, maximum: 300 } };

  expect(getRetryDelay(1, policy, () => 1)).toBe(100);
  expect(getRetryDelay(2, policy, () => 1)).toBe(200);
  expect(getRetryDelay(3, policy, () => 1)).toBe(300);
  expect(getRetryDelay(4_000, policy, () => 1)).toBe(300);
});
