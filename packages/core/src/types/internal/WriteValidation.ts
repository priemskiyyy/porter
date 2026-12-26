/** A write's validation, copied when the write was asked for. */
export type WriteValidation = {
  maximum: number | null;
  contentTypes: string[] | null;
};
