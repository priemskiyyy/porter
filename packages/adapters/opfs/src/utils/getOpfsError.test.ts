import { expect, test } from "vitest";

import { getOpfsError } from "src/utils/getOpfsError";

test("an error named after an inherited property maps to PROVIDER and never to a function", () => {
  for (const name of [
    "constructor",
    "toString",
    "__proto__",
    "hasOwnProperty",
  ]) {
    const error = getOpfsError(Object.assign(new Error("x"), { name }));

    expect(error.code, name).toBe("PROVIDER");
  }
});

test("a value that is no Error maps to PROVIDER", () => {
  expect(getOpfsError("not an error").code).toBe("PROVIDER");
});

test("a known name keeps its mapping", () => {
  expect(
    getOpfsError(Object.assign(new Error("x"), { name: "TypeMismatchError" }))
      .code,
  ).toBe("ALREADY_EXISTS");
});
