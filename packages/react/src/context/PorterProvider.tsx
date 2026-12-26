import type { PropsWithChildren } from "react";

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
export type PorterProviderProps = PropsWithChildren<{
  porter: RegisteredPorter;
}>;

/**
 * Publishes one Porter to the tree below and does nothing else: whoever
 * constructed it disposes it, so mounting starts no transfer and unmounting
 * cancels none. Augment `Register` first, or TypeScript refuses a Porter
 * typed by its own storages.
 *
 * @example
 * ```tsx
 * export const porter = new Porter({ storages: { photos } });
 *
 * declare module "@priemskiyyy/porter-react" {
 *   interface Register {
 *     porter: typeof porter;
 *   }
 * }
 *
 * <PorterProvider porter={porter}>
 *   <Application />
 * </PorterProvider>
 * ```
 */
export const PorterProvider = ({ porter, children }: PorterProviderProps) => (
  <PorterContext.Provider value={porter}>{children}</PorterContext.Provider>
);
