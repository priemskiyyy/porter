import { PorterDevtools as Devtools } from "@priemskiyyy/porter-devtools";
import { usePorter } from "@priemskiyyy/porter-vue";
import {
  defineComponent,
  h,
  onMounted,
  onUnmounted,
  shallowRef,
  watch,
} from "vue";

import type { PorterDevtoolsProps } from "src/types/internal/PorterDevtoolsProps";
import { DEFAULT_MAX_EVENTS } from "src/utils/constants/limits";

/**
 * Mounts the panel for the nearest `PorterProvider`. Renders an empty host
 * element on the server and follows the provider's Porter after mount.
 *
 * @example
 * ```vue
 * <PorterProvider :porter="porter">
 *   <Application />
 *   <PorterDevtools v-if="isDevelopment" />
 * </PorterProvider>
 * ```
 */
export const PorterDevtools = defineComponent(
  (props: PorterDevtoolsProps) => {
    const porter = usePorter();
    const host = shallowRef<HTMLDivElement | null>(null);

    const devtools = new Devtools({
      porter: porter.value,
      initialIsOpen: props.initialIsOpen ?? false,
      maxEvents: props.maxEvents ?? DEFAULT_MAX_EVENTS,
    });

    watch(porter, (current) => devtools.setPorter(current));
    watch(
      () => props.maxEvents ?? DEFAULT_MAX_EVENTS,
      (maxEvents) => devtools.setMaxEvents(maxEvents),
    );
    onMounted(() => {
      const element = host.value;

      if (element === null) {
        return;
      }

      devtools.mount(element);
    });
    onUnmounted(devtools.unmount);

    return () => h("div", { ref: host, "data-porter-devtools": "" });
  },
  // Object props, because only they cast the shorthand `<PorterDevtools initial-is-open />` to true.
  {
    name: "PorterDevtools",
    props: { initialIsOpen: Boolean, maxEvents: Number },
  },
);
