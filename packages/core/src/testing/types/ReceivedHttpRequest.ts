/**
 * One request as the fake server behind a transport received it.
 *
 * @example
 * ```ts
 * const request: ReceivedHttpRequest = {
 *   method: "PUT",
 *   url: "https://bucket.example/note.txt",
 *   headers: { "content-type": "text/plain" },
 *   body: { kind: "raw", bytes },
 * };
 * ```
 */
export type ReceivedHttpRequest = {
  method: string;
  url: string;
  /** Lowercase names. */
  headers: Record<string, string>;
  body:
    | { kind: "raw"; bytes: Uint8Array }
    | {
        kind: "form";
        fields: Record<string, string>;
        file: {
          field: string;
          name: string;
          /** The part's own type, `null` when it names none. */
          type: string | null;
          bytes: Uint8Array;
        };
      };
};
