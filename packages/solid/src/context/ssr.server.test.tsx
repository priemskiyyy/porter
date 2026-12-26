import { renderToString } from "solid-js/web";
import { expect, test } from "vitest";

import { PorterProvider } from "src/context/PorterProvider";
import { createPorter, photo } from "src/primitives/porter.fixture";
import { useDiagnostics } from "src/primitives/useDiagnostics";
import { useTransfer } from "src/primitives/useTransfer";
import { useTransfers } from "src/primitives/useTransfers";

test("a server render reads no transfers, whatever the Porter holds", async () => {
  const { porter } = createPorter();

  const transfer = porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" });

  await transfer.result;

  const Probe = () => {
    const transfers = useTransfers();
    const state = useTransfer(() => transfer);

    return <span>{`${transfers().length}:${state()?.status ?? "none"}`}</span>;
  };

  const html = renderToString(() => (
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>
  ));

  expect(typeof window).toBe("undefined");
  expect(html).toContain("0:none");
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

  const Probe = () => {
    const diagnostics = useDiagnostics();

    return (
      <span>{`${diagnostics().state}:${diagnostics().storages.length}:${diagnostics().transfers.length}:${diagnostics().queue.running}:${diagnostics().queue.waiting}`}</span>
    );
  };

  const html = renderToString(() => (
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>
  ));

  expect(html).toContain("active:0:0:0:0");
  expect(html).not.toContain("active:1");
});
