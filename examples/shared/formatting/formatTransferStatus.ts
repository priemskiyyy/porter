import type { TransferState } from "@priemskiyyy/porter";

import {
  STAGE_WORDS,
  STATUS_WORDS,
} from "example-shared/formatting/constants/statusWords";

// A running transfer says which stage it is in; every other status is enough.
export const formatTransferStatus = (state: TransferState) => {
  if (state.status === "running") {
    return STAGE_WORDS[state.stage];
  }

  return STATUS_WORDS[state.status];
};
