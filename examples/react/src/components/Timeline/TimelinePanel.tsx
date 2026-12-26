import { ClockCounterClockwiseIcon, EraserIcon } from "@phosphor-icons/react";
import type React from "react";

import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { Panel } from "src/components/Panel/Panel";
import { TimelineRow } from "src/components/Timeline/TimelineRow";
import { useTimeline } from "src/hooks/useTimeline";

export const TimelinePanel: React.FunctionComponent = () => {
  const { entries, clear } = useTimeline();

  return (
    <Panel
      title="Timeline"
      icon={ClockCounterClockwiseIcon}
      shows="What Porter's diagnostics said, newest first. Events name storages and transfers, and never carry a key, a URL or a byte."
      aside={
        <button
          type="button"
          disabled={entries.length === 0}
          onClick={clear}
          className={buttonStyles({ size: "small" })}
        >
          <EraserIcon aria-hidden="true" size={14} weight="bold" />
          Clear
        </button>
      }
    >
      {entries.length === 0 ? (
        <EmptyState
          icon={ClockCounterClockwiseIcon}
          title="Nothing recorded yet"
          description="Transfers queued and started, each stage, failed attempts, retries and how each transfer ended appear here."
        />
      ) : (
        <ol
          aria-label="Timeline events"
          className="flex max-h-[28rem] flex-col divide-y divide-zinc-200/70 overflow-y-auto text-sm dark:divide-zinc-800"
        >
          {entries.map((entry) => (
            <TimelineRow key={entry.id} entry={entry} />
          ))}
        </ol>
      )}
    </Panel>
  );
};
