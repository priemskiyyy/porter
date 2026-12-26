import { For, Show } from "solid-js";
import type { JSX } from "solid-js";

import { EventRow } from "src/components/Timeline/EventRow";
import { useTimeline } from "src/components/Timeline/useTimeline";
import { MAX_EVENT_ROWS } from "src/utils/constants/limits";

type TimelineRowsProps = {
  emptyState: JSX.Element;
};

export const TimelineRows = (props: TimelineRowsProps) => {
  const timeline = useTimeline();

  return (
    <Show
      when={timeline.filters.visibleEvents().length > 0}
      fallback={<div class="empty">{props.emptyState}</div>}
    >
      <div class="events" role="region" aria-label="Event timeline">
        <For each={timeline.filters.visibleEvents().slice(0, MAX_EVENT_ROWS)}>
          {(event) => <EventRow event={event} />}
        </For>
        <Show when={timeline.filters.visibleEvents().length > MAX_EVENT_ROWS}>
          <p class="note">
            Showing the newest {MAX_EVENT_ROWS} of{" "}
            {timeline.filters.visibleEvents().length} events
          </p>
        </Show>
      </div>
    </Show>
  );
};
