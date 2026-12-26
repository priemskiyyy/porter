import { ArrowCounterClockwiseIcon, FlaskIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type React from "react";

import { FAULT_WORDS } from "example-shared/formatting/constants/faultWords";
import type { ParcelLab } from "example-shared/lab/types/ParcelLab";
import { buttonStyles } from "example-shared/ui/styles/buttonStyles";
import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
import { LabControl } from "src/components/Lab/LabControl";
import { LabField } from "src/components/Lab/LabField";
import { SegmentedControl } from "src/components/SegmentedControl/SegmentedControl";
import { useObservable } from "src/hooks/useObservable";
import { FAULT_ICONS } from "src/utils/constants/icons";
import {
  FAULT_ORDER,
  QUOTA_OPTIONS,
  SPEED_OPTIONS,
} from "src/utils/constants/labOptions";

type LabPanelProps = { lab: ParcelLab };

export const LabPanel: React.FunctionComponent<LabPanelProps> = ({ lab }) => {
  const state = useObservable(lab.state);

  return (
    <section
      aria-label="Lab"
      className={clsx(
        "flex h-full min-w-0 flex-col gap-5 border-dashed p-5",
        CARD_CLASS_NAME,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight text-zinc-800 dark:text-zinc-200">
          <FlaskIcon
            aria-hidden="true"
            size={18}
            weight="duotone"
            className="text-teal-600 dark:text-teal-400"
          />
          Lab
        </h3>
        <button
          type="button"
          onClick={lab.reset}
          className={clsx(
            "ml-auto",
            buttonStyles({ variant: "ghost", size: "small" }),
          )}
        >
          <ArrowCounterClockwiseIcon
            aria-hidden="true"
            size={14}
            weight="bold"
          />
          Reset the lab
        </button>
      </div>
      <LabField label="Network speed">
        <SegmentedControl
          label="Network speed"
          options={SPEED_OPTIONS}
          value={state.speed}
          onSelect={lab.setSpeed}
        />
      </LabField>
      <LabField label="Bucket quota">
        <SegmentedControl
          label="Bucket quota"
          options={QUOTA_OPTIONS}
          value={state.quota}
          onSelect={lab.setQuota}
        />
      </LabField>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Each fault is armed for the next request that can suffer it, then
        disarms itself.
      </p>
      <ul aria-label="Faults" className="grid gap-3 sm:grid-cols-2">
        {FAULT_ORDER.map((fault) => (
          <LabControl
            key={fault}
            icon={FAULT_ICONS[fault]}
            label={FAULT_WORDS[fault].label}
            description={FAULT_WORDS[fault].description}
            pressed={state.armed.includes(fault)}
            onPress={() => lab.arm(fault)}
          />
        ))}
      </ul>
    </section>
  );
};
