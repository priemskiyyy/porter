import { UsersThreeIcon } from "@phosphor-icons/react";
import type React from "react";

import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
import { formatBytes } from "example-shared/formatting/formatBytes";
import { formatClockTime } from "example-shared/formatting/formatClockTime";
import { EmptyState } from "src/components/EmptyState/EmptyState";
import { FileKindIcon } from "src/components/FileKindIcon/FileKindIcon";
import { useObservable } from "src/hooks/useObservable";

type SharedFilesProps = { server: ParcelServer };

export const SharedFiles: React.FunctionComponent<SharedFilesProps> = ({
  server,
}) => {
  const files = useObservable(server.files);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-semibold">Shared with the studio</h3>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          What Parcel's server confirmed. A file the bucket kept without a
          confirmation is not here.
        </p>
      </div>
      {files.length === 0 ? (
        <EmptyState
          icon={UsersThreeIcon}
          title="Nothing shared yet"
          description="A file appears once Parcel's server confirmed it."
        />
      ) : (
        <ul
          aria-label="Shared files"
          className="flex flex-col divide-y divide-zinc-200/70 dark:divide-zinc-800"
        >
          {files.map((file) => (
            <li key={file.key} className="flex items-center gap-2.5 py-2">
              <FileKindIcon contentType={file.contentType} size={18} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">
                  {file.name}
                </span>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {formatBytes(file.size)} · {formatClockTime(file.confirmed)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
