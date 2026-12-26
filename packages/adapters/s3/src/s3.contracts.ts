import { Porter, source } from "@priemskiyyy/porter";
import type { HttpTransport } from "@priemskiyyy/porter";

import { s3 } from "src/s3";

declare const transport: HttpTransport<"bytes" | "blob">;
declare const sign: Parameters<typeof s3>[0]["sign"];

const base = s3({ transport, modes: ["create"], sign });

const withStat = {
  ...base,
  operations: { ...base.operations, stat: async () => null },
};

const porter = new Porter({ storages: { uploads: base, files: withStat } });
const upload = porter.storage("uploads").file("a.bin");
const bytes = source.bytes(new Uint8Array());

porter.storage("files").file("a.bin").stat();
upload.write(bytes, { mode: "create" });

// @ts-expect-error A storage with only a write has no stat.
upload.stat();

// @ts-expect-error The backend enforces create only.
upload.write(bytes, { mode: "upsert" });

// @ts-expect-error The transport sends no URIs.
upload.write(source.uri("file:///a.bin"), { mode: "create" });
