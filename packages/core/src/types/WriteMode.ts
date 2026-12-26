/**
 * What a write may do to an existing file. `create` fails with
 * `ALREADY_EXISTS` when a file is there, and only where the provider itself
 * refuses the overwrite. `upsert` replaces it. An adapter lists the modes its
 * provider enforces, and a write to its storage accepts only those.
 *
 * @example
 * ```ts
 * const mode: WriteMode = "create";
 * ```
 */
export type WriteMode = "create" | "upsert";
