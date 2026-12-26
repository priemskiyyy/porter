import { PorterError } from "src/utils/PorterError";

export const getCount = (
  value: number,
  {
    name,
    minimum,
    maximum = Number.MAX_SAFE_INTEGER,
  }: { name: string; minimum: number; maximum?: number },
) => {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: `${name} must be a whole number from ${minimum} to ${maximum}, not ${value}.`,
    });
  }

  return value;
};
