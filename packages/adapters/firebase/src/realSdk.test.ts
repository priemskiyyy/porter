import { Porter, source } from "@priemskiyyy/porter";
import { initializeApp } from "firebase/app";
import * as FirebaseStorage from "firebase/storage";
import { createServer } from "node:http";
import { firebase } from "src/firebase";
import { expect, test } from "vitest";

// A server whose rules allow a create and refuse an overwrite, and which loses the answer to what it stores.
const startServer = async () => {
  const stored = new Map<string, number>();
  let requests = 0;

  const server = createServer((request, response) => {
    let size = 0;

    request.on("data", (chunk: Uint8Array) => {
      size += chunk.length;
    });
    request.on("end", () => {
      requests += 1;

      if (stored.has("cat.jpg")) {
        response.writeHead(403, { "content-type": "application/json" });
        response.end('{"error":{"code":403,"message":"Permission denied."}}');

        return;
      }

      stored.set("cat.jpg", size);
      request.socket.destroy();
    });
  });

  const port = await new Promise<number>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();

      if (typeof address === "object" && address !== null) {
        resolve(address.port);
      }
    });
  });

  return {
    port,
    stored,
    requests: () => requests,
    close: () => server.close(),
  };
};

test("a small upload that the SDK sent again after a lost answer, and that was refused by its own first copy, never says that nothing was stored", async () => {
  const server = await startServer();

  const storage = FirebaseStorage.getStorage(
    initializeApp({ projectId: "porter", storageBucket: "porter.test" }),
  );

  FirebaseStorage.connectStorageEmulator(storage, "127.0.0.1", server.port);

  const outcome = await new Porter({
    storages: { photos: firebase({ sdk: FirebaseStorage, storage }) },
    retry: { attempts: 1 },
  })
    .storage("photos")
    .file("cat.jpg")
    .write(source.bytes(new Uint8Array(1_000)), { mode: "upsert" }).result;

  server.close();

  expect(server.requests()).toBe(2);
  expect(server.stored.has("cat.jpg")).toBe(true);
  expect(outcome).toMatchObject({
    status: "failed",
    error: { code: "UNAUTHORIZED" },
    effect: "unknown",
  });
}, 20_000);
