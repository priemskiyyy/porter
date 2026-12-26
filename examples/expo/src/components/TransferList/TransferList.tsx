import { useTransfers } from "@priemskiyyy/porter-react";
import type React from "react";
import { StyleSheet, View } from "react-native";

import { Card } from "src/components/Card/Card";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { TransferRow } from "src/components/TransferRow/TransferRow";
import { COLORS } from "src/utils/constants/colors";
import { getInboxTransfers } from "src/utils/getInboxTransfers";

export const TransferList: React.FunctionComponent = () => {
  const transfers = getInboxTransfers(useTransfers());

  return (
    <Card
      title="Transfers"
      description="Every upload to the inbox, newest first: running ones, then the latest that ended."
    >
      {transfers.length === 0 ? (
        <EmptyState
          title="No transfers"
          description="Upload a picked document or a draft to start one."
        />
      ) : (
        <View role="list" accessibilityLabel="Transfers" style={styles.list}>
          {[...transfers].reverse().map((transfer) => (
            <View key={transfer.id} role="listitem" style={styles.item}>
              <TransferRow transfer={transfer} />
            </View>
          ))}
        </View>
      )}
    </Card>
  );
};

const styles = StyleSheet.create({
  list: { marginVertical: -12 },
  item: { borderTopWidth: 1, borderTopColor: COLORS.sunken },
});
