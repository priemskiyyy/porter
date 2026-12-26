import type { PorterClock } from "src/types/PorterClock";

export const createSystemClock = (): PorterClock =>
  Object.freeze({
    now: () => Date.now(),
    monotonic: () => performance.now(),
    setTimer: (callback: () => void, delay: number) => {
      const timer = setTimeout(callback, delay);

      return () => clearTimeout(timer);
    },
    random: () => Math.random(),
  });
