// A listener's failure is rethrown in a microtask, so it reaches the app's
// error reporting without stopping the other listeners.
export const isolate = (listener: () => void) => {
  try {
    listener();
  } catch (error) {
    queueMicrotask(() => {
      throw error;
    });
  }
};
