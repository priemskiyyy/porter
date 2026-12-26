import { expect, test } from "vitest";
import { createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "vue/server-renderer";

import { createPorter, photo } from "src/composables/porter.fixture";
import { useDiagnostics } from "src/composables/useDiagnostics";
import { useTransfer } from "src/composables/useTransfer";
import { useTransfers } from "src/composables/useTransfers";
import { PorterProvider } from "src/context/PorterProvider";

// Observing starts on mount, which a server render never reaches.
test("a server render reads no transfers, whatever the Porter holds", async () => {
  const { porter } = createPorter();

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  await transfer.result;

  const Probe = defineComponent(() => {
    const transfers = useTransfers();
    const state = useTransfer(transfer);

    return () =>
      h("span", `${transfers.value.length}:${state.value?.status ?? "none"}`);
  });

  const html = await renderToString(
    createSSRApp(() => h(PorterProvider, { porter }, () => h(Probe))),
  );

  expect(typeof window).toBe("undefined");
  // The provider renders a fragment, which Vue marks for hydration.
  expect(html).toBe("<!--[--><span>0:none</span><!--]-->");
});

test("a server render reads empty diagnostics, whatever the Porter holds, so no transfer id or status reaches the HTML", async () => {
  const { porter } = createPorter();

  await porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await porter
    .storage("photos")
    .file("dog.jpg")
    .write(photo(), { mode: "create" }).result;

  expect(porter.diagnostics.get().transfers).toHaveLength(2);

  const Probe = defineComponent(() => {
    const diagnostics = useDiagnostics();

    return () => {
      const { state, storages, transfers, queue } = diagnostics.value;

      return h(
        "span",
        `${state}:${storages.length}:${transfers.length}:${queue.running}:${queue.waiting}`,
      );
    };
  });

  const html = await renderToString(
    createSSRApp(() => h(PorterProvider, { porter }, () => h(Probe))),
  );

  expect(html).toBe("<!--[--><span>active:0:0:0:0</span><!--]-->");
});
