import { PorterError } from "@priemskiyyy/porter";

// The SDK rejects with plain Errors; which operation failed says more than their text.
export const getBlobUtilError = <TThrown>(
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
