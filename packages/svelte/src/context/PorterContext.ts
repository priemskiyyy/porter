import type { ReadableValue } from "../types/ReadableValue.js";
import type { RegisteredPorter } from "../types/Register.js";

export type PorterContextValue = ReadableValue<RegisteredPorter>;

export const PORTER_CONTEXT = Symbol("porter");
