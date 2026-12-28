import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  HttpTransport,
  Source,
  SourceKind,
  WriteMode,
  WriteSession,
} from "@priemskiyyy/porter";
import type { S3CompletedPart } from "src/types/S3CompletedPart";
import type { S3MultipartOptions } from "src/types/S3MultipartOptions";
import type { S3UploadIntent } from "src/types/S3UploadIntent";
import {
  ACCEPTED_STATUSES,
  MAXIMUM_PARTS,
  RESPONSE_MAXIMUM,
} from "src/utils/constants/s3";
import { getResponseError } from "src/utils/getResponseError";
import { throwIfCancelled } from "src/utils/throwIfCancelled";

type MultipartSessionOptions<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = {
  transport: HttpTransport<TSource>;
  multipart: S3MultipartOptions<TMode>;
  intent: S3UploadIntent<TMode>;
  source: Source<TSource>;
  size: number;
  partSize: number;
};

// One upload across every attempt: a retry resumes after the last part S3
// acknowledged, under the same UploadId, and never sends that part again.
export const createMultipartSession = <
  TSource extends SourceKind,
  TMode extends WriteMode,
>({
  transport,
  multipart,
  intent,
  source,
  size,
  partSize: requested,
}: MultipartSessionOptions<TSource, TMode>): WriteSession => {
  const partSize = Math.max(requested, Math.ceil(size / MAXIMUM_PARTS));
  const count = Math.max(1, Math.ceil(size / partSize));
  const parts: S3CompletedPart[] = [];
  let uploadId: string | null = null;
  let completed = false;

  const sendPart = async (
    upload: string,
    index: number,
    { signal, clock, progress }: AttemptContext,
  ): Promise<S3CompletedPart> => {
    const partNumber = index + 1;
    const offset = index * partSize;
    const length = Math.min(partSize, size - offset);

    const plan = await multipart.signPart(
      { intent, uploadId: upload, partNumber, size: length },
      { signal },
    );

    const answer = await transport.send(plan.request, {
      source,
      range: { offset, length },
      // The object's type was set when the upload was created; a part has none.
      contentType: null,
      signal,
      clock,
      progress: (transferred) => {
        progress(offset + Math.min(transferred, length), size);
      },
      response: { maximum: RESPONSE_MAXIMUM },
    });

    if (!ACCEPTED_STATUSES.includes(answer.status)) {
      throw getResponseError(answer, clock);
    }

    const etag = answer.headers["etag"];

    if (etag === undefined) {
      throw new PorterError({
        code: "PROVIDER",
        message:
          "S3 answered a part without an ETag header: the bucket's CORS rules must expose ETag.",
      });
    }

    progress(offset + length, size);

    return Object.freeze({ partNumber, etag });
  };

  const run = async (context: AttemptContext): Promise<AdapterCommit> => {
    const { signal, stage, effect } = context;

    const upload =
      uploadId ?? (await multipart.create(intent, { signal })).uploadId;

    uploadId = upload;
    stage("transferring");

    for (let index = parts.length; index < count; index += 1) {
      throwIfCancelled(signal);
      parts.push(await sendPart(upload, index, context));
    }

    // The object does not exist before CompleteMultipartUpload, so until
    // now nothing could have changed the key.
    stage("finalizing");
    effect("unknown");
    // Asked last: whoever heard of the stage may have cancelled, and your backend need not look at the signal.
    throwIfCancelled(signal);

    const metadata = await multipart.complete(
      { intent, uploadId: upload, parts: [...parts] },
      { signal },
    );

    completed = true;

    // Your backend completed the upload itself, so its answer is also its confirmation.
    return { metadata, confirm: async () => metadata };
  };

  // Frees the parts S3 keeps for an upload that never completed. Aborting a
  // completed upload cannot remove its object, so an unknown end is safe too.
  const dispose = () => {
    if (uploadId === null || completed) {
      return;
    }

    return multipart.abort({ intent, uploadId });
  };

  return { run, dispose };
};
