import type React from "react";

import { EVENT_WORDS } from "example-shared/formatting/constants/eventWords";
import { describeEvent } from "example-shared/formatting/describeEvent";
import { formatClockTime } from "example-shared/formatting/formatClockTime";
import { EVENT_TONES } from "example-shared/ui/constants/tones";
import { tagStyles } from "example-shared/ui/styles/tagStyles";
import { Badge } from "src/components/Badge/Badge";
import type { TimelineEntry } from "src/types/TimelineEntry";

type TimelineRowProps = { entry: TimelineEntry };

export const TimelineRow: React.FunctionComponent<TimelineRowProps> = ({
  entry: { event },
}) => {
  const detail = describeEvent(event);

  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 py-2">
      <time
        dateTime={new Date(event.timestamp).toISOString()}
        className="pt-0.5 font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums"
      >
        {formatClockTime(event.timestamp)}
      </time>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <Badge tone={EVENT_TONES[event.type]}>{EVENT_WORDS[event.type]}</Badge>
        {"storage" in event ? (
          <span className={tagStyles()}>{event.storage.name}</span>
        ) : null}
        {"transfer" in event ? (
          <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
            #{event.transfer.id} · attempt {event.transfer.attempt}
          </span>
        ) : null}
        {detail === null ? null : <span className="min-w-0">{detail}</span>}
      </span>
    </li>
  );
};
