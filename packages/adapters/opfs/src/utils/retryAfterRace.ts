import { RACE_ERRORS } from "src/utils/constants/opfs";

// A write that closes leaves the key briefly absent, and the File of a read between its lookup and its bytes unreadable, so whoever asked asks once more.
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
