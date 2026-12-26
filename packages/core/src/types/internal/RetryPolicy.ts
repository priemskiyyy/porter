/** The resolved retry options every write of one Porter uses. */
export type RetryPolicy = {
  attempts: number;
  delay: { base: number; maximum: number };
};
