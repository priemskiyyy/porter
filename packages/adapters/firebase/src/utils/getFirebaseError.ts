import { PorterError } from "@priemskiyyy/porter";

import { FIREBASE_ERRORS } from "src/utils/constants/firebase";

// A StorageError's message names the object path and carries the server's
// text, so only its code is read; the error itself stays the cause.
export const getFirebaseError = <TThrown>(thrown: TThrown) => {
  if (thrown instanceof PorterError) {
    return thrown;
  }

  const cause = thrown instanceof Error ? thrown : undefined;

  if (
    typeof thrown !== "object" ||
    thrown === null ||
    !("code" in thrown) ||
    typeof thrown.code !== "string"
  ) {
    return new PorterError({ code: "PROVIDER", cause });
  }

  // An inherited name such as "constructor" is no code the SDK sends.
  if (!Object.hasOwn(FIREBASE_ERRORS, thrown.code)) {
    return new PorterError({ code: "PROVIDER", cause });
  }

  return new PorterError({
    code: FIREBASE_ERRORS[thrown.code] ?? "PROVIDER",
    cause,
  });
};
