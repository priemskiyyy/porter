import type { SampleFile } from "example-shared/parcel/types/SampleFile";

/** The files the demo drops for you, from a quick note to a large video. */
export const SAMPLE_FILES: SampleFile[] = [
  { name: "studio-brief.pdf", contentType: "application/pdf", size: 1_310_720 },
  { name: "moodboard.png", contentType: "image/png", size: 3_670_016 },
  { name: "call-notes.txt", contentType: "text/plain", size: 4_096 },
  { name: "walkthrough.mp4", contentType: "video/mp4", size: 18_874_368 },
];
