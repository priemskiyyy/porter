import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";

// NaN when the error names none, which is no status at all.
const parseStatus = (value: number | string | undefined) => {
  if (typeof value === "number") {
    return value;
  }

  return Number.parseInt(value ?? "", 10);
};

// The Storage API may answer HTTP 400 and put the real status in the body's
// statusCode, so that one counts first. `null`: no response arrived.
export const getSupabaseStatus = ({ status, statusCode }: SupabaseErrorLike) =>
  [parseStatus(statusCode), parseStatus(status)].find(
    (value) => Number.isInteger(value) && value >= 400,
  ) ?? null;
