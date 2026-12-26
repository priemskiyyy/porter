import type { createPorter } from "src/porter.fixture";

type TestPorter = ReturnType<typeof createPorter>["porter"];

// The wrappers' tests render each binding's provider as an application does: registered with the Porter they pass.
declare module "@priemskiyyy/porter-react" {
  interface Register {
    porter: TestPorter;
  }
}

declare module "@priemskiyyy/porter-vue" {
  interface Register {
    porter: TestPorter;
  }
}

declare module "@priemskiyyy/porter-solid" {
  interface Register {
    porter: TestPorter;
  }
}

declare module "@priemskiyyy/porter-svelte" {
  interface Register {
    porter: TestPorter;
  }
}
