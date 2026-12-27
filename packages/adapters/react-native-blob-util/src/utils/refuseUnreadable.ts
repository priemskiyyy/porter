import { PorterError } from "@priemskiyyy/porter";
import type { BlobUtilLike } from "src/types/BlobUtilLike";
import { canStore } from "src/utils/canStore";
import { discard } from "src/utils/discard";

// Copies one byte natively, which on Android rejects for a file that does not
// open and on iOS copies nothing.
const getSliceProblem = async (
  sdk: BlobUtilLike,
  path: string,
  staged: string,
) => {
  // From 0 the SDK asks for the source's size first, which no content URI has.
  // From 1 a file of one byte leaves nothing, so there only a rejection counts.
  const start = path.startsWith("/") ? 0 : 1;

  try {
    await sdk.fs.slice(path, staged, start, start + 1);

    const { size } = await sdk.fs.stat(staged);

    if (start === 0 && size === 0) {
      return new Error("The first byte was not copied.");
    }

    return null;
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }

    return new Error("The slice failed.");
  }
};

// The SDK swallows a source it cannot open, such as a file Android's scoped
// storage keeps from the app or one iOS locked with the device, and sends an
// empty body in its place. A device with no room left fails the same slice in
// the same words, and its upload may need no room: it is refused only where one
// byte can be stored, so that the source is what failed.
export const refuseUnreadable = async (
  sdk: BlobUtilLike,
  path: string,
  staged: string,
) => {
  try {
    const problem = await getSliceProblem(sdk, path, staged);

    if (problem !== null && (await canStore(sdk, staged))) {
      throw new PorterError({ code: "SOURCE_UNREADABLE", cause: problem });
    }
  } finally {
    await discard(sdk, staged);
  }
};
