import type { AdapterAccess } from "src/types/AdapterAccess";
import { isolate } from "src/utils/common/isolate";

// Whoever releases a file can do nothing about a release that fails, so it is reported as a listener's failure is. An async function passes the type of `release`, and its rejection is reported too.
export const releaseGrant = (release: AdapterAccess["release"]) => {
  isolate(() => {
    Promise.resolve(release?.()).catch((error: Error) => {
      isolate(() => {
        throw error;
      });
    });
  });
};
