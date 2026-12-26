import { INSUFFICIENT_STORAGE } from "src/utils/constants/http";

// A 4xx refused the request and stored nothing, and so did a server with no room; any other status may have kept the file.
export const isRefusal = (status: number) =>
  (status >= 400 && status < 500) || status === INSUFFICIENT_STORAGE;
