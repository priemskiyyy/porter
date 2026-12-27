import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  WriteRequest,
} from "@priemskiyyy/porter";
import type { AmplifyBucket } from "src/types/AmplifyBucket";
import type { AmplifyOptions } from "src/types/AmplifyOptions";
import type { AmplifyStorage } from "src/types/AmplifyStorage";
import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";
import { SINGLE_UPLOAD_MAXIMUM } from "src/utils/constants/amplify";
import { getAmplifyError } from "src/utils/getAmplifyError";
import { getDownloadBytes } from "src/utils/getDownloadBytes";
import { getExpiresIn } from "src/utils/getExpiresIn";
import { getPath } from "src/utils/getPath";
import { getPropertiesMetadata } from "src/utils/getPropertiesMetadata";
import { getUnlessMissing } from "src/utils/getUnlessMissing";
import { isHeaderMetadata } from "src/utils/isHeaderMetadata";
import { isRefusal } from "src/utils/isRefusal";
import { mayFollowCompletion } from "src/utils/mayFollowCompletion";
import { waitForTask } from "src/utils/waitForTask";

/**
 * A storage over one Amplify Storage bucket, through the aws-amplify/storage
 * functions your app already configured and signed in with. S3 itself
 * refuses an existing object in `create` mode, and uploads report progress.
 *
 * @example
 * ```ts
 * import * as AmplifyStorage from "aws-amplify/storage";
 *
 * const photos = amplify({ sdk: AmplifyStorage, prefix: ({ identityId }) => `private/${identityId}/` });
 * ```
 */
export const amplify = <TSdk extends AmplifyStorageLike>({
  sdk,
  bucket,
  prefix = "",
  access,
}: AmplifyOptions<TSdk>): AmplifyStorage<TSdk> => {
  // Amplify refuses a path that starts with a slash.
  if (typeof prefix === "string" && prefix.startsWith("/")) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: "prefix must not start with a slash.",
    });
  }

  const expiresIn = getExpiresIn(access?.expiresIn);

  const location: { bucket?: AmplifyBucket } =
    bucket === undefined ? {} : { bucket };

  const run = async (
    { key, mode, source, metadata }: WriteRequest<"blob" | "bytes">,
    porterWrite: string,
    { signal, stage, progress, effect }: AttemptContext,
  ): Promise<AdapterCommit> => {
    const multipart = source.size > SINGLE_UPLOAD_MAXIMUM;
    let started = false;
    let sent = false;

    const type: { contentType?: string } =
      metadata.contentType === null
        ? {}
        : { contentType: metadata.contentType };

    const handleProgress = ({
      transferredBytes,
    }: {
      transferredBytes: number;
    }) => {
      progress(transferredBytes, source.size);

      if (!multipart || sent) {
        return;
      }

      // The last part's last byte is reported before the SDK sends
      // CompleteMultipartUpload, the one request that creates the object.
      if (transferredBytes >= source.size) {
        sent = true;
        stage("finalizing");
        effect("unknown");

        return;
      }

      // A part is under way, so the SDK's abort controller exists and a cancel stops the upload.
      if (!started) {
        started = true;
        effect("none");
      }
    };

    stage("transferring");

    if (signal.aborted) {
      throw new PorterError({ code: "CANCELLED" });
    }

    if (!isHeaderMetadata(metadata.custom)) {
      throw new PorterError({
        code: "UNSUPPORTED",
        message:
          "S3 sends custom metadata as HTTP headers: a name must be an HTTP token and a value printable US-ASCII.",
      });
    }

    // The SDK drops a cancel that comes before its first request, and then completes the upload.
    effect("unknown");

    try {
      const task = sdk.uploadData({
        path: getPath(prefix, key),
        data: source.kind === "blob" ? source.blob : source.bytes,
        options: {
          ...location,
          ...type,
          metadata: metadata.custom,
          preventOverwrite: mode === "create",
          onProgress: handleProgress,
          porterWrite,
        },
      });

      const stored = await waitForTask(task, signal);

      return {
        metadata: {
          size: source.size,
          contentType: stored.contentType ?? metadata.contentType,
          modified: null,
          custom: metadata.custom,
        },
      };
    } catch (thrown) {
      const error = getAmplifyError(thrown);

      // Parts leave no object behind, and once they are all sent an error
      // may come from CompleteMultipartUpload or the HEAD after it. The SDK's
      // fetch handler reports no progress, so there only the error can tell.
      // Where the first part was reported, the effect is `none` already.
      const isAfterParts = sent || (multipart && mayFollowCompletion(thrown));

      if (!isAfterParts && isRefusal(thrown, error)) {
        effect("none");
      }

      throw error;
    }
  };

  const storage: AmplifyStorage<TSdk> = {
    name: "amplify",
    native: sdk,
    // No remove: Amplify's remove deletes every object under `<key>/`
    // instead of the object whenever one exists there.
    operations: {
      write: {
        sources: ["blob", "bytes"],
        modes: ["create", "upsert"],
        createSession: (request) => {
          // The SDK hashes options, never bytes, into its resumable-uploads key: a random token, drawn at the first attempt since a session has no clock before, keeps each write's upload its own across its retries.
          let porterWrite: string | null = null;

          return {
            run: (context) => {
              if (porterWrite === null) {
                porterWrite = context.clock.random().toString(36).slice(2);
              }

              return run(request, porterWrite, context);
            },
          };
        },
      },
      stat: async (key) => {
        const properties = await getUnlessMissing(() =>
          sdk.getProperties({ path: getPath(prefix, key), options: location }),
        );

        if (properties === null) {
          return null;
        }

        return getPropertiesMetadata(properties);
      },
      read: async (key, { signal, size }) => {
        // One byte past the maximum is asked for, to tell a larger object apart.
        const bytes = await getUnlessMissing(() =>
          getDownloadBytes(
            sdk.downloadData({
              path: getPath(prefix, key),
              options: {
                ...location,
                bytesRange: { start: 0, end: size.maximum },
              },
            }),
            signal,
          ),
        );

        if (bytes === null) {
          return null;
        }

        if (bytes.byteLength > size.maximum) {
          throw new PorterError({ code: "SIZE_LIMIT" });
        }

        return bytes;
      },
      access: async (key) => {
        const signed = await getUnlessMissing(() =>
          sdk.getUrl({
            path: getPath(prefix, key),
            options: { ...location, expiresIn, validateObjectExistence: true },
          }),
        );

        if (signed === null) {
          return null;
        }

        return {
          uri: signed.url.href,
          expires: { at: signed.expiresAt.getTime() },
        };
      },
    },
  };

  return Object.freeze(storage);
};
