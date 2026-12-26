import { HardDrivesIcon } from "@phosphor-icons/react";
import { useDiagnostics } from "@priemskiyyy/porter-react";
import type React from "react";

import { Badge } from "src/components/Badge/Badge";
import { Panel } from "src/components/Panel/Panel";
import { StorageCard } from "src/components/Storages/StorageCard";

export const StoragesPanel: React.FunctionComponent = () => {
  const { storages, transfers, queue } = useDiagnostics();

  const countListed = (name: string) =>
    transfers.filter((transfer) => transfer.storage.name === name).length;

  return (
    <Panel
      title="Storages"
      icon={HardDrivesIcon}
      shows="What each storage can do, as its adapter declared it and Porter's diagnostics report it. A file reference has exactly these methods, and a write takes only these sources and modes."
      aside={
        <Badge tone="neutral">
          {queue.running} running · {queue.waiting} waiting
        </Badge>
      }
    >
      <ul aria-label="Storages" className="grid gap-3 md:grid-cols-2">
        {storages.map((storage) => (
          <StorageCard
            key={storage.name}
            storage={storage}
            listed={countListed(storage.name)}
          />
        ))}
      </ul>
    </Panel>
  );
};
