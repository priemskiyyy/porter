import type { HttpRequest } from "@priemskiyyy/porter";

/**
 * The signed request your backend answers with, already parsed at your API
 * boundary.
 *
 * @example
 * ```ts
 * const plan: HttpUploadPlan = {
 *   request: { kind: "raw", method: "PUT", url: signedUrl, headers: { "Content-Type": "image/jpeg" } },
 * };
 * ```
 */
export type HttpUploadPlan = {
  request: HttpRequest;
  /** Statuses that mean the provider kept the file, 200, 201 and 204 by default. */
  accepted?: number[] | undefined;
};
