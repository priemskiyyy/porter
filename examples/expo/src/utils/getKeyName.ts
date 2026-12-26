const SEPARATORS = ["/", "\\", "\u0000"];

// A picked file can be named anything, and Porter refuses a key segment with
// a separator, or one that is empty, `.` or `..`.
export const getKeyName = (name: string) => {
  const safe = SEPARATORS.reduce(
    (current, separator) => current.replaceAll(separator, "-"),
    name,
  );

  if (safe === "" || safe === "." || safe === "..") {
    return "untitled";
  }

  return safe;
};
