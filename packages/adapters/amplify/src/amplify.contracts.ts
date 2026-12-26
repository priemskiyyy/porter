import { Porter, source } from "@priemskiyyy/porter";
import type * as AmplifyStorage from "aws-amplify/storage";
import { expectTypeOf } from "vitest";

import { amplify } from "src/amplify";
import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";

type Functions = {
  uploadData: typeof AmplifyStorage.uploadData;
  getProperties: typeof AmplifyStorage.getProperties;
  downloadData: typeof AmplifyStorage.downloadData;
  getUrl: typeof AmplifyStorage.getUrl;
};

declare const sdk: Functions;
declare const whole: typeof AmplifyStorage;

expectTypeOf<Functions>().toExtend<AmplifyStorageLike>();
expectTypeOf(whole).toExtend<AmplifyStorageLike>();

const photos = amplify({ sdk });

expectTypeOf(photos.native).toEqualTypeOf<Functions>();
expectTypeOf(amplify({ sdk: whole }).native).toEqualTypeOf<
  typeof AmplifyStorage
>();

amplify({
  sdk,
  bucket: { bucketName: "photos-1a2b3c", region: "eu-central-1" },
  prefix: ({ identityId }) => `private/${identityId}/`,
  access: { expiresIn: 600 },
});

const file = new Porter({ storages: { photos } })
  .storage("photos")
  .file("cat.jpg");

const bytes = source.bytes(new Uint8Array());

file.write(bytes, { mode: "create" });
file.write(source.blob(new Blob()), { mode: "upsert" });
file.stat();
file.bytes({ size: { maximum: 1_024 } });
file.access();

// @ts-expect-error Amplify's remove can delete a whole folder, so none is offered.
file.remove();

// @ts-expect-error uploadData cannot stream a file URI.
file.write(source.uri("file:///cat.jpg"), { mode: "create" });

// @ts-expect-error Upload alone is not the functions the storage calls.
amplify({ sdk: { uploadData: sdk.uploadData } });

// @ts-expect-error A path is a string or a function of the identity, not a number.
amplify({ sdk, prefix: 1 });
