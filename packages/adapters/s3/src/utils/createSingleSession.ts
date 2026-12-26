import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  FileMetadata,
  HttpResponse,
  Source,
  SourceKind,
  WriteMode,
  WriteSession,
} from "@priemskiyyy/porter";

import type { S3Options } from "src/types/S3Options";
import type { S3UploadIntent } from "src/types/S3UploadIntent";
import { ACCEPTED_STATUSES, RESPONSE_MAXIMUM } from "src/utils/constants/s3";
import { getResponseError } from "src/utils/getResponseError";
import { isRefusal } from "src/utils/isRefusal";

type SingleSessionOptions<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = Pick<S3Options<TSource, TMode>, "transport" | "sign" | "complete"> & {
  intent: S3UploadIntent<TMode>;
  source: Source<TSource>;
};

// One presigned PUT or POST form per attempt, then the optional confirmation.
export const createSingleSession = <
  TSource extends SourceKind,
  TMode extends WriteMode,
>({
  transport,
  sign,
  complete,
  intent,
  source,
}: SingleSessionOptions<TSource, TMode>): WriteSession => {
  const run = async ({
    signal,
    clock,
    stage,
    progress,
    effect,
  }: AttemptContext): Promise<AdapterCommit> => {
    const plan = await sign(intent, { signal });

    stage("transferring");
    effect("unknown");

    let answer: HttpResponse;

    try {
      answer = await transport.send(plan.request, {
        source,
        range: null,
        contentType: intent.contentType,
        signal,
        clock,
        progress,
        response: { maximum: RESPONSE_MAXIMUM },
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

    if (!ACCEPTED_STATUSES.includes(answer.status)) {
      // A refusal stored nothing; a server error or an unexpected answer does not say whether the object was kept.
      if (isRefusal(answer.status)) {
        effect("none");
      }

      throw getResponseError(answer, clock);
    }

    const committed: FileMetadata = {
      size: intent.size,
      contentType: intent.contentType,
      modified: null,
      custom: intent.custom,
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
