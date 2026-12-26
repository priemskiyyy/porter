import { MISSING_ERRORS } from "src/utils/constants/opfs";
import { getOpfsError } from "src/utils/getOpfsError";

// A missing folder or file, or a key that names a folder, answers as absent.
export const getUnlessMissing = async <TValue>(
  request: () => Promise<TValue>,
) => {
  try {
    return await request();
  } catch (thrown) {
    if (thrown instanceof Error && MISSING_ERRORS.includes(thrown.name)) {
      return null;
    }

    throw getOpfsError(thrown);
  }
};
