import { PorterError } from "@priemskiyyy/porter";
import type {
  AdapterCommit,
  AttemptContext,
  DestinationEffect,
  FileMetadata,
  HttpRequest,
  HttpResponse,
  Source,
  SourceKind,
  WriteMode,
  WriteSession,
} from "@priemskiyyy/porter";
import type { GcsOptions } from "src/types/GcsOptions";
import type { GcsUploadIntent } from "src/types/GcsUploadIntent";
import {
  COMMITTED_STATUSES,
  EXPIRED_STATUSES,
  INCOMPLETE_STATUS,
  MAXIMUM_SLOW_ACKNOWLEDGEMENTS,
  RESPONSE_MAXIMUM,
} from "src/utils/constants/gcs";
import { getNextOffset } from "src/utils/getNextOffset";
import { getObjectSize } from "src/utils/getObjectSize";
import { getResponseError } from "src/utils/getResponseError";

type ResumableSessionOptions<
  TSource extends SourceKind,
  TMode extends WriteMode,
> = Pick<GcsOptions<TSource, TMode>, "transport" | "open" | "complete"> & {
  intent: GcsUploadIntent<TMode>;
  source: Source<TSource>;
  chunkSize: number;
};

// Where the upload stands: the next byte the bucket needs, or the bucket's
// answer once the object exists.
type Position =
  | { status: "incomplete"; offset: number }
  | { status: "committed"; response: HttpResponse };

// A status query has no body to report progress on.
const ignoreProgress = () => {};

// Google's own clients name an empty final request `bytes */<total>`.
const getChunkHeaders = (
  offset: number,
  length: number,
  total: number,
): Record<string, string> => {
  if (length === 0) {
    return { "Content-Range": `bytes */${total}` };
  }

  return {
    "Content-Range": `bytes ${offset}-${offset + length - 1}/${total}`,
  };
};

// One resumable upload across every attempt: a retry asks the bucket how many
// bytes it kept and sends only the rest, to the same session URI. The protocol
// is https://docs.cloud.google.com/storage/docs/performing-resumable-uploads.
export const createResumableSession = <
  TSource extends SourceKind,
  TMode extends WriteMode,
>({
  transport,
  open,
  complete,
  intent,
  source,
  chunkSize,
}: ResumableSessionOptions<TSource, TMode>): WriteSession => {
  const total = intent.size;
  let url: string | null = null;
  let reported: Exclude<DestinationEffect, "committed"> = "none";
  let slow = 0;

  const report = (
    { effect }: AttemptContext,
    next: Exclude<DestinationEffect, "committed">,
  ) => {
    if (next !== reported) {
      reported = next;
      effect(next);
    }
  };

  // Only NETWORK and CANCELLED say bytes may have left; any other failure means the transport never sent.
  const send = async (
    request: HttpRequest,
    range: { offset: number; length: number },
    progress: (transferred: number) => void,
    context: AttemptContext,
  ) => {
    try {
      return await transport.send(request, {
        source,
        range,
        contentType: null,
        signal: context.signal,
        clock: context.clock,
        progress,
        response: { maximum: RESPONSE_MAXIMUM },
      });
    } catch (thrown) {
      if (
        thrown instanceof PorterError &&
        thrown.code !== "NETWORK" &&
        thrown.code !== "CANCELLED"
      ) {
        report(context, "none");
      }

      throw thrown;
    }
  };

  // An empty PUT with `Content-Range: bytes */<total>` asks how far an
  // earlier attempt got, and is answered 308 or, once complete, 200 or 201.
  const query = async (
    target: string,
    context: AttemptContext,
  ): Promise<Position | { status: "expired" }> => {
    const { clock } = context;
    // Whether nothing sent so far can have completed the upload, so that an
    // expired session may be replaced by a new one.
    const untouched = reported === "none";

    // An empty upload already holds every byte, so asking may complete it.
    if (total === 0) {
      report(context, "unknown");
    }

    const answer = await send(
      {
        kind: "raw",
        method: "PUT",
        url: target,
        headers: { "Content-Range": `bytes */${total}` },
      },
      { offset: 0, length: 0 },
      ignoreProgress,
      context,
    );

    if (COMMITTED_STATUSES.includes(answer.status)) {
      return { status: "committed", response: answer };
    }

    if (answer.status === INCOMPLETE_STATUS) {
      const offset = getNextOffset(answer, total);

      report(context, "none");

      return { status: "incomplete", offset };
    }

    // A 4xx refusal created nothing, so the effect goes back to what it was
    // before the question. What an earlier attempt left unknown stays so.
    if (untouched && answer.status >= 400 && answer.status < 500) {
      report(context, "none");
    }

    if (EXPIRED_STATUSES.includes(answer.status) && untouched) {
      return { status: "expired" };
    }

    throw getResponseError(answer, clock);
  };

  const sendChunk = async (
    target: string,
    offset: number,
    context: AttemptContext,
  ): Promise<Position> => {
    const { clock, progress } = context;
    const length = Math.min(chunkSize, total - offset);

    // Nothing exists at the key before the upload completes, which only its
    // last byte can do.
    if (offset + length === total) {
      report(context, "unknown");
    }

    // The object's type was set when the session was opened; a chunk sends none.
    const answer = await send(
      {
        kind: "raw",
        method: "PUT",
        url: target,
        headers: getChunkHeaders(offset, length, total),
      },
      { offset, length },
      (transferred) => {
        progress(offset + Math.min(transferred, length), total);
      },
      context,
    );

    if (COMMITTED_STATUSES.includes(answer.status)) {
      return { status: "committed", response: answer };
    }

    if (answer.status === INCOMPLETE_STATUS) {
      const next = getNextOffset(answer, total);

      report(context, "none");

      // The bucket may keep fewer bytes than it was sent, but a chunk it kept
      // none of would be sent again forever.
      if (next <= offset) {
        throw new PorterError({
          code: "UNAVAILABLE",
          message: "Cloud Storage kept none of the chunk it was sent.",
        });
      }

      // A bucket that keeps a byte of each chunk would be sent the file a byte at a time.
      if (next - offset < length / 2) {
        slow += 1;
      } else {
        slow = 0;
      }

      if (slow >= MAXIMUM_SLOW_ACKNOWLEDGEMENTS) {
        slow = 0;

        throw new PorterError({
          code: "UNAVAILABLE",
          message: "Cloud Storage kept under half of each of the last chunks.",
        });
      }

      return { status: "incomplete", offset: next };
    }

    // A 4xx refusal created nothing; a server error or an unexpected answer
    // does not say whether the last chunk completed the upload.
    if (answer.status >= 400 && answer.status < 500) {
      report(context, "none");
    }

    throw getResponseError(answer, clock);
  };

  // The session an earlier attempt opened, unless it expired, else a new one.
  const locate = async (
    context: AttemptContext,
  ): Promise<{ target: string; position: Position }> => {
    const current = url;

    if (current !== null) {
      const position = await query(current, context);

      if (position.status !== "expired") {
        return { target: current, position };
      }
    }

    const opened = await open(intent, { signal: context.signal });

    url = opened.url;

    return {
      target: opened.url,
      position: { status: "incomplete", offset: 0 },
    };
  };

  const upload = async (context: AttemptContext) => {
    const start = await locate(context);
    let position = start.position;

    if (position.status === "incomplete") {
      context.stage("transferring");
    }

    while (position.status === "incomplete") {
      context.progress(position.offset, total);
      position = await sendChunk(start.target, position.offset, context);
    }

    const kept = getObjectSize(position.response);

    // An object that holds fewer bytes than were sent is no commit, though it exists.
    if (kept !== null && kept !== total) {
      report(context, "unknown");

      throw new PorterError({
        code: "PROVIDER",
        message: `Cloud Storage holds ${kept} of the ${total} bytes sent.`,
      });
    }

    return position.response;
  };

  const run = async (context: AttemptContext): Promise<AdapterCommit> => {
    const response = await upload(context);

    const committed: FileMetadata = {
      size: total,
      contentType: intent.contentType,
      modified: null,
      custom: intent.custom,
    };

    if (complete === undefined) {
      return { metadata: committed };
    }

    return {
      metadata: committed,
      confirm: (options) => complete({ intent, response }, options),
    };
  };

  return { run };
};
