import { PorterError } from "@priemskiyyy/porter";

import { OPFS_ERRORS } from "src/utils/constants/opfs";

// A DOMException's message is the browser's own text, so only its name is read.
export const getOpfsError = <TThrown>(thrown: TThrown) => {
  if (thrown instanceof PorterError) {
    return thrown;
  }

  if (!(thrown instanceof Error)) {
    return new PorterError({ code: "PROVIDER" });
  }

  // An inherited name such as "constructor" is no name a DOMException has.
  if (!Object.hasOwn(OPFS_ERRORS, thrown.name)) {
    return new PorterError({ code: "PROVIDER", cause: thrown });
  }

  return new PorterError({
    code: OPFS_ERRORS[thrown.name] ?? "PROVIDER",
    cause: thrown,
  });
};
