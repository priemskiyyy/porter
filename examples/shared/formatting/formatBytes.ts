const UNITS = ["B", "KB", "MB", "GB"];

// Decimal units, as file managers show them.
export const formatBytes = (bytes: number) => {
  const exponent = Math.min(
    UNITS.length - 1,
    Math.floor(Math.log10(Math.max(bytes, 1)) / 3),
  );

  const value = bytes / 1000 ** exponent;

  if (exponent === 0) {
    return `${bytes} B`;
  }

  return `${value.toFixed(value < 10 ? 1 : 0)} ${UNITS[exponent] ?? "B"}`;
};
