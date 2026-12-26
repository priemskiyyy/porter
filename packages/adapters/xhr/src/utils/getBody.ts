import type { HttpContext, HttpRequest } from "@priemskiyyy/porter";

type BodyContext = Pick<
  HttpContext<"bytes" | "blob">,
  "source" | "range" | "contentType"
>;

const getPayload = ({ source, range }: BodyContext) => {
  if (source.kind === "bytes") {
    if (range === null) {
      return source.bytes;
    }

    return source.bytes.subarray(range.offset, range.offset + range.length);
  }

  if (range === null) {
    return source.blob;
  }

  return source.blob.slice(range.offset, range.offset + range.length);
};

// A form's file part is a Blob with the effective type, so the provider
// stores what the result reports.
const getFilePart = (context: BodyContext) => {
  const payload = getPayload(context);

  return new Blob([payload], { type: context.contentType ?? "" });
};

export const getBody = (request: HttpRequest, context: BodyContext) => {
  if (request.kind === "raw") {
    return getPayload(context);
  }

  const form = new FormData();

  for (const [name, value] of Object.entries(request.fields)) {
    form.append(name, value);
  }

  form.append(request.file.field, getFilePart(context), request.file.name);

  return form;
};
