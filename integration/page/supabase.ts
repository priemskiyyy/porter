import { Porter, source } from "@priemskiyyy/porter";
import type { PorterError } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { supabase } from "@priemskiyyy/porter-supabase";
import { StorageClient } from "@supabase/storage-js";
import {
  NOTE,
  encode,
  runSuite,
  summarize,
  writeTwice,
} from "porter-integration/page/transfers";

/** The server's own secret, as `compose.yaml` sets it. */
const SECRET = "porter-integration-secret-porter-integration";

/** Enough for everything a scenario reads back. */
const SIZE = { maximum: 1_024 };

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** A login of the role, which ends so many seconds from now. */
const createToken = async (role: string, seconds = 3_600) => {
  const claims = { role, exp: Math.floor(Date.now() / 1_000) + seconds };

  const content = [{ alg: "HS256", typ: "JWT" }, claims]
    .map((part) => toBase64Url(encode(JSON.stringify(part))))
    .join(".");

  const key = await crypto.subtle.importKey(
    "raw",
    encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign("HMAC", key, encode(content));

  return `${content}.${toBase64Url(new Uint8Array(signature))}`;
};

const createClient = (token: string, request: typeof fetch = fetch) =>
  new StorageClient(
    `${location.origin}/supabase`,
    { authorization: `Bearer ${token}` },
    request,
  );

type BucketOptions = { fileSizeLimit?: number; allowedMimeTypes?: string[] };

/** A new private bucket. */
const createBucket = async (options: BucketOptions = {}) => {
  const bucket = crypto.randomUUID();
  const admin = createClient(await createToken("service_role"));

  const { error } = await admin.createBucket(bucket, {
    public: false,
    ...options,
  });

  if (error !== null) {
    throw error;
  }

  return bucket;
};

/** The bucket as whoever holds the token sees it. */
const openBucket = (bucket: string, token: string) =>
  new Porter({
    storages: { files: supabase({ sdk: createClient(token), bucket }) },
    retry: { attempts: 1 },
  }).storage("files");

const note = (contentType = "text/plain") =>
  source.bytes(encode("note"), { contentType });

type Answer = { status: string; error?: PorterError };

const toCode = ({ status, error }: Answer) => error?.code ?? status;

/** The Supabase scenarios, against the Storage server Supabase runs, on a Postgres of its own. */
export const supabaseScenarios = Object.freeze({
  conformance: async () => {
    const token = await createToken("service_role");
    let calls = 0;

    // The suite wants an empty storage per check, and at once.
    const buckets = await Promise.all(
      Array.from({ length: 20 }, () => createBucket()),
    );

    const takeBucket = () => {
      const bucket = buckets.pop();

      if (bucket === undefined) {
        throw new Error("The suite has more checks than buckets.");
      }

      return bucket;
    };

    return runSuite(
      testStorageAdapter({
        name: "supabase",
        create: () =>
          supabase({
            sdk: createClient(token, (...args) => {
              calls += 1;

              return fetch(...args);
            }),
            bucket: takeBucket(),
          }),
        source: (bytes, hints) => source.bytes(bytes, hints),
        calls: () => calls,
      }),
    );
  },
  createTwice: async () => {
    const bucket = await createBucket();
    const token = await createToken("service_role");

    const outcomes = await writeTwice(
      supabase({ sdk: createClient(token), bucket }),
      "create",
    );

    const stored = await openBucket(bucket, token)
      .file(NOTE)
      .text({ size: SIZE });

    return { ...outcomes, stored };
  },
  metadata: async () => {
    const files = openBucket(
      await createBucket(),
      await createToken("authenticated"),
    );

    const custom = { city: "東京", name: "Müller" };
    const blob = new Blob(["note"], { type: "text/plain" });

    await files.file("bytes").write(note(), {
      mode: "create",
      metadata: { contentType: "text/markdown", custom },
    }).result;
    await files.file("blob").write(source.blob(blob), {
      mode: "create",
      metadata: { contentType: "text/markdown", custom },
    }).result;

    return Promise.all(
      ["bytes", "blob"].map(async (name) => {
        const answer = await files.file(name).stat();

        if (answer.status !== "found") {
          throw new Error(`The stat of ${name} answered ${answer.status}.`);
        }

        const { size, contentType, custom: stored } = answer.metadata;

        return { size, contentType, custom: stored };
      }),
    );
  },
  /** What each operation on a stored file answers to a login, or in a bucket nobody made. */
  answers: async (login: "valid" | "ended" | "anonymous" | "no bucket") => {
    const bucket = await createBucket();
    const valid = await createToken("authenticated");

    const tokens = {
      valid,
      "no bucket": valid,
      ended: await createToken("authenticated", -60),
      anonymous: await createToken("anon"),
    };

    await openBucket(bucket, valid).file(NOTE).write(note(), { mode: "create" })
      .result;

    const file = openBucket(
      login === "no bucket" ? crypto.randomUUID() : bucket,
      tokens[login],
    ).file(NOTE);

    return {
      write: toCode(await file.write(note(), { mode: "upsert" }).result),
      stat: toCode(await file.stat()),
      read: toCode(await file.bytes({ size: SIZE })),
      access: toCode(await file.access()),
      remove: toCode(await file.remove()),
    };
  },
  /** The policies in specs/supabase.spec.ts let nobody write under `private/` or remove from `kept/`. */
  policies: async () => {
    const files = openBucket(
      await createBucket(),
      await createToken("authenticated"),
    );

    const refused = files.scope("private").file(NOTE);
    const kept = files.scope("kept").file(NOTE);

    return {
      refused: summarize(
        await refused.write(note(), { mode: "create" }).result,
      ),
      kept: summarize(await kept.write(note(), { mode: "create" }).result),
      removed: toCode(await kept.remove()),
    };
  },
  limits: async () => {
    const files = openBucket(
      await createBucket({ fileSizeLimit: 3, allowedMimeTypes: ["image/png"] }),
      await createToken("authenticated"),
    );

    return {
      size: summarize(
        await files.file("a").write(note("image/png"), { mode: "create" })
          .result,
      ),
      type: summarize(
        await files.file("b").write(note(), { mode: "create" }).result,
      ),
    };
  },
  /** Writes a file of each name, and opens the URL that is signed for it. */
  names: async (names: string[]) => {
    const files = openBucket(
      await createBucket(),
      await createToken("authenticated"),
    );

    return Promise.all(
      names.map(async (name) => {
        const file = files.scope("a folder").file(name);

        const outcome = await file.write(
          source.bytes(encode(name), { contentType: "text/plain" }),
          { mode: "create" },
        ).result;

        if (outcome.status !== "succeeded") {
          return toCode(outcome);
        }

        const access = await file.access();

        if (access.status !== "granted") {
          return toCode(access);
        }

        const response = await fetch(access.uri);

        return { opened: await response.text() };
      }),
    );
  },
});
