import type { Transfer } from "@priemskiyyy/porter";
import {
  countSubscriptions,
  createPorter,
  photo,
  tick,
} from "src/composables/porter.fixture";
import { useDiagnostics } from "src/composables/useDiagnostics";
import { usePorter } from "src/composables/usePorter";
import { useTransfer } from "src/composables/useTransfer";
import { useTransfers } from "src/composables/useTransfers";
import { PorterProvider } from "src/context/PorterProvider";
import { afterEach, expect, test, vi } from "vitest";
import type { ShallowRef } from "vue";
import {
  createApp,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  shallowRef,
  watch,
} from "vue";
import { renderToString } from "vue/server-renderer";

afterEach(() => {
  document.body.replaceChildren();
});

const mount = (
  setup: () => () => ReturnType<typeof h> | null,
  { porter, control } = createPorter(),
) => {
  const container = document.body.appendChild(document.createElement("div"));
  const Probe = defineComponent(setup);
  const app = createApp(() => h(PorterProvider, { porter }, () => h(Probe)));

  app.mount(container);

  return { porter, control, container, app };
};

test("a composable outside a provider throws a PorterError that names the provider", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});

  const container = document.body.appendChild(document.createElement("div"));
  const errors: string[] = [];

  const app = createApp(
    defineComponent(() => {
      usePorter();

      return () => null;
    }),
  );

  app.config.errorHandler = (error) => {
    errors.push(error instanceof Error ? error.message : "not an error");
  };

  app.mount(container);

  expect(errors).toEqual([
    "Porter composables must be used within a PorterProvider.",
  ]);
});

test("useTransfer follows the transfer its ref holds, and answers null for none", async () => {
  const current: ShallowRef<Transfer | null> = shallowRef(null);
  const statuses: string[] = [];

  const { porter, control } = mount(() => {
    const state = useTransfer(current);

    return () => {
      statuses.push(state.value?.status ?? "none");

      return h("span", state.value?.status ?? "none");
    };
  });

  control.script({ outcome: "hold" });

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  current.value = transfer;
  await tick();
  await nextTick();

  expect(statuses.at(-1)).toBe("running");

  control.held()[0]?.release();
  await transfer.result;
  await nextTick();

  expect(statuses.at(-1)).toBe("succeeded");
  expect(statuses[0]).toBe("none");
});

test("unmounting leaves no live subscription and cancels nothing", async () => {
  const created = createPorter();
  const { porter, control } = created;

  control.script({ outcome: "hold" });

  const written = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  const { live, transfer } = countSubscriptions(porter, written);

  const { app } = mount(() => {
    useTransfers();
    useDiagnostics();
    useTransfer(transfer);

    return () => null;
  }, created);

  await tick();

  expect(live).toEqual({ transfers: 1, diagnostics: 1, state: 1 });

  app.unmount();

  expect(live).toEqual({ transfers: 0, diagnostics: 0, state: 0 });
  expect(written.state.get().status).toBe("running");

  control.held()[0]?.release();

  expect((await written.result).status).toBe("succeeded");
});

test("useTransfers and useDiagnostics follow the provider's Porter", async () => {
  const seen: string[] = [];

  const { porter, control } = mount(() => {
    const transfers = useTransfers();
    const diagnostics = useDiagnostics();

    return () => {
      seen.push(`${transfers.value.length}:${diagnostics.value.queue.running}`);

      return null;
    };
  });

  control.script({ outcome: "hold" });
  porter.storage("photos").file("cat.jpg").write(photo(), { mode: "create" });
  await tick();
  await nextTick();

  expect(seen.at(-1)).toBe("1:1");

  control.held()[0]?.release();
});

test("hydrating server markup reads empty diagnostics first, so a Porter that already holds a transfer causes no mismatch, and the live snapshot follows", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});

  const Probe = defineComponent(() => {
    const diagnostics = useDiagnostics();

    return () =>
      h(
        "span",
        `${diagnostics.value.transfers.length}:${diagnostics.value.queue.running}`,
      );
  });

  const createApplication = (
    porter: ReturnType<typeof createPorter>["porter"],
  ) => createSSRApp(() => h(PorterProvider, { porter }, () => h(Probe)));

  const container = document.body.appendChild(document.createElement("div"));

  container.innerHTML = await renderToString(
    createApplication(createPorter().porter),
  );

  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });
  porter.storage("photos").file("cat.jpg").write(photo(), { mode: "create" });
  await tick();

  createApplication(porter).mount(container);
  expect(container.textContent).toBe("0:0");

  await nextTick();

  expect([...warn.mock.calls, ...error.mock.calls]).toEqual([]);
  expect(container.textContent).toBe("1:1");

  control.held()[0]?.release();
});

test("a transfer that a synchronous watcher cancels while it is first shown ends on the screen too", async () => {
  const { porter, control } = createPorter();

  control.script({ outcome: "hold" });

  const transfer = porter
    .storage("photos")
    .file("a.jpg")
    .write(photo(), { mode: "create" });

  await tick();

  const current: ShallowRef<Transfer | null> = shallowRef(null);

  const Probe = defineComponent(() => {
    const state = useTransfer(current);

    watch(
      state,
      (next) => {
        if (next?.status === "running") {
          current.value?.cancel();
        }
      },
      { flush: "sync" },
    );

    return () => h("span", state.value?.status ?? "none");
  });

  const container = document.body.appendChild(document.createElement("div"));
  const app = createApp(() => h(PorterProvider, { porter }, () => h(Probe)));

  app.mount(container);
  current.value = transfer;
  await tick();

  expect(transfer.state.get().status).toBe("cancelled");
  expect(container.textContent).toBe("cancelled");
  app.unmount();
});
