// The Storage API reads x-metadata as base64 of UTF-8 JSON; storage-js's own btoa corrupts Latin-1 and throws above U+00FF.
export const getMetadataHeader = (custom: Record<string, string>) =>
  btoa(
    encodeURIComponent(JSON.stringify(custom)).replace(
      /%([0-9A-F]{2})/g,
      (_escape, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)),
    ),
  );
