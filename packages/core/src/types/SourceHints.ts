/**
 * What the application says about a source. Porter never inspects the bytes to
 * check it: a hint is a declaration, carried to the provider as metadata.
 *
 * @example
 * ```ts
 * const hints: SourceHints = { name: "cat.jpg", contentType: "image/jpeg" };
 * ```
 */
export type SourceHints = {
  name: string | null;
  contentType: string | null;
};
