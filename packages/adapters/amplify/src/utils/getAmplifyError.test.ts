import { expect, test } from "vitest";

import { getAmplifyError } from "src/utils/getAmplifyError";

test("an error named after an inherited property maps to PROVIDER and never to a function", () => {
  for (const name of [
    "constructor",
    "toString",
    "__proto__",
    "hasOwnProperty",
  ]) {
    const error = getAmplifyError(Object.assign(new Error("x"), { name }));

    expect(error.code, name).toBe("PROVIDER");
  }
});

test("a known name keeps its mapping", () => {
  expect(
    getAmplifyError(Object.assign(new Error("x"), { name: "SlowDown" })).code,
  ).toBe("RATE_LIMITED");
});
