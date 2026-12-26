import type { HttpRequest } from "@priemskiyyy/porter";

/**
 * One request your backend signed, already parsed at your API boundary: a
 * presigned PUT, a POST policy form, or the presigned PUT of one part.
 *
 * @example
 * ```ts
 * const plan: S3UploadPlan = {
 *   request: { kind: "raw", method: "PUT", url: presignedUrl, headers: { "If-None-Match": "*" } },
 * };
 * ```
 */
export type S3UploadPlan = {
  request: HttpRequest;
};
