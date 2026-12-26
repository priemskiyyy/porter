import { ListChecksIcon } from "@phosphor-icons/react";
import { useTransfers } from "@priemskiyyy/porter-react";
import type React from "react";

import { EmptyState } from "src/components/EmptyState/EmptyState";
import { Panel } from "src/components/Panel/Panel";
import { TransferLegend } from "src/components/Transfers/TransferLegend";
import { TransferRow } from "src/components/Transfers/TransferRow";

export const TransfersPanel: React.FunctionComponent = () => {
  const transfers = useTransfers();
  const newestFirst = [...transfers].reverse();

  return (
    <Panel
      title="Transfers"
      icon={ListChecksIcon}
      shows="Every transfer Porter lists, newest first: each running one, then the last 30 that ended, in both storages."
      aside={null}
    >
      {newestFirst.length === 0 ? (
        <EmptyState
          icon={ListChecksIcon}
          title="No transfers yet"
          description="Every upload and every saved note is listed here, with how it ended and what it left behind."
        />
      ) : (
        <ol
          aria-label="Transfers"
          className="flex max-h-[36rem] flex-col divide-y divide-zinc-200/70 overflow-y-auto dark:divide-zinc-800"
        >
          {newestFirst.map((transfer) => (
            <TransferRow key={transfer.id} transfer={transfer} />
          ))}
        </ol>
      )}
      <TransferLegend />
    </Panel>
  );
};
