import { source } from "@priemskiyyy/porter";
import type { Source } from "@priemskiyyy/porter";
import { testStorageAdapter } from "@priemskiyyy/porter/testing";
import { expoFileSystem } from "@priemskiyyy/porter-expo";
import * as FileSystem from "expo-file-system";
import { createCountingSdk } from "src/utils/createCountingSdk";
import { getCheckReport } from "src/utils/getCheckReport";
import { getFileSource } from "src/utils/getFileSource";

type Hints = { name: string; contentType: string };

/**
 * The storage conformance suite against expo-file-system on this device,
 * once with bytes and once with file URIs copied natively, in a folder of
 * its own per check. A folder standing where a file should go is the
 * file system's own refusal.
 */
export const checkStorage = () =>
  Promise.all(
    (
      [
        [
          "bytes",
          (bytes: Uint8Array, hints: Hints) => source.bytes(bytes, hints),
        ],
        ["file URIs", getFileSource],
      ] satisfies [
        string,
        (bytes: Uint8Array, hints: Hints) => Source<"bytes" | "uri">,
      ][]
    ).map(([kind, getSource]) =>
      getCheckReport(`expoFileSystem with ${kind}`, () => {
        let counting = createCountingSdk();
        let directory = "";

        return testStorageAdapter({
          name: `expoFileSystem with ${kind}`,
          create: () => {
            counting = createCountingSdk();
            directory = `porter-device-checks/${Math.random().toString(36).slice(2)}`;

            return expoFileSystem({ sdk: counting.sdk, directory });
          },
          source: getSource,
          calls: () => counting.calls(),
          faults: {
            refuse: () => {
              new FileSystem.Directory(
                FileSystem.Paths.document,
                directory,
                "refused.txt",
              ).create({ intermediates: true });
            },
          },
        });
      }),
    ),
  );
