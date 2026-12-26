import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";

import { PorterProvider } from "src/context/PorterProvider";
import { createPorter, photo } from "src/hooks/porter.fixture";
import { useDiagnostics } from "src/hooks/useDiagnostics";
import { useTransfers } from "src/hooks/useTransfers";

test("a server render reads an empty transfer list, whatever the Porter holds, with no window", async () => {
  const { porter } = createPorter();

  const Probe = () => <span>{useTransfers().length}</span>;

  await porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;

  const html = renderToString(
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>,
  );

  expect(typeof window).toBe("undefined");
  expect(html).toBe("<span>0</span>");
});

test("a server render reads empty diagnostics, whatever the Porter holds, so no transfer id or status reaches the HTML", async () => {
  const { porter } = createPorter();

  const Probe = () => {
    const { state, storages, transfers, queue } = useDiagnostics();

    return (
      <span>{`${state}:${storages.length}:${transfers.length}:${queue.running}:${queue.waiting}`}</span>
    );
  };

  await porter
    .storage("photos")
    .file("cat.jpg")
    .write(photo(), { mode: "create" }).result;
  await porter
    .storage("photos")
    .file("dog.jpg")
    .write(photo(), { mode: "create" }).result;

  expect(porter.diagnostics.get().transfers).toHaveLength(2);

  const html = renderToString(
    <PorterProvider porter={porter}>
      <Probe />
    </PorterProvider>,
  );

  expect(html).toBe("<span>active:0:0:0:0</span>");
});
