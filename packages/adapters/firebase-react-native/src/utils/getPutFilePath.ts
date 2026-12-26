// putFile decodes any path holding a %, which a file:// URL needs and a content:// document id must not get.
export const getPutFilePath = (uri: string) => {
  if (/^content:/i.test(uri)) {
    return uri.replace(/%/g, "%25");
  }

  return uri;
};
