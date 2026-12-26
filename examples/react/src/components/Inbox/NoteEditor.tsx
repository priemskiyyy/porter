import { BookOpenTextIcon, FloppyDiskIcon } from "@phosphor-icons/react";
import { source } from "@priemskiyyy/porter";
import type { ReadResult } from "@priemskiyyy/porter";
import {
  usePorter,
  useTransfer,
  useTransfers,
} from "@priemskiyyy/porter-react";
import type React from "react";
import { useId, useState } from "react";

import { formatTransferStatus } from "example-shared/formatting/formatTransferStatus";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { StatusBadge } from "src/components/Badge/StatusBadge";
import { NoteAnswer } from "src/components/Inbox/NoteAnswer";
import { NOTE_MAXIMUM, NOTE_NAME } from "src/utils/constants/notes";

const INITIAL_NOTE = "Moodboard approved. The walkthrough goes out on Friday.";

export const NoteEditor: React.FunctionComponent = () => {
  const porter = usePorter();
  const transfers = useTransfers();
  const noteId = useId();
  const [text, setText] = useState(INITIAL_NOTE);
  const [answer, setAnswer] = useState<ReadResult<string> | null>(null);

  const note = porter.storage("notes").file(NOTE_NAME);

  const saved =
    transfers.filter((transfer) => transfer.storage.name === "notes").at(-1) ??
    null;

  const state = useTransfer(saved);

  const handleSavePress = () => {
    note.write(
      source.bytes(new TextEncoder().encode(text), {
        name: NOTE_NAME,
        contentType: "text/plain",
      }),
      { mode: "upsert" },
    );
  };

  const handleReadPress = async () => {
    setAnswer(await note.text({ size: { maximum: NOTE_MAXIMUM } }));
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">
            <label htmlFor={noteId}>Studio note</label>
          </h3>
          {state === null ? null : (
            <StatusBadge
              status={state.status}
              label={formatTransferStatus(state)}
            />
          )}
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Saved to the notes storage, in this page's memory, and read back with{" "}
          <code className="font-mono text-xs">text()</code>.
        </p>
      </div>
      <textarea
        id={noteId}
        rows={3}
        maxLength={500}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="w-full resize-y rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-2 focus-visible:outline-teal-500 dark:border-zinc-700 dark:bg-zinc-900"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSavePress}
          className={buttonStyles({ size: "small" })}
        >
          <FloppyDiskIcon aria-hidden="true" size={14} weight="bold" />
          Save note
        </button>
        <button
          type="button"
          onClick={handleReadPress}
          className={buttonStyles({ size: "small" })}
        >
          <BookOpenTextIcon aria-hidden="true" size={14} weight="bold" />
          Read it back
        </button>
      </div>
      <NoteAnswer answer={answer} />
    </div>
  );
};
