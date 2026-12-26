import { PorterError } from "@priemskiyyy/porter";
import { useCallback, useEffect, useRef, useState } from "react";

import type { SharedFiles } from "src/types/SharedFiles";
import { SHARED_FILES_SCHEMA } from "src/utils/constants/schemas";
import { requestParcel } from "src/utils/requestParcel";

/** Parcel's inbox as its server lists it, loaded once and again on `refresh`. */
export const useSharedFiles = () => {
  const [files, setFiles] = useState<SharedFiles>({ state: "loading" });

  const latest = useRef(0);

  // Answers can arrive in any order, and only the newest request may set the list.
  const refresh = useCallback(() => {
    latest.current += 1;

    const request = latest.current;

    return requestParcel(
      "/files",
      { body: null, signal: null },
      SHARED_FILES_SCHEMA,
    ).then(
      (loaded) => {
        if (request === latest.current) {
          setFiles({ state: "loaded", files: loaded });
        }
      },
      (error: Error) => {
        if (request === latest.current) {
          setFiles({
            state: "failed",
            code: error instanceof PorterError ? error.code : "PROVIDER",
          });
        }
      },
    );
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { files, refresh };
};
