import { createUploadServer } from "src/createUploadServer";

const LOOPBACK_HOSTS = ["127.0.0.1", "localhost", "::1"];

const port = Number.parseInt(process.env.PORT ?? "4400", 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const hostname = process.env.LISTEN_HOST ?? "127.0.0.1";
const publicOrigin = process.env.PUBLIC_ORIGIN;

// A server that other machines reach must say which address they use, or it would sign URLs that point at 127.0.0.1.
if (!LOOPBACK_HOSTS.includes(hostname) && publicOrigin === undefined) {
  throw new Error(
    "LISTEN_HOST outside loopback needs PUBLIC_ORIGIN, the origin clients reach this server at, such as http://192.168.1.20:4400.",
  );
}

const host = createUploadServer({ publicOrigin });

host.server.on("request", (request, response) => {
  response.once("finish", () => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");

    console.log(`${request.method} ${pathname}: ${response.statusCode}`);
  });
});

host.server.listen(port, hostname, () => {
  console.log(
    `Parcel upload server: ${publicOrigin ?? `http://127.0.0.1:${port}`}`,
  );
});

const shutdown = () => {
  host.dispose().catch(console.error);
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
