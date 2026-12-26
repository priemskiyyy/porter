import arrowCounterClockwise from "@phosphor-icons/core/bold/arrow-counter-clockwise-bold.svg?url";
import checkCircle from "@phosphor-icons/core/bold/check-circle-bold.svg?url";
import circleNotch from "@phosphor-icons/core/bold/circle-notch-bold.svg?url";
import clock from "@phosphor-icons/core/bold/clock-bold.svg?url";
import minusCircle from "@phosphor-icons/core/bold/minus-circle-bold.svg?url";
import prohibit from "@phosphor-icons/core/bold/prohibit-bold.svg?url";
import question from "@phosphor-icons/core/bold/question-bold.svg?url";
import trash from "@phosphor-icons/core/bold/trash-bold.svg?url";
import x from "@phosphor-icons/core/bold/x-bold.svg?url";
import xCircle from "@phosphor-icons/core/bold/x-circle-bold.svg?url";
import broadcast from "@phosphor-icons/core/duotone/broadcast-duotone.svg?url";
import cloudArrowUp from "@phosphor-icons/core/duotone/cloud-arrow-up-duotone.svg?url";
import file from "@phosphor-icons/core/duotone/file-duotone.svg?url";
import flask from "@phosphor-icons/core/duotone/flask-duotone.svg?url";
import hardDrives from "@phosphor-icons/core/duotone/hard-drives-duotone.svg?url";
import pulse from "@phosphor-icons/core/duotone/pulse-duotone.svg?url";
import tray from "@phosphor-icons/core/duotone/tray-duotone.svg?url";

import type { DestinationEffect, TransferState } from "@priemskiyyy/porter";

import type { FactAnswer } from "example-shared/types/FactAnswer";

/** The Phosphor icons the Vue, Solid and Svelte examples draw as CSS masks. */
export const ICONS = Object.freeze({
  broadcast,
  cancel: x,
  cloudArrowUp,
  file,
  flask,
  hardDrives,
  pulse,
  remove: trash,
  retry: arrowCounterClockwise,
  tray,
});

/** The icon of every transfer status. */
export const STATUS_ICONS: Record<TransferState["status"], string> =
  Object.freeze({
    queued: clock,
    running: circleNotch,
    retrying: arrowCounterClockwise,
    succeeded: checkCircle,
    failed: xCircle,
    cancelled: prohibit,
  });

/** The icon of every effect. */
export const EFFECT_ICONS: Record<DestinationEffect, string> = Object.freeze({
  none: minusCircle,
  unknown: question,
  committed: checkCircle,
});

/** The icon of every answer a fact can give. */
export const ANSWER_ICONS: Record<FactAnswer, string> = Object.freeze({
  yes: checkCircle,
  maybe: question,
  no: minusCircle,
  pending: clock,
});
