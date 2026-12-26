<script lang="ts">
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";

  type Props = { icon: string };

  let { icon }: Props = $props();
</script>

<span
  aria-hidden="true"
  class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300"
>
  <BaseIcon src={icon} size="regular" />
</span>
