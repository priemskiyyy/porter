import type { PorterSnapshot } from "@priemskiyyy/porter";

export const formatCounters = ({ running, waiting }: PorterSnapshot["queue"]) =>
  `${running} running · ${waiting} waiting`;
