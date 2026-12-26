import type React from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { COLORS } from "src/utils/constants/colors";

type ButtonProps = {
  label: string;
  /** Names the button for a screen reader when its label alone is ambiguous, such as one per row. */
  accessibilityLabel?: string | undefined;
  variant: "primary" | "secondary";
  onPress: () => void;
};

export const Button: React.FunctionComponent<ButtonProps> = ({
  label,
  accessibilityLabel,
  variant,
  onPress,
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    onPress={onPress}
    style={[styles.button, styles[variant]]}
  >
    <Text style={[styles.label, variant === "primary" && styles.primaryLabel]}>
      {label}
    </Text>
  </Pressable>
);

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  primary: { backgroundColor: COLORS.text },
  secondary: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  label: { fontSize: 14, fontWeight: "600", color: COLORS.text },
  primaryLabel: { color: COLORS.onAccent },
});
