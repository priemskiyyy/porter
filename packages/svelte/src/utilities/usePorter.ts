import type { ReadableValue } from "../types/ReadableValue.js";
import type { RegisteredPorter } from "../types/Register.js";
import { usePorterContext } from "./internal/usePorterContext.js";

/**
 * Returns the nearest provider's Porter through `current`, starting nothing,
 * and throws when there is no provider. Augment `Register` to type it.
 *
 * @example
 * ```ts
 * const porter = usePorter();
 *
 * const handleFileSelect = (picked: File) =>
 *   porter.current.storage("photos").file(picked.name).write(source.blob(picked), { mode: "create" });
 * ```
 */
export const usePorter = (): ReadableValue<RegisteredPorter> =>
  usePorterContext();
