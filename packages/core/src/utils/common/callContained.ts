// Unlike isolate, a failure here is the caller's to report, never rethrown
// into the host, whether the callback throws or its promise rejects.
export const callContained = (
  callback: () => void | Promise<void>,
  handleFailure: () => void,
) => {
  try {
    const result = callback();

    if (result instanceof Promise) {
      result.catch(handleFailure);
    }
  } catch {
    handleFailure();
  }
};
