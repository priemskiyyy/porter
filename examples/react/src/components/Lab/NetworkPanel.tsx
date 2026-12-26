import { EraserIcon, TerminalIcon } from "@phosphor-icons/react";
import type React from "react";

import type { NetworkLog } from "example-shared/backend/types/NetworkLog";
import { formatBytes } from "example-shared/formatting/formatBytes";
import { formatDuration } from "example-shared/formatting/formatDuration";
import { formatNetworkOutcome } from "example-shared/formatting/formatNetworkOutcome";
import { getNetworkTone } from "example-shared/formatting/getNetworkTone";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { Badge } from "src/components/Badge/Badge";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { Panel } from "src/components/Panel/Panel";
import { useObservable } from "src/hooks/useObservable";

type NetworkPanelProps = { network: NetworkLog };

export const NetworkPanel: React.FunctionComponent<NetworkPanelProps> = ({
  network,
}) => {
  const entries = useObservable(network.entries);

  return (
    <Panel
      title="Network"
      icon={TerminalIcon}
      shows="Every request the page made to Parcel's server and the bucket, newest first, with what came back."
      aside={
        <button
          type="button"
          disabled={entries.length === 0}
          onClick={network.clear}
          className={buttonStyles({ size: "small" })}
        >
          <EraserIcon aria-hidden="true" size={14} weight="bold" />
          Clear
        </button>
      }
    >
      {entries.length === 0 ? (
        <EmptyState
          icon={TerminalIcon}
          title="No requests yet"
          description="An upload asks the server to sign it, sends the file to the bucket, then asks the server to confirm it."
        />
      ) : (
        <ol
          aria-label="Requests"
          className="flex max-h-[28rem] flex-col divide-y divide-zinc-200/70 overflow-y-auto text-sm dark:divide-zinc-800"
        >
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-2.5"
            >
              <span className="flex min-w-0 flex-col">
                <span className="font-mono break-all">
                  <span className="font-semibold">{entry.method}</span>{" "}
                  {entry.path}
                </span>
                <span className="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  {entry.bytes === null
                    ? "Parcel's server"
                    : `${formatBytes(entry.bytes)} to the bucket`}
                </span>
              </span>
              <Badge tone={getNetworkTone(entry.outcome)}>
                {formatNetworkOutcome(entry.outcome)}
              </Badge>
              <span className="w-16 text-right font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                {entry.ended === null
                  ? "…"
                  : formatDuration(entry.ended - entry.started)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
};
