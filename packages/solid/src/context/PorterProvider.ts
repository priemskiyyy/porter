import { createComponent, createMemo } from "solid-js";
import type { ParentProps } from "solid-js";

import { PorterContext } from "src/context/PorterContext";
import type { RegisteredPorter } from "src/types/Register";

/**
 * The props of `PorterProvider`: the Porter it publishes and the tree that
 * reads it.
 *
 * @example
 * ```tsx
 * const props: PorterProviderProps = { porter, children: <Application /> };
 * ```
 */
export type PorterProviderProps = ParentProps<{
  porter: RegisteredPorter;
}>;

/**
 * Publishes one Porter to the components below and does nothing else:
 * whoever constructed it disposes it, so mounting starts no transfer and
 * unmounting cancels none.
 *
 * @example
 * ```tsx
 * <PorterProvider porter={porter}>
 *   <Application />
 * </PorterProvider>
 * ```
 */
export const PorterProvider = (props: PorterProviderProps) =>
  createComponent(PorterContext.Provider, {
    value: createMemo(() => props.porter),
    get children() {
      return props.children;
    },
  });
