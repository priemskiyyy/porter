import { expect, test } from "vitest";

import { getFirebaseError } from "src/utils/getFirebaseError";

test("a code the SDK cannot have sent, such as an inherited property name, maps to PROVIDER and never to a function", () => {
  for (const code of [
    "constructor",
    "toString",
    "__proto__",
    "hasOwnProperty",
  ]) {
    const error = getFirebaseError({ code });

    expect(error.code, code).toBe("PROVIDER");
  }
});

test("a known code keeps its mapping", () => {
  expect(getFirebaseError({ code: "storage/unauthorized" }).code).toBe(
    "UNAUTHORIZED",
  );
});
