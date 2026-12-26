import { NOT_IMPLEMENTED_STATUS } from "src/utils/constants/s3";

// A 4xx refused the request and stored nothing, and so did a 501 for a header S3 does not implement; any other status may have kept the object.
export const isRefusal = (status: number) =>
  (status >= 400 && status < 500) || status === NOT_IMPLEMENTED_STATUS;
