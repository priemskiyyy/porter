import ReactNativeBlobUtil from "react-native-blob-util";
import { expectTypeOf } from "vitest";

import { blobUtilFileSystem } from "src/blobUtilFileSystem";
import { blobUtilTransport } from "src/blobUtilTransport";
import type { BlobUtilLike } from "src/types/BlobUtilLike";

expectTypeOf(ReactNativeBlobUtil).toExtend<BlobUtilLike>();
expectTypeOf(
  blobUtilFileSystem({ sdk: ReactNativeBlobUtil }).native,
).toEqualTypeOf<typeof ReactNativeBlobUtil>();
expectTypeOf(
  blobUtilTransport({ sdk: ReactNativeBlobUtil }).sources,
).toEqualTypeOf<["uri", ...Array<"uri">]>();

// @ts-expect-error The storage needs the whole module, not its file system.
blobUtilFileSystem({ sdk: ReactNativeBlobUtil.fs });
