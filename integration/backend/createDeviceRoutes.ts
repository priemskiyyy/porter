import type { z } from "zod";

import { json } from "porter-integration/backend/createApiServer";
import type { Route } from "porter-integration/backend/createApiServer";
import { deviceReport, readJson } from "porter-integration/backend/requests";

/**
 * Where the device runner leaves its results: the latest array of reports it
 * posted, kept in memory until the backend stops.
 */
export const createDeviceRoutes = () => {
  let latest: z.infer<typeof deviceReport> | null = null;

  const routes: Record<string, Route> = {
    "POST /device/report": async ({ body }) => {
      latest = readJson(body, deviceReport);

      return { status: 204 };
    },
    "GET /device/report": async () => {
      if (latest === null) {
        return { status: 404 };
      }

      return json(200, latest);
    },
  };

  return { routes };
};
