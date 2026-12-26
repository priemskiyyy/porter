import { PorterError } from "@priemskiyyy/porter";

import { DECODE_URI_KEPT } from "src/utils/constants/supabase";

// The server signs decodeURI(path) and storage-js wraps the answer in encodeURI, so a character decodeURI keeps escaped (& + = , ; : @ $) is sent raw, and ? and # survive neither way.
export const getSigningPath = (key: string) => {
  if (/[?#]/.test(key)) {
    throw new PorterError({
      code: "UNSUPPORTED",
      message:
        "Supabase cannot sign a URL for a key that holds ? or #: its signed path is decoded once and encoded again.",
    });
  }

  return key
    .split("/")
    .map((segment) =>
      encodeURIComponent(segment).replace(DECODE_URI_KEPT, (escape) =>
        decodeURIComponent(escape),
      ),
    )
    .join("/");
};
