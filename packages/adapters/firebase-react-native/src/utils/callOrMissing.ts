import { getFirebaseError } from "src/utils/getFirebaseError";

// The SDK answers an absent object by rejecting with object-not-found.
export const callOrMissing = async <TValue, TMissing>(
  call: () => Promise<TValue>,
  missing: TMissing,
) => {
  try {
    return await call();
  } catch (thrown) {
    const error = getFirebaseError(thrown);

    if (error.code === "NOT_FOUND") {
      return missing;
    }

    throw error;
  }
};
