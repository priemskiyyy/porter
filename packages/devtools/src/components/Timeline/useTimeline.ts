import { PorterError } from "@priemskiyyy/porter";
import { useContext } from "solid-js";

import { TimelineContext } from "src/components/Timeline/TimelineContext";

export const useTimeline = () => {
  const timeline = useContext(TimelineContext);

  if (timeline === undefined) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: "Timeline parts must be rendered inside <Timeline>.",
    });
  }

  return timeline;
};
