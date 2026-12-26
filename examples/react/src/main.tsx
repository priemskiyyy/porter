import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import { Application } from "src/Application";
import "src/styles.css";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("The page has no #root element.");
}

const runtime = createParcelRuntime();

createRoot(root).render(
  <StrictMode>
    <Application runtime={runtime} />
  </StrictMode>,
);
