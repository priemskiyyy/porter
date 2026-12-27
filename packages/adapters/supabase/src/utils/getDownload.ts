import { PorterError } from "@priemskiyyy/porter";

// supabase-js answers { error } when no response came, and rejects when the body of one breaks off: with fetch's own TypeError.
export const getDownload = async <TAnswer>(download: PromiseLike<TAnswer>) => {
  try {
    return await download;
  } catch (thrown) {
    if (thrown instanceof TypeError) {
      throw new PorterError({ code: "NETWORK", cause: thrown });
    }

    throw thrown;
  }
};
