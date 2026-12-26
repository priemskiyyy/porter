import { createSignal } from "solid-js";

// The confirmation lasts until the pointer or focus leaves, because the panel reads no host timer.
export const useClipboard = () => {
  const [hasCopied, setHasCopied] = createSignal(false);

  const copy = (text: string) => {
    const { clipboard } = navigator;

    // Insecure origins have no clipboard, so copying does nothing there.
    if (clipboard === undefined) {
      return;
    }

    clipboard.writeText(text).then(
      () => {
        setHasCopied(true);
      },
      () => {},
    );
  };

  const reset = () => {
    setHasCopied(false);
  };

  return { hasCopied, copy, reset };
};
