import type { Tone } from "example-shared/types/Tone";

/** Parcel's palette on a phone: Tailwind's zinc and teal, as the web examples use them. */
export const COLORS = {
  background: "#fafafa",
  surface: "#ffffff",
  sunken: "#f4f4f5",
  border: "#e4e4e7",
  text: "#18181b",
  body: "#3f3f46",
  muted: "#71717a",
  faint: "#a1a1aa",
  accent: "#0d9488",
  onAccent: "#ffffff",
  dangerText: "#be123c",
};

/** The colour of every tone's dot and progress bar. */
export const TONE_COLORS: Record<Tone, string> = {
  neutral: "#a1a1aa",
  positive: "#10b981",
  warning: "#f59e0b",
  danger: "#f43f5e",
  accent: "#14b8a6",
  info: "#0ea5e9",
};
