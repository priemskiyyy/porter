import { Porter, source } from "@priemskiyyy/porter";

import { createFakeTransport } from "src/fakeTransport.fixture";
import { http } from "src/http";

declare const prepare: Parameters<typeof http>[0]["prepare"];

const base = http({
  transport: createFakeTransport().transport,
  modes: ["create"],
  prepare,
});

const withStat = {
  ...base,
  operations: { ...base.operations, stat: async () => null },
};

const porter = new Porter({ storages: { uploads: base, files: withStat } });
const upload = porter.storage("uploads").file("a.txt");
const bytes = source.bytes(new Uint8Array());

porter.storage("files").file("a.txt").stat();

// @ts-expect-error A storage with only a write has no stat.
upload.stat();

// @ts-expect-error The backend enforces create only.
upload.write(bytes, { mode: "upsert" });

// @ts-expect-error The XHR transport sends no URIs.
upload.write(source.uri("file:///a.txt"), { mode: "create" });

// @ts-expect-error A backend that enforces no mode cannot be written to.
http({ transport: createFakeTransport().transport, modes: [], prepare });
