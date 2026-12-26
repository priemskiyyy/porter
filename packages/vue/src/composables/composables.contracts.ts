import { Porter } from "@priemskiyyy/porter";
import type { Storages, Transfer, TransferState } from "@priemskiyyy/porter";
import { createMockStorage } from "@priemskiyyy/porter/mock";
import { expectTypeOf } from "vitest";
import type { ComputedRef } from "vue";

import type { createPorter } from "src/composables/porter.fixture";
import { usePorter } from "src/composables/usePorter";
import { useTransfer } from "src/composables/useTransfer";
import type { PorterProviderProps } from "src/context/PorterProvider";
import type { RegisteredPorter } from "src/types/Register";

const other = new Porter({ storages: { drafts: createMockStorage().storage } });

expectTypeOf<RegisteredPorter>().toEqualTypeOf<
  ReturnType<typeof createPorter>["porter"]
>();

// @ts-expect-error The provider refuses a Porter other than the registered one.
export const unregistered: PorterProviderProps["porter"] = other;

expectTypeOf(other).not.toExtend<Porter<Storages>>();

export const useTypeContracts = (transfer: Transfer) => {
  const porter = usePorter();

  expectTypeOf(useTransfer(transfer)).toEqualTypeOf<
    ComputedRef<TransferState | null>
  >();
  porter.value.storage("photos");

  // @ts-expect-error Only the registered Porter's storages exist.
  porter.value.storage("drafts");
};
