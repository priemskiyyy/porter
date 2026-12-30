import { DECODE_URI_KEPT } from "src/utils/constants/supabase";

// storage-js wraps the server's answer in encodeURI, so a character that decodeURI keeps escaped (& + = , ; : @ $) is sent raw. A ? cannot be: see getSignedUri.
export const getSigningPath = (key: string) =>
  key
    .split("/")
    .map((segment) =>
      encodeURIComponent(segment).replace(DECODE_URI_KEPT, (escape) =>
        decodeURIComponent(escape),
      ),
    )
    .join("/");
