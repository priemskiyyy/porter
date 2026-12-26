import { createContext } from "solid-js";
import type { Accessor } from "solid-js";

import type { RegisteredPorter } from "src/types/Register";

export const PorterContext = createContext<Accessor<RegisteredPorter>>();
