import { PorterError } from "@priemskiyyy/porter";
import { useContext } from "solid-js";
import type { Accessor } from "solid-js";

import { PorterContext } from "src/context/PorterContext";
import type { RegisteredPorter } from "src/types/Register";

/**
 * Returns the nearest provider's Porter as an accessor, starting nothing, and
 * throws when there is no provider. Augment `Register` to type it.
 *
 * @example
 * ```tsx
 * const porter = usePorter();
 *
 * const handleFileSelect = (picked: File) =>
 *   porter().storage("photos").file(picked.name).write(source.blob(picked), { mode: "create" });
 * ```
 */
export const usePorter = (): Accessor<RegisteredPorter> => {
  const context = useContext(PorterContext);

  if (context === undefined) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: "Porter primitives must be used within a PorterProvider.",
    });
  }

  return context;
};
