import { HardDrivesIcon } from "@phosphor-icons/react";
import type { StorageSummary } from "@priemskiyyy/porter";
import clsx from "clsx";
import type React from "react";

import { CARD_CLASS_NAME } from "example-shared/ui/styles/cardStyles";
import { tagStyles } from "example-shared/ui/styles/tagStyles";
import { IconTile } from "src/components/IconTile/IconTile";
import {
  OPERATION_METHODS,
  OPERATION_ORDER,
  STORAGE_GUIDES,
} from "src/utils/constants/storages";

type StorageCardProps = { storage: StorageSummary; listed: number };

export const StorageCard: React.FunctionComponent<StorageCardProps> = ({
  storage,
  listed,
}) => {
  const guide = STORAGE_GUIDES[storage.name];

  const methods = storage.operations.flatMap(
    (operation) => OPERATION_METHODS[operation],
  );

  const missing = OPERATION_ORDER.flatMap((operation) => {
    if (storage.operations.includes(operation)) {
      return [];
    }

    return OPERATION_METHODS[operation];
  });

  return (
    <li
      aria-label={storage.name}
      className={clsx("flex min-w-0 flex-col gap-3 p-4", CARD_CLASS_NAME)}
    >
      <div className="flex items-start gap-3">
        <IconTile icon={guide?.icon ?? HardDrivesIcon} size="regular" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold">{guide?.title ?? storage.name}</h4>
            <span className={tagStyles({ emphasis: "strong" })}>
              {storage.adapter}
            </span>
          </div>
          <p className="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
            porter.storage(&quot;{storage.name}&quot;)
          </p>
        </div>
      </div>
      {guide === undefined ? null : (
        <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          {guide.description}
        </p>
      )}
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <dt className="text-zinc-500 dark:text-zinc-400">Sources</dt>
        <dd className="flex flex-wrap gap-1.5">
          {(storage.write?.sources ?? []).map((kind) => (
            <code key={kind} className={tagStyles()}>
              {kind}
            </code>
          ))}
        </dd>
        <dt className="text-zinc-500 dark:text-zinc-400">Modes</dt>
        <dd className="flex flex-wrap gap-1.5">
          {(storage.write?.modes ?? []).map((mode) => (
            <code key={mode} className={tagStyles()}>
              {mode}
            </code>
          ))}
        </dd>
        <dt className="text-zinc-500 dark:text-zinc-400">A file has</dt>
        <dd className="flex flex-wrap gap-1.5">
          {methods.map((method) => (
            <code key={method} className={tagStyles({ emphasis: "strong" })}>
              {method}
            </code>
          ))}
        </dd>
        <dt className="text-zinc-500 dark:text-zinc-400">It cannot</dt>
        <dd className="flex flex-wrap gap-1.5">
          {missing.length === 0 ? (
            <span>Nothing is left out.</span>
          ) : (
            missing.map((method) => (
              <code
                key={method}
                className={clsx(
                  tagStyles(),
                  "line-through decoration-zinc-400",
                )}
              >
                {method}
              </code>
            ))
          )}
        </dd>
        <dt className="text-zinc-500 dark:text-zinc-400">Listed</dt>
        <dd>
          {listed} {listed === 1 ? "transfer" : "transfers"}
        </dd>
      </dl>
    </li>
  );
};
