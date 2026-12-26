<script lang="ts">
  import { ICONS } from "example-shared/ui/constants/icons";
  import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
  import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";
  import PorterStateBadge from "src/components/Badge/PorterStateBadge.svelte";
  import BaseIcon from "src/components/BaseIcon/BaseIcon.svelte";
  import IconTile from "src/components/IconTile/IconTile.svelte";

  // Nothing outlives the page, so reloading it is a complete reset.
  const handleResetPress = () => {
    window.location.reload();
  };
</script>

<header
  class="sticky top-0 z-20 border-b border-zinc-200/70 bg-zinc-50/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/70"
>
  <div
    class={[
      "flex flex-wrap items-center gap-x-4 gap-y-2 py-3",
      PAGE_CLASS_NAME,
    ]}
  >
    <div class="mr-auto flex min-w-0 items-center gap-2">
      <IconTile icon={ICONS.cloudArrowUp} />
      <h1 class="text-lg font-semibold">Parcel</h1>
      <PorterStateBadge />
    </div>
    <button
      type="button"
      onclick={handleResetPress}
      class={buttonStyles({ variant: "ghost", size: "small" })}
    >
      <BaseIcon src={ICONS.retry} size="small" />
      Reset demo
    </button>
  </div>
</header>
