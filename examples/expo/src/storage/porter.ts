import { Porter } from "@priemskiyyy/porter";
import { expoFileSystem, expoTransport } from "@priemskiyyy/porter-expo";
import { http } from "@priemskiyyy/porter-http";
import * as FileSystem from "expo-file-system";

import { DRAFTS_DIRECTORY } from "src/utils/constants/drafts";
import {
  FILE_METADATA_SCHEMA,
  UPLOAD_PLAN_SCHEMA,
} from "src/utils/constants/schemas";
import { requestParcel } from "src/utils/requestParcel";

/** Parcel on a phone: drafts in the app's own documents, and the studio's inbox behind Parcel's server. */
export const porter = new Porter({
  storages: {
    drafts: expoFileSystem({ sdk: FileSystem, directory: DRAFTS_DIRECTORY }),
    inbox: http({
      transport: expoTransport({ sdk: FileSystem }),
      modes: ["create", "upsert"],
      prepare: (intent, { signal }) =>
        requestParcel(
          "/uploads/sign",
          { body: intent, signal },
          UPLOAD_PLAN_SCHEMA,
        ),
      complete: ({ intent, response }, { signal }) =>
        requestParcel(
          "/uploads/confirm",
          {
            body: { key: intent.key, etag: response.headers["etag"] ?? null },
            signal,
          },
          FILE_METADATA_SCHEMA,
        ),
    }),
  },
});
