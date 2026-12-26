import { getAmplifyError } from "src/utils/getAmplifyError";

// The SDK rejects for a missing object; Porter answers it as absent.
export const getUnlessMissing = async <TValue>(
  request: () => Promise<TValue>,
) => {
  try {
    return await request();
  } catch (thrown) {
    const error = getAmplifyError(thrown);

    if (error.code === "NOT_FOUND") {
      return null;
    }

    throw error;
  }
};
