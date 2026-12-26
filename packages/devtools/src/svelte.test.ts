import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, expect, test } from "vitest";

import { createPorter, flush, photo } from "src/porter.fixture";
import Fixture from "src/svelte.fixture.svelte";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test("the Svelte attachment mounts the panel for the provider's Porter, follows another, and removes it on unmount", async () => {
  const first = createPorter();
  const second = createPorter("second");
  const view = render(Fixture, { porter: first.porter });

  await tick();

  const host = view.container.querySelector("div div");

  expect(host?.shadowRoot?.textContent).toContain("mock · write");
  expect(first.control.calls()).toEqual([]);

  await view.rerender({ porter: second.porter });
  await tick();
  expect(host?.shadowRoot?.textContent).toContain("second · write");
  expect(host?.shadowRoot?.textContent).not.toContain("mock · write");

  view.unmount();
  expect(host?.shadowRoot?.childElementCount).toBe(0);
});

test("the Svelte attachment keeps the timeline when the provider is given another Porter", async () => {
  const first = createPorter();
  const second = createPorter("second");
  const view = render(Fixture, { porter: first.porter });

  await tick();

  const host = view.container.querySelector("div div");

  const types = () =>
    Array.from(
      host?.shadowRoot?.querySelectorAll(".event-type") ?? [],
      (type) => type.textContent,
    );

  await first.porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(types()).toEqual([
    "transfer-succeeded",
    "stage-entered",
    "attempt-started",
    "transfer-queued",
  ]);

  await view.rerender({ porter: second.porter });
  await tick();

  expect(host?.shadowRoot?.textContent).toContain("second · write");
  expect(types()).toEqual([
    "transfer-succeeded",
    "stage-entered",
    "attempt-started",
    "transfer-queued",
  ]);

  await second.porter
    .storage("uploads")
    .file("dog.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(types()).toHaveLength(8);
});
