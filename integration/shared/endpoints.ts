/** Ports on this machine: the page, the backend, the example server behind the http adapter, and the echo server. */
export const PORTS = Object.freeze({
  page: 4500,
  backend: 4510,
  uploads: 4511,
  echo: 4512,
});

/** The echo server, which records every request it takes and answers as scripted. */
export const ECHO_URL = `http://localhost:${PORTS.echo}`;

/** Where a transport check sends its requests: every path but `/echo/*` is recorded. */
export const ECHO_UPLOAD_URL = `${ECHO_URL}/uploads/note.txt`;

/** The servers in Docker, as `compose.yaml` publishes them. */
export const SERVERS = Object.freeze({
  s3: "http://127.0.0.1:7070",
  gcs: "http://127.0.0.1:4443",
  tus: "http://127.0.0.1:1080/files/",
  supabase: "http://127.0.0.1:5400",
});

/** The bucket versitygw and fake-gcs-server hold every object in. */
export const BUCKET = "porter";
