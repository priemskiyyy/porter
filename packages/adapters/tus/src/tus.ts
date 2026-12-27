import { getChunkOffset } from "src/utils/getChunkOffset";
import { throwIfCancelled } from "src/utils/throwIfCancelled";
import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  WriteMode,
  WriteRequest,
} from "@priemskiyyy/porter";
import type { TusLike } from "src/types/TusLike";
import type { TusOptions } from "src/types/TusOptions";
import type { TusStorage } from "src/types/TusStorage";
import { canCompleteUpload } from "src/utils/canCompleteUpload";
import { METADATA_KEY } from "src/utils/constants/tus";
import { getDefaultMetadata } from "src/utils/getDefaultMetadata";
import { getTusError } from "src/utils/getTusError";
import { getUploadFile } from "src/utils/getUploadFile";
import { isRefusal } from "src/utils/isRefusal";

/**
 * Resumable uploads to a tus server over the tus-js-client your app already
 * has. Porter owns the retries: each one resumes the same upload from the
 * server's offset instead of sending the file again. Works with tusd,
 * Supabase's resumable endpoint or any tus 1.0 server with creation.
 *
 * @example
 * ```ts
 * import * as tusClient from "tus-js-client";
 *
 * const videos = tus({ sdk: tusClient, endpoint: "https://tus.example/files/", modes: ["upsert"] });
 * const porter = new Porter({ storages: { videos } });
 * ```
 */
export const tus = <TSdk extends TusLike, TMode extends WriteMode>({
  sdk,
  endpoint,
  modes,
  metadata = getDefaultMetadata,
  headers,
  chunkSize,
}: TusOptions<TSdk, TMode>): TusStorage<TSdk, TMode> => {
  // Blob.slice truncates a fraction, so 0.5 would send empty requests forever.
  if (
    chunkSize !== undefined &&
    !(Number.isInteger(chunkSize) && chunkSize > 0)
  ) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: "chunkSize must be a positive integer number of bytes.",
    });
  }

  const chunk = chunkSize ?? Number.POSITIVE_INFINITY;

  const createSession = (
    request: WriteRequest<"blob" | "bytes" | "uri", TMode>,
  ) => {
    // The upload this write created on the server; every retry resumes it.
    let uploadUrl: string | null = null;

    const run = ({ signal, stage, progress, effect }: AttemptContext) =>
      new Promise<AdapterCommit>((resolve, reject) => {
        let total = request.source.size;
        // The offset of this attempt's last chunk: each one starts later than the one before.
        let sentFrom = -1;

        const uploadMetadata = metadata(request);

        if (
          !Object.keys(uploadMetadata).every((key) => METADATA_KEY.test(key))
        ) {
          throw new PorterError({
            code: "UNSUPPORTED",
            message:
              "A tus metadata key must be printable ASCII without a space or a comma.",
          });
        }

        const upload = new sdk.Upload(getUploadFile(request), {
          endpoint,
          uploadUrl,
          metadata: uploadMetadata,
          headers: headers?.(request) ?? {},
          ...(chunkSize === undefined ? {} : { chunkSize }),
          retryDelays: null,
          storeFingerprintForResuming: false,
          // The SDK clears its own abort when a slow source finishes opening.
          onBeforeRequest: (tusRequest) => {
            const offset = getChunkOffset(tusRequest);

            // The SDK goes on for as long as the server answers, also when it keeps nothing.
            if (offset !== null && offset <= sentFrom) {
              const stuck = new PorterError({
                code: "UNAVAILABLE",
                message: "The tus server kept none of the chunk it was sent.",
              });

              signal.removeEventListener("abort", handleAbort);
              reject(stuck);

              throw stuck;
            }

            sentFrom = offset ?? sentFrom;

            if (canCompleteUpload(tusRequest, chunk, total)) {
              effect("unknown");
            }

            // Asked last: whoever heard of the effect may have cancelled, and the SDK cannot abort what has not left yet.
            throwIfCancelled(signal);
          },
          onUploadUrlAvailable: () => {
            uploadUrl = upload.url;
            stage("transferring");
          },
          onProgress: (bytesSent, bytesTotal) => {
            total = bytesTotal;
            progress(bytesSent, bytesTotal);
          },
          onSuccess: () => {
            signal.removeEventListener("abort", handleAbort);
            resolve({
              metadata: {
                size: total,
                contentType: request.metadata.contentType,
                modified: null,
                custom: {},
              },
            });
          },
          onError: (error) => {
            signal.removeEventListener("abort", handleAbort);

            if (isRefusal(error)) {
              effect("none");
            }

            reject(getTusError(error));
          },
        });

        // Terminating would delete the upload: cancelling is not a rollback.
        const handleAbort = () => {
          upload.abort(false);
          reject(new PorterError({ code: "CANCELLED" }));
        };

        signal.addEventListener("abort", handleAbort, { once: true });
        upload.start();
      });

    return { run };
  };

  const storage: TusStorage<TSdk, TMode> = {
    name: "tus",
    native: sdk,
    operations: {
      write: { sources: ["blob", "bytes", "uri"], modes, createSession },
    },
  };

  return Object.freeze(storage);
};
