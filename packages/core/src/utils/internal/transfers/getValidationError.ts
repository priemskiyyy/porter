import type { WriteValidation } from "src/types/internal/WriteValidation";
import type { WriteRequest } from "src/types/WriteRequest";
import { hasControlCharacter } from "src/utils/internal/text/hasControlCharacter";
import { matchesContentType } from "src/utils/internal/transfers/matchesContentType";
import { PorterError } from "src/utils/PorterError";

// A size the source does not know is held to the limit as the transfer reports its bytes;
// an unknown content type never passes an allow list.
export const getValidationError = (
  { source, metadata }: WriteRequest,
  { maximum, contentTypes }: WriteValidation,
) => {
  if (maximum !== null && source.size !== null && source.size > maximum) {
    return new PorterError({
      code: "SIZE_LIMIT",
      message: `The file has ${source.size} bytes; at most ${maximum} are allowed.`,
    });
  }

  const { contentType } = metadata;

  if (contentType !== null && hasControlCharacter(contentType)) {
    return new PorterError({
      code: "CONTENT_TYPE_REJECTED",
      message: "The content type holds a control character.",
    });
  }

  if (contentTypes === null) {
    return null;
  }

  const type = contentType?.trim() ?? "";

  if (!contentTypes.some((allowed) => matchesContentType(type, allowed))) {
    return new PorterError({
      code: "CONTENT_TYPE_REJECTED",
      message: `${type === "" ? "An unknown content type" : type} is not one of ${contentTypes.join(", ")}.`,
    });
  }

  return null;
};
