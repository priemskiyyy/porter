/**
 * One request a transport sends with a source as its body: raw bytes, or a
 * multipart form whose file part carries them. Headers and fields come from
 * the application's backend, as it signed them.
 *
 * @example
 * ```ts
 * const request: HttpRequest = {
 *   kind: "raw",
 *   method: "PUT",
 *   url: plan.url,
 *   headers: { "Content-Type": "image/jpeg" },
 * };
 * ```
 */
export type HttpRequest =
  | {
      kind: "raw";
      method: "PUT" | "POST";
      url: string;
      headers: Record<string, string>;
    }
  | {
      kind: "form";
      method: "POST";
      url: string;
      headers: Record<string, string>;
      fields: Record<string, string>;
      file: { field: string; name: string };
    };
