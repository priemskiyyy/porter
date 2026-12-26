import { render } from "solid-js/web";

import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import { Application } from "src/Application";
import "src/style.css";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("The page has no #root element.");
}

const runtime = createParcelRuntime();

render(() => <Application runtime={runtime} />, root);
