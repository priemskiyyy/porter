type ProgressLike = {
  loaded: number;
  total: number;
  lengthComputable: boolean;
};

/**
 * The part of XMLHttpRequest the transport uses, as browsers and React Native
 * both provide it. Methods, so the platform's overloaded listeners fit. React
 * Native answers `null` for the headers when its native layer sent none.
 *
 * @example
 * ```ts
 * const transport = xhrTransport({ create: () => new XMLHttpRequest() });
 * ```
 */
export type XMLHttpRequestLike = {
  open(method: string, url: string): void;
  setRequestHeader(name: string, value: string): void;
  send(body: Blob | Uint8Array<ArrayBuffer> | FormData): void;
  abort(): void;
  getAllResponseHeaders(): string | null;
  status: number;
  responseText: string;
  upload: {
    addEventListener(
      type: "progress",
      listener: (event: ProgressLike) => void,
    ): void;
  };
  addEventListener(
    type: "load" | "error" | "abort" | "timeout",
    listener: () => void,
  ): void;
};
