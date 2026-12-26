import { useTransfer, useTransfers } from "@priemskiyyy/porter-react";
import type React from "react";

import { Card } from "src/components/Card/Card";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { TransferSummary } from "src/components/TransferSummary/TransferSummary";
import { getInboxTransfers } from "src/utils/getInboxTransfers";

export const LatestTransfer: React.FunctionComponent = () => {
  const latest = getInboxTransfers(useTransfers()).at(-1) ?? null;
  const state = useTransfer(latest);

  return (
    <Card
      title="Latest transfer"
      description="Three facts, never one for another: the bytes left the phone, the destination kept them, Parcel confirmed them."
    >
      {latest === null || state === null ? (
        <EmptyState
          title="Nothing sent yet"
          description="Pick a document below and upload it to the inbox, or upload a draft."
        />
      ) : (
        <TransferSummary transfer={latest} state={state} />
      )}
    </Card>
  );
};
