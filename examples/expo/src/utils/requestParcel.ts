import { PorterError } from "@priemskiyyy/porter";
import type { ZodType } from "zod";

import { PARCEL_URL } from "src/utils/constants/parcelUrl";
import { REQUEST_TIMEOUT } from "src/utils/constants/requestTimeout";

type ParcelRequest = { body: object | null; signal: AbortSignal | null };

// fetch rejects only when no answer arrived; what it rejects with comes from the platform.
// Its own signal ends at the timeout or when the caller's does, and the timer never outlives the request.
const send = async (
  url: string,
  init: RequestInit,
  caller: AbortSignal | null,
) => {
  const controller = new AbortController();
  const handleAbort = () => controller.abort();
  const timer = setTimeout(handleAbort, REQUEST_TIMEOUT);

  caller?.addEventListener("abort", handleAbort);

  if (caller?.aborted) {
    handleAbort();
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    throw new PorterError({
      code: caller?.aborted ? "CANCELLED" : "NETWORK",
      cause: error instanceof Error ? error : undefined,
    });
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", handleAbort);
  }
};

/**
 * Calls Parcel's server and parses its answer at the boundary. Every failure
 * is a `PorterError`, so the http storage can tell a retry from a refusal. A
 * server that has not started answering after `REQUEST_TIMEOUT` is `NETWORK`,
 * which Porter retries, and a cancelled `signal` is `CANCELLED`.
 */
export const requestParcel = async <TValue>(
  path: string,
  { body, signal }: ParcelRequest,
  schema: ZodType<TValue>,
): Promise<TValue> => {
  const init: RequestInit =
    body === null
      ? {}
      : {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        };

  const response = await send(`${PARCEL_URL}${path}`, init, signal);

  if (!response.ok) {
    throw new PorterError({
      code: response.status >= 500 ? "UNAVAILABLE" : "PROVIDER",
      message: `Parcel answered HTTP ${response.status}.`,
    });
  }

  const answer = schema.safeParse(await response.json().catch(() => null));

  if (!answer.success) {
    throw new PorterError({
      code: "PROVIDER",
      message: "Parcel answered in a shape the app does not know.",
      cause: answer.error,
    });
  }

  return answer.data;
};
