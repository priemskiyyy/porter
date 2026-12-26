import { PorterProvider } from "@priemskiyyy/porter-react";
import { act, cleanup, render } from "@testing-library/react";
import { StrictMode, createElement, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test } from "vitest";

import { countSubscriptions, createPorter } from "src/porter.fixture";
import { PorterDevtools } from "src/react";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// The Solid plugin compiles every .tsx file in this project, so the React tree is built with createElement.
const create = () => {
  const { porter, control } = createPorter();
  const counted = countSubscriptions(porter.diagnostics);

  porter.diagnostics = counted.diagnostics;

  const tree = createElement(
    StrictMode,
    null,
    createElement(
      PorterProvider,
      { porter },
      createElement(PorterDevtools, { initialIsOpen: true }),
    ),
  );

  return { control, live: counted.live, tree };
};

test("Strict Mode mounts one panel, and unmounting leaves no listener behind", () => {
  const { control, live, tree } = create();
  const view = render(tree);
  const hosts = view.container.querySelectorAll("[data-porter-devtools]");

  expect(hosts).toHaveLength(1);
  expect(
    hosts[0]?.shadowRoot?.querySelector("[aria-label='Porter devtools']"),
  ).not.toBeNull();
  expect(live).toEqual({ snapshots: 1, events: 1 });

  view.unmount();

  expect(live).toEqual({ snapshots: 0, events: 0 });
  expect(control.calls()).toEqual([]);
});

test("on the server the wrapper renders only its empty host element and observes nothing", () => {
  const { control, live, tree } = create();

  const html = renderToString(tree);

  expect(html).toBe('<div data-porter-devtools=""></div>');
  expect(live).toEqual({ snapshots: 0, events: 0 });
  expect(control.calls()).toEqual([]);
});

test("a parent re-render keeps the panel node, its typed search and its focus", async () => {
  const { porter } = createPorter();

  let bump: () => void = () => {};

  const Application = () => {
    const [count, setCount] = useState(0);

    bump = () => setCount((current) => current + 1);

    return createElement(
      PorterProvider,
      { porter },
      createElement("p", null, count),
      createElement(PorterDevtools, { initialIsOpen: true }),
    );
  };

  const view = render(createElement(Application));
  const host = view.container.querySelector("[data-porter-devtools]");
  const root = host?.shadowRoot;
  const panel = root?.querySelector("aside");
  const search = root?.querySelector("input[type=search]");

  if (!(search instanceof HTMLInputElement)) {
    throw new Error("Expected the search box in the panel");
  }

  search.value = "typed";
  search.dispatchEvent(new Event("input", { bubbles: true }));
  search.focus();

  await act(async () => {
    bump();
  });

  expect(view.container.querySelector("p")?.textContent).toBe("1");
  expect(root?.querySelector("aside")).toBe(panel);
  expect(root?.querySelector("input[type=search]")).toBe(search);
  expect(search.value).toBe("typed");
  expect(root?.activeElement).toBe(search);
});
