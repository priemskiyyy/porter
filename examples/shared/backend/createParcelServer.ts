import { PorterError } from "@priemskiyyy/porter";
import type { FileMetadata } from "@priemskiyyy/porter";
import type {
  HttpUploadIntent,
  HttpUploadPlan,
  HttpUploadReceipt,
} from "@priemskiyyy/porter-http";

import { BUCKET_ORIGIN } from "example-shared/backend/constants/bucket";
import { getSignedHeaders } from "example-shared/backend/getSignedHeaders";
import type { Grants } from "example-shared/backend/types/Grants";
import type { NetworkLog } from "example-shared/backend/types/NetworkLog";
import type { ParcelBucket } from "example-shared/backend/types/ParcelBucket";
import { SERVER_LATENCY } from "example-shared/lab/constants/lab";
import type { ParcelLab } from "example-shared/lab/types/ParcelLab";
import type { SharedFile } from "example-shared/parcel/types/SharedFile";
import { createValueStore } from "example-shared/utils/createValueStore";
import { wait } from "example-shared/utils/wait";

type ServerOptions = {
  lab: ParcelLab;
  network: NetworkLog;
  bucket: ParcelBucket;
  grants: Grants;
};

type Signal = { signal: AbortSignal };

// The server's round trip, recorded in the network log as the page sees it.
const request = async (
  network: NetworkLog,
  path: string,
  signal: AbortSignal,
) => {
  const settle = network.open("POST", path, null);

  try {
    await wait(SERVER_LATENCY, signal);
  } catch (error) {
    settle("aborted");

    throw error;
  }

  return settle;
};

/**
 * Parcel's own backend, inside the page: it signs one upload per attempt
 * and confirms an upload once the bucket kept it, which is when the studio
 * sees the file in its inbox.
 */
export const createParcelServer = ({
  lab,
  network,
  bucket,
  grants,
}: ServerOptions) => {
  const files = createValueStore<SharedFile[]>([]);

  const sign = async (
    intent: HttpUploadIntent,
    { signal }: Signal,
  ): Promise<HttpUploadPlan> => {
    const settle = await request(network, "/uploads/sign", signal);

    settle(200);

    return {
      request: {
        kind: "raw",
        method: "PUT",
        url: `${BUCKET_ORIGIN}/${encodeURIComponent(intent.key)}?grant=${grants.issue()}`,
        headers: getSignedHeaders(intent),
      },
    };
  };

  const confirm = async (
    { intent, response }: HttpUploadReceipt,
    { signal }: Signal,
  ): Promise<FileMetadata> => {
    const settle = await request(network, "/uploads/confirm", signal);

    if (lab.take("fail-confirm")) {
      settle("dropped");

      throw new PorterError({ code: "NETWORK" });
    }

    const object = bucket.find(intent.key);

    // The server confirms only the version the bucket reported to the page.
    if (object === null || response.headers["etag"] !== `"${object.etag}"`) {
      settle(409);

      throw new PorterError({
        code: "PROVIDER",
        message: "The bucket holds another version of this file.",
      });
    }

    const shared: SharedFile = Object.freeze({
      key: intent.key,
      name: intent.key.split("/").at(-1) ?? intent.key,
      size: object.size,
      contentType: object.contentType,
      confirmed: Date.now(),
    });

    files.set([
      shared,
      ...files.get().filter((file) => file.key !== intent.key),
    ]);
    settle(200);

    return {
      size: object.size,
      contentType: object.contentType,
      modified: { at: object.stored },
      custom: intent.custom,
    };
  };

  return { sign, confirm, files, clear: () => files.set([]) };
};
