import { RACE_ERRORS } from "src/utils/constants/opfs";

// A write that closes between a read's lookup and its bytes leaves the File unreadable or the key briefly absent, so the read asks once more.
export const retryAfterRace = async <TValue>(
  request: () => Promise<TValue>,
) => {
  try {
    return await request();
  } catch (thrown) {
    if (thrown instanceof Error && RACE_ERRORS.includes(thrown.name)) {
      return request();
    }

    throw thrown;
  }
};
