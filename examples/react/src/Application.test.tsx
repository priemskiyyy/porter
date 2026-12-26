import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import type { ParcelRuntime } from "example-shared/runtime/types/ParcelRuntime";
import { Application } from "src/Application";

class IntersectionObserverStub {
  observe() {}

  disconnect() {}
}

const runtimes: ParcelRuntime[] = [];

// The bucket's speed, the server's latency and Porter's retries all run on
// the host's timers, so the tests move time instead of waiting for it.
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", IntersectionObserverStub);
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();

  for (const runtime of runtimes.splice(0)) {
    runtime.porter.dispose();
  }

  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const renderApplication = () => {
  const runtime = createParcelRuntime();

  runtimes.push(runtime);
  render(<Application runtime={runtime} />);

  return runtime;
};

const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

// A sample's button reads its name, then its size.
const send = (sample: string) => {
  fireEvent.click(
    screen.getByRole("button", { name: (name) => name.startsWith(sample) }),
  );
};

const elapse = (milliseconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(milliseconds));

const readLatest = () =>
  screen.getByRole("region", { name: "Latest transfer" });

const readFact = (label: string) =>
  within(readLatest()).getByRole("listitem", { name: label }).textContent;

const readRequests = () =>
  within(screen.getByRole("list", { name: "Requests" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

const isPressed = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed");

test("Parcel opens active, with nothing sent and a healthy lab", () => {
  renderApplication();

  expect(screen.getByText("Active")).toBeTruthy();
  expect(within(readLatest()).getByText("Nothing sent yet")).toBeTruthy();
  expect(isPressed("Create")).toBe("true");
  expect(isPressed("Fast")).toBe("true");
  expect(isPressed("Room left")).toBe("true");
});

test("a healthy upload ends shared, with all three facts true", async () => {
  const runtime = renderApplication();

  send("studio-brief.pdf");
  await elapse(2_000);

  expect(within(readLatest()).getByText("studio-brief.pdf")).toBeTruthy();
  expect(within(readLatest()).getByText("Done")).toBeTruthy();
  expect(readFact("Bytes sent")).toContain("Yes");
  expect(readFact("Bytes sent")).toContain("1.3 MB of 1.3 MB");
  expect(readFact("Stored by the bucket")).toContain("Yes");
  expect(readFact("Confirmed by Parcel")).toContain("Yes");
  expect(
    within(screen.getByRole("list", { name: "Shared files" })).getByText(
      "studio-brief.pdf",
    ),
  ).toBeTruthy();
  expect(runtime.server.files.get().map((file) => file.name)).toEqual([
    "studio-brief.pdf",
  ]);
});

test("while an upload runs, a fact not true yet is not yet, never no", async () => {
  renderApplication();

  send("walkthrough.mp4");
  await elapse(1_000);

  expect(within(readLatest()).getByText("Sending the bytes")).toBeTruthy();
  expect(readFact("Bytes sent")).toContain("Not yet");
  expect(readFact("Confirmed by Parcel")).toContain("Not yet");
});

test("a lost answer shows the file may be in the bucket, and unconfirmed", async () => {
  const runtime = renderApplication();

  press("Lose the answer");
  send("moodboard.png");
  await elapse(2_000);

  expect(within(readLatest()).getByText("Failed")).toBeTruthy();
  expect(readFact("Bytes sent")).toContain("Yes");
  expect(readFact("Stored by the bucket")).toContain("Maybe");
  expect(readFact("Confirmed by Parcel")).toContain("No");
  expect(readLatest().textContent).toContain("The connection dropped.");
  expect(readLatest().textContent).toContain("May be stored");
  expect(runtime.bucket.find("moodboard.png")).not.toBeNull();
  expect(screen.getByText("Nothing shared yet")).toBeTruthy();
  expect(readRequests()[0]).toContain("PUT /moodboard.png");
  expect(readRequests()[0]).toContain("Answer lost");
});

test("cancelling an upload halfway ends it at once, and never claims the file is gone", async () => {
  const runtime = renderApplication();

  send("walkthrough.mp4");
  await elapse(1_000);
  press("Cancel walkthrough.mp4");

  expect(within(readLatest()).getByText("Cancelled")).toBeTruthy();
  expect(readFact("Stored by the bucket")).toContain("Maybe");
  expect(readFact("Confirmed by Parcel")).toContain("No");
  expect(
    screen
      .getByRole("button", { name: "Cancel walkthrough.mp4" })
      .hasAttribute("disabled"),
  ).toBe(true);

  await elapse(5_000);

  expect(readRequests()[0]).toContain("Aborted");
  expect(runtime.bucket.find("walkthrough.mp4")).toBeNull();
  expect(runtime.server.files.get()).toEqual([]);
});

test("a create over a shared file is refused by the bucket, and an upsert replaces it", async () => {
  renderApplication();

  send("call-notes.txt");
  await elapse(1_000);
  send("call-notes.txt");
  await elapse(1_000);

  expect(within(readLatest()).getByText("Failed")).toBeTruthy();
  expect(readLatest().textContent).toContain(
    "A file with that name is already in the inbox.",
  );
  expect(readFact("Stored by the bucket")).toContain("No");
  expect(readRequests()[0]).toContain("PUT /call-notes.txt");
  expect(readRequests()[0]).toContain("412");

  press("Upsert");
  send("call-notes.txt");
  await elapse(1_000);

  expect(within(readLatest()).getByText("Done")).toBeTruthy();
  expect(readFact("Confirmed by Parcel")).toContain("Yes");
});

test("a rate limit is waited out and retried, and the fault disarms itself", async () => {
  renderApplication();

  press("Rate-limit the bucket");

  expect(isPressed("Rate-limit the bucket")).toBe("true");

  send("call-notes.txt");
  await elapse(8_000);

  expect(within(readLatest()).getByText("Done")).toBeTruthy();
  expect(
    within(readLatest()).getByText("Attempt").nextSibling?.textContent,
  ).toBe("2");
  expect(isPressed("Rate-limit the bucket")).toBe("false");
  expect(readRequests().some((request) => request?.includes("429"))).toBe(true);
});

test("a full bucket refuses the file and keeps nothing", async () => {
  renderApplication();

  press("Full");
  send("call-notes.txt");
  await elapse(1_000);

  expect(within(readLatest()).getByText("Failed")).toBeTruthy();
  expect(readLatest().textContent).toContain("The studio's bucket is full.");
  expect(readFact("Stored by the bucket")).toContain("No");
  expect(readRequests()[0]).toContain("507");
});

test("resetting the lab disarms every fault and restores its speed and quota", () => {
  renderApplication();

  press("Slow");
  press("Full");
  press("Drop the connection");
  press("Reset the lab");

  expect(isPressed("Fast")).toBe("true");
  expect(isPressed("Room left")).toBe("true");
  expect(isPressed("Drop the connection")).toBe("false");
});

test("a file of your own is checked before anything leaves the page", async () => {
  renderApplication();

  fireEvent.change(screen.getByLabelText("Choose a file of your own"), {
    target: {
      files: [new File(["PK"], "archive.zip", { type: "application/zip" })],
    },
  });
  await elapse(1_000);

  expect(within(readLatest()).getByText("archive.zip")).toBeTruthy();
  expect(readLatest().textContent).toContain(
    "Parcel takes images, videos, PDFs and text.",
  );
  expect(readFact("Stored by the bucket")).toContain("No");
  expect(screen.getByText("No requests yet")).toBeTruthy();
});

test("the studio note is saved to memory and read back with text()", async () => {
  renderApplication();

  fireEvent.change(screen.getByLabelText("Studio note"), {
    target: { value: "Print the moodboard in A3." },
  });
  press("Save note");
  await elapse(100);
  press("Read it back");
  await elapse(0);

  expect(screen.getByRole("status").textContent).toBe(
    "Print the moodboard in A3.",
  );
});

test("the storages say what each file can and cannot do", () => {
  renderApplication();

  const storages = within(screen.getByRole("list", { name: "Storages" }));
  const inbox = storages.getByRole("listitem", { name: "inbox" }).textContent;
  const notes = storages.getByRole("listitem", { name: "notes" }).textContent;

  expect(inbox).toContain("http");
  expect(inbox).toContain("write()");
  expect(inbox).toContain("text()");
  expect(inbox).not.toContain("Nothing is left out.");
  expect(notes).toContain("memory");
  expect(notes).toContain("Nothing is left out.");
});

test("every transfer is listed newest first, in either storage", async () => {
  renderApplication();

  send("call-notes.txt");
  press("Save note");
  await elapse(1_000);

  const rows = within(screen.getByRole("list", { name: "Transfers" }))
    .getAllByRole("listitem")
    .map((row) => row.textContent);

  expect(rows).toHaveLength(2);
  expect(rows[0]).toContain("studio-note.txt");
  expect(rows[0]).toContain("notes");
  expect(rows[1]).toContain("call-notes.txt");
  expect(rows[1]).toContain("inbox");
});

test("the timeline says what happened in words, newest first", async () => {
  renderApplication();

  press("Rate-limit the bucket");
  send("call-notes.txt");
  await elapse(8_000);

  const events = within(screen.getByRole("list", { name: "Timeline events" }))
    .getAllByRole("listitem")
    .map((event) => event.textContent);

  expect(events[0]).toContain("Succeeded");
  expect(events[0]).toContain("Parcel confirmed it.");
  expect(events.at(-1)).toContain("Queued");
  expect(
    events.some(
      (event) =>
        event?.includes("Attempt failed") &&
        event.includes("The bucket asked to slow down.") &&
        event.includes("Nothing stored."),
    ),
  ).toBe(true);
  expect(events.some((event) => event?.includes("Retry scheduled"))).toBe(true);
});
