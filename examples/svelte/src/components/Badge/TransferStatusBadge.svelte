<script lang="ts">
  import type { TransferState } from "@priemskiyyy/porter";
  import { STATUS_WORDS } from "example-shared/formatting/constants/statusWords";
  import { STATUS_ICONS } from "example-shared/ui/constants/icons";
  import { STATUS_TONES } from "example-shared/ui/constants/tones";
  import Badge from "src/components/Badge/Badge.svelte";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";

  type Props = { status: TransferState["status"] };

  let { status }: Props = $props();
</script>

<Badge tone={STATUS_TONES[status]}>
  <BaseIcon
    src={STATUS_ICONS[status]}
    size="xsmall"
    class={{ "animate-spin motion-reduce:animate-none": status === "running" }}
  />
  {STATUS_WORDS[status]}
</Badge>
