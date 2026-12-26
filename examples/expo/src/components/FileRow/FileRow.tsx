import type React from "react";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { formatBytes } from "example-shared/formatting/formatBytes";
import { COLORS } from "src/utils/constants/colors";

type FileRowProps = {
  name: string;
  size: number | null;
  contentType: string | null;
  children?: ReactNode;
};

export const FileRow: React.FunctionComponent<FileRowProps> = ({
  name,
  size,
  contentType,
  children,
}) => (
  <View style={styles.row}>
    <View style={styles.names}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.meta}>
        {size === null ? "Size unknown" : formatBytes(size)} ·{" "}
        {contentType ?? "Unknown type"}
      </Text>
    </View>
    {children}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  names: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600", color: COLORS.text },
  meta: { fontFamily: "Menlo", fontSize: 12, color: COLORS.muted },
});
