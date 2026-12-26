import * as FirebaseStorage from "@react-native-firebase/storage";
import { expectTypeOf } from "vitest";

import { firebaseReactNative } from "src/firebaseReactNative";
import type { FirebaseStorageModuleLike } from "src/types/FirebaseStorageModuleLike";

type Storage = FirebaseStorage.FirebaseStorage;

const storage = FirebaseStorage.getStorage();
const adapter = firebaseReactNative({ sdk: FirebaseStorage, storage });

expectTypeOf(FirebaseStorage).toExtend<FirebaseStorageModuleLike<Storage>>();
expectTypeOf(adapter.native).toEqualTypeOf<Storage>();
expectTypeOf(adapter.operations.write.sources).toEqualTypeOf<
  ["uri" | "bytes", ...Array<"uri" | "bytes">]
>();
expectTypeOf(adapter.operations.write.modes).toEqualTypeOf<
  ["upsert", ...Array<"upsert">]
>();

firebaseReactNative({
  // @ts-expect-error The instance has no putFile; the module's functions do.
  sdk: storage,
  storage,
});

firebaseReactNative({
  sdk: FirebaseStorage,
  // @ts-expect-error A bucket URL is not the instance getStorage answers.
  storage: "gs://porter.appspot.com",
});
