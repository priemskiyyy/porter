import type { Snippet } from "svelte";

import type { RegisteredPorter } from "./Register.js";

/**
 * The props of `PorterProvider`: the Porter it publishes and the content that
 * reads it.
 *
 * @example
 * ```ts
 * const props: PorterProviderProps = { porter };
 * ```
 */
export type PorterProviderProps = {
  porter: RegisteredPorter;
  children?: Snippet | undefined;
};
