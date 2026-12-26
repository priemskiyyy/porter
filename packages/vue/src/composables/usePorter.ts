import { PorterError } from "@priemskiyyy/porter";
import { inject } from "vue";
import type { ComputedRef } from "vue";

import { PORTER_CONTEXT } from "src/context/PorterContext";
import type { RegisteredPorter } from "src/types/Register";

/**
 * Returns the nearest provider's Porter as a ref, starting nothing, and
 * throws when there is no provider. Augment `Register` to type it.
 *
 * @example
 * ```ts
 * const porter = usePorter();
 *
 * const handleFileSelect = (picked: File) =>
 *   porter.value.storage("photos").file(picked.name).write(source.blob(picked), { mode: "create" });
 * ```
 */
export const usePorter = (): ComputedRef<RegisteredPorter> => {
  const context = inject(PORTER_CONTEXT, undefined);

  if (context === undefined) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: "Porter composables must be used within a PorterProvider.",
    });
  }

  return context;
};
