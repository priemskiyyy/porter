import { Porter, source } from "@priemskiyyy/porter";
import { expectTypeOf } from "vitest";

import { memory } from "src/memory";

const drafts = memory({ quota: { bytes: 1_024, files: 10 } });
const porter = new Porter({ storages: { drafts } });
const file = porter.storage("drafts").file("note.txt");

expectTypeOf(drafts.native).toEqualTypeOf<null>();
expectTypeOf(drafts.operations.write.sources).toEqualTypeOf<
  ["bytes" | "blob", ...Array<"bytes" | "blob">]
>();
expectTypeOf(drafts.operations.write.modes).toEqualTypeOf<
  ["create" | "upsert", ...Array<"create" | "upsert">]
>();

file.write(source.blob(new Blob(["Hello"])), { mode: "create" });
file.write(source.bytes(new Uint8Array()), { mode: "upsert" });
file.stat();
file.text({ size: { maximum: 1_024 } });
file.remove();
file.access();

// @ts-expect-error Memory holds bytes; a file URI would need a file system to read.
file.write(source.uri("file:///note.txt"), { mode: "create" });

// @ts-expect-error A quota is counted in bytes and files, never a string.
memory({ quota: { bytes: "1 KiB" } });
