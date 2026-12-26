import { fireEvent, within } from "@testing-library/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createApp, nextTick } from "vue";

import { createParcelRuntime } from "example-shared/runtime/createParcelRuntime";
import type { ParcelRuntime } from "example-shared/runtime/types/ParcelRuntime";
import Application from "src/Application.vue";

const disposals: (() => void)[] = [];

// The bucket's ticks, the server's latency and Porter's retries all run on
// the host's timers, so the tests move time instead of waiting for it.
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  for (const dispose of disposals.splice(0)) {
    dispose();
  }

  vi.useRealTimers();
});

const mountApplication = () => {
  const runtime = createParcelRuntime();
  const root = document.createElement("div");
  const application = createApp(Application, { runtime });
  let isMounted = true;

  // A test may unmount first; the cleanup then leaves the app alone.
  const unmount = () => {
    if (!isMounted) {
      return;
    }

    isMounted = false;
    application.unmount();
  };

  document.body.append(root);
  application.mount(root);
  disposals.push(() => {
    unmount();
    root.remove();
    runtime.porter.dispose();
  });

  return { runtime, unmount, page: within(root) };
};

type Page = ReturnType<typeof mountApplication>["page"];

const press = (page: Page, name: string) => {
  fireEvent.click(page.getByRole("button", { name }));
};

const advance = async (milliseconds: number) => {
  await vi.advanceTimersByTimeAsync(milliseconds);
  await nextTick();
};

const readLatestTransfer = (page: Page) =>
  within(page.getByRole("region", { name: "Latest transfer" }));

const readAnswer = (page: Page, fact: string) =>
  readLatestTransfer(page)
    .getByRole("listitem", { name: fact })
    .lastElementChild?.textContent?.trim();

const readAttempt = (page: Page) =>
  readLatestTransfer(page).getByText("Attempt").nextElementSibling?.textContent;

const readSharedNames = ({ server }: ParcelRuntime) =>
  server.files.get().map((file) => file.name);

test("Parcel opens with its Porter active, in create mode, with nothing uploaded or shared", () => {
  const { page } = mountApplication();

  expect(page.getByText("Active")).toBeTruthy();
  expect(
    page.getByRole("button", { name: "Create" }).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    readLatestTransfer(page).getByText("Nothing uploaded yet"),
  ).toBeTruthy();
  expect(page.getByText("Nothing shared yet")).toBeTruthy();
});

test("the bytes sent, the bucket's commit and Parcel's confirmation arrive as three facts", async () => {
  const { page, runtime } = mountApplication();

  press(page, "Upload call-notes.txt");
  await advance(250);

  expect(readLatestTransfer(page).getByText("Being confirmed")).toBeTruthy();
  expect(readAnswer(page, "Bytes sent")).toBe("Yes");
  expect(readAnswer(page, "Stored by the bucket")).toBe("Yes");
  expect(readAnswer(page, "Confirmed by Parcel")).toBe("Not yet");
  expect(page.getByText("Nothing shared yet")).toBeTruthy();

  await advance(200);

  expect(readLatestTransfer(page).getByText("Done")).toBeTruthy();
  expect(readAnswer(page, "Confirmed by Parcel")).toBe("Yes");
  expect(readAttempt(page)).toBe("1");
  expect(
    within(page.getByRole("list", { name: "Shared files" })).getByText(
      "call-notes.txt",
    ),
  ).toBeTruthy();
  expect(readSharedNames(runtime)).toEqual(["call-notes.txt"]);
});

test("a create over a shared file sent every byte, yet the bucket kept nothing, and an upsert replaces it", async () => {
  const { page, runtime } = mountApplication();

  press(page, "Upload call-notes.txt");
  await advance(1_000);
  press(page, "Upload call-notes.txt");
  await advance(1_000);

  const latest = readLatestTransfer(page);

  expect(latest.getByText("Failed")).toBeTruthy();
  expect(readAnswer(page, "Bytes sent")).toBe("Yes");
  expect(readAnswer(page, "Stored by the bucket")).toBe("No");
  expect(readAnswer(page, "Confirmed by Parcel")).toBe("No");
  expect(latest.getByText("Nothing stored")).toBeTruthy();
  expect(latest.getByRole("note").textContent).toContain(
    "A file with that name is already in the inbox.",
  );

  press(page, "Upsert");
  await nextTick();
  press(page, "Upload call-notes.txt");
  await advance(1_000);

  expect(readLatestTransfer(page).getByText("Done")).toBeTruthy();
  expect(readSharedNames(runtime)).toEqual(["call-notes.txt"]);
});

test("cancelling midway stops the upload and says the file may be in the bucket, never that it is not", async () => {
  const { page, runtime } = mountApplication();

  press(page, "Upload walkthrough.mp4");
  await advance(1_000);

  expect(readLatestTransfer(page).getByText("Sending the bytes")).toBeTruthy();
  expect(readAnswer(page, "Bytes sent")).toBe("Not yet");

  press(page, "Cancel walkthrough.mp4");
  await nextTick();

  expect(readLatestTransfer(page).getByText("Cancelled")).toBeTruthy();
  expect(readAnswer(page, "Bytes sent")).toBe("No");
  expect(readAnswer(page, "Stored by the bucket")).toBe("Maybe");
  expect(readAnswer(page, "Confirmed by Parcel")).toBe("No");
  expect(readLatestTransfer(page).getByText("May be stored")).toBeTruthy();
  expect(
    page.queryByRole("button", { name: "Cancel walkthrough.mp4" }),
  ).toBeNull();

  await advance(5_000);

  expect(runtime.bucket.find("walkthrough.mp4")).toBeNull();
  expect(readSharedNames(runtime)).toEqual([]);
});

test("a third upload waits while two run, and the queue says so", async () => {
  const { page } = mountApplication();

  press(page, "Upload studio-brief.pdf");
  press(page, "Upload moodboard.png");
  press(page, "Upload walkthrough.mp4");
  await advance(0);

  const transfers = within(page.getByRole("list", { name: "Transfers" }));
  const queue = page.getByLabelText("Queue");

  expect(
    transfers.getByRole("listitem", { name: "walkthrough.mp4" }).textContent,
  ).toContain("Waiting");
  expect(queue.textContent).toContain("running 2");
  expect(queue.textContent).toContain("waiting 1");

  await advance(1_000);

  expect(
    transfers.getByRole("listitem", { name: "studio-brief.pdf" }).textContent,
  ).toContain("Done");
  expect(
    transfers.getByRole("listitem", { name: "walkthrough.mp4" }).textContent,
  ).toContain("Sending the bytes");
  expect(queue.textContent).toContain("waiting 0");
});

test("a rate-limited upload waits out the bucket and succeeds on its second attempt", async () => {
  const { page, runtime } = mountApplication();

  runtime.lab.arm("rate-limit");
  press(page, "Upload call-notes.txt");
  await advance(250);

  expect(readLatestTransfer(page).getByText("Retrying soon")).toBeTruthy();
  expect(readLatestTransfer(page).getByRole("note").textContent).toContain(
    "The bucket asked to slow down.",
  );
  expect(readAttempt(page)).toBe("1");

  await advance(3_000);

  expect(readLatestTransfer(page).getByText("Done")).toBeTruthy();
  expect(readAttempt(page)).toBe("2");
});

test("unmounting cancels no upload and leaves the Porter to the page that created it", async () => {
  const { page, runtime, unmount } = mountApplication();

  press(page, "Upload call-notes.txt");
  unmount();
  await vi.advanceTimersByTimeAsync(1_000);

  expect(runtime.porter.diagnostics.get().state).toBe("active");
  expect(readSharedNames(runtime)).toEqual(["call-notes.txt"]);
});
