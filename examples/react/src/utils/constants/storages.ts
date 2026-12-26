import { NotePencilIcon, TrayIcon } from "@phosphor-icons/react";
import type { StorageSummary } from "@priemskiyyy/porter";

import type { StorageGuide } from "src/types/StorageGuide";

/** Parcel's two storages, by the names its Porter gives them. */
export const STORAGE_GUIDES: Partial<Record<string, StorageGuide>> = {
  inbox: {
    title: "Studio inbox",
    icon: TrayIcon,
    description:
      "The studio's bucket, through Parcel's server: the server signs every attempt and confirms the file once the bucket kept it.",
  },
  notes: {
    title: "Notes",
    icon: NotePencilIcon,
    description:
      "A memory storage in this page for the studio's note. It reads its files back, which the inbox cannot.",
  },
};

/** Every operation an adapter can declare, in the order a file's life meets them. */
export const OPERATION_ORDER: StorageSummary["operations"] = [
  "write",
  "stat",
  "read",
  "remove",
  "access",
];

/** The file methods each operation gives a file reference. */
export const OPERATION_METHODS: Record<
  StorageSummary["operations"][number],
  string[]
> = {
  write: ["write()"],
  stat: ["stat()"],
  read: ["bytes()", "text()"],
  remove: ["remove()"],
  access: ["access()"],
};
