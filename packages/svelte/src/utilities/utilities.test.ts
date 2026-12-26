import { cleanup, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, expect, test } from "vitest";

import Orphan from "./Orphan.fixture.svelte";
import {
  countSubscriptions,
  createPorter,
  photo,
  tick as flush,
} from "./porter.fixture.js";
import RecorderHarness from "./RecorderHarness.fixture.svelte";
import StatusHarness from "./StatusHarness.fixture.svelte";

afterEach(cleanup);

const read = () => screen.getByText(/:/).textContent;

test("a utility outside a provider throws a PorterError that names the provider", () => {
  expect(() => render(Orphan)).toThrow(
    "Porter utilities must be used within a PorterProvider.",
  );
});

test("the utilities follow a transfer, the list and the queue to the end", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  render(StatusHarness, { porter, transfer });
  await flush();
  await tick();

  expect(read()).toBe("cat.jpg:running:1:1");

  control.held()[0]?.release();
  await transfer.result;
  await flush();
  await tick();

  expect(read()).toBe("cat.jpg:succeeded:1:0");
});

test("a new transfer and its state arrive together, never the old state with the new key", async () => {
  const { porter, control } = createPorter();

  const first = porter
    .storage("photos")
    .file("a.jpg")
    .write(photo(), { mode: "create" });

  await first.result;
  control.script({ outcome: "hold" });

  const second = porter
    .storage("photos")
    .file("b.jpg")
    .write(photo(), { mode: "create" });

  const seen: string[] = [];

  const { rerender } = render(RecorderHarness, {
    porter,
    transfer: first,
    record: (entry: string) => seen.push(entry),
  });

  await flush();
  await tick();
  await rerender({ transfer: second });
  await flush();
  await tick();

  expect(seen.filter((entry) => entry.startsWith("b.jpg"))).toEqual([
    "b.jpg:running",
  ]);

  control.held()[0]?.release();
  await second.result;
});

test("unmounting leaves no live subscription and cancels nothing", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });

  const written = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  const { live, transfer } = countSubscriptions(porter, written);
  const { unmount } = render(StatusHarness, { porter, transfer });

  await flush();
  await tick();

  expect(live).toEqual({ transfers: 1, diagnostics: 1, state: 1 });

  unmount();

  expect(live).toEqual({ transfers: 0, diagnostics: 0, state: 0 });
  expect(written.state.get().status).toBe("running");

  control.held()[0]?.release();

  expect((await written.result).status).toBe("succeeded");
});
