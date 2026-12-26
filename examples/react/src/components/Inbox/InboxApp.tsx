import { InfoIcon, TrayIcon } from "@phosphor-icons/react";
import { PorterError, source } from "@priemskiyyy/porter";
import type { WriteMode } from "@priemskiyyy/porter";
import { usePorter } from "@priemskiyyy/porter-react";
import clsx from "clsx";
import type React from "react";
import { useState } from "react";

import type { ParcelServer } from "example-shared/backend/types/ParcelServer";
import { ERROR_WORDS } from "example-shared/formatting/constants/errorWords";
import {
  ACCEPTED_CONTENT_TYPES,
  MAXIMUM_FILE_SIZE,
} from "example-shared/parcel/constants/limits";
import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
import { noticeStyles } from "example-shared/ui/styles/noticeStyles";
import { IconTile } from "src/components/IconTile/IconTile";
import { FilePicker } from "src/components/Inbox/FilePicker";
import { NoteEditor } from "src/components/Inbox/NoteEditor";
import { SharedFiles } from "src/components/Inbox/SharedFiles";
import { StatusBar } from "src/components/Inbox/StatusBar";
import { UploadList } from "src/components/Inbox/UploadList";
import { SegmentedControl } from "src/components/SegmentedControl/SegmentedControl";
import { MODE_OPTIONS } from "src/utils/constants/modeOptions";

type InboxAppProps = { server: ParcelServer };

export const InboxApp: React.FunctionComponent<InboxAppProps> = ({
  server,
}) => {
  const porter = usePorter();
  const [mode, setMode] = useState<WriteMode>("create");
  const [refusedName, setRefusedName] = useState<string | null>(null);

  // A name from the reader's disk may hold a character no key segment can.
  const handleFilePick = (file: File) => {
    try {
      porter
        .storage("inbox")
        .file(file.name)
        .write(source.blob(file), {
          mode,
          validation: {
            size: { maximum: MAXIMUM_FILE_SIZE },
            contentTypes: ACCEPTED_CONTENT_TYPES,
          },
        });
      setRefusedName(null);
    } catch (error) {
      if (!(error instanceof PorterError) || error.code !== "INVALID_KEY") {
        throw error;
      }

      setRefusedName(file.name);
    }
  };

  return (
    <section
      aria-label="Parcel"
      className={clsx("min-w-0 overflow-hidden", CARD_CLASS_NAME)}
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <IconTile icon={TrayIcon} size="small" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold">Studio inbox</span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Files for the whole studio
          </span>
        </span>
        <div className="ml-auto">
          <SegmentedControl
            label="Write mode"
            options={MODE_OPTIONS}
            value={mode}
            onSelect={setMode}
          />
        </div>
      </header>
      <p className="flex items-start gap-2 border-b border-teal-200/70 bg-teal-50/80 px-4 py-2 text-sm text-teal-900 dark:border-teal-900/40 dark:bg-teal-950/30 dark:text-teal-200">
        <InfoIcon
          aria-hidden="true"
          size={16}
          weight="duotone"
          className="mt-0.5 shrink-0"
        />
        Parcel's server signs each file, the bucket keeps it and the server
        confirms it. A create is refused when the name is taken; an upsert
        replaces the file.
      </p>
      <div className="flex flex-col gap-3 p-4">
        <FilePicker onFilePick={handleFilePick} />
        {refusedName === null ? null : (
          <p role="alert" className={noticeStyles({ tone: "danger" })}>
            {ERROR_WORDS.INVALID_KEY} {refusedName}
          </p>
        )}
      </div>
      <UploadList />
      <div className="grid gap-3 border-t border-zinc-200 p-4 xl:grid-cols-2 dark:border-zinc-800">
        <SharedFiles server={server} />
        <NoteEditor />
      </div>
      <StatusBar />
    </section>
  );
};
