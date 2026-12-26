import { PorterError } from "@priemskiyyy/porter";
import type { HttpResponse } from "@priemskiyyy/porter";

// A 308's Range header, "bytes=0-<last>", names the bytes the bucket kept,
// and without one it kept none. An incomplete upload keeps fewer bytes than
// its total, so any other answer cannot be resumed from.
export const getNextOffset = ({ headers }: HttpResponse, total: number) => {
  const value = headers["range"];

  if (value === undefined) {
    return 0;
  }

  const last = /^bytes=0-(\d+)$/.exec(value.trim())?.[1];

  if (last === undefined || Number.parseInt(last, 10) + 1 >= total) {
    throw new PorterError({
      code: "PROVIDER",
      message:
        "Cloud Storage answered a Range header that does not fit the upload.",
    });
  }

  return Number.parseInt(last, 10) + 1;
};
