import type { TransferState } from "@priemskiyyy/porter";
import clsx from "clsx";
import type React from "react";

import { STATUS_ICONS } from "src/utils/constants/icons";

type StatusIconProps = { status: TransferState["status"] };

export const StatusIcon: React.FunctionComponent<StatusIconProps> = ({
  status,
}) => {
  const StatusGlyph = STATUS_ICONS[status];

  return (
    <StatusGlyph
      aria-hidden="true"
      size={12}
      weight="bold"
      className={clsx({
        "animate-spin motion-reduce:animate-none": status === "running",
      })}
    />
  );
};
