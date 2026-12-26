import { useTimeline } from "src/components/Timeline/useTimeline";
import { assertUnreachable } from "src/utils/assertUnreachable";

type EmptyStateVariant = "NO_MATCHES" | "PAUSED" | "WAITING";

const getEmptyStateVariant = (
  isFiltered: boolean,
  isPaused: boolean,
): EmptyStateVariant => {
  if (isFiltered) {
    return "NO_MATCHES";
  }

  if (isPaused) {
    return "PAUSED";
  }

  return "WAITING";
};

export const TimelineEmpty = () => {
  const timeline = useTimeline();

  // The button leaves with the filters, so focus goes to the search box.
  const handleClearFilters = (
    event: MouseEvent & { currentTarget: HTMLButtonElement },
  ) => {
    const search = event.currentTarget
      .closest(".timeline")
      ?.querySelector("input[type=search]");

    timeline.filters.clear();

    if (search instanceof HTMLElement) {
      search.focus();
    }
  };

  const variant = () =>
    getEmptyStateVariant(timeline.filters.isFiltered(), timeline.isPaused());

  return (
    <>
      {(() => {
        const current = variant();

        if (current === "NO_MATCHES") {
          return (
            <>
              <strong>No matching events</strong>
              <p>Try another search, or show all storages and kinds.</p>
              <button type="button" onClick={handleClearFilters}>
                Clear filters
              </button>
            </>
          );
        }

        if (current === "PAUSED") {
          return (
            <>
              <strong>Recording paused</strong>
              <p>
                Your application keeps writing. Resume to capture new events.
              </p>
            </>
          );
        }

        if (current === "WAITING") {
          return (
            <>
              <strong>Waiting for events</strong>
              <p>
                Transfers, attempts and failures appear here as your application
                writes. None of them carries a key, a URL or a byte.
              </p>
            </>
          );
        }

        return assertUnreachable(current);
      })()}
    </>
  );
};
