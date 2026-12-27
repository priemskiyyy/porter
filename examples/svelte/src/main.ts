import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import Application from "src/Application.svelte";
import { mount } from "svelte";
import "src/style.css";

const target = document.getElementById("root");

if (target === null) {
  throw new Error("The page has no #root element.");
}

const runtime = createParcelRuntime();

mount(Application, { target, props: { runtime } });
