import { PorterError } from "@priemskiyyy/porter";
import type {
  HttpContext,
  HttpRequest,
  HttpResponse,
  HttpTransport,
} from "@priemskiyyy/porter";

import { getHeader } from "example-shared/backend/getHeader";
import type { BucketObject } from "example-shared/backend/types/BucketObject";
import type { Grants } from "example-shared/backend/types/Grants";
import type { NetworkLog } from "example-shared/backend/types/NetworkLog";
import {
  BYTES_PER_TICK,
  RETRY_AFTER_SECONDS,
  TICK,
} from "example-shared/lab/constants/lab";
import type { ParcelLab } from "example-shared/lab/types/ParcelLab";
import { BUCKET_CAPACITY } from "example-shared/parcel/constants/limits";
import { createValueStore } from "example-shared/utils/createValueStore";
import { wait } from "example-shared/utils/wait";

type BucketOptions = { lab: ParcelLab; network: NetworkLog; grants: Grants };

const answer = (
  status: number,
  headers: Record<string, string> = {},
): HttpResponse =>
  Object.freeze({ status, headers: Object.freeze(headers), body: "" });

/**
 * An S3-like bucket inside the page. Its transport carries the bytes at the
 * lab's speed, then checks the signature, the room left and `If-None-Match`,
 * as a real bucket would, and fails exactly the way the lab arms it to.
 */
export const createParcelBucket = ({ lab, network, grants }: BucketOptions) => {
  const objects = createValueStore<BucketObject[]>([]);
  let versions = 0;

  const find = (key: string) =>
    objects.get().find((object) => object.key === key) ?? null;

  const getUsed = () =>
    objects.get().reduce((total, object) => total + object.size, 0);

  const store = (key: string, size: number, contentType: string | null) => {
    versions += 1;

    const object: BucketObject = Object.freeze({
      key,
      size,
      contentType,
      etag: `v${versions}`,
      stored: Date.now(),
    });

    objects.set([
      object,
      ...objects.get().filter((entry) => entry.key !== key),
    ]);

    return object;
  };

  // Everything a bucket checks once the body arrived; null when it keeps the file.
  const getRefusal = (
    request: HttpRequest,
    key: string,
    size: number,
    grant: string | null,
  ) => {
    if (!grants.isValid(grant) || lab.take("expire-grant")) {
      return answer(403);
    }

    if (
      lab.state.get().quota === "full" ||
      getUsed() + size > BUCKET_CAPACITY
    ) {
      return answer(507);
    }

    if (
      getHeader(request.headers, "if-none-match") === "*" &&
      find(key) !== null
    ) {
      return answer(412);
    }

    return null;
  };

  const send = async (
    request: HttpRequest,
    {
      source,
      range,
      contentType,
      signal,
      progress,
    }: HttpContext<"blob" | "bytes">,
  ): Promise<HttpResponse> => {
    const url = new URL(request.url);
    const key = decodeURIComponent(url.pathname.slice(1));
    const size = range?.length ?? source.size;
    const settle = network.open(request.method, url.pathname, size);

    if (lab.take("rate-limit")) {
      settle(429);

      return answer(429, { "retry-after": RETRY_AFTER_SECONDS.toString() });
    }

    const drop = lab.take("drop");

    try {
      for (let sent = 0; sent < size;) {
        await wait(TICK, signal);
        sent = Math.min(size, sent + BYTES_PER_TICK[lab.state.get().speed]);
        progress(sent, size);

        if (drop && sent >= size / 2) {
          settle("dropped");

          throw new PorterError({ code: "NETWORK" });
        }
      }
    } catch (error) {
      if (signal.aborted) {
        settle("aborted");
      }

      throw error;
    }

    const refusal = getRefusal(
      request,
      key,
      size,
      url.searchParams.get("grant"),
    );

    if (refusal !== null) {
      settle(refusal.status);

      return refusal;
    }

    const object = store(
      key,
      size,
      getHeader(request.headers, "content-type") ?? contentType,
    );

    // The bucket kept the file, and its answer is lost on the way back.
    if (lab.take("lose-answer")) {
      settle("lost");

      throw new PorterError({ code: "NETWORK" });
    }

    settle(200);

    return answer(200, { etag: `"${object.etag}"` });
  };

  const transport: HttpTransport<"blob" | "bytes"> = {
    sources: ["blob", "bytes"],
    send,
  };

  return {
    objects,
    transport: Object.freeze(transport),
    find,
    clear: () => objects.set([]),
  };
};
