import type { PorterClock } from "src/types/PorterClock";

// An adapter may hand one method on by itself, and the application may have written its clock as a class.
export const bindClock = (clock: PorterClock): PorterClock =>
  Object.freeze({
    now: () => clock.now(),
    monotonic: () => clock.monotonic(),
    setTimer: (callback: () => void, delay: number) =>
      clock.setTimer(callback, delay),
    random: () => clock.random(),
  });
