import { BroadcastIcon } from "@phosphor-icons/react";
import type React from "react";

import { Panel } from "src/components/Panel/Panel";
import { LatestTransfer } from "src/components/Transfer/LatestTransfer";

export const LatestTransferPanel: React.FunctionComponent = () => (
  <Panel
    title="Latest transfer"
    icon={BroadcastIcon}
    shows="What the last file you sent did: the bytes that left, what the bucket kept and what Parcel confirmed, each on its own."
    aside={null}
  >
    <LatestTransfer />
  </Panel>
);
