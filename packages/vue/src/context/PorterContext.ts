import type { ComputedRef, InjectionKey } from "vue";

import type { RegisteredPorter } from "src/types/Register";

export const PORTER_CONTEXT: InjectionKey<ComputedRef<RegisteredPorter>> =
  Symbol("porter");
