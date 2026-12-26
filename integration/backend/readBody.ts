import type { IncomingMessage } from "node:http";

/** The most bytes the backend reads of one request; the checks send far less. */
export const MAXIMUM_BODY = 16_777_216;

/** Resolves null as soon as the body passes the maximum, leaving the request open to be answered. */
export const readBody = async (request: IncomingMessage) => {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;

    if (size > MAXIMUM_BODY) {
      return null;
    }

    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
};
