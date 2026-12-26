import type { Transfer } from "@priemskiyyy/porter";
import { useTransfer } from "@priemskiyyy/porter-react";
import type React from "react";
import { StyleSheet, Text, View } from "react-native";

import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { getProgressShare } from "example-shared/formatting/getProgressShare";
import { STATUS_TONES } from "example-shared/ui/constants/tones";
import { isTransferEnded } from "example-shared/utils/isTransferEnded";
import { Badge } from "src/components/Badge/Badge";
import { Button } from "src/components/Button/Button";
import { COLORS, TONE_COLORS } from "src/utils/constants/colors";

type TransferRowProps = { transfer: Transfer };

export const TransferRow: React.FunctionComponent<TransferRowProps> = ({
  transfer,
}) => {
  const state = useTransfer(transfer);

  if (state === null) {
    return null;
  }

  const tone = STATUS_TONES[state.status];
  const share = getProgressShare(state.progress) ?? 0;

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <Text style={styles.name}>{formatFileName(transfer.key)}</Text>
        <Badge tone={tone} label={formatTransferStatus(state)} />
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ text: formatProgress(state.progress) }}
        style={styles.track}
      >
        <View
          style={[
            styles.fill,
            { width: `${share * 100}%`, backgroundColor: TONE_COLORS[tone] },
          ]}
        />
      </View>
      <View style={styles.footer}>
        <Text style={styles.meta}>
          {transfer.storage.name} · {formatProgress(state.progress)}
        </Text>
        {isTransferEnded(state) ? null : (
          <Button
            label="Cancel"
            accessibilityLabel={`Cancel ${formatFileName(transfer.key)}`}
            variant="secondary"
            onPress={transfer.cancel}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 12 },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  name: { flexShrink: 1, fontSize: 15, fontWeight: "600", color: COLORS.text },
  track: {
    height: 6,
    overflow: "hidden",
    borderRadius: 3,
    backgroundColor: COLORS.border,
  },
  fill: { height: "100%", borderRadius: 3 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minHeight: 36,
  },
  meta: { fontFamily: "Menlo", fontSize: 12, color: COLORS.muted },
});
