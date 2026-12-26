import type React from "react";
import type { ReactNode } from "react";

type TransferFactProps = {
  number: number;
  label: string;
  description: string;
  answer: ReactNode;
};

export const TransferFact: React.FunctionComponent<TransferFactProps> = ({
  number,
  label,
  description,
  answer,
}) => (
  <li aria-label={label} className="flex items-start gap-3 py-3">
    <span
      aria-hidden="true"
      className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100 font-mono text-sm font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
    >
      {number}
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-medium">{label}</span>
        {answer}
      </div>
      <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        {description}
      </p>
    </div>
  </li>
);
