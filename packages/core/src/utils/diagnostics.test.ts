import type { PorterDiagnosticEvent } from "src/types/PorterDiagnosticEvent";
import { Porter } from "src/utils/Porter";
import { bytes, createPorter, flush, note } from "src/utils/porter.fixture";
import { source } from "src/utils/source";
import { expect, test, vi } from "vitest";

test("the snapshot names storages and transfers, and never a key", async () => {
  const { porter, files, control } = createPorter();

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });
  await files.file("secret-customer-name.txt").write(note(), { mode: "create" })
    .result;
  await flush();

  const snapshot = porter.diagnostics.get();

  expect(snapshot).toEqual({
    state: "active",
    storages: [
      {
        name: "files",
        adapter: "mock",
        operations: ["write", "stat", "read", "remove", "access"],
        write: { sources: ["bytes", "blob"], modes: ["create", "upsert"] },
      },
    ],
    transfers: [
      {
        id: "1",
        storage: { name: "files" },
        status: "failed",
        attempt: 1,
        effect: "none",
        progress: { transferred: 0, total: 13 },
        timestamps: { created: 0, updated: 0 },
        error: { code: "UNAUTHORIZED" },
      },
    ],
    queue: { running: 0, waiting: 0 },
  });
  expect(JSON.stringify(snapshot)).not.toContain("secret");
});

test("the snapshot is built once per change, however often it is read", async () => {
  const { porter, files } = createPorter();
  const first = porter.diagnostics.get();

  expect(porter.diagnostics.get()).toBe(first);

  await files.file("note.txt").write(note(), { mode: "create" }).result;

  expect(porter.diagnostics.get()).not.toBe(first);
});

test("events tell a write's story in order, with no key", async () => {
  const { porter, files, control, clock } = createPorter();
  const events: PorterDiagnosticEvent[] = [];

  porter.diagnostics.events.subscribe((event) => {
    events.push(event);
  });

  control.script({ outcome: "fail", code: "NETWORK" });

  const transfer = files.file("private.txt").write(note(), { mode: "create" });

  await flush();
  clock.advance(250);
  await transfer.result;

  expect(events.map((event) => event.type)).toEqual([
    "transfer-queued",
    "attempt-started",
    "attempt-failed",
    "retry-scheduled",
    "attempt-started",
    "stage-entered",
    "transfer-succeeded",
  ]);
  expect(JSON.stringify(events)).not.toContain("private");
  expect(events.every((event) => Object.isFrozen(event))).toBe(true);
});

test("a listener that throws stops no other, and its error surfaces later", async () => {
  const { porter, files } = createPorter();
  const errors: string[] = [];
  const seen: string[] = [];
  const queueMicrotask = globalThis.queueMicrotask;

  // Catches the rethrow that would otherwise reach the host's error reporting.
  vi.spyOn(globalThis, "queueMicrotask").mockImplementation((callback) =>
    queueMicrotask(() => {
      try {
        callback();
      } catch (error) {
        errors.push(error instanceof Error ? error.message : "not an error");
      }
    }),
  );

  porter.diagnostics.events.subscribe(() => {
    throw new Error("listener failed");
  });
  porter.diagnostics.events.subscribe((event) => {
    seen.push(event.type);
  });

  await files.file("note.txt").write(note(), { mode: "create" }).result;
  await flush();

  expect(seen).toContain("transfer-succeeded");
  expect(errors).toContain("listener failed");
});

test("events for a failed and a cancelled write carry the code and the effect, and never a key", async () => {
  const { porter, files, control } = createPorter();
  const events: PorterDiagnosticEvent[] = [];

  porter.diagnostics.events.subscribe((event) => {
    events.push(event);
  });

  control.script({ outcome: "fail", code: "UNAUTHORIZED", effect: "unknown" });
  await files.file("private-a.txt").write(note(), { mode: "upsert" }).result;
  control.script({ outcome: "hold" });

  const held = files.file("private-b.txt").write(note(), { mode: "create" });

  await flush();
  held.cancel();
  await flush();

  expect(
    events.filter(
      (event) =>
        event.type === "transfer-failed" || event.type === "transfer-cancelled",
    ),
  ).toMatchObject([
    {
      type: "transfer-failed",
      error: { code: "UNAUTHORIZED" },
      effect: "unknown",
    },
    { type: "transfer-cancelled", effect: "none" },
  ]);
  expect(JSON.stringify(events)).not.toContain("private");
});

test("a failed operation is reported by its storage and code, and disposing is announced once and shows in the snapshot", async () => {
  const { porter, files, control } = createPorter();
  const events: PorterDiagnosticEvent[] = [];

  porter.diagnostics.events.subscribe((event) => {
    events.push(event);
  });
  control.seed("private.txt", bytes("abcdef"));
  await files.file("private.txt").bytes({ size: { maximum: 3 } });
  porter.dispose();
  porter.dispose();

  expect(events).toMatchObject([
    {
      type: "operation-failed",
      storage: { name: "files" },
      operation: "read",
      error: { code: "SIZE_LIMIT" },
    },
    { type: "porter-disposed" },
  ]);
  expect(JSON.stringify(events)).not.toContain("private");
  expect(porter.diagnostics.get().state).toBe("disposed");
});

test("a listener that unsubscribed hears nothing more, whether it followed events or the snapshot", async () => {
  const { porter, files } = createPorter();
  let events = 0;
  let snapshots = 0;

  const offEvents = porter.diagnostics.events.subscribe(() => {
    events += 1;
  });

  const offSnapshots = porter.diagnostics.subscribe(() => {
    snapshots += 1;
  });

  offEvents();
  offSnapshots();
  await files.file("note.txt").write(note(), { mode: "create" }).result;

  expect([events, snapshots]).toEqual([0, 0]);
});

test("the snapshot drops a transfer the history trims, even when nothing else changes", async () => {
  const { porter, files } = createPorter({ limits: { history: 1 } });

  porter.diagnostics.subscribe(() => {
    porter.diagnostics.get();
  });

  const validation = { size: { maximum: 1 } };

  const first = files
    .file("a.txt")
    .write(note(), { mode: "create", validation });

  await first.result;

  const second = files
    .file("b.txt")
    .write(note(), { mode: "create", validation });

  await second.result;
  await flush();

  expect(porter.transfers.get()).toEqual([second]);
  expect(porter.diagnostics.get().transfers.map(({ id }) => id)).toEqual(["2"]);
});

test("what an event and a retrying state publish is frozen all the way down", async () => {
  const { porter, files, control } = createPorter();
  const errors: { code: string }[] = [];

  porter.diagnostics.events.subscribe((event) => {
    if ("error" in event) {
      errors.push(event.error);
    }
  });
  control.script({ outcome: "fail", code: "NETWORK" });

  const retried = files.file("a.txt").write(note(), { mode: "create" });

  await flush();

  const retrying = retried.state.get();

  retried.cancel();
  control.script({ outcome: "fail", code: "UNAUTHORIZED" });
  await files.file("b.txt").write(note(), { mode: "create" }).result;

  const controller = new AbortController();
  const pending = files.file("c.txt").stat({ signal: controller.signal });

  controller.abort();
  await pending;

  expect(retrying.status === "retrying" && Object.isFrozen(retrying.next)).toBe(
    true,
  );
  expect(errors.map(({ code }) => code)).toEqual([
    "NETWORK",
    "UNAUTHORIZED",
    "UNAUTHORIZED",
    "CANCELLED",
  ]);
  expect(errors.map((error) => Object.isFrozen(error))).toEqual([
    true,
    true,
    true,
    true,
  ]);
});

test("an operation refused before it starts is reported like one that failed while it ran", async () => {
  const { porter, files } = createPorter();
  const events: PorterDiagnosticEvent[] = [];

  porter.diagnostics.events.subscribe((event) => {
    events.push(event);
  });

  const controller = new AbortController();

  controller.abort();
  await files.file("a.txt").stat({ signal: controller.signal });
  porter.dispose();
  await files.file("b.txt").access();

  expect(events).toMatchObject([
    {
      type: "operation-failed",
      storage: { name: "files" },
      operation: "stat",
      error: { code: "CANCELLED" },
    },
    { type: "porter-disposed" },
    {
      type: "operation-failed",
      storage: { name: "files" },
      operation: "access",
      error: { code: "DISPOSED" },
    },
  ]);
});

test("no snapshot or event carries a key, a file name, a metadata value, a provider message or a byte", async () => {
  const { porter, files, control, clock } = createPorter();
  const events: PorterDiagnosticEvent[] = [];
  const snapshots: string[] = [];

  porter.diagnostics.events.subscribe((event) => {
    events.push(event);
  });
  porter.diagnostics.subscribe(() => {
    snapshots.push(JSON.stringify(porter.diagnostics.get()));
  });

  const sentinel = source.bytes(bytes("SENTINEL-BYTES"), {
    name: "SENTINEL-NAME.txt",
    contentType: "text/x-sentinel-type",
  });

  control.script(
    { outcome: "fail", code: "UNAVAILABLE" },
    { outcome: "succeed" },
  );

  const transfer = files
    .scope("SENTINEL-SCOPE")
    .file("SENTINEL-KEY.txt")
    .write(sentinel, {
      mode: "create",
      metadata: { custom: { "SENTINEL-FIELD": "SENTINEL-VALUE" } },
    });

  await flush();
  clock.advance(250);
  await transfer.result;
  await flush();

  const published = JSON.stringify([events, snapshots]);

  expect(published).not.toContain("SENTINEL");
  expect(published).not.toContain("x-sentinel");
  expect(events.length).toBeGreaterThan(5);
});

test("a state or snapshot subscriber that throws stops no other, and its error surfaces later", async () => {
  const { porter, files } = createPorter();
  const errors: string[] = [];
  const queueMicrotask = globalThis.queueMicrotask;

  vi.spyOn(globalThis, "queueMicrotask").mockImplementation((callback) =>
    queueMicrotask(() => {
      try {
        callback();
      } catch (error) {
        errors.push(error instanceof Error ? error.message : "not an error");
      }
    }),
  );

  const transfer = files.file("note.txt").write(note(), { mode: "create" });
  let states = 0;
  let snapshots = 0;

  transfer.state.subscribe(() => {
    throw new Error("state listener failed");
  });
  transfer.state.subscribe(() => {
    states += 1;
  });
  porter.diagnostics.subscribe(() => {
    throw new Error("snapshot listener failed");
  });
  porter.diagnostics.subscribe(() => {
    snapshots += 1;
  });
  await transfer.result;
  await flush();

  expect(states).toBeGreaterThan(0);
  expect(snapshots).toBeGreaterThan(0);
  expect(errors).toContain("state listener failed");
  expect(errors).toContain("snapshot listener failed");
});

test("a read refused because the adapter answered more than the maximum is reported like any other", async () => {
  const porter = new Porter({
    storages: {
      grown: {
        name: "grown",
        native: null,
        operations: { read: async () => new Uint8Array(6) },
      },
    },
  });

  const events: PorterDiagnosticEvent[] = [];

  porter.diagnostics.events.subscribe((event) => {
    events.push(event);
  });

  await porter
    .storage("grown")
    .file("note.txt")
    .bytes({ size: { maximum: 3 } });

  expect(events).toMatchObject([
    {
      type: "operation-failed",
      operation: "read",
      error: { code: "SIZE_LIMIT" },
    },
  ]);
});
