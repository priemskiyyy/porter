import { decodeUtf8WithoutTextDecoder } from "src/utils/internal/text/decodeUtf8WithoutTextDecoder";

// Hermes has no TextDecoder, so a React Native app without Expo's polyfills
// decodes with the same algorithm in plain JavaScript.
export const decodeUtf8 = (bytes: Uint8Array) => {
  if (typeof TextDecoder === "function") {
    return new TextDecoder().decode(bytes);
  }

  return decodeUtf8WithoutTextDecoder(bytes);
};
