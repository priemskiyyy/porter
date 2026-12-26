/**
 * The part of an Amplify upload or download task the adapter uses: its
 * `result` and `cancel`. Porter never pauses or resumes a task.
 *
 * @example
 * ```ts
 * const task: AmplifyTaskLike<{ path: string }> = uploadData({ path: "cat.jpg", data: blob });
 * ```
 */
export type AmplifyTaskLike<TResult> = {
  result: Promise<TResult>;
  cancel: () => void;
};
