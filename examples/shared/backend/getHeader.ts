// HTTP header names are case-insensitive.
export const getHeader = (headers: Record<string, string>, name: string) => {
  const match = Object.entries(headers).find(
    ([header]) => header.toLowerCase() === name,
  );

  return match?.[1] ?? null;
};
