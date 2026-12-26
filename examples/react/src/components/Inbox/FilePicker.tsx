import { FolderOpenIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type React from "react";
import type { ChangeEvent } from "react";

import { SAMPLE_FILES } from "example-shared/parcel/constants/samples";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { SampleFileButton } from "src/components/Inbox/SampleFileButton";

type FilePickerProps = { onFilePick: (file: File) => void };

export const FilePicker: React.FunctionComponent<FilePickerProps> = ({
  onFilePick,
}) => {
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const [picked] = event.target.files ?? [];

    // Cleared, so choosing the same file again sends it again.
    event.target.value = "";

    if (picked === undefined) {
      return;
    }

    onFilePick(picked);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 className="text-sm font-semibold">Pick a file</h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Each sample is filler of the size it names.
        </p>
      </div>
      <ul aria-label="Sample files" className="grid gap-2 sm:grid-cols-2">
        {SAMPLE_FILES.map((sample) => (
          <SampleFileButton
            key={sample.name}
            sample={sample}
            onFilePick={onFilePick}
          />
        ))}
      </ul>
      <label
        className={clsx(
          buttonStyles({ variant: "ghost", size: "block" }),
          "cursor-pointer border border-dashed border-zinc-300 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-500 dark:border-zinc-700",
        )}
      >
        <FolderOpenIcon aria-hidden="true" size={20} weight="duotone" />
        Choose a file of your own
        <input type="file" onChange={handleFileChange} className="sr-only" />
      </label>
    </div>
  );
};
