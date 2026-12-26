import fc from "fast-check";
import { expect, test } from "vitest";

import { decodeUtf8WithoutTextDecoder } from "src/utils/internal/text/decodeUtf8WithoutTextDecoder";

test("decoding without TextDecoder answers exactly what TextDecoder answers, for any bytes", () => {
  const decoder = new TextDecoder();

  fc.assert(
    fc.property(fc.uint8Array({ maxLength: 64 }), (bytes) => {
      expect(decodeUtf8WithoutTextDecoder(bytes)).toBe(decoder.decode(bytes));
    }),
    { seed: 20_260_929, numRuns: 2_000 },
  );
});

test("decoding without TextDecoder matches it on valid text of every width", () => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  fc.assert(
    fc.property(fc.string({ unit: "grapheme", maxLength: 32 }), (text) => {
      const bytes = encoder.encode(text);

      expect(decodeUtf8WithoutTextDecoder(bytes)).toBe(decoder.decode(bytes));
    }),
    { seed: 20_260_929, numRuns: 500 },
  );
});

test("a long text decodes in chunks without exceeding argument limits", () => {
  const bytes = new TextEncoder().encode("é".repeat(100_000));

  expect(decodeUtf8WithoutTextDecoder(bytes)).toBe("é".repeat(100_000));
});
