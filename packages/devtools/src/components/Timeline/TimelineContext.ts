import { createContext } from "solid-js";

import type { TimelineContextValue } from "src/types/internal/TimelineContextValue";

export const TimelineContext = createContext<TimelineContextValue>();
