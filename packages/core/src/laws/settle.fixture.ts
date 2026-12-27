/** The longest chain of promises between an answer and the last thing that Porter does about it, with room. */
const TURNS = 24;

/** Lets everything happen that only waits for a promise. Real time would make thousands of stories take minutes. */
export const settle = async () => {
  for (let turn = 0; turn < TURNS; turn += 1) {
    await Promise.resolve();
  }
};
