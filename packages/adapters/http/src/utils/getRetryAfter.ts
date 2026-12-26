import type { HttpResponse, PorterClock } from "@priemskiyyy/porter";

// An HTTP date names a weekday and ends in GMT; Date.parse alone reads "0.5" as a date in 2000 and a zone-less one in the device's time zone.
const HTTP_DATE = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*, .+ GMT$/i;

// Retry-After is delay-seconds or an HTTP date; anything else is ignored.
export const getRetryAfter = (
  { headers }: HttpResponse,
  clock: PorterClock,
) => {
  const value = headers["retry-after"];

  if (value === undefined) {
    return undefined;
  }

  if (/^\d+$/.test(value.trim())) {
    return Number.parseInt(value, 10) * 1_000;
  }

  if (!HTTP_DATE.test(value.trim())) {
    return undefined;
  }

  const at = Date.parse(value);

  if (Number.isNaN(at)) {
    return undefined;
  }

  return Math.max(0, at - clock.now());
};
