import { PorterError } from "@priemskiyyy/porter";
import type {
  OperationContext,
  PorterErrorCode,
  ReadContext,
} from "@priemskiyyy/porter";
import type { ZodType } from "zod";

import { FILE_METADATA_SCHEMA } from "porter-integration/page/schemas";

type BackendRequest = { body: object | null; signal: AbortSignal | null };

/** What a refusing status means, where it means one thing: 412 is a failed `If-None-Match` or `ifGenerationMatch`. */
const STATUS_ERRORS: Partial<Record<number, PorterErrorCode>> = Object.freeze({
  404: "NOT_FOUND",
  409: "ALREADY_EXISTS",
  412: "ALREADY_EXISTS",
});

// fetch rejects only when no answer arrived; what it rejects with comes from the platform.
const send = async (url: string, init: RequestInit) => {
  try {
    return await fetch(url, init);
  } catch (error) {
    throw new PorterError({
      code: "NETWORK",
      cause: error instanceof Error ? error : undefined,
    });
  }
};

const getFailure = (status: number) =>
  new PorterError({
    code: STATUS_ERRORS[status] ?? (status >= 500 ? "UNAVAILABLE" : "PROVIDER"),
    message: `The backend answered HTTP ${status}.`,
  });

/**
 * Calls the backend and parses its answer at the boundary. Every failure is
 * a `PorterError`, so an adapter can tell a retry from a refusal.
 */
export const requestBackend = async <TValue>(
  url: string,
  { body, signal }: BackendRequest,
  schema: ZodType<TValue>,
): Promise<TValue> => {
  const init: RequestInit =
    body === null
      ? { signal }
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal,
        };

  const response = await send(url, init);

  if (!response.ok) {
    throw getFailure(response.status);
  }

  const answer = schema.safeParse(await response.json().catch(() => null));

  if (!answer.success) {
    throw new PorterError({
      code: "PROVIDER",
      message: "The backend answered in a shape the page does not know.",
      cause: answer.error,
    });
  }

  return answer.data;
};

/** The bytes a backend route holds for a key, or `null` for none. */
export const readStored = async (
  route: string,
  key: string,
  signal: AbortSignal | null = null,
) => {
  const response = await send(
    `${route}/object?key=${encodeURIComponent(key)}`,
    { signal },
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw getFailure(response.status);
  }

  return new Uint8Array(await response.arrayBuffer());
};

/**
 * The `stat` and `read` a storage gets from the backend route that reads its
 * bucket back, for the keys `locate` names. `count` hears every call.
 */
export const createReadOperations = (
  route: string,
  locate: (key: string) => string,
  count: () => void,
) => ({
  stat: async (key: string, { signal }: OperationContext) => {
    count();

    try {
      return await requestBackend(
        `${route}/stat?key=${encodeURIComponent(locate(key))}`,
        { body: null, signal },
        FILE_METADATA_SCHEMA,
      );
    } catch (error) {
      if (error instanceof PorterError && error.code === "NOT_FOUND") {
        return null;
      }

      throw error;
    }
  },
  read: async (key: string, { signal, size }: ReadContext) => {
    count();

    const bytes = await readStored(route, locate(key), signal);

    if (bytes !== null && bytes.length > size.maximum) {
      throw new PorterError({ code: "SIZE_LIMIT" });
    }

    return bytes;
  },
});
