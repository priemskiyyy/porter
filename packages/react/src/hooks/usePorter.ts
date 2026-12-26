import { PorterError } from "@priemskiyyy/porter";
import { useContext } from "react";

import { PorterContext } from "src/context/PorterContext";
import type { RegisteredPorter } from "src/types/Register";

/**
 * Returns the nearest provider's Porter, starting nothing, and throws when
 * there is no provider. Augment `Register` to type it.
 *
 * @example
 * ```tsx
 * const porter = usePorter();
 *
 * const handleFileSelect = (picked: File) => {
 *   porter.storage("photos").file(picked.name).write(source.blob(picked), { mode: "create" });
 * };
 * ```
 */
export const usePorter = (): RegisteredPorter => {
  const porter = useContext(PorterContext);

  if (porter === undefined) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: "Porter hooks must be used within a PorterProvider.",
    });
  }

  return porter;
};
