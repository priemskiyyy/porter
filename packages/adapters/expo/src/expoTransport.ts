import { PorterError } from "@priemskiyyy/porter";
import type {
  HttpContext,
  HttpRequest,
  HttpResponse,
  HttpTransport,
} from "@priemskiyyy/porter";
import type {
  ExpoDirectoryLike,
  ExpoFileLike,
  ExpoFileSystemLike,
  ExpoUploadOptionsLike,
} from "src/types/ExpoFileSystemLike";
import type { ExpoTransportOptions } from "src/types/ExpoTransportOptions";
import { FILE_SCHEME } from "src/utils/constants/expo";
import { discard } from "src/utils/discard";
import { writeBytes } from "src/utils/writeBytes";
import { getExpoError } from "src/utils/getExpoError";
import { getStagingDirectory } from "src/utils/getStagingDirectory";
import { getStagingFile } from "src/utils/getStagingFile";
import { isFileName } from "src/utils/isFileName";
import { isFormPartName } from "src/utils/isFormPartName";

const hasHeader = (headers: Record<string, string>, name: string) =>
  Object.keys(headers).some((header) => header.toLowerCase() === name);

// A raw body is sent with its effective type unless the plan signed one; a
// form part carries it as its own type.
const getUploadOptions = (
  sdk: ExpoFileSystemLike,
  request: HttpRequest,
  contentType: string | null,
): ExpoUploadOptionsLike => {
  if (request.kind === "form") {
    return {
      httpMethod: request.method,
      uploadType: sdk.UploadType.MULTIPART,
      headers: request.headers,
      fieldName: request.file.field,
      parameters: request.fields,
      mimeType: contentType ?? undefined,
    };
  }

  if (contentType === null || hasHeader(request.headers, "content-type")) {
    return {
      httpMethod: request.method,
      uploadType: sdk.UploadType.BINARY_CONTENT,
      headers: request.headers,
    };
  }

  return {
    httpMethod: request.method,
    uploadType: sdk.UploadType.BINARY_CONTENT,
    headers: { ...request.headers, "Content-Type": contentType },
  };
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

type Body = {
  file: ExpoFileLike;
  staged: ExpoFileLike | ExpoDirectoryLike | null;
};

// The SDK throws a plain Error for a URI it cannot make a file of, such as an iOS photo library one.
const getSourceFile = (sdk: ExpoFileSystemLike, uri: string) => {
  try {
    return new sdk.File(uri);
  } catch (error) {
    throw getExpoError(error, "SOURCE_UNREADABLE");
  }
};

const getStagedBytes = (
  sdk: ExpoFileSystemLike,
  { source, range }: HttpContext<"uri" | "bytes">,
) => {
  if (source.kind === "bytes") {
    if (range === null) {
      return source.bytes;
    }

    return source.bytes.subarray(range.offset, range.offset + range.length);
  }

  const file = getSourceFile(sdk, source.uri);

  try {
    const handle = file.open(sdk.FileMode.ReadOnly);

    try {
      const length = range === null ? file.size : range.length;

      handle.offset = range === null ? 0 : range.offset;

      const bytes = handle.readBytes(length);

      // The SDK answers a short read like a whole one when the file is shorter than its size said.
      if (bytes.length !== length) {
        throw new PorterError({ code: "SOURCE_UNREADABLE" });
      }

      return bytes;
    } finally {
      handle.close();
    }
  } catch (error) {
    throw getExpoError(error, "SOURCE_UNREADABLE");
  }
};

// Writes the bytes to send into `file`; a failure, such as a full disk, removes what it staged.
const stageBytes = (
  sdk: ExpoFileSystemLike,
  context: HttpContext<"uri" | "bytes">,
  file: ExpoFileLike,
  staged: ExpoFileLike | ExpoDirectoryLike,
) => {
  try {
    writeBytes(file, getStagedBytes(sdk, context));
  } catch (error) {
    discard(staged);

    throw getExpoError(error, "PROVIDER");
  }
};

// The SDK names a form's file part after the file it sends, so the file is
// staged under the name the plan signed: a whole file URI by a native copy.
const getFormBody = async (
  sdk: ExpoFileSystemLike,
  name: string,
  context: HttpContext<"uri" | "bytes">,
  random: () => number,
): Promise<Body> => {
  // The name comes from the backend's plan and becomes a path in the cache.
  if (!isFileName(name)) {
    throw new PorterError({
      code: "PROVIDER",
      message:
        "The plan signed a file name that is a path or that a part header cannot carry.",
    });
  }

  const { source, range } = context;
  const staged = getStagingDirectory(sdk, random);
  const file = new sdk.File(staged.uri, name);

  if (source.kind === "bytes" || range !== null) {
    stageBytes(sdk, context, file, staged);

    return { file, staged };
  }

  try {
    await new sdk.File(source.uri).copy(file);
  } catch (error) {
    discard(staged);

    throw getExpoError(error, "SOURCE_UNREADABLE");
  }

  return { file, staged };
};

// A whole file URI uploads raw as it is; bytes, or one range of a file, are
// staged in the cache folder first, since an upload task sends a file.
const getBody = async (
  sdk: ExpoFileSystemLike,
  request: HttpRequest,
  context: HttpContext<"uri" | "bytes">,
  random: () => number,
): Promise<Body> => {
  const { source, range } = context;

  if (request.kind === "form") {
    return getFormBody(sdk, request.file.name, context, random);
  }

  if (source.kind === "uri" && range === null) {
    return { file: getSourceFile(sdk, source.uri), staged: null };
  }

  const staged = getStagingFile(sdk, random);

  stageBytes(sdk, context, staged, staged);

  return { file: staged, staged };
};

// A task that cannot be made sends nothing.
const createTask = (
  file: ExpoFileLike,
  url: string,
  options: ExpoUploadOptionsLike,
) => {
  try {
    return file.createUploadTask(url, options);
  } catch (error) {
    throw getExpoError(error, "PROVIDER");
  }
};

/**
 * Uploads through Expo's native upload task, which streams a file URI from
 * disk with progress and never loads it into JavaScript memory. Use it for the
 * `http` and `s3` adapters in an Expo app.
 *
 * @example
 * ```ts
 * import * as FileSystem from "expo-file-system";
 *
 * const uploads = http({ transport: expoTransport({ sdk: FileSystem }), modes: ["create"], prepare });
 * ```
 */
export const expoTransport = ({
  sdk,
}: ExpoTransportOptions): HttpTransport<"uri" | "bytes"> =>
  Object.freeze({
    sources: ["uri", "bytes"],
    send: async (
      request: HttpRequest,
      context: HttpContext<"uri" | "bytes">,
    ): Promise<HttpResponse> => {
      const { signal, contentType, progress, response, clock } = context;

      if (signal.aborted) {
        throw new PorterError({ code: "CANCELLED" });
      }

      // The plan comes from the backend; iOS writes these names into a part header as they are.
      if (
        request.kind === "form" &&
        ![request.file.field, ...Object.keys(request.fields)].every(
          isFormPartName,
        )
      ) {
        throw new PorterError({
          code: "PROVIDER",
          message: "The plan signed a form name a part header cannot carry.",
        });
      }

      // The SDK rejects an upload of a missing file like a lost connection,
      // which Porter would retry; a content URI is left to the SDK.
      if (
        context.source.kind === "uri" &&
        context.source.uri.startsWith(FILE_SCHEME) &&
        !getSourceFile(sdk, context.source.uri).exists
      ) {
        throw new PorterError({ code: "SOURCE_UNREADABLE" });
      }

      // Nothing has been sent yet, so a failure to stage is the store's and never a lost connection.
      let body: Awaited<ReturnType<typeof getBody>>;

      try {
        body = await getBody(sdk, request, context, clock.random);
      } catch (error) {
        throw getExpoError(error, "PROVIDER");
      }

      try {
        // A form's native samples count its framing, so the file part is the total.
        const formSize = request.kind === "form" ? body.file.size : null;

        // A background session sends a request again once its connection
        // closes unanswered, so a create could be refused by its own file.
        const task = createTask(body.file, request.url, {
          ...getUploadOptions(sdk, request, contentType),
          sessionType: "foreground",
          signal,
          onProgress: ({ bytesSent, totalBytes }) => {
            if (formSize === null) {
              progress(bytesSent, totalBytes);

              return;
            }

            progress(Math.min(bytesSent, formSize), formSize);
          },
        });

        try {
          const answer = await task.uploadAsync();

          return Object.freeze({
            status: answer.status,
            headers: getLowercaseHeaders(answer.headers),
            body: answer.body.slice(0, response.maximum),
          });
        } catch (error) {
          throw new PorterError({
            code: signal.aborted ? "CANCELLED" : "NETWORK",
            cause: error instanceof Error ? error : undefined,
          });
        }
      } finally {
        if (body.staged !== null) {
          discard(body.staged);
        }
      }
    },
  });
