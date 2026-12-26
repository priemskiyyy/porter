import { useDiagnostics } from "@priemskiyyy/porter-react";
import type React from "react";
import { StyleSheet, Text, View } from "react-native";

import { PORTER_STATE_WORDS } from "example-shared/formatting/constants/porterStateWords";
import { PORTER_STATE_TONES } from "example-shared/ui/constants/tones";
import { Badge } from "src/components/Badge/Badge";
import { COLORS } from "src/utils/constants/colors";

export const Header: React.FunctionComponent = () => {
  const { state } = useDiagnostics();

  return (
    <View style={styles.header}>
      <View style={styles.logo}>
        <Text style={styles.logoText}>P</Text>
      </View>
      <Text role="heading" style={styles.title}>
        Parcel
      </Text>
      <View style={styles.status} accessibilityLiveRegion="polite">
        <Badge
          tone={PORTER_STATE_TONES[state]}
          label={PORTER_STATE_WORDS[state]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: COLORS.accent,
  },
  logoText: { fontSize: 17, fontWeight: "700", color: COLORS.onAccent },
  title: { fontSize: 24, fontWeight: "700", color: COLORS.text },
  status: { marginLeft: "auto" },
});
