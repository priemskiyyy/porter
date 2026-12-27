import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  ReadContext,
  WriteRequest,
} from "@priemskiyyy/porter";
import type { FirebaseAdapterOptions } from "src/types/FirebaseAdapterOptions";
import type { FirebaseAdapterStorage } from "src/types/FirebaseAdapterStorage";
import type { FirebaseStorageFunctionsLike } from "src/types/FirebaseStorageFunctionsLike";
import type { FirebaseStorageLike } from "src/types/FirebaseStorageLike";
import { getFileMetadata } from "src/utils/getFileMetadata";
import { getFirebaseError } from "src/utils/getFirebaseError";
import { getUnlessMissing } from "src/utils/getUnlessMissing";
import { isRangeNotSatisfiable } from "src/utils/isRangeNotSatisfiable";
import { waitForUpload } from "src/utils/waitForUpload";

/**
 * A storage over one Firebase Storage bucket, through the firebase/storage
 * functions and the instance your app already set up. A write is a resumable
 * upload task with progress, and it always replaces the file.
 *
 * @example
 * ```ts
 * import * as FirebaseStorage from "firebase/storage";
 *
 * const photos = firebase({ sdk: FirebaseStorage, storage: FirebaseStorage.getStorage(app) });
 * ```
 */
export const firebase = <
  TSdk extends FirebaseStorageFunctionsLike,
  TStorage extends FirebaseStorageLike,
>({
  sdk,
  storage,
}: FirebaseAdapterOptions<TSdk, TStorage>): FirebaseAdapterStorage<
  TSdk,
  TStorage
> => {
  const getReference = (key: string) => sdk.ref(storage, key);

  const run = async (
    { key, source, metadata }: WriteRequest<"blob" | "bytes", "upsert">,
    context: AttemptContext,
  ): Promise<AdapterCommit> => {
    // The SDK reads only this realm's Blob and uploads any other as the text "undefined".
    if (source.kind === "blob" && !(source.blob instanceof Blob)) {
      throw new PorterError({
        code: "UNSUPPORTED",
        message:
          "The Blob comes from another realm, which the SDK cannot read: write its bytes instead.",
      });
    }

    context.stage("transferring");

    if (context.signal.aborted) {
      throw new PorterError({ code: "CANCELLED" });
    }

    const data = source.kind === "blob" ? source.blob : source.bytes;

    try {
      const task = sdk.uploadBytesResumable(getReference(key), data, {
        contentType: metadata.contentType ?? undefined,
        customMetadata: metadata.custom,
      });

      const stored = await waitForUpload(task, source.size, context);

      return { metadata: getFileMetadata(stored) };
    } catch (thrown) {
      throw getFirebaseError(thrown);
    }
  };

  const adapter: FirebaseAdapterStorage<TSdk, TStorage> = {
    name: "firebase-storage",
    native: Object.freeze({ sdk, storage }),
    operations: {
      // Upsert only: the client SDK always overwrites, and Security Rules
      // that refuse an overwrite are invisible here.
      write: {
        sources: ["blob", "bytes"],
        modes: ["upsert"],
        createSession: (request) => ({
          run: (context) => run(request, context),
        }),
      },
      stat: async (key) => {
        const metadata = await getUnlessMissing(() =>
          sdk.getMetadata(getReference(key)),
        );

        if (metadata === null) {
          return null;
        }

        return getFileMetadata(metadata);
      },
      read: async (key: string, { size }: ReadContext) => {
        // getBytes truncates to its limit rather than failing, so one byte
        // past the maximum is asked for to tell a larger file apart.
        const buffer = await getUnlessMissing(async () => {
          try {
            return await sdk.getBytes(getReference(key), size.maximum + 1);
          } catch (thrown) {
            if (isRangeNotSatisfiable(thrown)) {
              return new ArrayBuffer(0);
            }

            throw thrown;
          }
        });

        if (buffer === null) {
          return null;
        }

        if (buffer.byteLength > size.maximum) {
          throw new PorterError({ code: "SIZE_LIMIT" });
        }

        return new Uint8Array(buffer);
      },
      remove: async (key) => {
        const removed = await getUnlessMissing(async (): Promise<"removed"> => {
          await sdk.deleteObject(getReference(key));

          return "removed";
        });

        if (removed === null) {
          return "missing";
        }

        return removed;
      },
      // A download URL lasts until its token is revoked in the console.
      access: async (key) => {
        const uri = await getUnlessMissing(() =>
          sdk.getDownloadURL(getReference(key)),
        );

        if (uri === null) {
          return null;
        }

        return { uri, expires: null };
      },
    },
  };

  return Object.freeze(adapter);
};
