import { PorterProvider } from "@priemskiyyy/porter-react";
import { registerRootComponent } from "expo";

import { Application } from "src/Application";
import { porter } from "src/storage/porter";

const Root = () => (
  <PorterProvider porter={porter}>
    <Application />
  </PorterProvider>
);

registerRootComponent(Root);
