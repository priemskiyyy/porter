import { Porter } from "@priemskiyyy/porter";
import type { Storages, Transfer, TransferState } from "@priemskiyyy/porter";
import { createMockStorage } from "@priemskiyyy/porter/mock";
import { expectTypeOf } from "vitest";

import type { PorterProviderProps } from "src/context/PorterProvider";
import type { createPorter } from "src/hooks/porter.fixture";
import { usePorter } from "src/hooks/usePorter";
import { useTransfer } from "src/hooks/useTransfer";
import type { RegisteredPorter } from "src/types/Register";

const other = new Porter({ storages: { drafts: createMockStorage().storage } });

// The binding's tests register their Porter, so every export is typed by it.
expectTypeOf<RegisteredPorter>().toEqualTypeOf<
  ReturnType<typeof createPorter>["porter"]
>();

// @ts-expect-error The provider refuses a Porter other than the registered one.
export const unregistered: PorterProviderProps["porter"] = other;

// Unregistered, the provider takes the untyped Porter, which no typed Porter is.
expectTypeOf(other).not.toExtend<Porter<Storages>>();

export const useTypeContracts = (transfer: Transfer) => {
  const porter = usePorter();

  expectTypeOf(useTransfer(transfer)).toEqualTypeOf<TransferState | null>();
  porter.storage("photos");

  // @ts-expect-error Only the registered Porter's storages exist.
  porter.storage("drafts");
};
