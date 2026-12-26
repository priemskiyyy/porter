import { PorterProvider } from "@priemskiyyy/porter-solid";
import { cleanup, render } from "@solidjs/testing-library";
import { createComponent, createSignal } from "solid-js";
import { hydrate } from "solid-js/web";
import { afterEach, expect, test } from "vitest";

import { createPorter } from "src/porter.fixture";
import { PorterDevtools } from "src/solid";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test("the Solid wrapper mounts the panel for the provider's Porter, follows another, and removes it on cleanup", () => {
  const first = createPorter();
  const second = createPorter("second");
  const [porter, setPorter] = createSignal(first.porter);

  const { container, unmount } = render(() =>
    createComponent(PorterProvider, {
      get porter() {
        return porter();
      },
      get children() {
        return createComponent(PorterDevtools, { initialIsOpen: true });
      },
    }),
  );

  const host = document.body.querySelector("[data-porter-devtools]");

  expect(container.querySelector("[data-porter-devtools]")).toBeNull();
  expect(host?.parentElement).toBe(document.body);
  expect(host?.shadowRoot?.textContent).toContain("mock · write");
  expect(first.control.calls()).toEqual([]);

  setPorter(() => second.porter);
  expect(host?.shadowRoot?.textContent).toContain("second · write");

  unmount();
  expect(host?.shadowRoot?.childElementCount).toBe(0);
  expect(document.body.querySelector("[data-porter-devtools]")).toBeNull();
});

test("hydrating a tree that holds the wrapper still mounts the panel, in an element on the body", () => {
  const { porter } = createPorter();
  const container = document.body.appendChild(document.createElement("div"));

  // The server rendered nothing for the wrapper, so there is nothing to attach.
  Reflect.set(globalThis, "_$HY", {
    events: [],
    completed: new WeakSet(),
    r: {},
  });

  const dispose = hydrate(
    () =>
      createComponent(PorterProvider, {
        porter,
        get children() {
          return createComponent(PorterDevtools, { initialIsOpen: true });
        },
      }),
    container,
  );

  const host = document.body.querySelector("[data-porter-devtools]");

  expect(container.querySelector("[data-porter-devtools]")).toBeNull();
  expect(host?.shadowRoot?.querySelector("aside")).not.toBeNull();

  dispose();
  expect(document.body.querySelector("[data-porter-devtools]")).toBeNull();
  Reflect.deleteProperty(globalThis, "_$HY");
});
