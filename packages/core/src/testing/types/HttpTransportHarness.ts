import type { HttpTransportFixture } from "src/testing/types/HttpTransportFixture";
import type { SourceKind } from "src/types/SourceKind";

/**
 * What `testHttpTransport` needs of one transport: its name, and a fresh
 * transport over a fresh fake server for every check.
 *
 * @example
 * ```ts
 * const harness: HttpTransportHarness<"blob" | "bytes"> = {
 *   name: "xhr",
 *   create: () => createXhrFixture(),
 * };
 * ```
 */
export type HttpTransportHarness<TSource extends SourceKind> = {
  name: string;
  create: () => HttpTransportFixture<TSource>;
  /** Where the fixture's server takes requests; a fake's placeholder by default, which only a fake answers. */
  url?: string | undefined;
};
