import type { createPorter } from "../utilities/porter.fixture.js";

// The binding's own tests use it as an application does: registered with the Porter they render.
declare module "./Register.js" {
  interface Register {
    porter: ReturnType<typeof createPorter>["porter"];
  }
}
