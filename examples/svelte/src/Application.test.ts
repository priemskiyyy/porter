import { fireEvent, within } from "@testing-library/dom";
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import Application from "src/Application.svelte";

const disposals: (() => Promise<void>)[] = [];

// The bucket's network, the server's latency and Porter's clock all run on
// the host's timers, so the tests move time instead of waiting for it.
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(async () => {
  for (const dispose of disposals.splice(0)) {
    await dispose();
  }

  vi.useRealTimers();
});

const mountApplication = () => {
  const runtime = createParcelRuntime();
  const target = document.createElement("div");

  document.body.append(target);

  const application = mount(Application, { target, props: { runtime } });

  // Effects run after mount, and unmounting tears down only what has run.
  flushSync();

  let isMounted = true;

  // A test may unmount first; the cleanup then leaves the component alone.
  const unmountApplication = async () => {
    if (!isMounted) {
      return;
    }

    isMounted = false;
    await unmount(application);
  };

  disposals.push(async () => {
    await unmountApplication();
    target.remove();
    runtime.porter.dispose();
  });

  const view = within(target);

  const press = (name: string) => {
    fireEvent.click(view.getByRole("button", { name }));
    flushSync();
  };

  const advance = async (milliseconds: number) => {
    await vi.advanceTimersByTimeAsync(milliseconds);
    flushSync();
  };

  const latestTransfer = () =>
    within(view.getByRole("region", { name: "Latest transfer" }));

  const readFact = (fact: string) =>
    latestTransfer().getByRole("listitem", { name: fact }).textContent;

  const readSharedFiles = () => {
    const list = view.queryByRole("list", { name: "Shared files" });

    if (list === null) {
      return [];
    }

    return within(list)
      .getAllByRole("listitem")
      .map((item) => (item.textContent ?? "").replace(/\s+/g, " ").trim());
  };

  return {
    runtime,
    unmountApplication,
    view,
    press,
    advance,
    latestTransfer,
    readFact,
    readSharedFiles,
  };
};

test("Parcel opens active in create mode, with nothing uploaded or shared yet", () => {
  const { view, latestTransfer } = mountApplication();

  expect(view.getByText("Active")).toBeTruthy();
  expect(
    view.getByRole("button", { name: "Create" }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(view.getByText("Nothing is shared yet.")).toBeTruthy();
  expect(latestTransfer().getByText("Nothing uploaded yet")).toBeTruthy();
});

test("the bucket's commit and Parcel's confirmation are two facts, answered one after the other", async () => {
  const { press, advance, latestTransfer, readFact, readSharedFiles } =
    mountApplication();

  press("Upload call-notes.txt");
  await advance(300);

  expect(latestTransfer().getByText(/Being confirmed/)).toBeTruthy();
  expect(readFact("Bytes sent")).toContain("Yes");
  expect(readFact("Stored by the bucket")).toContain("Yes");
  expect(readFact("Confirmed by Parcel")).toContain("Not yet");
  expect(readSharedFiles()).toEqual([]);

  await advance(300);

  expect(readFact("Confirmed by Parcel")).toContain("Yes");
  expect(latestTransfer().getByText("Stored")).toBeTruthy();
  expect(readSharedFiles()).toEqual(["call-notes.txt 4.1 KB"]);
});

test("cancelling an upload halfway ends it, and says the file may still be in the bucket", async () => {
  const { view, press, advance, latestTransfer, readFact, readSharedFiles } =
    mountApplication();

  press("Upload walkthrough.mp4");
  await advance(800);
  press("Cancel walkthrough.mp4");

  const row = within(view.getByRole("listitem", { name: "walkthrough.mp4" }));

  expect(row.getByText("Cancelled")).toBeTruthy();
  expect(row.queryByRole("button", { name: "Cancel walkthrough.mp4" })).toBe(
    null,
  );
  expect(readFact("Bytes sent")).toContain("No");
  expect(readFact("Stored by the bucket")).toContain("Maybe");
  expect(readFact("Confirmed by Parcel")).toContain("No");
  expect(latestTransfer().getByText("May be stored")).toBeTruthy();

  await advance(5_000);

  expect(readSharedFiles()).toEqual([]);
});

test("a second create of a shared file is refused by the bucket, and an upsert replaces it", async () => {
  const { press, advance, latestTransfer, readFact, readSharedFiles } =
    mountApplication();

  press("Upload call-notes.txt");
  await advance(1_000);
  press("Upload call-notes.txt");
  await advance(1_000);

  expect(latestTransfer().getByText("Failed")).toBeTruthy();
  expect(latestTransfer().getByRole("note").textContent).toContain(
    "A file with that name is already in the inbox.",
  );
  expect(latestTransfer().getByText("Nothing stored")).toBeTruthy();
  expect(readFact("Stored by the bucket")).toContain("No");

  press("Upsert");
  press("Upload call-notes.txt");
  await advance(1_000);

  expect(latestTransfer().getByText("Done")).toBeTruthy();
  expect(readFact("Confirmed by Parcel")).toContain("Yes");
  expect(readSharedFiles()).toEqual(["call-notes.txt 4.1 KB"]);
});

test("unmounting leaves the Porter and its uploads to the host", async () => {
  const { runtime, press, unmountApplication } = mountApplication();

  press("Upload call-notes.txt");
  await unmountApplication();
  await vi.advanceTimersByTimeAsync(1_000);

  expect(runtime.porter.diagnostics.get().state).toBe("active");
  expect(runtime.server.files.get().map((file) => file.name)).toEqual([
    "call-notes.txt",
  ]);
});
