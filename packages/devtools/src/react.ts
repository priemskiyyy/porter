import { PorterDevtools as Devtools } from "@priemskiyyy/porter-devtools";
import { usePorter } from "@priemskiyyy/porter-react";
import { createElement, useCallback, useEffect, useState } from "react";

import type { PorterDevtoolsProps } from "src/types/internal/PorterDevtoolsProps";
import { DEFAULT_MAX_EVENTS } from "src/utils/constants/limits";

/**
 * Mounts the panel for the nearest `PorterProvider`. Renders an empty host
 * element on the server and follows the provider's Porter after mount.
 *
 * @example
 * ```tsx
 * <PorterProvider porter={porter}>
 *   <Application />
 *   {import.meta.env.DEV ? <PorterDevtools /> : null}
 * </PorterProvider>
 * ```
 */
export const PorterDevtools = ({
  initialIsOpen = false,
  maxEvents = DEFAULT_MAX_EVENTS,
}: PorterDevtoolsProps) => {
  const porter = usePorter();

  const [devtools] = useState(
    () => new Devtools({ porter, initialIsOpen, maxEvents }),
  );

  useEffect(() => {
    devtools.setPorter(porter);
  }, [devtools, porter]);

  useEffect(() => {
    devtools.setMaxEvents(maxEvents);
  }, [devtools, maxEvents]);

  // A ref callback that changes identity is unmounted and mounted again by React.
  const handleHostRef = useCallback(
    (element: HTMLDivElement | null) => {
      if (element === null) {
        return;
      }

      devtools.mount(element);

      return devtools.unmount;
    },
    [devtools],
  );

  return createElement("div", {
    ref: handleHostRef,
    "data-porter-devtools": "",
  });
};
