import type { Transfer, TransferState } from "@priemskiyyy/porter";
import type React from "react";
import { StyleSheet, Text, View } from "react-native";

import { COMPLETION_WORDS } from "example-shared/formatting/constants/completionWords";
import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import {
  ANSWER_WORDS,
  FACT_WORDS,
} from "example-shared/formatting/constants/factWords";
import { STATUS_MEANINGS } from "example-shared/formatting/constants/statusMeanings";
import { formatFileName } from "example-shared/formatting/formatFileName";
import { formatProgress } from "example-shared/formatting/formatProgress";
import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { getTransferFacts } from "example-shared/formatting/getTransferFacts";
import {
  ANSWER_TONES,
  EFFECT_TONES,
  STATUS_TONES,
} from "example-shared/ui/constants/tones";
import { Badge } from "src/components/Badge/Badge";
import { COLORS } from "src/utils/constants/colors";
import { TRANSFER_FACTS } from "src/utils/constants/facts";

type TransferSummaryProps = { transfer: Transfer; state: TransferState };

export const TransferSummary: React.FunctionComponent<TransferSummaryProps> = ({
  transfer,
  state,
}) => {
  const facts = getTransferFacts(state);
  const effect = EFFECT_WORDS[state.effect];
  const error = "error" in state ? state.error : null;

  return (
    <View style={styles.summary}>
      <View style={styles.title}>
        <Text style={styles.name}>{formatFileName(transfer.key)}</Text>
        <Badge
          tone={STATUS_TONES[state.status]}
          label={formatTransferStatus(state)}
        />
      </View>
      <Text style={styles.meta}>
        {transfer.storage.name} · attempt {state.attempt} ·{" "}
        {formatProgress(state.progress)}
      </Text>
      <Text style={styles.meaning}>
        {state.status === "succeeded"
          ? COMPLETION_WORDS[state.result.completion]
          : STATUS_MEANINGS[state.status]}
      </Text>
      <View role="list" accessibilityLabel="Facts">
        {TRANSFER_FACTS.map((fact) => (
          <View key={fact} role="listitem" style={styles.fact}>
            <View style={styles.factWords}>
              <Text style={styles.factLabel}>{FACT_WORDS[fact].label}</Text>
              <Text style={styles.factDescription}>
                {FACT_WORDS[fact].description}
              </Text>
            </View>
            <Badge
              tone={ANSWER_TONES[facts[fact]]}
              label={ANSWER_WORDS[facts[fact]]}
            />
          </View>
        ))}
      </View>
      <View role="note" style={styles.effect}>
        <Badge tone={EFFECT_TONES[state.effect]} label={effect.label} />
        <Text style={styles.effectText}>{effect.description}</Text>
      </View>
      {error === null ? null : (
        <View role="alert" style={styles.error}>
          <Text style={styles.errorText}>{ERROR_WORDS[error.code]}</Text>
          <Text style={styles.code}>{error.code}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  summary: { gap: 8 },
  title: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  name: { fontSize: 17, fontWeight: "600", color: COLORS.text },
  meta: { fontSize: 13, color: COLORS.muted },
  meaning: { fontSize: 13, lineHeight: 19, color: COLORS.body },
  fact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.sunken,
  },
  factWords: { flex: 1, gap: 2 },
  factLabel: { fontSize: 15, fontWeight: "500", color: COLORS.text },
  factDescription: { fontSize: 12, lineHeight: 17, color: COLORS.muted },
  effect: {
    alignItems: "flex-start",
    gap: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.sunken,
  },
  effectText: { fontSize: 13, lineHeight: 19, color: COLORS.body },
  error: { gap: 4 },
  errorText: { fontSize: 13, color: COLORS.dangerText },
  code: {
    alignSelf: "flex-start",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: COLORS.sunken,
    fontFamily: "Menlo",
    fontSize: 11,
    color: COLORS.muted,
  },
});
