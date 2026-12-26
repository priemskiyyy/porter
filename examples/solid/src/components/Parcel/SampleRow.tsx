import { source } from "@priemskiyyy/porter";
import type { WriteMode } from "@priemskiyyy/porter";
import { usePorter } from "@priemskiyyy/porter-solid";
import type { Component } from "solid-js";

import { formatBytes } from "example-shared/formatting/formatBytes";
import {
  ACCEPTED_CONTENT_TYPES,
  MAXIMUM_FILE_SIZE,
} from "example-shared/parcel/constants/limits";
import { createSampleFile } from "example-shared/parcel/createSampleFile";
import type { SampleFile } from "example-shared/parcel/types/SampleFile";
import { ICONS } from "example-shared/ui/constants/icons";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { BaseIcon } from "src/components/BaseIcon/BaseIcon";

type SampleRowProps = { sample: SampleFile; mode: WriteMode };

export const SampleRow: Component<SampleRowProps> = (props) => {
  const porter = usePorter();

  const handleUploadPress = () => {
    const { sample, mode } = props;

    porter()
      .storage("inbox")
      .file(sample.name)
      .write(source.blob(createSampleFile(sample)), {
        mode,
        validation: {
          size: { maximum: MAXIMUM_FILE_SIZE },
          contentTypes: ACCEPTED_CONTENT_TYPES,
        },
      });
  };

  return (
    <li class="flex items-center gap-3 px-4 py-3">
      <BaseIcon src={ICONS.file} size="large" class="text-zinc-400" />
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-sm font-semibold">{props.sample.name}</span>
        <span class="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
          {formatBytes(props.sample.size)} · {props.sample.contentType}
        </span>
      </span>
      <button
        type="button"
        aria-label={`Upload ${props.sample.name}`}
        onClick={handleUploadPress}
        class={buttonStyles({ variant: "primary", size: "small" })}
      >
        <BaseIcon src={ICONS.cloudArrowUp} size="small" />
        Upload
      </button>
    </li>
  );
};
