import { act, cleanup, renderHook } from "@testing-library/react";
import type { Transfer } from "@priemskiyyy/porter";
import type { PropsWithChildren } from "react";
import { hydrateRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

import { PorterProvider } from "src/context/PorterProvider";
import {
  countSubscriptions,
  createPorter,
  photo,
  tick,
} from "src/hooks/porter.fixture";
import { useDiagnostics } from "src/hooks/useDiagnostics";
import { usePorter } from "src/hooks/usePorter";
import { useTransfer } from "src/hooks/useTransfer";
import { useTransfers } from "src/hooks/useTransfers";

afterEach(cleanup);

const createWrapper = () => {
  const { porter, control } = createPorter();

  const wrapper = ({ children }: PropsWithChildren) => (
    <PorterProvider porter={porter}>{children}</PorterProvider>
  );

  return { porter, control, wrapper };
};

test.each<[string, () => object | null]>([
  ["usePorter", () => usePorter()],
  ["useTransfers", () => useTransfers()],
  ["useDiagnostics", () => useDiagnostics()],
])(
  "%s outside a provider throws a PorterError that names the provider",
  (_, useHook) => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(useHook)).toThrow(
      expect.objectContaining({
        name: "PorterError",
        code: "INVALID_CONFIGURATION",
        message: "Porter hooks must be used within a PorterProvider.",
      }),
    );
  },
);

test("usePorter returns the nearest provider's Porter", () => {
  const { porter, wrapper } = createWrapper();
  const { result } = renderHook(() => usePorter(), { wrapper });

  expect(result.current).toBe(porter);
});

test("useTransfer follows a transfer to its end, and answers null for none", async () => {
  const { porter, control, wrapper } = createWrapper();

  control.script({ outcome: "hold" });

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  const initialProps: { current: Transfer | null } = { current: null };

  const { result, rerender } = renderHook(
    ({ current }: { current: Transfer | null }) => useTransfer(current),
    { wrapper, initialProps },
  );

  expect(result.current).toBeNull();

  rerender({ current: transfer });

  expect(result.current?.status).toBe("queued");

  await act(tick);

  expect(result.current?.status).toBe("running");

  await act(async () => {
    control.held()[0]?.release();
    await transfer.result;
  });

  expect(result.current).toBe(await transfer.result);
});

test("useTransfer subscribes once, however often the component renders", async () => {
  const { porter, wrapper } = createWrapper();

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  const subscribe = vi.fn(transfer.state.subscribe);

  const observed: Transfer = {
    ...transfer,
    state: { get: transfer.state.get, subscribe },
  };

  const { rerender } = renderHook(() => useTransfer(observed), { wrapper });

  rerender();
  rerender();
  await act(() => transfer.result);

  expect(subscribe).toHaveBeenCalledTimes(1);
});

test("unmounting leaves no live subscription and cancels nothing", async () => {
  const { porter, control, wrapper } = createWrapper();

  control.script({ outcome: "hold" });

  const written = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  const { live, transfer } = countSubscriptions(porter, written);

  const { unmount } = renderHook(
    () => {
      useTransfers();
      useDiagnostics();

      return useTransfer(transfer);
    },
    { wrapper },
  );

  await act(tick);

  expect(live).toEqual({ transfers: 1, diagnostics: 1, state: 1 });

  unmount();

  expect(live).toEqual({ transfers: 0, diagnostics: 0, state: 0 });
  expect(written.state.get().status).toBe("running");

  control.held()[0]?.release();

  expect((await written.result).status).toBe("succeeded");
});

test("useTransfers lists the provider's transfers as they are added", async () => {
  const { porter, wrapper } = createWrapper();
  const { result } = renderHook(() => useTransfers(), { wrapper });

  expect(result.current).toEqual([]);

  const transfer = await act(async () =>
    porter.storage("photos").file("cat.jpg").write(photo(), { mode: "create" }),
  );

  expect(result.current).toEqual([transfer]);
});

test("useDiagnostics re-renders with each new snapshot", async () => {
  const { porter, control, wrapper } = createWrapper();
  const { result } = renderHook(() => useDiagnostics(), { wrapper });

  control.script({ outcome: "hold" });

  expect(result.current.queue).toEqual({ running: 0, waiting: 0 });

  await act(async () => {
    porter.storage("photos").file("cat.jpg").write(photo(), { mode: "create" });
    await tick();
  });

  expect(result.current.queue).toEqual({ running: 1, waiting: 0 });

  control.held()[0]?.release();
});

test("hydrating server markup reads empty diagnostics first, so a Porter that already holds a transfer causes no mismatch, and the live snapshot follows", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });
  porter.storage("photos").file("cat.jpg").write(photo(), { mode: "create" });
  await tick();

  const Probe = () => {
    const { transfers, queue } = useDiagnostics();

    return <span>{`${transfers.length}:${queue.running}`}</span>;
  };

  const container = document.body.appendChild(document.createElement("div"));
  const mismatches: string[] = [];

  container.innerHTML = "<span>0:0</span>";

  await act(async () => {
    hydrateRoot(
      container,
      <PorterProvider porter={porter}>
        <Probe />
      </PorterProvider>,
      {
        onRecoverableError: (error) => {
          mismatches.push(error instanceof Error ? error.message : "unknown");
        },
      },
    );
  });

  expect(mismatches).toEqual([]);
  expect(container.innerHTML).toBe("<span>1:1</span>");

  container.remove();
  control.held()[0]?.release();
});
