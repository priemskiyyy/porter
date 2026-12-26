import { Porter, source } from "@priemskiyyy/porter";
import type * as tusClient from "tus-js-client";
import { expectTypeOf } from "vitest";

import { tus } from "src/tus";
import type { TusLike } from "src/types/TusLike";

declare const sdk: typeof tusClient;

const endpoint = "https://tus.example/files/";
const videos = tus({ sdk, endpoint, modes: ["create"] });

expectTypeOf(sdk).toExtend<TusLike>();
expectTypeOf<Pick<typeof tusClient, "Upload">>().toExtend<TusLike>();
expectTypeOf(videos.native).toEqualTypeOf<typeof tusClient>();
expectTypeOf(videos.operations.write.sources).toEqualTypeOf<
  ["blob" | "bytes" | "uri", ...Array<"blob" | "bytes" | "uri">]
>();

const porter = new Porter({ storages: { videos } });
const file = porter.storage("videos").file("intro.mp4");
const bytes = source.bytes(new Uint8Array());

file.write(source.uri("file:///intro.mp4"), { mode: "create" });

// @ts-expect-error The server was declared to enforce create only.
file.write(bytes, { mode: "upsert" });

// @ts-expect-error tus has no stat.
file.stat();

// @ts-expect-error The storage needs the module, not its Upload class.
tus({ sdk: sdk.Upload, endpoint, modes: ["upsert"] });

class PathUpload {
  url: string | null = null;
  path: string;

  constructor(path: string) {
    this.path = path;
  }

  start() {}

  abort() {}
}

// @ts-expect-error An Upload must take a file object, not a path.
tus({ sdk: { Upload: PathUpload }, endpoint, modes: ["upsert"] });
