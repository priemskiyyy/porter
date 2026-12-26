import { isFormPartName } from "src/utils/isFormPartName";

const SEPARATORS = ["/", "\\", "\u0000"];

// One name, never a path: no separator, and neither empty, `.` nor `..`; and a name a part header can carry.
export const isFileName = (name: string) =>
  name !== "" &&
  name !== "." &&
  name !== ".." &&
  !SEPARATORS.some((separator) => name.includes(separator)) &&
  isFormPartName(name);
