import { PorterError } from "@priemskiyyy/porter";

// The SDK throws plain Errors; which operation failed says more than its text.
export const getExpoError = <TThrown>(
  thrown: TThrown,
  code: "SOURCE_UNREADABLE" | "PROVIDER",
) => {
  if (thrown instanceof PorterError) {
    return thrown;
  }

  return new PorterError({
    code,
    cause: thrown instanceof Error ? thrown : undefined,
  });
};
