// storage-js puts a path into the URL as it is, so a name with #, ? or % is encoded here, a segment at a time.
export const getObjectPath = (key: string) =>
  key.split("/").map(encodeURIComponent).join("/");
