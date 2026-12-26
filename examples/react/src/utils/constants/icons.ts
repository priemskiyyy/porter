import {
  ArrowCounterClockwiseIcon,
  CheckCircleIcon,
  CircleNotchIcon,
  ClockIcon,
  CloudSlashIcon,
  FileIcon,
  FilePdfIcon,
  FileTextIcon,
  FilmStripIcon,
  GaugeIcon,
  ImageSquareIcon,
  MinusCircleIcon,
  ProhibitIcon,
  QuestionIcon,
  SealWarningIcon,
  WifiSlashIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { DestinationEffect, TransferState } from "@priemskiyyy/porter";

import type { LabFault } from "example-shared/lab/types/LabFault";
import type { FactAnswer } from "example-shared/types/FactAnswer";

export const STATUS_ICONS: Record<TransferState["status"], Icon> = {
  queued: ClockIcon,
  running: CircleNotchIcon,
  retrying: ArrowCounterClockwiseIcon,
  succeeded: CheckCircleIcon,
  failed: XCircleIcon,
  cancelled: ProhibitIcon,
};

export const EFFECT_ICONS: Record<DestinationEffect, Icon> = {
  none: MinusCircleIcon,
  unknown: QuestionIcon,
  committed: CheckCircleIcon,
};

export const ANSWER_ICONS: Record<FactAnswer, Icon> = {
  yes: CheckCircleIcon,
  maybe: QuestionIcon,
  no: MinusCircleIcon,
  pending: ClockIcon,
};

export const FAULT_ICONS: Record<LabFault, Icon> = {
  drop: WifiSlashIcon,
  "lose-answer": CloudSlashIcon,
  "expire-grant": SealWarningIcon,
  "rate-limit": GaugeIcon,
  "fail-confirm": XCircleIcon,
};

/** The icon of a file's kind, by the family of its content type. */
export const FILE_ICONS: Partial<Record<string, Icon>> = {
  application: FilePdfIcon,
  image: ImageSquareIcon,
  text: FileTextIcon,
  video: FilmStripIcon,
};

/** The icon of a file whose kind the page does not know. */
export const DEFAULT_FILE_ICON: Icon = FileIcon;
