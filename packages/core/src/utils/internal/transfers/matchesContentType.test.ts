import { matchesContentType } from "src/utils/internal/transfers/matchesContentType";
import { expect, test } from "vitest";

test("an exact type matches whatever its case and parameters, on either side", () => {
  expect(matchesContentType("Text/Plain; charset=UTF-8", "text/plain")).toBe(
    true,
  );
  expect(matchesContentType("text/plain", "text/plain; charset=utf-8")).toBe(
    true,
  );
  expect(matchesContentType("text/html", "text/plain")).toBe(false);
});

test("a family matches every type under it and no other", () => {
  expect(matchesContentType("image/png", "image/*")).toBe(true);
  expect(matchesContentType("imagery/png", "image/*")).toBe(false);
  expect(matchesContentType("video/mp4", "image/*")).toBe(false);
});

test("the wildcard family matches every type", () => {
  expect(matchesContentType("application/pdf", "*/*")).toBe(true);
});

test("an empty type matches nothing, neither the wildcard nor an empty entry", () => {
  for (const contentType of ["", " ", "; charset=utf-8"]) {
    expect(matchesContentType(contentType, "*/*")).toBe(false);
    expect(matchesContentType(contentType, "")).toBe(false);
  }
});
