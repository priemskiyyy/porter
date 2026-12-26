import type { WriteMode } from "@priemskiyyy/porter";
import type React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { COLORS } from "src/utils/constants/colors";

type ModeSwitcherProps = {
  mode: WriteMode;
  onModeSelect: (mode: WriteMode) => void;
};

const OPTIONS: { mode: WriteMode; label: string }[] = [
  { mode: "create", label: "Create" },
  { mode: "upsert", label: "Upsert" },
];

export const ModeSwitcher: React.FunctionComponent<ModeSwitcherProps> = ({
  mode,
  onModeSelect,
}) => (
  <View role="group" accessibilityLabel="Upload mode" style={styles.switcher}>
    {OPTIONS.map((option) => {
      const selected = option.mode === mode;

      return (
        <Pressable
          key={option.mode}
          accessibilityRole="button"
          accessibilityState={{ selected }}
          onPress={() => onModeSelect(option.mode)}
          style={[styles.option, selected && styles.selected]}
        >
          <Text style={[styles.label, selected && styles.selectedLabel]}>
            {option.label}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  switcher: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 999,
    backgroundColor: COLORS.border,
  },
  option: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 999,
  },
  selected: { backgroundColor: COLORS.surface },
  label: { fontSize: 13, fontWeight: "500", color: COLORS.muted },
  selectedLabel: { color: COLORS.text },
});
