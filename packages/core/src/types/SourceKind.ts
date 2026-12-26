/**
 * How a source holds its bytes: in memory, as a Blob, or at a URI the platform
 * reads natively. An adapter names the kinds it accepts, and a write to its
 * storage takes only those.
 *
 * @example
 * ```ts
 * const kinds: SourceKind[] = ["bytes", "blob"];
 * ```
 */
export type SourceKind = "bytes" | "blob" | "uri";
