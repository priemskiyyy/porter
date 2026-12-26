import { cva } from "class-variance-authority";

import type { Tone } from "example-shared/types/Tone";

/** The track a progress bar fills. */
export const PROGRESS_TRACK_CLASS_NAME =
  "h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800";

/** The filled part of a progress bar, in the tone of its transfer. */
export const progressStyles = cva(
  "h-full rounded-full transition-[width] duration-150",
  {
    variants: {
      tone: {
        neutral: "bg-zinc-400 dark:bg-zinc-500",
        positive: "bg-emerald-500",
        warning: "bg-amber-500",
        danger: "bg-rose-500",
        accent: "bg-teal-600 dark:bg-teal-400",
        info: "bg-sky-500",
      } satisfies Record<Tone, string>,
    },
    defaultVariants: { tone: "accent" },
  },
);
