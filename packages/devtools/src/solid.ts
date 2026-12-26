import { PorterDevtools as Devtools } from "@priemskiyyy/porter-devtools";
import { usePorter } from "@priemskiyyy/porter-solid";
import { createEffect, onCleanup, onMount } from "solid-js";

import type { PorterDevtoolsProps } from "src/types/internal/PorterDevtoolsProps";
import { DEFAULT_MAX_EVENTS } from "src/utils/constants/limits";

/**
 * Mounts the panel for the nearest `PorterProvider` in its own element on
 * `document.body`, after the component mounts. Renders nothing, on the server
 * and while hydrating, and follows the provider's Porter.
 *
 * @example
 * ```tsx
 * <PorterProvider porter={porter}>
 *   <Application />
 *   {import.meta.env.DEV ? <PorterDevtools /> : null}
 * </PorterProvider>
 * ```
 */
export const PorterDevtools = (props: PorterDevtoolsProps) => {
  const porter = usePorter();

  const devtools = new Devtools({
    porter: porter(),
    initialIsOpen: props.initialIsOpen ?? false,
    maxEvents: props.maxEvents ?? DEFAULT_MAX_EVENTS,
  });

  createEffect(() => devtools.setPorter(porter()));
  createEffect(() =>
    devtools.setMaxEvents(props.maxEvents ?? DEFAULT_MAX_EVENTS),
  );
  // Hydration never attaches an element the server did not render, so the host lives outside the tree.
  onMount(() => {
    const host = document.body.appendChild(document.createElement("div"));

    host.dataset.porterDevtools = "";
    devtools.mount(host);
    onCleanup(() => {
      devtools.unmount();
      host.remove();
    });
  });

  return null;
};
