// React Native's Blob has no arrayBuffer(); its FileReader reads the bytes natively.
export const readBlob = async (blob: Blob) => {
  if (typeof blob.arrayBuffer === "function") {
    return new Uint8Array(await blob.arrayBuffer());
  }

  return new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));

        return;
      }

      reject(new Error("FileReader answered no bytes."));
    };

    reader.onerror = () => {
      reject(reader.error ?? new Error("FileReader could not read the Blob."));
    };

    reader.readAsArrayBuffer(blob);
  });
};
