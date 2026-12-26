import { isPorterErrorCode } from "src/utils/internal/errors/isPorterErrorCode";
import { PorterError } from "src/utils/PorterError";

// An adapter answers failures as PorterErrors, and a second copy of the core
// in the application's dependencies makes its own class. Anything else it let
// through is a provider failure, with the thrown error kept as its cause.
export const getPorterError = <TThrown>(thrown: TThrown) => {
  if (thrown instanceof PorterError) {
    return thrown;
  }

  if (!(thrown instanceof Error)) {
    return new PorterError({ code: "PROVIDER" });
  }

  if (
    thrown.name === "PorterError" &&
    "code" in thrown &&
    typeof thrown.code === "string" &&
    isPorterErrorCode(thrown.code)
  ) {
    return new PorterError({
      code: thrown.code,
      cause: thrown,
      retryAfter:
        "retryAfter" in thrown && typeof thrown.retryAfter === "number"
          ? thrown.retryAfter
          : undefined,
    });
  }

  return new PorterError({ code: "PROVIDER", cause: thrown });
};
