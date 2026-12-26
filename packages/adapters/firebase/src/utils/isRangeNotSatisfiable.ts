// Cloud Storage answers 416 to a ranged GET of an empty object, and the SDK raises it as storage/unknown with the status.
export const isRangeNotSatisfiable = <TThrown>(thrown: TThrown) =>
  typeof thrown === "object" &&
  thrown !== null &&
  "status" in thrown &&
  thrown.status === 416;
