import { CopyButton } from "src/components/Timeline/CopyButton";
import { formatEventTime } from "src/formatting/formatEventTime";
import { formatIsoTimestamp } from "src/formatting/formatIsoTimestamp";
import { formatTransferId } from "src/formatting/formatTransferId";
import type { RecordedEvent } from "src/types/internal/RecordedEvent";

type EventRowProps = {
  event: RecordedEvent;
};

export const EventRow = (props: EventRowProps) => {
  const isoTimestamp = () =>
    formatIsoTimestamp(props.event.timestamp) ?? undefined;

  return (
    <details class="event" data-kind={props.event.kind}>
      <summary>
        <time dateTime={isoTimestamp()} title={isoTimestamp()}>
          {formatEventTime(props.event.timestamp)}
        </time>
        <span class="event-type">{props.event.type}</span>
        <span class="event-storage">{props.event.storage ?? ""}</span>
        <span class="event-transfer" title={props.event.transfer ?? undefined}>
          {formatTransferId(props.event.transfer)}
        </span>
        <span class="event-summary" title={props.event.summary}>
          {props.event.summary}
        </span>
        <svg
          class="expand"
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden="true"
        >
          <path
            d="M2 3.5 5 6.5 8 3.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          />
        </svg>
      </summary>
      <div class="details">
        <pre>{props.event.details}</pre>
        <CopyButton text={props.event.details} />
      </div>
    </details>
  );
};
