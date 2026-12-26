import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  FileMetadata,
  HttpResponse,
  SourceKind,
  WriteMode,
  WriteRequest,
} from "@priemskiyyy/porter";

import type { HttpStorage } from "src/types/HttpStorage";
import type { HttpStorageOptions } from "src/types/HttpStorageOptions";
import type { HttpUploadIntent } from "src/types/HttpUploadIntent";
import {
  DEFAULT_ACCEPTED,
  DEFAULT_RESPONSE_MAXIMUM,
} from "src/utils/constants/http";
import { getResponseError } from "src/utils/getResponseError";
import { isRefusal } from "src/utils/isRefusal";

/**
 * Uploads through your own backend: it signs one raw or multipart request per
 * attempt, the transport sends the bytes with progress, and, when you pass
 * `complete`, your backend confirms the file before the write succeeds.
 * Works with any presigned URL: S3, R2, Google Cloud Storage, Azure SAS,
 * Supabase signed uploads or your own server. Reads, stats and removals your
 * backend answers are spread into `operations` beside the write.
 *
 * @example
 * ```ts
 * const uploads = http({
 *   transport: xhrTransport(),
 *   modes: ["create"],
 *   prepare: (intent, { signal }) => api.uploads.sign(intent, { signal }),
 *   complete: (receipt, { signal }) => api.uploads.confirm(receipt, { signal }),
 * });
 * ```
 */
export const http = <TSource extends SourceKind, TMode extends WriteMode>({
  transport,
  modes,
  prepare,
  complete,
  response,
}: HttpStorageOptions<TSource, TMode>): HttpStorage<TSource, TMode> => {
  const maximum = response?.maximum ?? DEFAULT_RESPONSE_MAXIMUM;

  const createSession = ({
    key,
    mode,
    source,
    metadata,
  }: WriteRequest<TSource, TMode>) => {
    const intent: HttpUploadIntent<TMode> = Object.freeze({
      key,
      mode,
      size: source.size,
      contentType: metadata.contentType,
      custom: metadata.custom,
    });

    const run = async ({
      signal,
      clock,
      stage,
      progress,
      effect,
    }: AttemptContext): Promise<AdapterCommit> => {
      const plan = await prepare(intent, { signal });

      stage("transferring");
      effect("unknown");

      let answer: HttpResponse;

      try {
        answer = await transport.send(plan.request, {
          source,
          range: null,
          contentType: metadata.contentType,
          signal,
          clock,
          progress,
          response: { maximum },
        });
      } catch (thrown) {
        // Only NETWORK and CANCELLED say bytes may have left; any other failure means the transport never sent.
        if (
          thrown instanceof PorterError &&
          thrown.code !== "NETWORK" &&
          thrown.code !== "CANCELLED"
        ) {
          effect("none");
        }

        throw thrown;
      }

      if (!(plan.accepted ?? DEFAULT_ACCEPTED).includes(answer.status)) {
        // A server error or an answer nobody expected may have kept the file; a 4xx refusal kept nothing.
        if (isRefusal(answer.status)) {
          effect("none");
        }

        throw getResponseError(answer, clock);
      }

      const committed: FileMetadata = {
        size: source.size,
        contentType: metadata.contentType,
        modified: null,
        custom: metadata.custom,
      };

      if (complete === undefined) {
        return { metadata: committed };
      }

      return {
        metadata: committed,
        confirm: (context) => complete({ intent, response: answer }, context),
      };
    };

    return { run };
  };

  const storage: HttpStorage<TSource, TMode> = {
    name: "http",
    native: null,
    operations: {
      write: { sources: transport.sources, modes, createSession },
    },
  };

  return Object.freeze(storage);
};
