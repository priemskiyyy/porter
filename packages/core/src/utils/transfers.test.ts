import { expect, test } from "vitest";

import { createPorter, flush, note } from "src/utils/porter.fixture";

test("porter.transfers lists every running transfer, then the most recent ended ones", async () => {
  const { porter, files, control } = createPorter({ limits: { history: 1 } });

  control.script({ outcome: "hold" });

  const held = files.file("held.txt").write(note(), { mode: "create" });

  await flush();

  const first = files.file("first.txt").write(note(), { mode: "create" });

  await first.result;

  const second = files.file("second.txt").write(note(), { mode: "create" });

  await second.result;

  expect(porter.transfers.get()).toEqual([held, second]);

  held.cancel();
});

test("the history keeps the transfers that ended last, whatever order they were written in", async () => {
  const { porter, files, control } = createPorter({ limits: { history: 1 } });

  control.script({ outcome: "hold" });

  const slow = files.file("slow.txt").write(note(), { mode: "create" });

  await flush();

  const quick = files.file("quick.txt").write(note(), { mode: "create" });

  await quick.result;
  control.held()[0]?.release();
  await slow.result;

  expect(porter.transfers.get()).toEqual([slow]);
});

test("the list changes when a transfer is added, not on every progress update", async () => {
  const { porter, files } = createPorter();
  let changes = 0;

  porter.transfers.subscribe(() => {
    changes += 1;
  });

  await files.file("note.txt").write(note(), { mode: "create" }).result;

  expect(changes).toBe(1);
  expect(Object.isFrozen(porter.transfers.get())).toBe(true);
});

test("disposing cancels every transfer and refuses later writes with DISPOSED", async () => {
  const { porter, files, control } = createPorter({
    limits: { concurrency: 1 },
  });

  control.script({ outcome: "hold" });

  const running = files.file("running.txt").write(note(), { mode: "create" });
  const queued = files.file("queued.txt").write(note(), { mode: "create" });

  await flush();
  porter.dispose();
  porter.dispose();

  expect(running.state.get().status).toBe("cancelled");
  expect(queued.state.get().status).toBe("cancelled");
  expect(
    await files.file("late.txt").write(note(), { mode: "create" }).result,
  ).toMatchObject({
    status: "failed",
    error: { code: "DISPOSED" },
  });
});

test("an ended transfer drops its source and session", async () => {
  const { files, control } = createPorter();

  control.script({ outcome: "fail", code: "UNAUTHORIZED" });

  await files.file("note.txt").write(note(), { mode: "create" }).result;

  expect(control.sessions()).toBe(0);
});
