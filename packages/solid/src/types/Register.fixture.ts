import type { createPorter } from "src/primitives/porter.fixture";

// The binding's own tests use it as an application does: registered with the Porter they render.
declare module "src/types/Register" {
  interface Register {
    porter: ReturnType<typeof createPorter>["porter"];
  }
}
