import { expectTypeOf } from "vitest";

import { opfs } from "src/opfs";
import type { StorageManagerLike } from "src/types/StorageManagerLike";

declare const root: FileSystemDirectoryHandle;

expectTypeOf(navigator.storage).toExtend<StorageManagerLike>();
expectTypeOf(
  opfs({ sdk: navigator.storage }).native,
).toEqualTypeOf<StorageManager>();
expectTypeOf(
  opfs({ sdk: navigator.storage }).operations.write.sources,
).toEqualTypeOf<["bytes" | "blob", ...Array<"bytes" | "blob">]>();

// @ts-expect-error The storage takes navigator.storage, not the folder it answers.
opfs({ sdk: root });
