import { PorterError } from "@priemskiyyy/porter";

import { FIREBASE_ERROR_CODES } from "src/utils/constants/errors";

// A NativeFirebaseError carries "storage/<native code>"; its message is the SDK's own text.
const getCode = <TThrown>(thrown: TThrown) => {
  if (
    typeof thrown !== "object" ||
    thrown === null ||
    !("code" in thrown) ||
    typeof thrown.code !== "string" ||
    !Object.hasOwn(FIREBASE_ERROR_CODES, thrown.code)
  ) {
    return "PROVIDER";
  }

  return FIREBASE_ERROR_CODES[thrown.code] ?? "PROVIDER";
};

export const getFirebaseError = <TThrown>(thrown: TThrown) => {
  if (thrown instanceof PorterError) {
    return thrown;
  }

  return new PorterError({
    code: getCode(thrown),
    cause: thrown instanceof Error ? thrown : undefined,
  });
};
