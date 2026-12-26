import { PorterDevtools } from "@priemskiyyy/porter-devtools/react";
import { PorterProvider } from "@priemskiyyy/porter-react";
import clsx from "clsx";
import type React from "react";

import type { ParcelRuntime } from "example-shared/runtime/types/ParcelRuntime";
import { SHOW_DEVTOOLS } from "example-shared/ui/constants/devtools";
import { PAGE_CLASS_NAME } from "example-shared/ui/styles/pageStyles";
import { Footer } from "src/components/Footer/Footer";
import { Header } from "src/components/Header/Header";
import { Hero } from "src/components/Hero/Hero";
import { InboxApp } from "src/components/Inbox/InboxApp";
import { LabPanel } from "src/components/Lab/LabPanel";
import { NetworkPanel } from "src/components/Lab/NetworkPanel";
import { Section } from "src/components/Section/Section";
import { StoragesPanel } from "src/components/Storages/StoragesPanel";
import { TimelinePanel } from "src/components/Timeline/TimelinePanel";
import { LatestTransferPanel } from "src/components/Transfer/LatestTransferPanel";
import { TransfersPanel } from "src/components/Transfers/TransfersPanel";

type ApplicationProps = { runtime: ParcelRuntime };

export const Application: React.FunctionComponent<ApplicationProps> = ({
  runtime,
}) => (
  <PorterProvider porter={runtime.porter}>
    <Header />
    <main className={clsx("flex flex-col gap-16 py-8", PAGE_CLASS_NAME)}>
      <Hero />
      <Section
        id="app"
        hint="Send moodboard.png. Latest transfer shows the bytes leave, the bucket keep them and Parcel confirm them, as three facts. Send it again as a create: the bucket itself refuses it, and nothing was replaced."
      >
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <InboxApp server={runtime.server} />
          <LatestTransferPanel />
        </div>
      </Section>
      <Section
        id="transfers"
        hint="Set the network to Slow in the lab, send walkthrough.mp4 and cancel it halfway. It ends cancelled, and the file may be in the bucket: cancelling never claims a rollback."
      >
        <TransfersPanel />
      </Section>
      <Section
        id="storages"
        hint="Save the studio note, then read it back. The notes storage reads its files, while the inbox only writes, so its files have no text() at all."
      >
        <StoragesPanel />
      </Section>
      <Section
        id="lab"
        hint="Arm Lose the answer, then send a file. The bucket kept it and its answer never came, so Porter says the file may be in the bucket instead of guessing either way."
      >
        <div className="grid gap-3 xl:grid-cols-2">
          <LabPanel lab={runtime.lab} />
          <NetworkPanel network={runtime.network} />
        </div>
      </Section>
      <Section
        id="timeline"
        hint="Arm Rate-limit the bucket, then send a file. The first attempt fails with nothing sent, a retry is scheduled after the wait the bucket asked for, and the second attempt succeeds."
      >
        <TimelinePanel />
      </Section>
    </main>
    <Footer />
    {SHOW_DEVTOOLS ? <PorterDevtools /> : null}
  </PorterProvider>
);
