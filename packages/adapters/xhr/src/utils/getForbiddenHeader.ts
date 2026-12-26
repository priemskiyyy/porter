import {
  FORBIDDEN_HEADER_PREFIXES,
  FORBIDDEN_HEADERS,
  FORBIDDEN_OVERRIDE_METHODS,
  METHOD_OVERRIDE_HEADERS,
} from "src/utils/constants/headers";

const isForbiddenOverride = (lower: string, value: string) =>
  METHOD_OVERRIDE_HEADERS.includes(lower) &&
  value
    .split(",")
    .some((method) =>
      FORBIDDEN_OVERRIDE_METHODS.includes(method.trim().toLowerCase()),
    );

export const getForbiddenHeader = (headers: Record<string, string>) =>
  Object.entries(headers).find(([name, value]) => {
    const lower = name.toLowerCase();

    return (
      FORBIDDEN_HEADERS.includes(lower) ||
      FORBIDDEN_HEADER_PREFIXES.some((prefix) => lower.startsWith(prefix)) ||
      isForbiddenOverride(lower, value)
    );
  })?.[0] ?? null;
