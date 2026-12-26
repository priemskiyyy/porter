import { formatStorageWrites } from "src/formatting/formatStorageWrites";
import { expect, test } from "vitest";

test("a storage's writes name their sources and modes, or say it writes nothing", () => {
  expect(
    formatStorageWrites({ sources: ["uri"], modes: ["create", "upsert"] }),
  ).toBe("sources uri · modes create, upsert");
  expect(formatStorageWrites(null)).toBe("no writes");
});
