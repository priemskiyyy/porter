import { TRANSFER_ID_LENGTH } from "src/utils/constants/transfers";

export const formatTransferId = (transfer: string | null) => {
  if (transfer === null) {
    return "";
  }

  return transfer.slice(0, TRANSFER_ID_LENGTH);
};
