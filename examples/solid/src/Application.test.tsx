import { fireEvent, screen, within } from "@testing-library/dom";
import { render } from "solid-js/web";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import { Application } from "src/Application";

const disposals: Array<() => void> = [];

// The bucket, the server and Porter's clock run on the host's timers, so the
// tests move time instead of waiting for it.
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  for (const dispose of disposals.splice(0)) {
    dispose();
  }

  vi.useRealTimers();
});

const renderApplication = () => {
  const runtime = createParcelRuntime();
  const root = document.createElement("div");

  document.body.append(root);

  const dispose = render(() => <Application runtime={runtime} />, root);

  let isMounted = true;

  // A test may unmount first; the cleanup then leaves the root alone.
  const unmount = () => {
    if (!isMounted) {
      return;
    }

    isMounted = false;
    dispose();
  };

  disposals.push(() => {
    unmount();
    root.remove();
    runtime.porter.dispose();
  });

  return { runtime, unmount };
};

const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

const readLatestTransfer = () =>
  screen.getByRole("region", { name: "Latest transfer" });

// The fact's badge: its only text that is exactly one of the answers.
const readAnswer = (fact: string) => {
  const item = within(readLatestTransfer()).getByRole("listitem", {
    name: fact,
  });

  return ["Yes", "Maybe", "No", "Not yet"].find(
    (answer) => within(item).queryByText(answer) !== null,
  );
};

const readEffect = () =>
  within(readLatestTransfer()).getByRole("note", { name: "Effect" })
    .textContent;

const readSharedFiles = () =>
  within(screen.getByRole("list", { name: "Shared files" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

test("Parcel opens active, in create mode, with nothing uploaded yet", () => {
  renderApplication();

  expect(screen.getByText("Active")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Create" }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    within(readLatestTransfer()).getByText("Nothing uploaded yet"),
  ).toBeTruthy();
  expect(screen.getByText("Nothing shared yet.")).toBeTruthy();
});

test("an upload is sent and stored before Parcel confirms it, and only a confirmed file is shared", async () => {
  renderApplication();

  press("Upload call-notes.txt");
  await vi.advanceTimersByTimeAsync(300);

  expect(readLatestTransfer().textContent).toContain("Being confirmed");
  expect(readAnswer("Bytes sent")).toBe("Yes");
  expect(readAnswer("Stored by the bucket")).toBe("Yes");
  expect(readAnswer("Confirmed by Parcel")).toBe("Not yet");
  expect(screen.getByText("Nothing shared yet.")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Cancel call-notes.txt" }),
  ).toBeTruthy();

  await vi.advanceTimersByTimeAsync(300);

  expect(readLatestTransfer().textContent).toContain("Done");
  expect(readAnswer("Confirmed by Parcel")).toBe("Yes");
  expect(readEffect()).toContain("Stored");
  expect(readSharedFiles()).toEqual(["call-notes.txt4.1 KB"]);
  expect(
    screen.queryByRole("button", { name: "Cancel call-notes.txt" }),
  ).toBeNull();
});

test("a second create of a shared file is refused by the bucket, with every byte sent and nothing stored", async () => {
  renderApplication();

  press("Upload call-notes.txt");
  await vi.advanceTimersByTimeAsync(1_000);
  press("Upload call-notes.txt");
  await vi.advanceTimersByTimeAsync(1_000);

  const latest = readLatestTransfer().textContent;

  expect(latest).toContain("Failed");
  expect(latest).toContain("Attempt 1");
  expect(latest).toContain("A file with that name is already in the inbox.");
  expect(latest).toContain("ALREADY_EXISTS");
  expect(readAnswer("Bytes sent")).toBe("Yes");
  expect(readAnswer("Stored by the bucket")).toBe("No");
  expect(readAnswer("Confirmed by Parcel")).toBe("No");
  expect(readEffect()).toContain("Nothing stored");
});

test("an upsert replaces the shared file the bucket holds", async () => {
  renderApplication();

  press("Upload call-notes.txt");
  await vi.advanceTimersByTimeAsync(1_000);
  press("Upsert");
  press("Upload call-notes.txt");
  await vi.advanceTimersByTimeAsync(1_000);

  expect(
    screen.getByRole("button", { name: "Upsert" }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(readLatestTransfer().textContent).toContain("Done");
  expect(readAnswer("Confirmed by Parcel")).toBe("Yes");
  expect(readSharedFiles()).toEqual(["call-notes.txt4.1 KB"]);
});

test("cancelling the video halfway says it may be in the bucket, and shares nothing", async () => {
  renderApplication();

  press("Upload walkthrough.mp4");
  await vi.advanceTimersByTimeAsync(1_000);
  press("Cancel walkthrough.mp4");

  expect(readLatestTransfer().textContent).toContain("Cancelled");
  expect(readAnswer("Bytes sent")).toBe("No");
  expect(readAnswer("Stored by the bucket")).toBe("Maybe");
  expect(readEffect()).toContain("May be stored");
  expect(
    screen.queryByRole("button", { name: "Cancel walkthrough.mp4" }),
  ).toBeNull();

  await vi.advanceTimersByTimeAsync(10_000);

  expect(screen.getByText("Nothing shared yet.")).toBeTruthy();
});

test("a third upload waits for one of the two slots, and the queue says so", async () => {
  renderApplication();

  press("Upload walkthrough.mp4");
  press("Upload moodboard.png");
  press("Upload studio-brief.pdf");
  await vi.advanceTimersByTimeAsync(100);

  const queue = screen.getByLabelText("Queue").textContent;

  expect(queue).toContain("running 2");
  expect(queue).toContain("waiting 1");
  expect(
    within(
      screen.getByRole("listitem", { name: "studio-brief.pdf" }),
    ).getByText("Waiting"),
  ).toBeTruthy();
});

test("unmounting leaves the Porter to the host, and a running upload still finishes", async () => {
  const { runtime, unmount } = renderApplication();

  press("Upload call-notes.txt");
  unmount();
  await vi.advanceTimersByTimeAsync(1_000);

  expect(runtime.porter.diagnostics.get().state).toBe("active");
  expect(runtime.server.files.get().map((file) => file.name)).toEqual([
    "call-notes.txt",
  ]);
});
