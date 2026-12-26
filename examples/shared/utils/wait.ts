import { PorterError } from "@priemskiyyy/porter";

// Resolves after the delay, or rejects with CANCELLED as soon as the signal aborts.
export const wait = (milliseconds: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new PorterError({ code: "CANCELLED" }));

      return;
    }

    const handleAbort = () => {
      clearTimeout(timer);
      reject(new PorterError({ code: "CANCELLED" }));
    };

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", handleAbort);
      resolve();
    }, milliseconds);

    signal.addEventListener("abort", handleAbort, { once: true });
  });
