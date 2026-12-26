import { expect, test } from "vitest";

import { source } from "src/utils/source";

test("bytes are copied when the source is built, so changing the view afterwards changes nothing", () => {
  const view = new Uint8Array([1, 2, 3]);
  const built = source.bytes(view, { name: "a.bin", contentType: "image/png" });

  view[0] = 9;

  expect(built.bytes).toEqual(new Uint8Array([1, 2, 3]));
  expect(built).toMatchObject({
    kind: "bytes",
    size: 3,
    hints: { name: "a.bin", contentType: "image/png" },
  });
  expect(Object.isFrozen(built)).toBe(true);
  expect(Object.isFrozen(built.hints)).toBe(true);
});

test("a File gives its size, name and type, a plain Blob only its size and type, and a hint wins over both", () => {
  const file = new File(["12345"], "photo.jpg", { type: "image/jpeg" });
  const plain = new Blob(["12345"], { type: "" });

  expect(source.blob(file)).toMatchObject({
    kind: "blob",
    size: 5,
    hints: { name: "photo.jpg", contentType: "image/jpeg" },
  });
  expect(source.blob(plain)).toMatchObject({
    size: 5,
    hints: { name: null, contentType: null },
  });
  expect(
    source.blob(file, { name: "renamed.jpg", contentType: "image/webp" }).hints,
  ).toEqual({ name: "renamed.jpg", contentType: "image/webp" });
});

test("a file URI is a locator that opens nothing, with the size and hints it was given", () => {
  const built = source.uri("file:///photos/cat.jpg", {
    size: 1_024,
    name: "cat.jpg",
    contentType: "image/jpeg",
  });

  expect(built).toMatchObject({
    kind: "uri",
    uri: "file:///photos/cat.jpg",
    size: 1_024,
    hints: { name: "cat.jpg", contentType: "image/jpeg" },
  });
  expect(source.uri("content://media/1")).toMatchObject({
    size: null,
    hints: { name: null, contentType: null },
  });
});

test("a size hint that is no whole number of bytes is dropped, so a limit is held by what is reported instead", () => {
  for (const size of [
    Number.NaN,
    -1,
    0.5,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 2,
  ]) {
    expect(source.uri("file:///a", { size }).size, `${size}`).toBeNull();
  }

  expect(source.uri("file:///a", { size: 0 }).size).toBe(0);
});
