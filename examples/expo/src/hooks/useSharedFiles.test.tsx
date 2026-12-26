import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { useSharedFiles } from "src/hooks/useSharedFiles";

const file = (key: string) => ({
  key,
  name: key,
  size: 1,
  contentType: "text/plain",
  confirmed: 1,
});

// A fetch whose answers the test releases one by one, in any order.
const stubHeldFetch = () => {
  const held: ((files: ReturnType<typeof file>[]) => void)[] = [];

  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          held.push((files) => resolve(Response.json(files)));
        }),
    ),
  );

  return held;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a refresh that was answered late never overwrites the newer one", async () => {
  const held = stubHeldFetch();
  const { result } = renderHook(() => useSharedFiles());

  act(() => {
    result.current.refresh();
  });

  expect(held).toHaveLength(2);

  await act(async () => {
    held[1]?.([file("newer.txt")]);
    await Promise.resolve();
  });
  await act(async () => {
    held[0]?.([file("older.txt")]);
    await Promise.resolve();
  });

  expect(result.current.files).toEqual({
    state: "loaded",
    files: [file("newer.txt")],
  });
});
