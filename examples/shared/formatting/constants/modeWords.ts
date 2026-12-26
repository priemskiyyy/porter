import type { WriteMode } from "@priemskiyyy/porter";

/** Both write modes, with what each asks of the bucket, in the words the page shows. */
export const MODE_WORDS: Record<WriteMode, { label: string; hint: string }> =
  Object.freeze({
    create: {
      label: "Create",
      hint: "The bucket refuses a create over a file it already holds.",
    },
    upsert: {
      label: "Upsert",
      hint: "The bucket replaces a file it already holds.",
    },
  });
