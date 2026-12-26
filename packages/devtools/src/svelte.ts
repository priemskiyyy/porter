import { PorterDevtools as Devtools } from "@priemskiyyy/porter-devtools";
import { usePorter } from "@priemskiyyy/porter-svelte";
import type { Attachment } from "svelte/attachments";

import type { PorterDevtoolsProps } from "src/types/internal/PorterDevtoolsProps";
import { DEFAULT_MAX_EVENTS } from "src/utils/constants/limits";

/**
 * Creates an attachment that mounts the panel for the nearest
 * `PorterProvider`. Call it during component initialization and attach it to
 * any element; it follows the provider's Porter, keeping the timeline, and
 * never mounts on the server.
 *
 * @example
 * ```svelte
 * <script lang="ts">
 *   const devtools = createDevtools();
 * </script>
 *
 * <div {@attach devtools}></div>
 * ```
 */
export const createDevtools = ({
  initialIsOpen = false,
  maxEvents = DEFAULT_MAX_EVENTS,
}: PorterDevtoolsProps = {}): Attachment<HTMLElement> => {
  const porter = usePorter();

  const devtools = new Devtools({
    porter: porter.current,
    initialIsOpen,
    maxEvents,
  });

  return (element) => {
    devtools.setPorter(porter.current);
    devtools.mount(element);

    return devtools.unmount;
  };
};
