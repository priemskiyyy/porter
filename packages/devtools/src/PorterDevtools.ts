import { PorterError } from "@priemskiyyy/porter";
import { createComponent, createSignal } from "solid-js";
import type { Accessor, Setter } from "solid-js";
import { render } from "solid-js/web";

import { Devtools } from "src/components/Devtools";
import type { ObservedPorter } from "src/types/ObservedPorter";
import type { PorterDevtoolsOptions } from "src/types/PorterDevtoolsOptions";
import { DEFAULT_MAX_EVENTS } from "src/utils/constants/limits";
import { EventLog } from "src/utils/EventLog";

/**
 * A framework-independent panel for one Porter, rendered in a shadow root so
 * host styles never leak in or out. It reads `porter.diagnostics` and nothing
 * else, so it never writes, reads or cancels, and it records events only
 * while mounted, also when collapsed.
 *
 * @example
 * ```ts
 * const devtools = new PorterDevtools({ porter });
 * devtools.mount(document.body.appendChild(document.createElement("div")));
 * ```
 */
export class PorterDevtools {
  #porter: Accessor<ObservedPorter>;
  #setPorter: Setter<ObservedPorter>;
  #maxEvents: Accessor<number>;
  #setMaxEvents: Setter<number>;
  #initialIsOpen: boolean;
  #log: EventLog;
  #dispose: (() => void) | null = null;

  constructor({
    porter,
    initialIsOpen = false,
    maxEvents = DEFAULT_MAX_EVENTS,
  }: PorterDevtoolsOptions) {
    const [currentPorter, setPorter] = createSignal(porter);
    const [currentMaxEvents, setMaxEvents] = createSignal(maxEvents);

    this.#porter = currentPorter;
    this.#setPorter = setPorter;
    this.#maxEvents = currentMaxEvents;
    this.#setMaxEvents = setMaxEvents;
    this.#initialIsOpen = initialIsOpen;
    this.#log = new EventLog(maxEvents);
  }

  /** Renders into `element` through a shadow root and starts recording. Throws `INVALID_CONFIGURATION` when already mounted or when `element` cannot host an open shadow root. */
  mount = (element: HTMLElement) => {
    if (this.#dispose !== null) {
      throw new PorterError({
        code: "INVALID_CONFIGURATION",
        message: "Porter devtools are already mounted. Call unmount() first.",
      });
    }

    const root = this.#getShadowRoot(element);

    this.#dispose = render(
      () =>
        createComponent(Devtools, {
          porter: this.#porter,
          maxEvents: this.#maxEvents,
          initialIsOpen: this.#initialIsOpen,
          log: this.#log,
        }),
      root,
    );
  };

  #getShadowRoot = (element: HTMLElement) => {
    if (element.shadowRoot !== null) {
      return element.shadowRoot;
    }

    try {
      return element.attachShadow({ mode: "open" });
    } catch (thrown) {
      throw new PorterError({
        code: "INVALID_CONFIGURATION",
        message:
          "Porter devtools need an element that can host an open shadow root.",
        cause: thrown instanceof Error ? thrown : undefined,
      });
    }
  };

  /** Removes the panel and stops recording. Recorded events survive until the next mount. */
  unmount = () => {
    if (this.#dispose === null) {
      return;
    }

    this.#dispose();
    this.#dispose = null;
  };

  /** Points the panel at another Porter; the timeline keeps what it recorded. */
  setPorter = (porter: ObservedPorter) => {
    this.#setPorter(() => porter);
  };

  /** Keeps at most this many events, clamped to 1 to 1,000. */
  setMaxEvents = (maxEvents: number) => {
    this.#setMaxEvents(maxEvents);
  };
}
