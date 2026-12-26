import type { AccessResult } from "src/types/AccessResult";

// A grant whose caller was already told that the operation ended: nobody holds
// its release, and an object URL keeps its file until it is revoked.
export const discardAccess = (result: AccessResult) => {
  if (result.status !== "granted") {
    return;
  }

  result.release();
};
