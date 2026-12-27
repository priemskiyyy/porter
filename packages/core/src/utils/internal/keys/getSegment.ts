import { hasC1Control } from "src/utils/internal/text/hasC1Control";
import { hasControlCharacter } from "src/utils/internal/text/hasControlCharacter";
import { hasLoneSurrogate } from "src/utils/internal/text/hasLoneSurrogate";
import { PorterError } from "src/utils/PorterError";

const SEPARATORS = ["/", "\\"];

// The message never repeats the segment: it is the application's data, and an
// error travels wherever the application logs it.
export const getSegment = (segment: string) => {
  if (
    segment === "" ||
    segment === "." ||
    segment === ".." ||
    SEPARATORS.some((separator) => segment.includes(separator)) ||
    hasControlCharacter(segment) ||
    hasC1Control(segment) ||
    hasLoneSurrogate(segment)
  ) {
    throw new PorterError({ code: "INVALID_KEY" });
  }

  return segment;
};
