import { usePorter } from "@priemskiyyy/porter-react";
import { useEffect, useRef, useState } from "react";

import type { TimelineEntry } from "src/types/TimelineEntry";
import { TIMELINE_LENGTH } from "src/utils/constants/timeline";

/** Porter's diagnostic events, newest first, from the moment it mounts. */
export const useTimeline = () => {
  const porter = usePorter();
  const [entries, setEntries] = useState<TimelineEntry[]>([]);
  const sequence = useRef(0);

  useEffect(
    () =>
      porter.diagnostics.events.subscribe((event) => {
        sequence.current += 1;

        const entry: TimelineEntry = { id: sequence.current, event };

        setEntries((current) => [entry, ...current].slice(0, TIMELINE_LENGTH));
      }),
    [porter],
  );

  const clear = () => {
    setEntries([]);
  };

  return { entries, clear };
};
