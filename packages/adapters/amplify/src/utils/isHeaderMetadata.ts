import { HEADER_NAME, METADATA_VALUE } from "src/utils/constants/amplify";

// Every name and value must survive as an HTTP header, or the SDK fails before it sends a byte.
export const isHeaderMetadata = (custom: Record<string, string>) =>
  Object.entries(custom).every(
    ([name, value]) => HEADER_NAME.test(name) && METADATA_VALUE.test(value),
  );
