import { COMPLETION_ERROR } from "src/utils/constants/amplify";

// The HEAD that the SDK sends after CompleteMultipartUpload has no body to name
// its error with, and a completion that is sent again finds its upload gone.
export const mayFollowCompletion = <TThrown>(thrown: TThrown) =>
  thrown instanceof Error && COMPLETION_ERROR.test(thrown.name);
