import type { WriteValidation } from "src/types/internal/WriteValidation";
import type { WriteOptions } from "src/types/WriteOptions";
import { freezeList } from "src/utils/common/freezeList";
import { getCount } from "src/utils/internal/options/getCount";

export const getWriteValidation = (
  validation: WriteOptions["validation"],
): WriteValidation => {
  const maximum = validation?.size?.maximum;
  const contentTypes = validation?.contentTypes;

  return Object.freeze({
    maximum:
      maximum === undefined
        ? null
        : getCount(maximum, { name: "validation.size.maximum", minimum: 0 }),
    contentTypes:
      contentTypes === undefined ? null : freezeList([...contentTypes]),
  });
};
