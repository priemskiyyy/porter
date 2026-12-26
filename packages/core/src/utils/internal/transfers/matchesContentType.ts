const getEssence = (contentType: string) => {
  const [essence = ""] = contentType.toLowerCase().split(";");

  return essence.trim();
};

// "image/*" names a family and "*/*" every type; any other entry must match
// exactly, ignoring case and parameters such as a charset on either side.
export const matchesContentType = (contentType: string, allowed: string) => {
  const type = getEssence(contentType);
  const expected = getEssence(allowed);

  if (expected === "*/*") {
    return true;
  }

  if (expected.endsWith("/*")) {
    return type.startsWith(expected.slice(0, -1));
  }

  return type === expected;
};
