import type { PorterError } from "@priemskiyyy/porter";

import {
  LOCAL_ERRORS,
  PRECONDITION_FAILED_STATUS,
} from "src/utils/constants/amplify";
import { getAmplifyStatus } from "src/utils/getAmplifyStatus";

// S3 refused the PutObject, or the SDK had no credentials or identity to send
// it with, or refused an input before sending anything. Not a 412: the SDK replays a PutObject whose answer was lost, and
// S3 refuses the replay of one that already stored the file.
export const isRefusal = <TThrown>(thrown: TThrown, { code }: PorterError) => {
  const status = getAmplifyStatus(thrown);

  if (status === null) {
    return (
      code === "UNAUTHORIZED" ||
      (thrown instanceof Error && LOCAL_ERRORS.includes(thrown.name))
    );
  }

  return status < 500 && status !== PRECONDITION_FAILED_STATUS;
};
