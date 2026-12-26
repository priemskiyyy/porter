import { PorterError } from "@priemskiyyy/porter";

// XMLHttpRequest throws before it sends what the platform cannot encode or address.
export const getUnsentError = <TThrown>(thrown: TThrown) =>
  new PorterError({
    code: "UNSUPPORTED",
    message: "The platform refused the request before sending it.",
    cause: thrown instanceof Error ? thrown : undefined,
  });
