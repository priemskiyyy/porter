import { json } from "porter-integration/backend/createApiServer";
import type { Route } from "porter-integration/backend/createApiServer";
import {
  objectKey,
  readJson,
  tusHook,
} from "porter-integration/backend/requests";
import { SERVERS } from "porter-integration/shared/endpoints";

type FinishedUpload = { url: string; size: number; contentType: string | null };

/**
 * The tus half of the backend. tusd calls its blocking pre-finish hook before
 * it answers an upload's last PATCH, so the backend knows which upload holds a
 * key, the latest one winning, by the time the client hears it finished.
 */
export const createTusRoutes = () => {
  const finished = new Map<string, FinishedUpload>();

  const getUpload = (url: URL) =>
    finished.get(objectKey.parse(url.searchParams.get("key")));

  const routes: Record<string, Route> = {
    "POST /tus/hooks": async ({ body }) => {
      const { Type, Event } = readJson(body, tusHook);
      const { ID, Size, MetaData } = Event.Upload;
      const key = MetaData["key"];

      if (Type === "pre-finish" && key !== undefined) {
        finished.set(key, {
          url: `${SERVERS.tus}${ID}`,
          size: Size,
          contentType: MetaData["filetype"] ?? null,
        });
      }

      return json(200, {});
    },
    "GET /tus/stat": async ({ url }) => {
      const upload = getUpload(url);

      if (upload === undefined) {
        return { status: 404 };
      }

      return json(200, {
        size: upload.size,
        contentType: upload.contentType,
        modified: null,
        custom: {},
      });
    },
    "GET /tus/object": async ({ url }) => {
      const upload = getUpload(url);

      if (upload === undefined) {
        return { status: 404 };
      }

      const response = await fetch(upload.url);

      if (!response.ok) {
        return { status: response.status };
      }

      return {
        status: 200,
        body: new Uint8Array(await response.arrayBuffer()),
      };
    },
  };

  return { routes };
};
