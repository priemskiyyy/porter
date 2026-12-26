// The time of day to the second, on a 24-hour clock: "14:02:09".
export const formatClockTime = (at: number) =>
  new Date(at).toLocaleTimeString("en-GB", { hour12: false });
