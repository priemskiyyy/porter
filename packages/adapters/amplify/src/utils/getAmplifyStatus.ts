// A StorageError built from an S3 answer carries its status in `metadata`;
// one thrown before any answer came carries none.
export const getAmplifyStatus = <TThrown>(thrown: TThrown) => {
  if (
    typeof thrown !== "object" ||
    thrown === null ||
    !("metadata" in thrown)
  ) {
    return null;
  }

  const { metadata } = thrown;

  if (
    typeof metadata !== "object" ||
    metadata === null ||
    !("httpStatusCode" in metadata) ||
    typeof metadata.httpStatusCode !== "number"
  ) {
    return null;
  }

  return metadata.httpStatusCode;
};
