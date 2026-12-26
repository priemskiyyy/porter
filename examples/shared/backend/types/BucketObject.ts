/** One object the simulated bucket stores. */
export type BucketObject = {
  key: string;
  size: number;
  contentType: string | null;
  etag: string;
  stored: number;
};
