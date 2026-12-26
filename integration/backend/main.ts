import { createUploadServer } from "example-server/createUploadServer";

import { createApiServer } from "porter-integration/backend/createApiServer";
import { createEchoServer } from "porter-integration/backend/createEchoServer";
import { createGcsRoutes } from "porter-integration/backend/createGcsRoutes";
import { createS3Routes } from "porter-integration/backend/createS3Routes";
import { createTusRoutes } from "porter-integration/backend/createTusRoutes";
import { listen } from "porter-integration/backend/listen";
import { PORTS } from "porter-integration/shared/endpoints";

const s3 = createS3Routes();
const gcs = createGcsRoutes();

await Promise.all([s3.setup(), gcs.setup()]);

const api = createApiServer({
  "GET /health": async () => ({ status: 200 }),
  ...s3.routes,
  ...gcs.routes,
  ...createTusRoutes().routes,
});

const uploads = createUploadServer();
const echo = createEchoServer();

await Promise.all([
  // tusd calls its hook from its container through host.docker.internal, which on Linux is the Docker bridge, not loopback.
  listen(api, PORTS.backend, "0.0.0.0"),
  listen(uploads.server, PORTS.uploads),
  listen(echo, PORTS.echo),
]);

console.log(
  `Backend http://localhost:${PORTS.backend}, uploads http://localhost:${PORTS.uploads}, echo http://localhost:${PORTS.echo}`,
);

const shutdown = () => {
  for (const server of [api, echo]) {
    server.close();
    server.closeAllConnections();
  }

  uploads.dispose().catch(console.error);
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
