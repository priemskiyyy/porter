import { PorterError } from "@priemskiyyy/porter";
import type {
  HttpContext,
  HttpRequest,
  HttpResponse,
  HttpTransport,
} from "@priemskiyyy/porter";
import type {
  BlobUtilFormPartLike,
  BlobUtilLike,
} from "src/types/BlobUtilLike";
import type { BlobUtilTransportOptions } from "src/types/BlobUtilTransportOptions";
import { HTTP_URL, PLAIN_PATH } from "src/utils/constants/blobUtil";
import { discard } from "src/utils/discard";
import { getBlobUtilError } from "src/utils/getBlobUtilError";
import { getSourcePath } from "src/utils/getSourcePath";
import { getSourceSize } from "src/utils/getSourceSize";
import { getStagingPath } from "src/utils/getStagingPath";
import { isFormPartName } from "src/utils/isFormPartName";
import { refuseUnreadable } from "src/utils/refuseUnreadable";

const hasHeader = (headers: Record<string, string>, name: string) =>
  Object.keys(headers).some((header) => header.toLowerCase() === name);

// A raw body is sent with its effective type unless the plan signed one; a
// form part carries it as its own type.
const getHeaders = (request: HttpRequest, contentType: string | null) => {
  if (
    request.kind === "form" ||
    contentType === null ||
    hasHeader(request.headers, "content-type")
  ) {
    return request.headers;
  }

  return { ...request.headers, "Content-Type": contentType };
};

// A wrapped path tells the SDK to read the body from that file natively.
const getBody = (
  sdk: BlobUtilLike,
  request: HttpRequest,
  path: string,
  contentType: string | null,
): string | BlobUtilFormPartLike[] => {
  if (request.kind === "raw") {
    return sdk.wrap(path);
  }

  const file = {
    name: request.file.field,
    filename: request.file.name,
    data: sdk.wrap(path),
  };

  return [
    ...Object.entries(request.fields).map(([name, data]) => ({ name, data })),
    contentType === null ? file : { ...file, type: contentType },
  ];
};

const getLowercaseHeaders = (headers: Record<string, string>) =>
  Object.freeze(
    Object.fromEntries(
      Object.entries(headers).map(([name, value]) => [
        name.toLowerCase(),
        value,
      ]),
    ),
  );

// Copies the whole file, or one range of it, to `staged`. The stat that follows
// catches what the SDK answers as done: an iOS asset it cannot resolve copies
// to no file, and a slice stops at the end of a file shorter than its range.
const stage = async (
  sdk: BlobUtilLike,
  path: string,
  staged: string,
  range: HttpContext<"uri">["range"],
) => {
  try {
    if (range === null) {
      await sdk.fs.cp(path, staged);
    } else {
      await sdk.fs.slice(
        path,
        staged,
        range.offset,
        range.offset + range.length,
      );
    }

    const { size } = await sdk.fs.stat(staged);

    if (range !== null && size !== range.length) {
      throw new PorterError({ code: "SOURCE_UNREADABLE" });
    }

    return size;
  } catch (error) {
    // A path that was checked to hold a file fails to copy for the store's reasons, such as a full disk.
    throw getBlobUtilError(
      error,
      range === null && path.startsWith("/") ? "PROVIDER" : "SOURCE_UNREADABLE",
    );
  }
};

// On iOS the SDK may answer before its own event with the headers came, and
// then knows only the status. The server has answered all the same.
const getAnswerInfo = ({
  status,
  headers,
}: {
  status: number;
  headers?: Record<string, string>;
}) => {
  if (typeof status !== "number") {
    throw new PorterError({ code: "NETWORK" });
  }

  return { status, headers: headers ?? {} };
};

const sendFile = async (
  sdk: BlobUtilLike,
  request: HttpRequest,
  { path, size }: { path: string; size: number | null },
  { contentType, signal, progress, response }: HttpContext<"uri">,
): Promise<HttpResponse> => {
  if (signal.aborted) {
    throw new PorterError({ code: "CANCELLED" });
  }

  const task = sdk.fetch(
    request.method,
    request.url,
    getHeaders(request, contentType),
    getBody(sdk, request, path, contentType),
  );

  const handleAbort = () => {
    task.cancel();
  };

  task.uploadProgress((sent, total) => {
    // A form's native samples count its framing, so the file part is the total where its size is known.
    if (request.kind === "form" && size !== null) {
      progress(Math.min(sent, size), size);

      return;
    }

    progress(sent, total);
  });
  signal.addEventListener("abort", handleAbort, { once: true });

  try {
    const answer = await task;
    const { status, headers } = getAnswerInfo(answer.info());
    const body = await answer.text();

    return Object.freeze({
      status,
      headers: getLowercaseHeaders(headers),
      body: body.slice(0, response.maximum),
    });
  } catch (error) {
    throw new PorterError({
      code: signal.aborted ? "CANCELLED" : "NETWORK",
      cause: error instanceof Error ? error : undefined,
    });
  } finally {
    signal.removeEventListener("abort", handleAbort);
  }
};

/**
 * Uploads through react-native-blob-util's native requests, which read a file
 * URI from disk with progress and never load it into JavaScript memory. Use it
 * for the `http` and `s3` adapters in a bare React Native app; bytes and Blobs
 * go through `xhrTransport` instead.
 *
 * @example
 * ```ts
 * import ReactNativeBlobUtil from "react-native-blob-util";
 *
 * const uploads = http({ transport: blobUtilTransport({ sdk: ReactNativeBlobUtil }), modes: ["create"], prepare });
 * ```
 */
export const blobUtilTransport = ({
  sdk,
}: BlobUtilTransportOptions): HttpTransport<"uri"> =>
  Object.freeze({
    sources: ["uri"],
    send: async (
      request: HttpRequest,
      context: HttpContext<"uri">,
    ): Promise<HttpResponse> => {
      const { source, range, signal, clock } = context;

      if (signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      // The plan comes from the backend; iOS writes these names into a part header as they are.
      if (
        request.kind === "form" &&
        ![
          request.file.field,
          request.file.name,
          ...Object.keys(request.fields),
        ].every(isFormPartName)
      ) {
        throw new PorterError({
          code: "PROVIDER",
          message: "The plan signed a form name a part header cannot carry.",
        });
      }

      // The SDK reads a file URL from disk instead of sending to it.
      if (!HTTP_URL.test(request.url)) {
        throw new PorterError({
          code: "UNSUPPORTED",
          message: "The plan's URL is not an http or https URL.",
        });
      }

      const path = await getSourcePath(sdk, source.uri);
      const staged = getStagingPath(sdk, () => clock.random());

      // A form part reads its path as it is; a raw body's path is re-parsed as a URL on iOS.
      if (
        range === null &&
        (request.kind === "form" || PLAIN_PATH.test(path))
      ) {
        const size = await getSourceSize(sdk, path, source);

        // An empty file is sent as it is.
        if (size !== 0) {
          await refuseUnreadable(sdk, path, staged);
        }

        return sendFile(sdk, request, { path, size }, context);
      }

      // A request sends a whole file, so a range, and a path the SDK could read wrongly, go from a copy in the cache folder.

      try {
        const size = await stage(sdk, path, staged, range);

        return await sendFile(sdk, request, { path: staged, size }, context);
      } finally {
        await discard(sdk, staged);
      }
    },
  });
