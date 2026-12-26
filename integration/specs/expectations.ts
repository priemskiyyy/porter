import type { TransferProgress } from "@priemskiyyy/porter";

/** `testStorageAdapter`'s checks for a storage that writes in both modes, stats and reads. */
export const CREATE_UPSERT_CHECKS = [
  "constructing the adapter calls the provider nothing",
  "a write succeeds with a committed effect and progress within its total",
  "a written file stats with its size and content type",
  "a written file reads back byte for byte",
  "an empty file writes and reads back",
  "a key inside a scope nests there and never collides with a flat key",
  "create refuses an existing file with ALREADY_EXISTS and keeps it",
  "upsert replaces an existing file",
  "a write cancelled once it began to transfer stored nothing unless it says so",
  "a missing file stats as missing",
  "a missing file reads as missing",
  "a read beyond its maximum fails with SIZE_LIMIT",
];

/** The same checks for a storage that only upserts. */
export const UPSERT_CHECKS = CREATE_UPSERT_CHECKS.filter(
  (name) => !name.startsWith("create "),
);

/** `testHttpTransport`'s checks, every one of which applies to any transport. */
export const TRANSPORT_CHECKS = [
  "constructing the transport calls the platform nothing",
  "a raw request arrives with its method, URL, signed headers and the whole body",
  "the effective content type is sent unless a signed header names one",
  "a form request carries its fields, then the file part with its name and type",
  "a range sends exactly its slice of the source",
  "progress never goes back and never passes the body's size",
  "an answer carries its status, lowercase header names and at most the body it may keep",
  "a refusal is an answer, never a failure",
  "a request that got no answer fails with NETWORK",
  "a request whose signal already aborted sends nothing",
  "aborting a request in flight fails it with CANCELLED",
];

/** The first version every scenario writes, as the bucket must keep it. */
export const FIRST = "Porter integration, first version";

/** A write the provider committed on its first attempt, with no confirmation. */
export const COMMITTED = {
  status: "succeeded",
  effect: "committed",
  attempt: 1,
  completion: "provider",
  code: null,
};

/** A write the provider committed on its first attempt and the backend confirmed. */
export const CONFIRMED = { ...COMMITTED, completion: "application" };

/** A write that failed on its first attempt, with the code and the effect it ended with. */
export const getFailed = (code: string, effect: string) => ({
  status: "failed",
  effect,
  attempt: 1,
  completion: null,
  code,
});

/** The progress reports that name another total or pass it, which a transfer never publishes. */
export const getStrayProgress = (progress: TransferProgress[], total: number) =>
  progress.filter(
    (report) => report.total !== total || report.transferred > total,
  );
