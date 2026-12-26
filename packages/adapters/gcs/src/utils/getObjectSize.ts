import type { HttpResponse } from "@priemskiyyy/porter";

const DIGITS = /^\d+$/;

// The object resource names its size as a string of digits at its top level.
// A body cut at the response limit, or no JSON, says nothing either way.
export const getObjectSize = ({ body }: HttpResponse) => {
  let resource: { size?: string | number } | null;

  try {
    resource = JSON.parse(body);
  } catch {
    return null;
  }

  if (typeof resource !== "object" || resource === null) {
    return null;
  }

  const { size } = resource;

  if (typeof size !== "string" || !DIGITS.test(size)) {
    return null;
  }

  return Number.parseInt(size, 10);
};
