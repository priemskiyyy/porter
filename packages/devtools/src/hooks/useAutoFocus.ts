import { onMount } from "solid-js";

// Opening moves focus into what it opened, while a panel restored on mount never steals it.
export const useAutoFocus = (enabled: boolean) => {
  let element: HTMLElement | undefined;

  onMount(() => {
    if (!enabled) {
      return;
    }

    if (element === undefined) {
      return;
    }

    element.focus();
  });

  return (node: HTMLElement) => {
    element = node;
  };
};
