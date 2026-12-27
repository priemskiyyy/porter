import { Porter } from "@priemskiyyy/porter";
import type {
  PorterDiagnosticEvent,
  PorterDiagnostics,
  PorterSnapshot,
  TransferSummary,
} from "@priemskiyyy/porter";
import { createMockStorage, createTestClock } from "@priemskiyyy/porter/mock";
import type { MockAttempt } from "@priemskiyyy/porter/mock";
import { fireEvent, within } from "@testing-library/dom";
import {
  countSubscriptions,
  createPorter,
  flush,
  photo,
} from "src/porter.fixture";
import { PorterDevtools } from "src/PorterDevtools";
import type { PorterDevtoolsOptions } from "src/types/PorterDevtoolsOptions";
import { afterEach, expect, test, vi } from "vitest";

const SECRET = "secret-customer-name";
const PREFERENCES_KEY = "@priemskiyyy/porter-devtools";

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

const mountDevtools = (options: PorterDevtoolsOptions) => {
  const host = document.body.appendChild(document.createElement("div"));
  const devtools = new PorterDevtools(options);

  devtools.mount(host);

  // Queries need an element; the shadow root's only child is the application root.
  const view = () => {
    const root = host.shadowRoot?.firstElementChild;

    if (!(root instanceof HTMLElement)) {
      throw new Error("Expected the devtools root inside the shadow root");
    }

    return within(root);
  };

  const text = () => host.shadowRoot?.textContent ?? "";

  const panel = () =>
    view().getByRole("complementary", { name: "Porter devtools" });

  const launcherDot = () =>
    view()
      .getByRole("button", { name: /^Open Porter devtools/ })
      .querySelector(".dot")
      ?.getAttribute("data-state");

  const rows = () =>
    Array.from(
      view().queryByLabelText("Event timeline")?.querySelectorAll("details") ??
        [],
    );

  const types = () =>
    rows().map((row) => row.querySelector(".event-type")?.textContent);

  const transfers = () =>
    Array.from(
      view()
        .getByRole("region", { name: "Porter transfers" })
        .querySelectorAll("tbody tr"),
      (row) => Array.from(row.children, (cell) => cell.textContent),
    );

  return {
    host,
    devtools,
    view,
    text,
    panel,
    launcherDot,
    rows,
    types,
    transfers,
  };
};

test("the panel reads only diagnostics: given nothing else, it shows the storages, the queue and a running transfer", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });

  const transfer = porter
    .storage("uploads")
    .file(`${SECRET}.jpg`)
    .write(photo(), { mode: "create" });

  await flush();

  const { devtools, view, text, panel, transfers } = mountDevtools({
    porter: { diagnostics: porter.diagnostics },
    initialIsOpen: true,
  });

  expect(panel().querySelector(".status")?.textContent).toBe("active");
  expect(panel().querySelector(".counters")?.textContent).toBe(
    "1 running · 0 waiting",
  );

  const storage = within(
    view().getByRole("navigation", { name: "Porter storages" }),
  ).getByRole("button", { name: /uploads/ });

  expect(storage.textContent).toBe(
    "uploadsmock · write, stat, read, remove, accesssources bytes, blob · modes create, upsert",
  );
  expect(transfers()).toEqual([
    ["1", "uploads", "running", "1", "0 of 5 B", "none", ""],
  ]);
  // Events never replay, so what happened before mounting is not on the timeline.
  expect(view().getByText("Waiting for events")).toBeTruthy();
  expect(text()).not.toContain(SECRET);

  // Observing wrote, read and cancelled nothing.
  expect(control.calls()).toEqual([`write:${SECRET}.jpg`]);
  expect(control.held()).toHaveLength(1);
  expect(transfer.state.get().status).toBe("running");

  control.held()[0]?.release();
  await transfer.result;
  devtools.unmount();
});

test("the panel follows the Porter as it writes, newest event first, and never shows a key", async () => {
  const { porter } = createPorter();

  const { devtools, text, panel, types, transfers } = mountDevtools({
    porter,
    initialIsOpen: true,
  });

  await porter
    .storage("uploads")
    .file(`${SECRET}.jpg`)
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(types()).toEqual([
    "transfer-succeeded",
    "stage-entered",
    "attempt-started",
    "transfer-queued",
  ]);
  expect(transfers()).toEqual([
    ["1", "uploads", "succeeded", "1", "5 of 5 B", "committed", ""],
  ]);
  expect(panel().querySelector(".counters")?.textContent).toBe(
    "0 running · 0 waiting",
  );
  expect(text()).not.toContain(SECRET);
  devtools.unmount();
});

test("selecting a storage narrows the transfers and the timeline to it, keeps what belongs to no storage, and All storages brings everything back", async () => {
  const porter = new Porter({
    storages: {
      photos: createMockStorage().storage,
      backups: createMockStorage().storage,
    },
    clock: createTestClock(),
  });

  const { devtools, view, rows, transfers } = mountDevtools({
    porter,
    initialIsOpen: true,
  });

  await porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await porter
    .storage("backups")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  porter.dispose();
  await flush();

  expect(rows()).toHaveLength(9);

  fireEvent.click(view().getByRole("button", { name: /^backups/ }));

  expect(transfers().map(([id, storage]) => [id, storage])).toEqual([
    ["2", "backups"],
  ]);
  expect(
    rows().map((row) => row.querySelector(".event-storage")?.textContent),
  ).toEqual(["", "backups", "backups", "backups", "backups"]);
  // A disposed Porter explains why a storage went quiet.
  expect(rows()[0]?.textContent).toContain("porter-disposed");

  fireEvent.click(view().getByRole("button", { name: /All storages/ }));

  expect(rows()).toHaveLength(9);
  expect(transfers()).toHaveLength(2);
  expect(
    view()
      .getByRole("button", { name: /All storages/ })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  devtools.unmount();
});

test("a failure is an error: it fills the error chip, matches the search, and lights the launcher until the panel shows it", async () => {
  const { porter, control } = createPorter();

  const { devtools, view, host, panel, launcherDot, rows, types } =
    mountDevtools({
      porter,
      initialIsOpen: true,
    });

  fireEvent.keyDown(panel(), { key: "Escape" });
  expect(launcherDot()).toBe("active");

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });
  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(launcherDot()).toBe("error");
  fireEvent.click(
    view().getByRole("button", { name: "Open Porter devtools, 2 new errors" }),
  );
  expect(host.shadowRoot?.activeElement).toBe(panel());

  const kinds = view().getByRole("group", { name: "Event kinds" });

  fireEvent.click(within(kinds).getByRole("button", { name: "Errors 2" }));
  expect(
    rows().map((row) => row.querySelector(".event-summary")?.textContent),
  ).toEqual([
    "UNAUTHORIZED · effect none",
    "attempt 1 · UNAUTHORIZED · effect none",
  ]);

  fireEvent.input(view().getByRole("searchbox", { name: "Filter events" }), {
    target: { value: "nothing matches this" },
  });
  expect(view().getByText("No matching events")).toBeTruthy();
  fireEvent.click(view().getByRole("button", { name: "Clear filters" }));
  expect(types()).toEqual([
    "transfer-failed",
    "attempt-failed",
    "attempt-started",
    "transfer-queued",
  ]);

  // An error that was on screen while the panel was open has been seen.
  fireEvent.keyDown(panel(), { key: "Escape" });
  expect(launcherDot()).toBe("active");
  devtools.unmount();
});

test("a write that succeeded does not light the launcher", async () => {
  const { porter } = createPorter();
  const { devtools, launcherDot } = mountDevtools({ porter });

  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(launcherDot()).toBe("active");
  devtools.unmount();
});

test("pausing stops recording, resuming continues it, clearing forgets everything, maxEvents caps the log, and none of it touches the Porter", async () => {
  const { porter, control } = createPorter();

  const { devtools, view, rows, types, transfers } = mountDevtools({
    porter,
    initialIsOpen: true,
    maxEvents: 3,
  });

  const write = (name: string) =>
    porter.storage("uploads").file(name).write(photo(), { mode: "create" })
      .result;

  await write("a.jpg");
  await flush();

  // Three is the limit, so the oldest of four events is gone.
  expect(types()).toEqual([
    "transfer-succeeded",
    "stage-entered",
    "attempt-started",
  ]);

  fireEvent.click(view().getByRole("button", { name: "Pause" }));
  await write("b.jpg");
  await flush();

  expect(
    rows().map((row) => row.querySelector(".event-transfer")?.textContent),
  ).toEqual(["1", "1", "1"]);
  // The snapshot is not the timeline: it stays live while recording is paused.
  expect(transfers()).toHaveLength(2);

  fireEvent.click(view().getByRole("button", { name: "Clear" }));
  await flush();
  expect(view().getByText("Recording paused")).toBeTruthy();

  fireEvent.click(view().getByRole("button", { name: "Resume" }));
  await write("c.jpg");
  await flush();

  expect(
    rows().map((row) => row.querySelector(".event-transfer")?.textContent),
  ).toEqual(["3", "3", "3"]);
  expect(control.calls()).toEqual([
    "write:a.jpg",
    "write:b.jpg",
    "write:c.jpg",
  ]);

  devtools.setMaxEvents(1);
  await flush();
  expect(types()).toEqual(["transfer-succeeded"]);
  devtools.unmount();
});

test("an empty panel says it is waiting for events and has no transfers", () => {
  const { porter } = createPorter();
  const { devtools, view } = mountDevtools({ porter, initialIsOpen: true });

  expect(view().getByText("Waiting for events")).toBeTruthy();
  expect(view().getByText("No transfers")).toBeTruthy();
  devtools.unmount();
});

test("the launcher opens the panel, the panel resizes and docks, Escape closes it, and the state is remembered", () => {
  const { porter } = createPorter();
  const first = mountDevtools({ porter });

  expect(
    first.view().queryByRole("complementary", { name: "Porter devtools" }),
  ).toBeNull();
  fireEvent.click(
    first.view().getByRole("button", { name: "Open Porter devtools" }),
  );

  const panel = first.panel();

  expect(first.host.shadowRoot?.activeElement).toBe(panel);

  const handle = () =>
    first.view().getByRole("separator", { name: "Resize devtools" });

  fireEvent.keyDown(handle(), { key: "ArrowUp" });
  expect(panel.style.height).toBe("444px");
  fireEvent.click(
    first.view().getByRole("button", { name: "Dock to the right" }),
  );
  expect(panel.dataset.position).toBe("right");
  fireEvent.keyDown(handle(), { key: "ArrowLeft" });
  expect(panel.style.width).toBe("544px");
  fireEvent.click(
    first.view().getByRole("button", { name: "Dock to the bottom" }),
  );
  expect(panel.style.height).toBe("444px");
  fireEvent.keyDown(panel, { key: "Escape" });

  const launcher = first
    .view()
    .getByRole("button", { name: "Open Porter devtools" });

  expect(first.host.shadowRoot?.activeElement).toBe(launcher);
  expect(localStorage.getItem(PREFERENCES_KEY)).toBe(
    JSON.stringify({
      isOpen: false,
      height: 444,
      position: "bottom",
      width: 544,
    }),
  );
  first.devtools.unmount();

  // The remembered state wins over the option, and restoring never steals focus.
  const second = mountDevtools({ porter, initialIsOpen: true });

  expect(
    second.view().getByRole("button", { name: "Open Porter devtools" }),
  ).toBeTruthy();
  expect(second.host.shadowRoot?.activeElement).toBeNull();
  second.devtools.unmount();
});

test("a storage that refuses every access still renders, docks and closes the panel", () => {
  const refuse = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };

  vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);

  const { porter } = createPorter();

  const { devtools, view, panel } = mountDevtools({
    porter,
    initialIsOpen: true,
  });

  fireEvent.click(view().getByRole("button", { name: "Dock to the right" }));
  expect(panel().dataset.position).toBe("right");
  fireEvent.keyDown(panel(), { key: "Escape" });
  expect(
    view().getByRole("button", { name: "Open Porter devtools" }),
  ).toBeTruthy();
  devtools.unmount();
});

test("setPorter follows another Porter, history survives a remount, and mounting twice throws", async () => {
  const original = createPorter();
  const replacement = createPorter("replacement");

  const { devtools, host, view, rows } = mountDevtools({
    porter: original.porter,
    initialIsOpen: true,
  });

  const write = (porter: typeof original.porter) =>
    porter.storage("uploads").file("cat.jpg").write(photo(), { mode: "create" })
      .result;

  await write(original.porter);
  await flush();

  expect(rows()).toHaveLength(4);
  expect(() => devtools.mount(host)).toThrow(
    expect.objectContaining({
      name: "PorterError",
      code: "INVALID_CONFIGURATION",
      message: "Porter devtools are already mounted. Call unmount() first.",
    }),
  );

  devtools.setPorter(replacement.porter);
  await write(replacement.porter);
  await write(original.porter);
  await flush();

  // Both write the same story, so only the count tells whether the old one is still heard.
  expect(rows()).toHaveLength(8);
  expect(
    view().getByRole("navigation", { name: "Porter storages" }).textContent,
  ).toContain("replacement · write");

  devtools.unmount();
  devtools.unmount();
  expect(host.shadowRoot?.childElementCount).toBe(0);
  devtools.mount(host);

  expect(rows()).toHaveLength(8);
  devtools.unmount();
});

test("unmounting stops observing, so nothing is recorded or leaked afterwards", async () => {
  const { porter } = createPorter();
  const { live, diagnostics } = countSubscriptions(porter.diagnostics);

  const { devtools, host, view } = mountDevtools({
    porter: { diagnostics },
    initialIsOpen: true,
  });

  expect(live).toEqual({ snapshots: 1, events: 1 });

  devtools.unmount();

  expect(live).toEqual({ snapshots: 0, events: 0 });

  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  devtools.mount(host);

  expect(view().getByText("Waiting for events")).toBeTruthy();
  devtools.unmount();
});

test("copying an event puts its JSON on the clipboard, and says so until the pointer leaves", async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>(() =>
    Promise.resolve(),
  );

  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });

  const { porter } = createPorter();
  const events: PorterDiagnosticEvent[] = [];

  porter.diagnostics.events.subscribe((event) => {
    events.push(event);
  });

  const { devtools, rows } = mountDevtools({ porter, initialIsOpen: true });

  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  const [newest] = rows();

  if (newest === undefined) {
    throw new Error("Expected a recorded event");
  }

  newest.open = true;

  const copy = within(newest).getByRole("button", { name: "Copy" });

  fireEvent.click(copy);
  await flush();

  expect(writeText.mock.calls).toEqual([
    [JSON.stringify(events.at(-1), null, 2)],
  ]);
  expect(copy.textContent).toBe("Copied");
  fireEvent.pointerLeave(copy);
  expect(copy.textContent).toBe("Copy");

  Reflect.deleteProperty(navigator, "clipboard");
  devtools.unmount();
});

test("names are shown as text, never parsed as markup", () => {
  const { storage } = createMockStorage();

  const porter = new Porter({
    storages: {
      "<b>bold</b>": { ...storage, name: "<img src=x onerror=alert(1)>" },
    },
  });

  const { devtools, host, text } = mountDevtools({
    porter,
    initialIsOpen: true,
  });

  expect(host.shadowRoot?.querySelector("img")).toBeNull();
  expect(host.shadowRoot?.querySelector("b")).toBeNull();
  expect(text()).toContain("<b>bold</b>");
  expect(text()).toContain("<img src=x onerror=alert(1)>");
  devtools.unmount();
});

const queueBulk = (count: number) => {
  const { storage, control } = createMockStorage();

  const porter = new Porter({
    storages: { uploads: storage },
    clock: createTestClock({ now: 1_760_000_000_000 }),
    limits: { concurrency: 3, queue: count },
  });

  control.script(
    ...Array.from({ length: count }, (): MockAttempt => ({ outcome: "hold" })),
  );

  const reads = { snapshots: 0 };

  // Each snapshot read builds every transfer's summary, so the reads are the cost of a bulk queue.
  const diagnostics: PorterDiagnostics = {
    ...porter.diagnostics,
    get: () => {
      reads.snapshots += 1;

      return porter.diagnostics.get();
    },
  };

  const queue = () => {
    for (let index = 0; index < count; index += 1) {
      porter
        .storage("uploads")
        .file(`k${index}.jpg`)
        .write(photo(), { mode: "create" });
    }
  };

  return { porter, diagnostics, reads, queue };
};

test("a bulk queue with the panel open reads the snapshot once per burst, not once per write", async () => {
  const { porter, diagnostics, reads, queue } = queueBulk(300);

  const { devtools } = mountDevtools({
    porter: { diagnostics },
    initialIsOpen: true,
  });

  const mounted = reads.snapshots;

  queue();

  expect(reads.snapshots).toBe(mounted);

  await flush();

  expect(reads.snapshots).toBeLessThan(mounted + 10);
  porter.dispose();
  devtools.unmount();
});

test("a bulk queue renders only the newest transfers and events, and says how many it hides", async () => {
  const { porter, diagnostics, queue } = queueBulk(300);

  const { devtools, text, rows, transfers } = mountDevtools({
    porter: { diagnostics },
    initialIsOpen: true,
    maxEvents: 1_000,
  });

  queue();
  await flush();

  const shown = transfers();

  expect(shown).toHaveLength(100);
  expect(shown[0]?.[0]).toBe("201");
  expect(shown.at(-1)?.[0]).toBe("300");
  expect(rows()).toHaveLength(100);
  expect(text()).toContain("Showing the newest 100 of 300 transfers");
  expect(text()).toContain("Showing the newest 100 of 303 events");
  expect(text()).toContain("303 / 303");
  porter.dispose();
  devtools.unmount();
});

test("a snapshot update still pending from the old Porter never overwrites the new Porter's", async () => {
  const original = createPorter();
  const replacement = createPorter("replacement");

  const { devtools, view, transfers } = mountDevtools({
    porter: original.porter,
    initialIsOpen: true,
  });

  original.control.script({ outcome: "hold" });
  original.porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  devtools.setPorter(replacement.porter);
  await flush();

  expect(transfers()).toEqual([]);
  expect(
    view().getByRole("navigation", { name: "Porter storages" }).textContent,
  ).toContain("replacement · write");
  original.porter.dispose();
  devtools.unmount();
});

test.each(["pointerup", "pointercancel", "lostpointercapture"])(
  "a %s ends the resize drag, so a later plain pointer move resizes nothing",
  (ending) => {
    const { porter } = createPorter();
    const { devtools, view } = mountDevtools({ porter, initialIsOpen: true });
    const handle = view().getByRole("separator", { name: "Resize devtools" });

    // jsdom has no pointer capture.
    handle.setPointerCapture = () => {};

    fireEvent.pointerDown(handle, { clientY: 500, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 480, pointerId: 1 });
    expect(handle.getAttribute("aria-valuenow")).toBe("440");

    fireEvent(handle, new Event(ending, { bubbles: true, composed: true }));
    fireEvent.pointerMove(handle, { clientY: 300, pointerId: 1, buttons: 0 });

    expect(handle.getAttribute("aria-valuenow")).toBe("440");
    devtools.unmount();
  },
);

test("a panel that cannot render shows one line, contains the failure, and still unmounts", async () => {
  const { porter } = createPorter();
  const listeners = new Set<() => void>();
  let current: PorterSnapshot = porter.diagnostics.get();

  const diagnostics: PorterDiagnostics = {
    get: () => current,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    events: porter.diagnostics.events,
  };

  const { devtools, host, text } = mountDevtools({
    porter: { diagnostics },
    initialIsOpen: true,
  });

  expect(host.shadowRoot?.querySelector("aside")).not.toBeNull();

  current = {
    ...current,
    get transfers(): TransferSummary[] {
      throw new Error("The snapshot broke its contract.");
    },
  };

  for (const listener of listeners) {
    listener();
  }

  await flush();

  expect(host.shadowRoot?.querySelector("aside")).toBeNull();
  expect(host.shadowRoot?.querySelector("[role=alert]")?.textContent).toBe(
    "Porter devtools failed to render. Your application is not affected.",
  );
  expect(text()).not.toContain("The snapshot broke");
  expect(() => devtools.unmount()).not.toThrow();
});

test("a clock that answers a date beyond the range of a Date still gives a timeline of rows, with placeholders for the time", async () => {
  const { storage } = createMockStorage();

  const porter = new Porter({
    storages: { uploads: storage },
    clock: createTestClock({ now: 9e15 }),
  });

  const { devtools, rows } = mountDevtools({ porter, initialIsOpen: true });

  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(
    rows().map((row) => [
      row.querySelector("time")?.textContent,
      row.querySelector("time")?.hasAttribute("datetime"),
    ]),
  ).toEqual([
    ["--:--:--.---", false],
    ["--:--:--.---", false],
    ["--:--:--.---", false],
    ["--:--:--.---", false],
  ]);
  devtools.unmount();
});

test("mounting on an element that cannot hold a shadow root throws INVALID_CONFIGURATION and leaves the panel mountable elsewhere", () => {
  const { porter } = createPorter();
  const closed = document.body.appendChild(document.createElement("div"));
  const devtools = new PorterDevtools({ porter, initialIsOpen: true });

  closed.attachShadow({ mode: "closed" });

  expect(() => devtools.mount(closed)).toThrow(
    expect.objectContaining({
      name: "PorterError",
      code: "INVALID_CONFIGURATION",
      message:
        "Porter devtools need an element that can host an open shadow root.",
    }),
  );

  const host = document.body.appendChild(document.createElement("div"));

  devtools.mount(host);
  expect(host.shadowRoot?.querySelector("aside")).not.toBeNull();
  devtools.unmount();
});

test.each([false, true])(
  "mounting with initialIsOpen %s writes no preference until the user acts",
  (initialIsOpen) => {
    const { porter } = createPorter();
    const { devtools, view } = mountDevtools({ porter, initialIsOpen });

    expect(localStorage.getItem(PREFERENCES_KEY)).toBeNull();

    if (initialIsOpen) {
      fireEvent.keyDown(
        view().getByRole("complementary", { name: "Porter devtools" }),
        { key: "Escape" },
      );
    } else {
      fireEvent.click(
        view().getByRole("button", { name: "Open Porter devtools" }),
      );
    }

    expect(localStorage.getItem(PREFERENCES_KEY)).toBe(
      JSON.stringify({ isOpen: !initialIsOpen }),
    );
    devtools.unmount();
  },
);

test("the resize handle states its range and value in words, and the timeline is a labelled region", async () => {
  const { porter } = createPorter();
  const { devtools, view } = mountDevtools({ porter, initialIsOpen: true });
  const handle = view().getByRole("separator", { name: "Resize devtools" });

  expect(
    ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"].map(
      (name) => handle.getAttribute(name),
    ),
  ).toEqual(["240", (window.innerHeight - 24).toString(), "420", "420 pixels"]);

  fireEvent.keyDown(handle, { key: "ArrowUp" });
  expect(handle.getAttribute("aria-valuetext")).toBe("444 pixels");

  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(view().getByRole("region", { name: "Event timeline" })).toBeTruthy();
  devtools.unmount();
});

test("the launcher's name counts the errors the panel has not shown", async () => {
  const { porter, control } = createPorter();
  const { devtools, view } = mountDevtools({ porter });

  expect(
    view().getByRole("button", { name: "Open Porter devtools" }),
  ).toBeTruthy();

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });
  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  expect(
    view().getByRole("button", { name: "Open Porter devtools, 2 new errors" }),
  ).toBeTruthy();
  devtools.unmount();
});

test("pausing is a button that changes its name, not a toggle that changes both", () => {
  const { porter } = createPorter();
  const { devtools, view } = mountDevtools({ porter, initialIsOpen: true });

  fireEvent.click(view().getByRole("button", { name: "Pause" }));

  const resume = view().getByRole("button", { name: "Resume" });

  expect(resume.hasAttribute("aria-pressed")).toBe(false);
  expect(resume.dataset.paused).toBe("");
  devtools.unmount();
});

test("copying is announced through a status region, and the announcement clears with the button", async () => {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: () => Promise.resolve() },
  });

  const { porter } = createPorter();
  const { devtools, rows } = mountDevtools({ porter, initialIsOpen: true });

  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await flush();

  const [newest] = rows();

  if (newest === undefined) {
    throw new Error("Expected a recorded event");
  }

  newest.open = true;

  const status = within(newest).getByRole("status");
  const copy = within(newest).getByRole("button", { name: "Copy" });

  expect(status.textContent).toBe("");
  fireEvent.click(copy);
  await flush();
  expect(status.textContent).toBe("Copied");
  fireEvent.pointerLeave(copy);
  expect(status.textContent).toBe("");

  Reflect.deleteProperty(navigator, "clipboard");
  devtools.unmount();
});

test("clearing the filters moves focus to the search box instead of losing it with the button", () => {
  const { porter } = createPorter();

  const { devtools, host, view } = mountDevtools({
    porter,
    initialIsOpen: true,
  });

  const search = view().getByRole("searchbox", { name: "Filter events" });

  fireEvent.input(search, { target: { value: "nothing matches this" } });

  const clear = view().getByRole("button", { name: "Clear filters" });

  clear.focus();
  fireEvent.click(clear);

  expect(host.shadowRoot?.activeElement).toBe(search);
  expect(search).toHaveProperty("value", "");
  devtools.unmount();
});

test("errors nobody looked at stay on the launcher, however many events follow and trim them", async () => {
  const { porter, control } = createPorter();
  const { devtools, view } = mountDevtools({ porter, maxEvents: 5 });

  const write = () =>
    porter.storage("uploads").file("cat.jpg").write(photo(), { mode: "upsert" })
      .result;

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });
  await write();
  await write();
  await write();
  await flush();

  expect(
    view().getByRole("button", { name: "Open Porter devtools, 2 new errors" }),
  ).toBeTruthy();
  devtools.unmount();
});

test("errors that were on screen are not new when the panel is mounted again, whether it was closed or open", async () => {
  const { porter, control } = createPorter();
  const { devtools, view, host } = mountDevtools({ porter });

  const fail = async () => {
    control.script({ outcome: "fail", code: "UNAUTHORIZED" });
    await porter
      .storage("uploads")
      .file("cat.jpg")
      .write(photo(), { mode: "upsert" }).result;
    await flush();
  };

  const getLauncherName = () =>
    view()
      .getByRole("button", { name: /^Open Porter devtools/ })
      .getAttribute("aria-label");

  await fail();
  fireEvent.click(view().getByRole("button", { name: /^Open Porter/ }));
  fireEvent.click(view().getByRole("button", { name: "Close devtools" }));
  devtools.unmount();
  devtools.mount(host);
  expect(getLauncherName()).toBe("Open Porter devtools");

  await fail();
  expect(getLauncherName()).toBe("Open Porter devtools, 2 new errors");
  fireEvent.click(view().getByRole("button", { name: /^Open Porter/ }));
  await flush();
  devtools.unmount();
  localStorage.clear();
  devtools.mount(host);
  expect(getLauncherName()).toBe("Open Porter devtools");
  devtools.unmount();
});

test("errors that came while the panel was closed are still new after it is taken away and mounted again", async () => {
  const { porter, control } = createPorter();
  const { devtools, view, host } = mountDevtools({ porter });

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });
  await porter
    .storage("uploads")
    .file("cat.jpg")
    .write(photo(), { mode: "upsert" }).result;
  await flush();
  devtools.unmount();
  devtools.mount(host);

  expect(
    view().getByRole("button", { name: "Open Porter devtools, 2 new errors" }),
  ).toBeTruthy();
  devtools.unmount();
});
