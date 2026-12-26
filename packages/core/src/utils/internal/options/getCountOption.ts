import { getCount } from "src/utils/internal/options/getCount";

// The fallback applies only when the option is absent, never to a bad value.
export const getCountOption = (
  value: number | undefined,
  {
    name,
    minimum,
    maximum,
    fallback,
  }: { name: string; minimum: number; maximum?: number; fallback: number },
) => {
  if (value === undefined) {
    return fallback;
  }

  return getCount(value, {
    name,
    minimum,
    ...(maximum === undefined ? {} : { maximum }),
  });
};
