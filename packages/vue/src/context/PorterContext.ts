import type { RegisteredPorter } from "src/types/Register";
import type { ComputedRef, InjectionKey } from "vue";

export const PORTER_CONTEXT: InjectionKey<ComputedRef<RegisteredPorter>> =
  Symbol("porter");
