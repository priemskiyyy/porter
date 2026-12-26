import type { FileMetadata } from "src/types/FileMetadata";

/**
 * One file a mock storage holds.
 *
 * @example
 * ```ts
 * const stored: MockFile | null = control.file("hello.txt");
 * ```
 */
export type MockFile = {
  bytes: Uint8Array;
  metadata: FileMetadata;
};
