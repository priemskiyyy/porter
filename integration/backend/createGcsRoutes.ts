import { json } from "porter-integration/backend/createApiServer";
import type { Route } from "porter-integration/backend/createApiServer";
import {
  gcsObject,
  gcsUpload,
  objectKey,
  readJson,
} from "porter-integration/backend/requests";
import { BUCKET, SERVERS } from "porter-integration/shared/endpoints";

const getObjectUrl = (key: string) =>
  `${SERVERS.gcs}/storage/v1/b/${BUCKET}/o/${encodeURIComponent(key)}`;

/**
 * The Cloud Storage half of the backend, over fake-gcs-server: it opens each
 * resumable upload with the JSON API, with `ifGenerationMatch=0` for a
 * create, and reads back what the bucket holds.
 */
export const createGcsRoutes = () => {
  const setup = async () => {
    const response = await fetch(`${SERVERS.gcs}/storage/v1/b`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: BUCKET }),
    });

    if (!response.ok && response.status !== 409) {
      throw new Error(
        `fake-gcs-server answered HTTP ${response.status} to creating the bucket.`,
      );
    }
  };

  const routes: Record<string, Route> = {
    "POST /gcs/open": async ({ body }) => {
      const { key, mode, size, contentType, custom } = readJson(
        body,
        gcsUpload,
      );

      const url = new URL(`${SERVERS.gcs}/upload/storage/v1/b/${BUCKET}/o`);

      url.searchParams.set("uploadType", "resumable");
      url.searchParams.set("name", key);

      if (mode === "create") {
        url.searchParams.set("ifGenerationMatch", "0");
      }

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-upload-content-length": size.toString(),
        },
        body: JSON.stringify({ name: key, contentType, metadata: custom }),
      });

      const session = response.headers.get("location");

      if (!response.ok || session === null) {
        return { status: response.status };
      }

      return json(200, { url: session });
    },
    "GET /gcs/stat": async ({ url }) => {
      const response = await fetch(
        getObjectUrl(objectKey.parse(url.searchParams.get("key"))),
      );

      if (!response.ok) {
        return { status: response.status };
      }

      const object = gcsObject.parse(await response.json());

      return json(200, {
        size: Number.parseInt(object.size, 10),
        contentType: object.contentType ?? null,
        modified: { at: Date.parse(object.updated) },
        custom: object.metadata ?? {},
      });
    },
    "GET /gcs/object": async ({ url }) => {
      const response = await fetch(
        `${getObjectUrl(objectKey.parse(url.searchParams.get("key")))}?alt=media`,
      );

      if (!response.ok) {
        return { status: response.status };
      }

      return {
        status: 200,
        body: new Uint8Array(await response.arrayBuffer()),
      };
    },
  };

  return { setup, routes };
};
