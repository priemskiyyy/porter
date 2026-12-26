import { expectTypeOf } from "vitest";

import { createMockStorage } from "src/mock/createMockStorage";
import type { AdapterCommit } from "src/types/AdapterCommit";
import type { AttemptContext } from "src/types/AttemptContext";
import type { HttpTransport } from "src/types/HttpTransport";
import type { StorageAdapter } from "src/types/StorageAdapter";
import type { StorageOperations } from "src/types/StorageOperations";
import type { TerminalTransferState } from "src/types/TerminalTransferState";
import type { TransferState } from "src/types/TransferState";
import type { WriteOperation } from "src/types/WriteOperation";
import { Porter } from "src/utils/Porter";
import { PorterError } from "src/utils/PorterError";
import { source } from "src/utils/source";

declare const blob: Blob;
declare const context: AttemptContext;
declare const state: TransferState;
declare const transport: HttpTransport<"blob">;

const uploadOnly: StorageAdapter<
  null,
  { write: WriteOperation<"blob", "upsert"> }
> = {
  name: "upload-only",
  native: null,
  operations: {
    write: {
      sources: ["blob"],
      modes: ["upsert"],
      createSession: () => ({
        run: async () => ({
          metadata: {
            size: null,
            contentType: null,
            modified: null,
            custom: {},
          },
        }),
      }),
    },
  },
};

const porter = new Porter({
  storages: { uploads: uploadOnly, files: createMockStorage().storage },
});

const upload = porter.storage("uploads").file("cat.jpg");
const file = porter.storage("files").file("note.txt");

expectTypeOf(
  upload.write(source.blob(blob), { mode: "upsert" }).result,
).resolves.toEqualTypeOf<TerminalTransferState>();
expectTypeOf(file.stat).toBeFunction();
expectTypeOf(file.text).toBeFunction();

// @ts-expect-error An upload-only storage accepts no bytes source.
upload.write(source.bytes(new Uint8Array()), { mode: "upsert" });

// @ts-expect-error An upload-only storage accepts no uri source.
upload.write(source.uri("file:///cat.jpg"), { mode: "upsert" });

// @ts-expect-error The provider cannot refuse an overwrite, so create is not offered.
upload.write(source.blob(blob), { mode: "create" });

// @ts-expect-error A write always names its mode.
file.write(source.blob(blob), {});

// @ts-expect-error An upload-only storage has no stat.
upload.stat();

// @ts-expect-error An upload-only storage has no read.
upload.bytes({ size: { maximum: 1 } });

// @ts-expect-error A read always names its maximum.
file.bytes({});

// @ts-expect-error Only configured storages exist.
porter.storage("elsewhere");

// @ts-expect-error The mock reads no URIs.
file.write(source.uri("file:///note.txt"), { mode: "create" });

export const unwritable: Omit<
  WriteOperation<"bytes", "upsert">,
  "createSession"
> = {
  // @ts-expect-error A write reads at least one source kind.
  sources: [],
  // @ts-expect-error A write offers at least one mode.
  modes: [],
};

// @ts-expect-error An adapter never reports the commit itself.
context.effect("committed");

// @ts-expect-error An error code is one of the published ones.
export const unknownCode = new PorterError({ code: "NOPE" });

// @ts-expect-error Only a retrying or failed state has an error.
export const error = state.error;

export const getRunningResult = () => {
  if (state.status !== "running") {
    return null;
  }

  // @ts-expect-error Only a succeeded state has a result.
  return state.result;
};

// @ts-expect-error Only a running state has a stage.
export const stage = state.stage;

export const emptyTransport: HttpTransport<"blob"> = {
  // @ts-expect-error A transport names at least one source kind.
  sources: [],
  send: transport.send,
};

// @ts-expect-error A commit always carries its metadata.
export const commit: AdapterCommit = {};

// @ts-expect-error A Porter of other storages is another Porter, never this one.
export const asWide: Porter<
  Record<string, StorageAdapter<object | null, StorageOperations>>
> = porter;
