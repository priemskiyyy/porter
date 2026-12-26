import type * as FirebaseStorage from "firebase/storage";
import { Porter, source } from "@priemskiyyy/porter";
import { expectTypeOf } from "vitest";

import { firebase } from "src/firebase";
import type { FirebaseStorageFunctionsLike } from "src/types/FirebaseStorageFunctionsLike";
import type { FirebaseStorageLike } from "src/types/FirebaseStorageLike";

type Functions = {
  ref: typeof FirebaseStorage.ref;
  uploadBytesResumable: typeof FirebaseStorage.uploadBytesResumable;
  getMetadata: typeof FirebaseStorage.getMetadata;
  getBytes: typeof FirebaseStorage.getBytes;
  deleteObject: typeof FirebaseStorage.deleteObject;
  getDownloadURL: typeof FirebaseStorage.getDownloadURL;
};

type Instance = ReturnType<typeof FirebaseStorage.getStorage>;

declare const sdk: Functions;
declare const whole: typeof FirebaseStorage;
declare const storage: Instance;

expectTypeOf<Functions>().toExtend<FirebaseStorageFunctionsLike>();
expectTypeOf(whole).toExtend<FirebaseStorageFunctionsLike>();
expectTypeOf<Instance>().toExtend<FirebaseStorageLike>();

const photos = firebase({ sdk, storage });

expectTypeOf(photos.native).toEqualTypeOf<{
  sdk: Functions;
  storage: Instance;
}>();
expectTypeOf(firebase({ sdk: whole, storage }).native.sdk).toEqualTypeOf<
  typeof FirebaseStorage
>();

const file = new Porter({ storages: { photos } })
  .storage("photos")
  .file("cat.jpg");

const bytes = source.bytes(new Uint8Array());

file.write(bytes, { mode: "upsert" });
file.write(source.blob(new Blob()), { mode: "upsert" });

// @ts-expect-error The client SDK always overwrites, so create is refused.
file.write(bytes, { mode: "create" });

// @ts-expect-error The web SDK uploads no file URIs.
file.write(source.uri("file:///cat.jpg"), { mode: "upsert" });

// @ts-expect-error The storage instance is not the functions.
firebase({ sdk: storage, storage });

// @ts-expect-error The functions are not the storage instance.
firebase({ sdk, storage: sdk });
