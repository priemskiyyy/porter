import { computed, defineComponent, provide } from "vue";

import { PORTER_CONTEXT } from "src/context/PorterContext";
import type { RegisteredPorter } from "src/types/Register";

/**
 * The props of `PorterProvider`: the Porter it publishes.
 *
 * @example
 * ```ts
 * const props: PorterProviderProps = { porter };
 * ```
 */
export type PorterProviderProps = {
  porter: RegisteredPorter;
};

/**
 * Publishes one Porter to the components below and does nothing else:
 * whoever constructed it disposes it, so mounting starts no transfer and
 * unmounting cancels none.
 *
 * @example
 * ```vue
 * <PorterProvider :porter="porter">
 *   <Application />
 * </PorterProvider>
 * ```
 */
export const PorterProvider = defineComponent(
  (props: PorterProviderProps, { slots }) => {
    provide(
      PORTER_CONTEXT,
      computed(() => props.porter),
    );

    return () => slots.default?.();
  },
  { name: "PorterProvider", props: ["porter"] },
);
