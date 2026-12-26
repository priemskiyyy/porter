/**
 * How the fake server behind a transport answers the next request: with a
 * response, by dropping the connection, or by holding it until the request
 * is aborted.
 *
 * @example
 * ```ts
 * fixture.answer({ kind: "respond", status: 200, headers: { ETag: '"v1"' }, body: "" });
 * ```
 */
export type FakeHttpAnswer =
  | {
      kind: "respond";
      status: number;
      headers: Record<string, string>;
      body: string;
    }
  | { kind: "drop" }
  | { kind: "hold" };
