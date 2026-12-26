/** A file the Parcel server confirmed, so the studio sees it in its inbox. */
export type SharedFile = {
  key: string;
  name: string;
  size: number;
  contentType: string | null;
  confirmed: number;
};
