import type { TransferState } from "@priemskiyyy/porter";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import type React from "react";
import { Badge } from "src/components/Badge/Badge";
import { StatusIcon } from "src/components/Badge/StatusIcon";

type StatusBadgeProps = {
  status: TransferState["status"];
  /** The status in words, which a running transfer narrows to its stage. */
  label: string;
};

export const StatusBadge: React.FunctionComponent<StatusBadgeProps> = ({
  status,
  label,
}) => (
  <Badge tone={STATUS_TONES[status]}>
    <StatusIcon status={status} />
    {label}
  </Badge>
);
