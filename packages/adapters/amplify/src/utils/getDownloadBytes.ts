import type { AmplifyStorageLike } from "src/types/AmplifyStorageLike";
import { EMPTY_RANGE_STATUS } from "src/utils/constants/amplify";
import { getAmplifyStatus } from "src/utils/getAmplifyStatus";
import { readBlob } from "src/utils/readBlob";
import { waitForTask } from "src/utils/waitForTask";

// S3 refuses any range of an empty object with 416, which reads as no bytes.
export const getDownloadBytes = async (
  task: ReturnType<AmplifyStorageLike["downloadData"]>,
  signal: AbortSignal,
) => {
  try {
    const { body } = await waitForTask(task, signal);

    return await readBlob(await body.blob());
  } catch (thrown) {
    if (getAmplifyStatus(thrown) === EMPTY_RANGE_STATUS) {
      return new Uint8Array();
    }

    throw thrown;
  }
};
