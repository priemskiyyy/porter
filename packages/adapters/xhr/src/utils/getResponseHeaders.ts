// Lowercase names, as HTTP treats them; repeated headers join with a comma.
export const getResponseHeaders = (raw: string | null) => {
  const headers = new Map<string, string>();

  for (const line of (raw ?? "").split(/\r?\n/)) {
    const separator = line.indexOf(":");

    if (separator <= 0) {
      continue;
    }

    const name = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    const previous = headers.get(name);

    headers.set(name, previous === undefined ? value : `${previous}, ${value}`);
  }

  // Built from entries, so a header named after an inherited property is an own one.
  return Object.freeze(Object.fromEntries(headers));
};
