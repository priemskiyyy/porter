import { createWorld } from "hidden/createWorld";
import { VaultError } from "src/vault";
import { expect, test } from "vitest";

test("a photo is stored, with the time from the vault", async () => {
  const { files, write } = createWorld([]);

  expect(await write("create").result).toMatchObject({
    status: "succeeded",
    result: {
      completion: "provider",
      metadata: { size: 100, modified: { at: Date.UTC(2026, 11, 26, 10) } },
    },
  });
  expect(files.get("cat.jpg")).toHaveLength(100);
});

test("a taken key is refused, and nothing was stored", async () => {
  const { files, write } = createWorld([]);

  files.set("cat.jpg", new Uint8Array(1));

  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "none",
    error: { code: "ALREADY_EXISTS" },
  });
  expect(files.get("cat.jpg")).toHaveLength(1);
});

test("a lost answer leaves it open whether the photo was stored, and a create is not sent again", async () => {
  const { requests, write } = createWorld(["lose"]);

  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "NETWORK" },
  });
  expect(requests).toHaveLength(1);
});

test("an upsert whose answer was lost is sent again", async () => {
  const { requests, write } = createWorld(["lose"]);

  expect(await write("upsert").result).toMatchObject({ status: "succeeded" });
  expect(requests).toHaveLength(2);
});

test("a problem of the vault does not say that nothing was stored", async () => {
  const { requests, write } = createWorld([new VaultError(503)]);

  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "unknown",
    error: { code: "UNAVAILABLE" },
  });
  expect(requests).toHaveLength(1);
});

test("a busy vault is asked again after the seconds it named, also for a create", async () => {
  const { porter, requests, write } = createWorld([new VaultError(429, 1)]);
  const transfer = write("create");
  const started = Date.now();

  expect(await transfer.result).toMatchObject({ status: "succeeded" });
  expect(Date.now() - started).toBeGreaterThanOrEqual(990);
  expect(requests).toHaveLength(2);
  porter.dispose();
});

test("a photo that the full vault cut short is not stored", async () => {
  const { write } = createWorld([40]);

  // The beginning of it is there, so nobody may say that nothing is.
  expect(await write("create").result).toMatchObject({
    status: "failed",
    effect: "unknown",
  });
});

test("a photo that was stopped on its way may be there", async () => {
  const { requests, write } = createWorld(["hold"]);
  const transfer = write("create");

  while (requests.length === 0) {
    await new Promise((resolve) => setTimeout(resolve, 1));
  }

  transfer.cancel();

  expect(await transfer.result).toMatchObject({
    status: "cancelled",
    effect: "unknown",
  });
});

test("the album is told again when it fails, and the photo is not sent again", async () => {
  let told = 0;

  const { requests, write } = createWorld([], {
    confirm: async () => {
      told += 1;

      if (told === 1) {
        throw new Error("The album is not there for a moment.");
      }
    },
  });

  expect(await write("create").result).toMatchObject({
    status: "succeeded",
    result: { completion: "application" },
  });
  expect(told).toBe(2);
  expect(requests).toHaveLength(1);
});
