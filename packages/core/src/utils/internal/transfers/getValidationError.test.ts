import { getValidationError } from "src/utils/internal/transfers/getValidationError";
import { source } from "src/utils/source";
import { expect, test } from "vitest";

const getError = (contentType: string | null, allowed: string) =>
  getValidationError(
    {
      key: "blob.bin",
      mode: "create",
      source: source.bytes(new Uint8Array([1])),
      metadata: { contentType, custom: {} },
    },
    { maximum: null, contentTypes: [allowed] },
  );

const getCode = (contentType: string | null) =>
  getError(contentType, "image/*")?.code ?? null;

test("an allow list takes the types it names, and never one that nobody knows", () => {
  expect(getCode("image/png")).toBeNull();
  expect(getCode("text/plain")).toBe("CONTENT_TYPE_REJECTED");
  expect(getCode(null)).toBe("CONTENT_TYPE_REJECTED");
});

test("a type that is empty is one that nobody knows, also where every type is allowed", () => {
  for (const contentType of [null, "", " "]) {
    expect(getError(contentType, "*/*")).toMatchObject({
      code: "CONTENT_TYPE_REJECTED",
      message: "An unknown content type is not one of */*.",
    });
  }

  expect(getError("application/pdf", "*/*")).toBeNull();
});
