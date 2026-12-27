import { messages } from "src/messages";
import { expect, test } from "vitest";

test("no two messages say the same", () => {
  expect(new Set(Object.values(messages)).size).toBe(8);
});
