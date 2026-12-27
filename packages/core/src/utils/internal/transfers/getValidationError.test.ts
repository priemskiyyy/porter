import { getValidationError } from "src/utils/internal/transfers/getValidationError";
import { source } from "src/utils/source";
import { expect, test } from "vitest";

const getCode = (contentType: string | null) =>
  getValidationError(
    {
      key: "blob.bin",
      mode: "create",
      source: source.bytes(new Uint8Array([1])),
      metadata: { contentType, custom: {} },
    },
    { maximum: null, contentTypes: ["image/*"] },
  )?.code ?? null;

test("an allow list takes the types it names, and never one that nobody knows", () => {
  expect(getCode("image/png")).toBeNull();
  expect(getCode("text/plain")).toBe("CONTENT_TYPE_REJECTED");
  expect(getCode(null)).toBe("CONTENT_TYPE_REJECTED");
});
