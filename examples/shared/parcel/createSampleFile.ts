import type { SampleFile } from "example-shared/parcel/types/SampleFile";

// Filler bytes of the size the sample names; the bucket only counts them.
export const createSampleFile = ({ name, contentType, size }: SampleFile) =>
  new File([new Uint8Array(size).fill(80)], name, { type: contentType });
