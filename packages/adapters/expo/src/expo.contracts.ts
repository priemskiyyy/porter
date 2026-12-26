import * as FileSystem from "expo-file-system";
import { expectTypeOf } from "vitest";

import { expoFileSystem } from "src/expoFileSystem";
import { expoTransport } from "src/expoTransport";
import type { ExpoFileSystemLike } from "src/types/ExpoFileSystemLike";

expectTypeOf(FileSystem).toExtend<ExpoFileSystemLike>();
expectTypeOf(expoFileSystem({ sdk: FileSystem }).native).toEqualTypeOf<
  typeof FileSystem
>();
expectTypeOf(expoTransport({ sdk: FileSystem }).sources).toEqualTypeOf<
  ["uri" | "bytes", ...Array<"uri" | "bytes">]
>();

// @ts-expect-error The storage needs the whole module, not its File class.
expoFileSystem({ sdk: FileSystem.File });
