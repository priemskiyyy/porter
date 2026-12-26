import { expect, test } from "vitest";

import { getResponseHeaders } from "src/utils/getResponseHeaders";

test("names are lowercased and repeated headers join with a comma", () => {
  expect(
    getResponseHeaders('ETag: "v1"\r\nX-Amz-Id: a\r\nx-amz-id: b\r\n'),
  ).toEqual({ etag: '"v1"', "x-amz-id": "a, b" });
});

test("a header named after an inherited property is kept as its own value, and __proto__ is kept too", () => {
  const headers = getResponseHeaders(
    "constructor: c1\r\nconstructor: c2\r\n__proto__: p\r\ntoString: t\r\n",
  );

  expect(Object.keys(headers).sort()).toEqual([
    "__proto__",
    "constructor",
    "tostring",
  ]);
  expect(Object.getOwnPropertyDescriptor(headers, "constructor")?.value).toBe(
    "c1, c2",
  );
  expect(Object.getOwnPropertyDescriptor(headers, "__proto__")?.value).toBe(
    "p",
  );
});
