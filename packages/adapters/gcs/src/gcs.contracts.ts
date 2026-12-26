import { Porter, source } from "@priemskiyyy/porter";
import type { HttpTransport } from "@priemskiyyy/porter";

import { gcs } from "src/gcs";

declare const transport: HttpTransport<"bytes" | "blob">;
declare const open: Parameters<typeof gcs>[0]["open"];
declare const startUpload: (
  key: string,
  size: number,
  signal: AbortSignal,
) => Promise<{ url: string }>;

const base = gcs({ transport, modes: ["create"], open, chunkSize: 262_144 });

const withStat = {
  ...base,
  operations: { ...base.operations, stat: async () => null },
};

const porter = new Porter({ storages: { videos: base, files: withStat } });
const upload = porter.storage("videos").file("intro.mp4");
const bytes = source.bytes(new Uint8Array());

porter.storage("files").file("intro.mp4").stat();
upload.write(bytes, { mode: "create" });

gcs({
  transport,
  modes: ["upsert"],
  open: (intent, { signal }) => startUpload(intent.key, intent.size, signal),
  complete: async ({ intent, response }) => ({
    size: intent.size,
    contentType: response.headers["content-type"] ?? null,
    modified: null,
    custom: intent.custom,
  }),
});

// @ts-expect-error A storage with only a write has no stat.
upload.stat();

// @ts-expect-error The backend enforces create only.
upload.write(bytes, { mode: "upsert" });

// @ts-expect-error The transport sends no URIs.
upload.write(source.uri("file:///intro.mp4", { size: 3 }), { mode: "create" });

gcs({
  // @ts-expect-error A transport says which source kinds it sends.
  transport: { send: transport.send },
  modes: ["upsert"],
  open,
});

gcs({
  transport,
  modes: ["upsert"],
  // @ts-expect-error open answers the session URI as `url`.
  open: async () => ({ uri: "https://storage.googleapis.com/upload" }),
});

gcs({
  transport,
  modes: ["upsert"],
  // @ts-expect-error open answers an object, not the bare URI.
  open: async () => "https://storage.googleapis.com/upload",
});

gcs({
  transport,
  modes: ["upsert"],
  open,
  // @ts-expect-error chunkSize is a number of bytes.
  chunkSize: "8 MiB",
});
