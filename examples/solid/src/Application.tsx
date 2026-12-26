import { PorterDevtools } from "@priemskiyyy/porter-devtools/solid";
import { PorterProvider } from "@priemskiyyy/porter-solid";
import type { Component } from "solid-js";

import type { ParcelRuntime } from "example-shared/runtime/types/ParcelRuntime";
import { SHOW_DEVTOOLS } from "example-shared/ui/constants/devtools";
import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";
import { Header } from "src/components/Header/Header";
import { ParcelApp } from "src/components/Parcel/ParcelApp";
import { LatestTransferPanel } from "src/components/Transfer/LatestTransferPanel";

type ApplicationProps = { runtime: ParcelRuntime };

export const Application: Component<ApplicationProps> = (props) => {
  return (
    <PorterProvider porter={props.runtime.porter}>
      <Header />
      <main class={`flex flex-col gap-6 py-8 ${PAGE_CLASS_NAME}`}>
        <div class="flex max-w-3xl flex-col gap-2">
          <h2 class="text-2xl font-semibold tracking-tight sm:text-3xl">
            Parcel on Solid
          </h2>
          <p class="text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            The studio's inbox from the React example, written with Solid
            accessors. Upload a sample file and its transfer lands under Latest
            transfer, where the bytes sent, what the bucket stored and what
            Parcel confirmed stay three separate facts.
          </p>
        </div>
        <div class="grid items-start gap-4 lg:grid-cols-2">
          <ParcelApp server={props.runtime.server} />
          <LatestTransferPanel />
        </div>
      </main>
      {SHOW_DEVTOOLS ? <PorterDevtools /> : null}
    </PorterProvider>
  );
};
