import { TrayIcon } from "@phosphor-icons/react";
import { useTransfers } from "@priemskiyyy/porter-react";
import type React from "react";

import { EmptyState } from "src/components/EmptyState/EmptyState";
import { UploadRow } from "src/components/Inbox/UploadRow";

export const UploadList: React.FunctionComponent = () => {
  const transfers = useTransfers();

  const uploads = transfers
    .filter((transfer) => transfer.storage.name === "inbox")
    .reverse();

  return (
    <div className="flex flex-col border-t border-zinc-200 dark:border-zinc-800">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 pt-3">
        <h3 className="text-sm font-semibold">Uploads</h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Newest first. Cancel any.
        </p>
      </div>
      {uploads.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={TrayIcon}
            title="Nothing sent yet"
            description="Pick a sample or a file of your own. It is listed here while it travels, and after."
          />
        </div>
      ) : (
        <ul
          aria-label="Uploads"
          className="flex max-h-[26rem] flex-col divide-y divide-zinc-200/70 overflow-y-auto dark:divide-zinc-800"
        >
          {uploads.map((transfer) => (
            <UploadRow key={transfer.id} transfer={transfer} />
          ))}
        </ul>
      )}
    </div>
  );
};
