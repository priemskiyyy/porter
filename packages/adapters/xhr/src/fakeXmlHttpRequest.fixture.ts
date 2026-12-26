import type { XMLHttpRequestLike } from "src/types/XMLHttpRequestLike";

type Listener = () => void;
type ProgressListener = (event: {
  loaded: number;
  total: number;
  lengthComputable: boolean;
}) => void;

type Body = Blob | Uint8Array<ArrayBuffer> | FormData;

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

const HEADER_VALUE_FORBIDDEN = /[\0\r\n]/;

export type FakeXhrRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: Body | null;
};

export type FakeXhrAnswer =
  { status: number; headers: string; body: string } | "NETWORK" | "HOLD";

// Modelled on the WHATWG XMLHttpRequest standard: events fire only for the
// request that was sent, and abort fires "abort" once. Given `answer`, a sent
// request uploads its whole body with progress on a later turn, then answers.
// A body of no bytes fires no upload progress in Chromium, Firefox or WebKit,
// and a header name that is not a token, or a value with a NUL or a line
// break, throws a SyntaxError from setRequestHeader.
// With `refuseUntypedBytes` it also behaves as React Native on Android does
// (NetworkingModule.kt): a typed-array body with no Content-Type is never
// sent, and the request ends in `error`.
export const createFakeXhr = ({
  answer,
  refuseUntypedBytes = false,
}: {
  answer?: ((request: FakeXhrRequest) => Promise<FakeXhrAnswer>) | undefined;
  refuseUntypedBytes?: boolean | undefined;
} = {}) => {
  const requests: FakeRequest[] = [];

  class FakeRequest implements XMLHttpRequestLike, FakeXhrRequest {
    method = "";
    url = "";
    headers: Record<string, string> = {};
    body: Body | null = null;
    status = 0;
    responseText = "";
    aborted = false;
    #responseHeaders: string | null = "";
    #listeners = new Map<string, Listener[]>();
    #progress: ProgressListener[] = [];

    upload = {
      addEventListener: (_type: "progress", listener: ProgressListener) => {
        this.#progress.push(listener);
      },
    };

    open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }

    setRequestHeader(name: string, value: string) {
      // A header value is a byte sequence: a code point above U+00FF throws, as it does in browsers.
      if ([...value].some((char) => (char.codePointAt(0) ?? 0) > 0xff)) {
        throw new TypeError("String contains non ISO-8859-1 code point.");
      }

      if (!HEADER_NAME.test(name) || HEADER_VALUE_FORBIDDEN.test(value)) {
        throw new DOMException("Invalid header.", "SyntaxError");
      }

      this.headers[name] = value;
    }

    send(body: Body) {
      this.body = body;
      requests.push(this);

      if (
        refuseUntypedBytes &&
        body instanceof Uint8Array &&
        !this.#isTyped()
      ) {
        queueMicrotask(() => {
          this.fail();
        });

        return;
      }

      if (answer !== undefined) {
        this.#serve(answer);
      }
    }

    abort() {
      this.aborted = true;
      this.#emit("abort");
    }

    // React Native answers null when the native layer sent no headers.
    getAllResponseHeaders(): string | null {
      return this.#responseHeaders;
    }

    addEventListener(
      type: "load" | "error" | "abort" | "timeout",
      listener: Listener,
    ) {
      this.#listeners.set(type, [
        ...(this.#listeners.get(type) ?? []),
        listener,
      ]);
    }

    reportProgress(loaded: number, total: number | null) {
      for (const listener of this.#progress) {
        listener({
          loaded,
          total: total ?? 0,
          lengthComputable: total !== null,
        });
      }
    }

    respond(status: number, headers: string | null, body = "") {
      this.status = status;
      this.#responseHeaders = headers;
      this.responseText = body;
      this.#emit("load");
    }

    // Firefox 155 fires load with status 0 after repeated connection resets.
    resetWithLoad() {
      this.respond(0, "");
    }

    fail() {
      this.#emit("error");
    }

    // The upload's total is the encoded body's length, a form's framing included.
    async #serve(
      getAnswer: (request: FakeXhrRequest) => Promise<FakeXhrAnswer>,
    ) {
      const total = (await new Response(this.body).blob()).size;

      if (this.aborted) {
        return;
      }

      if (total > 0) {
        this.reportProgress(Math.floor(total / 2), total);
        this.reportProgress(total, total);
      }

      const answered = await getAnswer(this);

      if (this.aborted || answered === "HOLD") {
        return;
      }

      if (answered === "NETWORK") {
        this.fail();

        return;
      }

      this.respond(answered.status, answered.headers, answered.body);
    }

    #isTyped() {
      return Object.keys(this.headers).some(
        (name) => name.toLowerCase() === "content-type",
      );
    }

    #emit(type: string) {
      for (const listener of this.#listeners.get(type) ?? []) {
        listener();
      }
    }
  }

  return { create: () => new FakeRequest(), requests };
};
