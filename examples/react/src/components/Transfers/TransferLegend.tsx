import type React from "react";

import { EFFECT_WORDS } from "example-shared/formatting/constants/effectWords";
import { STATUS_MEANINGS } from "example-shared/formatting/constants/statusMeanings";
import { STATUS_WORDS } from "example-shared/formatting/constants/statusWords";
import { EffectBadge } from "src/components/Badge/EffectBadge";
import { StatusBadge } from "src/components/Badge/StatusBadge";
import { EFFECT_ORDER, STATUS_ORDER } from "src/utils/constants/legend";

export const TransferLegend: React.FunctionComponent = () => (
  <div className="grid gap-4 rounded-xl bg-zinc-100/70 p-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] dark:bg-zinc-800/40">
    <div className="flex flex-col gap-3">
      <h4 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
        What each status means
      </h4>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {STATUS_ORDER.map((status) => (
          <div key={status} className="flex flex-col items-start gap-1">
            <dt>
              <StatusBadge status={status} label={STATUS_WORDS[status]} />
            </dt>
            <dd className="text-zinc-600 dark:text-zinc-400">
              {STATUS_MEANINGS[status]}
            </dd>
          </div>
        ))}
      </dl>
    </div>
    <div className="flex flex-col gap-3">
      <h4 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
        What each effect means
      </h4>
      <dl className="grid gap-y-3 text-sm">
        {EFFECT_ORDER.map((effect) => (
          <div key={effect} className="flex flex-col items-start gap-1">
            <dt>
              <EffectBadge effect={effect} />
            </dt>
            <dd className="text-zinc-600 dark:text-zinc-400">
              {EFFECT_WORDS[effect].description}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  </div>
);
