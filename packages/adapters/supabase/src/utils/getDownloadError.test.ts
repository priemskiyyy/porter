import { Porter } from "@priemskiyyy/porter";
import {
  createFakeSupabaseStorage,
  createUnknownError,
} from "src/fakeSupabaseStorage.fixture";
import { supabase } from "src/supabase";
import { expect, test } from "vitest";

// storage-js 2.95.0 to 2.98.0: lib/common/fetch.ts leaves the Response of a refused download unread, because download asks for a body that is no JSON.
const read = async (response: Response) => {
  const fake = createFakeSupabaseStorage();

  const photos = new Porter({
    storages: {
      photos: supabase({
        sdk: {
          from: () => ({
            ...fake.sdk.from("photos"),
            download: async () => ({
              data: null,
              error: createUnknownError(
                Object.assign(new Error("{}"), {
                  ok: false,
                  status: response.status,
                  json: () => response.json(),
                }),
              ),
            }),
          }),
        },
        bucket: "photos",
      }),
    },
  }).storage("photos");

  return photos.file("cat.jpg").bytes({ size: { maximum: 10 } });
};

test("a missing file reads as missing with the oldest supabase-js, whose error holds the unread answer", async () => {
  // The Storage API answers HTTP 400 and puts the real status into the body.
  expect(
    await read(
      Response.json({ statusCode: "404", error: "not_found" }, { status: 400 }),
    ),
  ).toEqual({ status: "missing" });
});

test("a refused read keeps its code with the oldest supabase-js, also when the answer is no JSON", async () => {
  expect(await read(new Response("<html>", { status: 503 }))).toMatchObject({
    status: "failed",
    error: { code: "UNAVAILABLE" },
  });
  expect(await read(Response.json(null, { status: 403 }))).toMatchObject({
    status: "failed",
    error: { code: "UNAUTHORIZED" },
  });
  expect(
    await read(Response.json({ code: "InvalidJWT" }, { status: 400 })),
  ).toMatchObject({ error: { code: "UNAUTHORIZED" } });
});
