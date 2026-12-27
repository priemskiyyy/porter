import type { SupabaseErrorLike } from "src/types/SupabaseErrorLike";

type AnswerBody = {
  statusCode?: string | number;
  code?: string;
} | null;

// Up to supabase-js 2.98 a refused download answers a StorageUnknownError that
// holds the server's Response unread, and every other method, and any later
// version, an error that carries what the Response says.
export const getDownloadError = async (
  error: SupabaseErrorLike,
): Promise<SupabaseErrorLike> => {
  const { originalError: response } = error;

  if (
    response === undefined ||
    !("status" in response) ||
    typeof response.status !== "number" ||
    !("json" in response) ||
    typeof response.json !== "function"
  ) {
    return error;
  }

  const { status } = response;

  try {
    const body: AnswerBody = await response.json();

    return Object.assign(new Error(error.message), {
      name: error.name,
      status,
      statusCode: body?.statusCode,
      code: body?.code,
    });
  } catch {
    // A proxy's page is no JSON, and its status says enough.
    return Object.assign(new Error(error.message), {
      name: error.name,
      status,
    });
  }
};
