import type React from "react";

import { formatBytes } from "example-shared/formatting/formatBytes";
import { createSampleFile } from "example-shared/parcel/createSampleFile";
import type { SampleFile } from "example-shared/parcel/types/SampleFile";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { FileKindIcon } from "src/components/FileKindIcon/FileKindIcon";

type SampleFileButtonProps = {
  sample: SampleFile;
  onFilePick: (file: File) => void;
};

export const SampleFileButton: React.FunctionComponent<
  SampleFileButtonProps
> = ({ sample, onFilePick }) => {
  const handlePress = () => {
    onFilePick(createSampleFile(sample));
  };

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={handlePress}
        className={buttonStyles({ size: "block" })}
      >
        <FileKindIcon contentType={sample.contentType} size={20} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-semibold">{sample.name}</span>{" "}
          <span className="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
            {formatBytes(sample.size)}
          </span>
        </span>
      </button>
    </li>
  );
};
