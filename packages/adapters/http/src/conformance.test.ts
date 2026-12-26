import { source } from "@priemskiyyy/porter";
import type { HttpResponse } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expect, test } from "vitest";

import { createFakeTransport } from "src/fakeTransport.fixture";
import { http } from "src/http";

const OK: HttpResponse = { status: 200, headers: {}, body: "" };

test("http passes the adapter conformance suite", async () => {
  let latest = createFakeTransport();
  let answer: HttpResponse | "NETWORK" = OK;

  const { passed } = await testStorageAdapter({
    name: "http",
    create: () => {
      answer = OK;
      latest = createFakeTransport(() => answer);

      return http({
        transport: latest.transport,
        modes: ["upsert"],
        prepare: async () => ({
          request: {
            kind: "raw",
            method: "PUT",
            url: "https://uploads.example/",
            headers: {},
          },
        }),
      });
    },
    source: (bytes, hints) => source.bytes(bytes, hints),
    calls: () => latest.sent.length,
    faults: {
      refuse: () => {
        answer = { status: 403, headers: {}, body: "" };
      },
      // The fake takes the whole body and reports its progress before the connection drops.
      loseAnswer: () => {
        answer = "NETWORK";
      },
    },
  });

  expect(passed).toEqual([
    "constructing the adapter calls the provider nothing",
    "a write succeeds with a committed effect and progress within its total",
    "a write the provider refuses ends with no effect",
    "a write whose answer was lost ends unknown, never none",
  ]);
});
