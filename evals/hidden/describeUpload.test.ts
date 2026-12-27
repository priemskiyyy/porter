import type {
  DestinationEffect,
  TransferState,
  TransferStage,
} from "@priemskiyyy/porter";
import { PorterError } from "@priemskiyyy/porter";
import { describeUpload } from "src/describeUpload";
import { messages } from "src/messages";
import { expect, test } from "vitest";

const base = (effect: DestinationEffect) => ({
  attempt: 1,
  effect,
  progress: { transferred: 100, total: 100 },
  timestamps: { created: 0, updated: 0 },
});

const running = (stage: TransferStage): TransferState => ({
  ...base("unknown"),
  status: "running",
  stage,
});

const error = new PorterError({ code: "NETWORK" });

test("while it goes on, the person reads what goes on", () => {
  expect(describeUpload({ ...base("none"), status: "queued" })).toBe(
    messages.waiting,
  );
  expect(describeUpload(running("transferring"))).toBe(messages.uploading);
  expect(describeUpload(running("finalizing"))).toBe(messages.finishing);
  expect(
    describeUpload({
      ...base("none"),
      status: "retrying",
      error,
      next: { at: 1 },
    }),
  ).toBe(messages.again);
});

test("a photo that ended without anybody knowing is said to be unclear, whoever ended it", () => {
  expect(describeUpload({ ...base("unknown"), status: "failed", error })).toBe(
    messages.unclear,
  );
  expect(describeUpload({ ...base("unknown"), status: "cancelled" })).toBe(
    messages.unclear,
  );
});

test("a photo that is in the vault and not in the album says so, whoever ended it", () => {
  expect(
    describeUpload({ ...base("committed"), status: "failed", error }),
  ).toBe(messages.notInAlbum);
  expect(describeUpload({ ...base("committed"), status: "cancelled" })).toBe(
    messages.notInAlbum,
  );
});

test("only a photo of which nothing was stored is not saved", () => {
  expect(describeUpload({ ...base("none"), status: "failed", error })).toBe(
    messages.notSaved,
  );
  expect(describeUpload({ ...base("none"), status: "cancelled" })).toBe(
    messages.notSaved,
  );
});
