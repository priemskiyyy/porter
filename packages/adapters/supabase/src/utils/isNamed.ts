import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";

/** Whether the error's code or message is what the Storage API calls this failure. */
export const isNamed = (
  { code = "", message }: SupabaseErrorLike,
  name: RegExp,
) => name.test(code) || name.test(message);
