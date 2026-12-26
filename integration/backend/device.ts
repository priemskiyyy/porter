import { createApiServer } from "porter-integration/backend/createApiServer";
import { createDeviceRoutes } from "porter-integration/backend/createDeviceRoutes";
import { createEchoServer } from "porter-integration/backend/createEchoServer";
import { listen } from "porter-integration/backend/listen";
import { PORTS } from "porter-integration/shared/endpoints";

// What the device checks reach, and nothing that needs Docker: the echo
// server for the transport suite, and the route their reports arrive at.
const api = createApiServer({
  "GET /health": async () => ({ status: 200 }),
  ...createDeviceRoutes().routes,
});

const echo = createEchoServer();

await Promise.all([listen(api, PORTS.backend), listen(echo, PORTS.echo)]);

console.log(
  `Device backend http://localhost:${PORTS.backend}, echo http://localhost:${PORTS.echo}`,
);

const shutdown = () => {
  for (const server of [api, echo]) {
    server.close();
    server.closeAllConnections();
  }
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
