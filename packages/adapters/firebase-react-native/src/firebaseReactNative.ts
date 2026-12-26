import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  WriteRequest,
} from "@priemskiyyy/porter";

import type { FirebaseReactNativeOptions } from "src/types/FirebaseReactNativeOptions";
import type { FirebaseReactNativeStorage } from "src/types/FirebaseReactNativeStorage";
import { callOrMissing } from "src/utils/callOrMissing";
import { REFUSAL_CODES } from "src/utils/constants/errors";
import { getFileMetadata } from "src/utils/getFileMetadata";
import { getFirebaseError } from "src/utils/getFirebaseError";
import { getPutFilePath } from "src/utils/getPutFilePath";
import { runTask } from "src/utils/runTask";

/**
 * A storage over one Firebase Storage bucket through React Native Firebase.
 * A file URI is uploaded by the SDK's native `putFile`, streamed from disk
 * and never loaded into JavaScript memory; bytes go through
 * `uploadBytesResumable`.
 *
 * @example
 * ```ts
 * import * as FirebaseStorage from "@react-native-firebase/storage";
 *
 * const porter = new Porter({
 *   storages: {
 *     photos: firebaseReactNative({ sdk: FirebaseStorage, storage: FirebaseStorage.getStorage() }),
 *   },
 * });
 * ```
 */
export const firebaseReactNative = <TStorage extends object>({
  sdk,
  storage,
}: FirebaseReactNativeOptions<TStorage>): FirebaseReactNativeStorage<TStorage> => {
  // The SDK reads a key that decodes to a URL as one and may address another bucket, so a reference that is not the key is refused.
  const getReference = (key: string) => {
    const reference = sdk.ref(storage, key);

    if (reference.fullPath !== key) {
      throw new PorterError({
        code: "UNSUPPORTED",
        message: "The SDK would read this key as a URL, not as an object path.",
      });
    }

    return reference;
  };

  // Creating a task sends nothing: it starts on its first `on` or `then`.
  const createTask = ({
    key,
    source,
    metadata: { contentType, custom },
  }: WriteRequest<"uri" | "bytes">) => {
    const reference = getReference(key);

    const metadata =
      contentType === null
        ? { customMetadata: custom }
        : { contentType, customMetadata: custom };

    if (source.kind === "uri") {
      // putFile removes the file:// scheme and decodes the path itself.
      return sdk.putFile(reference, getPutFilePath(source.uri), metadata);
    }

    return sdk.uploadBytesResumable(reference, source.bytes, metadata);
  };

  const run = async (
    request: WriteRequest<"uri" | "bytes">,
    { signal, clock, stage, progress, effect }: AttemptContext,
  ): Promise<AdapterCommit> => {
    stage("transferring");

    if (signal.aborted) {
      throw new PorterError({ code: "CANCELLED" });
    }

    try {
      const task = createTask(request);

      effect("unknown");

      const { metadata } = await runTask(task, { signal, clock, progress });

      return { metadata: getFileMetadata(metadata) };
    } catch (thrown) {
      const error = getFirebaseError(thrown);

      if (REFUSAL_CODES.includes(error.code)) {
        effect("none");
      }

      throw error;
    }
  };

  const adapter: FirebaseReactNativeStorage<TStorage> = {
    name: "firebase-react-native",
    native: storage,
    operations: {
      write: {
        sources: ["uri", "bytes"],
        modes: ["upsert"],
        createSession: (request) => ({
          run: (context) => run(request, context),
        }),
      },
      stat: (key) =>
        callOrMissing(
          async () => getFileMetadata(await sdk.getMetadata(getReference(key))),
          null,
        ),
      remove: (key) =>
        callOrMissing<"removed", "missing">(async () => {
          await sdk.deleteObject(getReference(key));

          return "removed";
        }, "missing"),
      access: (key) =>
        callOrMissing(
          async () => ({
            uri: await sdk.getDownloadURL(getReference(key)),
            expires: null,
          }),
          null,
        ),
    },
  };

  return Object.freeze(adapter);
};
