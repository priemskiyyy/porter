import type { PorterErrorCode } from "src/types/PorterErrorCode";
import { ERROR_MESSAGES } from "src/utils/constants/errors";

export const isPorterErrorCode = (value: string): value is PorterErrorCode =>
  Object.hasOwn(ERROR_MESSAGES, value);
