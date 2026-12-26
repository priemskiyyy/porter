import clsx from "clsx";
import type React from "react";

import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";

export const Footer: React.FunctionComponent = () => (
  <footer className="border-t border-zinc-200/70 dark:border-zinc-800">
    <div
      className={clsx(
        "flex flex-wrap items-center gap-x-4 gap-y-1 py-8 text-sm text-zinc-500 dark:text-zinc-400",
        PAGE_CLASS_NAME,
      )}
    >
      <span>
        The bucket and Parcel's server run inside this page, behind Porter's
        real HTTP and memory adapters, so nothing leaves your browser.
      </span>
      <a
        href="https://github.com/priemskiyyy/porter"
        className="underline-offset-2 hover:underline sm:ml-auto"
      >
        Porter on GitHub
      </a>
    </div>
  </footer>
);
