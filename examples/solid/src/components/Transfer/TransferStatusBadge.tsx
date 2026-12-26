import type { TransferState } from "@priemskiyyy/porter";
import type { Component } from "solid-js";

import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { STATUS_ICONS } from "example-shared/ui/constants/icons";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import { Badge } from "src/components/Badge/Badge";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";

type TransferStatusBadgeProps = { state: TransferState };

export const TransferStatusBadge: Component<TransferStatusBadgeProps> = (
  props,
) => (
  <Badge tone={STATUS_TONES[props.state.status]}>
    <BaseIcon
      src={STATUS_ICONS[props.state.status]}
      size="xsmall"
      classList={{
        "animate-spin motion-reduce:animate-none":
          props.state.status === "running",
      }}
    />
    {formatTransferStatus(props.state)}
  </Badge>
);
