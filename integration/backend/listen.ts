import type { Server } from "node:net";

/**
 * Listens on the loopback address, which the browser, the simulator and the
 * runner reach as localhost. Pass another `host` only for a client that is not
 * on this machine, such as a container calling a hook.
 */
export const listen = (server: Server, port: number, host = "127.0.0.1") =>
  new Promise<void>((resolve) => {
    server.listen(port, host, resolve);
  });
