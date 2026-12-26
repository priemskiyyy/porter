<script lang="ts">
  import { source } from "@priemskiyyy/porter";
  import type { WriteMode } from "@priemskiyyy/porter";
  import { usePorter } from "@priemskiyyy/porter-svelte";
  import { formatBytes } from "example-shared/formatting/formatBytes";
  import {
    ACCEPTED_CONTENT_TYPES,
    MAXIMUM_FILE_SIZE,
  } from "example-shared/parcel/constants/limits";
  import { createSampleFile } from "example-shared/parcel/createSampleFile";
  import type { SampleFile } from "example-shared/parcel/types/SampleFile";
  import { ICONS } from "example-shared/ui/constants/icons";
  import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";

  type Props = { sample: SampleFile; mode: WriteMode };

  let { sample, mode }: Props = $props();

  const porter = usePorter();

  const handleUploadPress = () => {
    porter.current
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
</script>

<li class="flex items-center gap-3 px-4 py-2.5">
  <BaseIcon src={ICONS.file} size="large" class="text-zinc-400" />
  <span class="flex min-w-0 flex-1 flex-col">
    <span class="truncate text-sm font-semibold">{sample.name}</span>
    <span class="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
      {sample.contentType} · {formatBytes(sample.size)}
    </span>
  </span>
  <button
    type="button"
    aria-label={`Upload ${sample.name}`}
    onclick={handleUploadPress}
    class={buttonStyles({ variant: "primary", size: "small" })}
  >
    <BaseIcon src={ICONS.cloudArrowUp} size="small" />
    Upload
  </button>
</li>
