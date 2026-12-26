import type React from "react";

import { DEFAULT_FILE_ICON, FILE_ICONS } from "src/utils/constants/icons";

type FileKindIconProps = { contentType: string | null; size: number };

export const FileKindIcon: React.FunctionComponent<FileKindIconProps> = ({
  contentType,
  size,
}) => {
  // The family is what comes before the slash: "image" for "image/png".
  const [family = ""] = (contentType ?? "").split("/");
  const KindIcon = FILE_ICONS[family] ?? DEFAULT_FILE_ICON;

  return (
    <KindIcon
      aria-hidden="true"
      size={size}
      weight="duotone"
      className="shrink-0 text-teal-600 dark:text-teal-400"
    />
  );
};
