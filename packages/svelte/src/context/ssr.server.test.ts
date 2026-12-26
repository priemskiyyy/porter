import { render } from "svelte/server";
import { expect, test } from "vitest";

import { createPorter, photo, tick } from "../utilities/porter.fixture.js";
import DiagnosticsHarness from "../utilities/DiagnosticsHarness.fixture.svelte";
import StatusHarness from "../utilities/StatusHarness.fixture.svelte";

test("a server render reads no transfers, whatever the Porter holds", async () => {
  const { porter } = createPorter();

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  await transfer.result;
  await tick();

  const { body } = render(StatusHarness, { props: { porter, transfer } });

  expect(typeof window).toBe("undefined");
  // Svelte marks hydration points with comments between the text parts.
  expect(body.replace(/<!--[^>]*-->/g, "")).toContain("cat.jpg:none:0:0");
});

test("a server render reads empty diagnostics, whatever the Porter holds, so no transfer id or status reaches the HTML", async () => {
  const { porter } = createPorter();

  await porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await porter
    .storage("photos")
    .file("dog.jpg")
    .write(photo(), { mode: "create" }).result;

  expect(porter.diagnostics.get().transfers).toHaveLength(2);

  const { body } = render(DiagnosticsHarness, { props: { porter } });

  expect(body.replace(/<!--[^>]*-->/g, "")).toContain("active:0:0:0:0");
});
