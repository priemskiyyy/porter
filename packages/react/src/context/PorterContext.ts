import { createContext } from "react";

import type { RegisteredPorter } from "src/types/Register";

export const PorterContext = createContext<RegisteredPorter | undefined>(
  undefined,
);
