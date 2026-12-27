import { PorterError } from "@priemskiyyy/porter";
import { REQUEST_TIMEOUT } from "src/utils/constants/requestTimeout";
import { requestParcel } from "src/utils/requestParcel";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";

const schema = z.object({ ok: z.boolean() });

// A fetch that never answers, and rejects as the platform does when its signal aborts.
const stubSilentFetch = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener("abort", () => {
            reject(new Error("Aborted"));
          });
        }),
    ),
  );

const failure = (promise: Promise<object>) =>
  promise.then(
    () => null,
    (error: Error) => error,
  );

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a server that never answers fails with NETWORK once the timeout passes, so Porter retries it", async () => {
  stubSilentFetch();

  const pending = failure(
    requestParcel("/files", { body: null, signal: null }, schema),
  );

  await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT - 1);
  expect(vi.getTimerCount()).toBe(1);
  await vi.advanceTimersByTimeAsync(1);

  // A request that still waits has its timer, so this fails before the line below would wait for ever.
  expect(vi.getTimerCount()).toBe(0);

  const error = await pending;

  expect(error).toBeInstanceOf(PorterError);
  expect(error).toMatchObject({ code: "NETWORK" });
});

test("the signal Porter passes cancels the request, which fails with CANCELLED and leaves no timer behind", async () => {
  stubSilentFetch();

  const controller = new AbortController();

  const pending = failure(
    requestParcel(
      "/uploads/sign",
      { body: {}, signal: controller.signal },
      schema,
    ),
  );

  controller.abort();

  expect(await pending).toMatchObject({ code: "CANCELLED" });
  expect(vi.getTimerCount()).toBe(0);
});

test("an answer that arrives in time is parsed, and its timer is cleared", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ ok: true }))),
  );

  expect(
    await requestParcel("/files", { body: null, signal: null }, schema),
  ).toEqual({ ok: true });
  expect(vi.getTimerCount()).toBe(0);
});
