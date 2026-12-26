import type { HttpRequest } from "@priemskiyyy/porter";

import { DEFAULT_CONTENT_TYPE } from "src/utils/constants/headers";
import { isReactNative } from "src/utils/isReactNative";

// A raw body goes out with its effective type unless the plan signed one.
export const getRawContentType = (
  { kind, headers }: HttpRequest,
  contentType: string | null,
) => {
  if (
    kind !== "raw" ||
    Object.keys(headers).some((name) => name.toLowerCase() === "content-type")
  ) {
    return null;
  }

  if (contentType !== null) {
    return contentType;
  }

  // React Native on Android never sends a raw body that has no Content-Type.
  if (isReactNative()) {
    return DEFAULT_CONTENT_TYPE;
  }

  return null;
};
