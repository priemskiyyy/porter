const hasPlainBuffer = (bytes: Uint8Array): bytes is Uint8Array<ArrayBuffer> =>
  bytes.buffer instanceof ArrayBuffer;

// A stream may hand out a view over a shared buffer, which the writable does not take, so that one is copied.
export const getChunk = (bytes: Uint8Array) => {
  if (hasPlainBuffer(bytes)) {
    return bytes;
  }

  return new Uint8Array(bytes);
};
