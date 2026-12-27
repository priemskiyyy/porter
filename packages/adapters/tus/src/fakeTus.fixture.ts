import type { TusErrorLike } from "src/types/TusErrorLike";
import type { TusLike } from "src/types/TusLike";
import type { TusUploadOptionsLike } from "src/types/TusUploadOptionsLike";

/** More requests than any test sends. */
const REQUEST_LIMIT = 100;

type Method = "POST" | "HEAD" | "PATCH";

/**
 * One request the fake server answers badly: with `status`, or with no
 * answer at all (`null`) after `received` bytes of a PATCH reached it.
 * `offset` picks the PATCH it applies to; otherwise the next of its method.
 * With `resent`, the browser silently sent the request again after the
 * connection dropped, and the server, already past that offset, answered 409.
 */
export type FakeFailure = {
  method: Method;
  status: number | null;
  offset?: number;
  received?: number;
  resent?: boolean;
};

type HoldPoint = "OPEN" | Method;

type Hold = {
  at: HoldPoint;
  offset: number | null;
  arrive: () => void;
  gate: Promise<void>;
};

export type FakeServerUpload = {
  length: number;
  offset: number;
  metadata: Record<string, string>;
  headers: Record<string, string>;
};

export type FakeUploadRecord = {
  file: object;
  options: TusUploadOptionsLike;
  /** The flag `abort()` received, or `null` while never aborted. */
  terminate: boolean | null;
};

// DetailedError(message, causingError, req, res) keeps the request and, when
// one arrived, the response; the status is the response's getStatus().
class FakeDetailedError extends Error {
  originalRequest: { getMethod: () => string };
  originalResponse: { getStatus: () => number } | null;

  constructor(method: Method, status: number | null, cause?: Error) {
    super(`tus: request failed (method: ${method}, response code: ${status})`, {
      cause,
    });
    this.originalRequest = { getMethod: () => method };
    this.originalResponse =
      status === null ? null : { getStatus: () => status };
  }
}

// Modelled on tus-js-client 4.3.1's browser build, which React Native also
// resolves through the package's `browser` field (lib/upload.js,
// lib/browser/fileReader.js):
// - `start()` opens the file on a later turn: anything with `slice` and `size`
//   is read as a Blob, and under React Native a `{ uri }` object is fetched
//   as one; any other input fails before a request, with no originalRequest.
//   Once open, `_startSingleUpload` clears the aborted flag, so an `abort()`
//   that came earlier is lost (upload.js:424).
// - Every request first awaits `onBeforeRequest`; a throw fails the request
//   before it is sent, wrapped as a DetailedError with no response.
// - With `uploadUrl` it HEADs it: 2xx calls onUploadUrlAvailable and resumes
//   from Upload-Offset, or succeeds at once when the offset is the length; 423
//   is an error; any other status creates a new upload, since an endpoint is set.
// - Creation POSTs, sets `url`, calls onUploadUrlAvailable, and succeeds at
//   once for an empty file.
// - Each PATCH reports progress at its start offset, again as its body leaves,
//   and at the offset the server answered; the last one calls
//   onSuccess({ lastResponse }).
// - `retryDelays: null` disables its own retries, so every error reaches
//   onError; after `abort()` no callback runs, and `abort(true)` terminates.
export const createFakeTus = () => {
  const server = new Map<string, FakeServerUpload>();
  const uris = new Map<string, number>();
  const uploads: FakeUploadRecord[] = [];
  const requests: string[] = [];
  const calls: string[] = [];
  const failures: FakeFailure[] = [];
  const holds: Hold[] = [];
  const runs: Promise<void>[] = [];
  let created = 0;
  let kept = Number.POSITIVE_INFINITY;

  const takeHold = (at: HoldPoint, offset: number | null) => {
    const index = holds.findIndex(
      (hold) =>
        hold.at === at && (hold.offset === null || hold.offset === offset),
    );

    if (index === -1) {
      return null;
    }

    return holds.splice(index, 1)[0] ?? null;
  };

  const waitAt = async (at: HoldPoint, offset: number | null) => {
    const hold = takeHold(at, offset);

    if (hold !== null) {
      hold.arrive();
      await hold.gate;
    }
  };

  const takeFailure = (method: Method, offset: number | null) => {
    const index = failures.findIndex(
      (failure) =>
        failure.method === method &&
        (failure.offset === undefined || failure.offset === offset),
    );

    if (index === -1) {
      return null;
    }

    return failures.splice(index, 1)[0] ?? null;
  };

  const getSize = (file: object) => {
    if (file instanceof Blob) {
      return file.size;
    }

    if ("uri" in file && typeof file.uri === "string") {
      return uris.get(file.uri) ?? null;
    }

    return null;
  };

  class FakeUpload {
    url: string | null = null;
    #file: object;
    #options: TusUploadOptionsLike;
    #record: FakeUploadRecord;
    #aborted = false;

    constructor(file: object, options: TusUploadOptionsLike) {
      calls.push("construct");
      this.#file = file;
      this.#options = options;
      this.#record = { file, options, terminate: null };
      uploads.push(this.#record);
    }

    start = () => {
      calls.push("start");
      runs.push(this.#run());
    };

    abort = (shouldTerminate: boolean) => {
      calls.push("abort");
      this.#aborted = true;
      this.#record.terminate = shouldTerminate;

      if (shouldTerminate && this.url !== null) {
        server.delete(this.url);
      }
    };

    // Every request answers on a later turn, as XHR does.
    #send = async (
      method: Method,
      target: string,
      headers: Record<string, string> = {},
      offset: number | null = null,
    ) => {
      try {
        await this.#options.onBeforeRequest({
          getMethod: () => method,
          getHeader: (name) => headers[name],
        });
      } catch (thrown) {
        this.#fail(
          new FakeDetailedError(
            method,
            null,
            thrown instanceof Error ? thrown : undefined,
          ),
        );

        return false;
      }

      requests.push(`${method} ${target}`);

      // A loop without an end would keep the test, and its time limit, from ever running again.
      if (requests.length > REQUEST_LIMIT) {
        this.#fail(new FakeDetailedError(method, null, undefined));

        return false;
      }

      await waitAt(method, offset);
      await Promise.resolve();

      return !this.#aborted;
    };

    #fail = (error: TusErrorLike) => {
      if (!this.#aborted) {
        this.#options.onError(error);
      }
    };

    #succeed = () => {
      if (!this.#aborted) {
        this.#options.onSuccess();
      }
    };

    #run = async () => {
      await Promise.resolve();
      await waitAt("OPEN", null);

      const size = getSize(this.#file);

      if (size === null) {
        this.#fail(new Error("tus: cannot fetch `file.uri` as Blob"));

        return;
      }

      this.#aborted = false;

      const { uploadUrl } = this.#options;

      if (uploadUrl === null) {
        await this.#create(size);

        return;
      }

      await this.#resume(uploadUrl, size);
    };

    #resume = async (url: string, size: number) => {
      this.url = url;

      if (!(await this.#send("HEAD", url))) {
        return;
      }

      const failure = takeFailure("HEAD", null);
      const upload = server.get(url);

      if (failure?.status === null || failure?.status === 423) {
        this.#fail(new FakeDetailedError("HEAD", failure.status));

        return;
      }

      if (failure !== null || upload === undefined) {
        await this.#create(size);

        return;
      }

      this.#options.onUploadUrlAvailable();

      if (upload.offset === upload.length) {
        this.#options.onProgress(upload.length, upload.length);
        this.#succeed();

        return;
      }

      await this.#patch(url, upload.offset, size);
    };

    #create = async (size: number) => {
      const { endpoint, metadata, headers } = this.#options;

      this.url = null;

      if (
        !(await this.#send("POST", endpoint, { "Upload-Length": `${size}` }))
      ) {
        return;
      }

      const failure = takeFailure("POST", null);

      if (failure !== null) {
        this.#fail(new FakeDetailedError("POST", failure.status));

        return;
      }

      created += 1;

      const url = `${endpoint}${created}`;

      server.set(url, { length: size, offset: 0, metadata, headers });
      this.url = url;
      this.#options.onUploadUrlAvailable();

      if (size === 0) {
        this.#succeed();

        return;
      }

      await this.#patch(url, 0, size);
    };

    #patch = async (url: string, from: number, size: number) => {
      const chunkSize = this.#options.chunkSize ?? Number.POSITIVE_INFINITY;

      for (let start = from; start < size;) {
        // 4.3.1 sends no further PATCH once a callback aborted the upload.
        if (this.#aborted) {
          return;
        }

        const end = Math.min(start + chunkSize, size);

        this.#options.onProgress(start, size);

        const headers = { "Upload-Offset": `${start}` };

        if (!(await this.#send("PATCH", `${url} ${start}`, headers, start))) {
          return;
        }

        const failure = takeFailure("PATCH", start);
        const upload = server.get(url);

        if (failure?.status === null) {
          const received = Math.min(failure.received ?? 0, end - start);

          if (upload !== undefined) {
            upload.offset = start + received;
          }

          this.#options.onProgress(start + received, size);
          this.#fail(
            new FakeDetailedError(
              "PATCH",
              failure.resent === true ? 409 : null,
            ),
          );

          return;
        }

        this.#options.onProgress(end, size);

        if (failure !== null) {
          this.#fail(new FakeDetailedError("PATCH", failure.status));

          return;
        }

        if (upload === undefined) {
          this.#fail(new FakeDetailedError("PATCH", 404));

          return;
        }

        if (upload.offset !== start) {
          this.#fail(new FakeDetailedError("PATCH", 409));

          return;
        }

        // As 4.3.1 does: it goes on from whatever offset the server answered.
        upload.offset = Math.min(end, start + kept);
        this.#options.onProgress(upload.offset, size);
        start = upload.offset;
      }

      this.#succeed();
    };
  }

  const sdk: TusLike = { Upload: FakeUpload };

  return {
    sdk,
    server,
    uploads,
    requests,
    calls,
    /** Keeps at most this many bytes of each later chunk, and answers it like any other. */
    keep: (bytes: number) => {
      kept = bytes;
    },
    fail: (...failure: FakeFailure[]) => {
      failures.push(...failure);
    },
    /** A file React Native's reader can fetch by its URI. */
    seed: (uri: string, size: number) => {
      uris.set(uri, size);
    },
    /**
     * Holds the next `at` (the file opening, or a request on the wire with its
     * answer pending) until `release` is called; `arrived` resolves once an
     * upload is waiting there. `offset` picks a PATCH by its start.
     */
    hold: (at: HoldPoint, offset: number | null = null) => {
      let arrive = () => {};

      let release = () => {};

      const arrived = new Promise<void>((resolve) => {
        arrive = resolve;
      });

      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });

      holds.push({ at, offset, arrive, gate });

      return { arrived, release };
    },
    /** Resolves once every started upload has finished its work. */
    settled: async () => {
      await Promise.all(runs);
    },
  };
};
