import { source } from "@priemskiyyy/porter";
import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import type { LocalFile } from "src/types/LocalFile";
import { DRAFTS_DIRECTORY } from "src/utils/constants/drafts";

// Porter lists no folder, so the app reads its drafts folder itself; the web has no expo-file-system.
export const getDrafts = (): LocalFile[] => {
  if (Platform.OS === "web") {
    return [];
  }

  const directory = new Directory(Paths.document, DRAFTS_DIRECTORY);

  if (!directory.exists) {
    return [];
  }

  return directory.list().flatMap((entry) => {
    if (!(entry instanceof File)) {
      return [];
    }

    return [
      {
        name: entry.name,
        source: source.uri(entry.uri, {
          name: entry.name,
          contentType: entry.type === "" ? undefined : entry.type,
          size: entry.size,
        }),
      },
    ];
  });
};
