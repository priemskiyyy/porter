import { PorterError } from "@priemskiyyy/porter";
import { getContext } from "svelte";

import { PORTER_CONTEXT } from "../../context/PorterContext.js";
import type { PorterContextValue } from "../../context/PorterContext.js";

export const usePorterContext = () => {
  const context = getContext<PorterContextValue | undefined>(PORTER_CONTEXT);

  if (context === undefined) {
    throw new PorterError({
      code: "INVALID_CONFIGURATION",
      message: "Porter utilities must be used within a PorterProvider.",
    });
  }

  return context;
};
