import type { AccessResult } from "src/types/AccessResult";
import type { AdapterAccess } from "src/types/AdapterAccess";
import { MISSING_RESULT } from "src/utils/constants/results";
import { releaseGrant } from "src/utils/internal/files/releaseGrant";

// Releasing twice is harmless, whatever the adapter's own release does.
const getRelease = (release: AdapterAccess["release"]) => {
  let released = false;

  return () => {
    if (released) {
      return;
    }

    released = true;
    releaseGrant(release);
  };
};

export const getAccessResult = (access: AdapterAccess | null): AccessResult => {
  if (access === null) {
    return MISSING_RESULT;
  }

  const { uri, expires, release } = access;

  return Object.freeze({
    status: "granted",
    uri,
    expires: expires === null ? null : Object.freeze({ at: expires.at }),
    release: getRelease(release),
  });
};
