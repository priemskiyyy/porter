import type { Transfer } from "@priemskiyyy/porter";
import { cleanup, render } from "@solidjs/testing-library";
import { createEffect, createRenderEffect, createSignal, on } from "solid-js";
import { afterEach, expect, test } from "vitest";

import { PorterProvider } from "src/context/PorterProvider";
import {
  countSubscriptions,
  createPorter,
  photo,
  tick,
} from "src/primitives/porter.fixture";
import { useDiagnostics } from "src/primitives/useDiagnostics";
import { usePorter } from "src/primitives/usePorter";
import { useTransfer } from "src/primitives/useTransfer";
import { useTransfers } from "src/primitives/useTransfers";

afterEach(cleanup);

test("a primitive outside a provider throws a PorterError that names the provider", () => {
  const Probe = () => {
    usePorter();

    return null;
  };

  expect(() => render(() => <Probe />)).toThrow(
    expect.objectContaining({
      code: "INVALID_CONFIGURATION",
      message: "Porter primitives must be used within a PorterProvider.",
    }),
  );
});

test("a new transfer and its state arrive in the same pass, never the old state with the new id", async () => {
  const { porter, control } = createPorter();
  const seen: string[] = [];

  const first = porter
    .storage("photos")
    .file("a.jpg")
    .write(photo(), { mode: "create" });

  await first.result;
  control.script({ outcome: "hold" });

  const second = porter
    .storage("photos")
    .file("b.jpg")
    .write(photo(), { mode: "create" });

  const [current, setCurrent] = createSignal<Transfer | null>(first);

  const Probe = () => {
    const state = useTransfer(current);

    createRenderEffect(() => {
      seen.push(`${current()?.key ?? "none"}:${state()?.status ?? "none"}`);
    });

    return null;
  };

  render(() => (
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>
  ));

  await tick();
  setCurrent(second);
  await tick();

  expect(seen.filter((entry) => entry.startsWith("b.jpg"))).toEqual([
    "b.jpg:running",
  ]);
  expect(seen).not.toContain("b.jpg:succeeded");

  control.held()[0]?.release();
  await second.result;
});

test("useTransfer follows its transfer to the end", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  let read: () => string = () => "";

  const Probe = () => {
    const state = useTransfer(() => transfer);

    read = () => state()?.status ?? "none";

    return null;
  };

  render(() => (
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>
  ));

  await tick();

  expect(read()).toBe("running");

  control.held()[0]?.release();
  await transfer.result;

  expect(read()).toBe("succeeded");
});

test("useTransfers and useDiagnostics follow the provider's Porter", async () => {
  const { porter, control } = createPorter();
  let read: () => string = () => "";

  const Probe = () => {
    const transfers = useTransfers();
    const diagnostics = useDiagnostics();

    read = () => `${transfers().length}:${diagnostics().queue.running}`;

    return null;
  };

  render(() => (
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>
  ));

  control.script({ outcome: "hold" });

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  await tick();

  expect(read()).toBe("1:1");

  control.held()[0]?.release();
  await transfer.result;
});

test("unmounting leaves no live subscription and cancels nothing", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });

  const written = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  const { live, transfer } = countSubscriptions(porter, written);

  const Probe = () => {
    useTransfers();
    useDiagnostics();
    useTransfer(() => transfer);

    return null;
  };

  const { unmount } = render(() => (
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>
  ));

  await tick();

  expect(live).toEqual({ transfers: 1, diagnostics: 1, state: 1 });

  unmount();

  expect(live).toEqual({ transfers: 0, diagnostics: 0, state: 0 });
  expect(written.state.get().status).toBe("running");

  control.held()[0]?.release();

  expect((await written.result).status).toBe("succeeded");
});

test("an effect that changes the transfer before the hook subscribes cannot leave the hook stale", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });
  control.script({ outcome: "hold" });

  const first = porter
    .storage("photos")
    .file("a.jpg")
    .write(photo(), { mode: "create" });

  const second = porter
    .storage("photos")
    .file("b.jpg")
    .write(photo(), { mode: "create" });

  await tick();

  const [current, setCurrent] = createSignal<Transfer>(first);
  let read: () => string = () => "";

  const Probe = () => {
    createEffect(
      on(
        current,
        (transfer) => {
          if (transfer === second) {
            transfer.cancel();
          }
        },
        { defer: true },
      ),
    );

    const state = useTransfer(current);

    read = () => state()?.status ?? "none";

    return null;
  };

  render(() => (
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>
  ));

  await tick();
  expect(read()).toBe("running");

  setCurrent(second);
  await tick();

  expect(second.state.get().status).toBe("cancelled");
  expect(read()).toBe("cancelled");

  control.held()[0]?.release();
  await first.result;
  await second.result;
});
