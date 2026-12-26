import { PorterError } from "@priemskiyyy/porter";

// WebKit answers a file whose sync access handle is open with InvalidStateError, where the standard has NoModificationAllowedError.
export const getLockError = <TThrown>(thrown: TThrown) => {
  if (thrown instanceof Error && thrown.name === "InvalidStateError") {
    return new PorterError({ code: "UNAVAILABLE", cause: thrown });
  }

  return thrown;
};
