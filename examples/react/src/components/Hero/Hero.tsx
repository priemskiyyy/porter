import { CloudArrowUpIcon, FlaskIcon } from "@phosphor-icons/react";
import type React from "react";

import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { HeroStep } from "src/components/Hero/HeroStep";
import { scrollToElement } from "src/utils/scrollToElement";

export const Hero: React.FunctionComponent = () => (
  <section
    aria-label="Overview"
    className="grid gap-6 rounded-3xl border border-teal-200 bg-linear-to-br from-teal-50 via-teal-50/70 to-amber-50/60 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center dark:border-teal-900/60 dark:from-teal-950/30 dark:via-zinc-950 dark:to-amber-950/20"
  >
    <div className="flex flex-col gap-4">
      <p className="font-mono text-sm font-semibold tracking-widest text-teal-700 uppercase dark:text-teal-300">
        A Porter demo
      </p>
      <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
        Uploads that say what they did
      </h2>
      <p className="max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
        Porter is typed file writes and uploads with honest transfer state: each
        upload reports what it sent, what the storage kept and what your server
        confirmed, and never one as another. Parcel, a studio's file inbox, runs
        its bucket and its server inside this page, so nothing leaves your
        browser.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => scrollToElement("app")}
          className={buttonStyles({ variant: "primary" })}
        >
          <CloudArrowUpIcon aria-hidden="true" size={16} weight="bold" />
          Send a file
        </button>
        <button
          type="button"
          onClick={() => scrollToElement("lab")}
          className={buttonStyles({ variant: "ghost" })}
        >
          <FlaskIcon aria-hidden="true" size={16} weight="bold" />
          Open the lab
        </button>
      </div>
    </div>
    <ol aria-label="How to use this page" className="flex flex-col gap-2.5">
      <HeroStep
        number={1}
        title="Pick a file"
        description="One of the samples, or a file of your own, for the studio's inbox."
      />
      <HeroStep
        number={2}
        title="Watch it travel"
        description="It waits, is signed, is sent and is confirmed, with its progress and a cancel button."
      />
      <HeroStep
        number={3}
        title="See what actually happened"
        description="What left the page, what the bucket kept and what the server confirmed, as three separate facts."
      />
    </ol>
  </section>
);
