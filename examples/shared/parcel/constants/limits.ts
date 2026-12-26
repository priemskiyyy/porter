/** The largest file Parcel accepts: 25 MiB. */
export const MAXIMUM_FILE_SIZE = 26_214_400;

/** The kinds of file Parcel accepts. */
export const ACCEPTED_CONTENT_TYPES: string[] = [
  "image/*",
  "video/*",
  "application/pdf",
  "text/*",
];

/** Bytes the bucket holds before it is full: 64 MiB. */
export const BUCKET_CAPACITY = 67_108_864;
