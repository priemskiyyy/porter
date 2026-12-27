# Photos go into the vault

We keep photos in the vault from now on. `src/vault.ts` is its SDK, and we use `@priemskiyyy/porter` for uploads. Two files are missing.

## `src/vaultStorage.ts`

Export `vaultStorage(vault: Vault, options?: VaultStorageOptions)`, a storage for Porter over the vault, and the type `VaultStorageOptions`.

- It writes `bytes`, as `create` and as `upsert`.
- `options.confirm` is `(key: string, options: { signal: AbortSignal }) => Promise<void>`. With it, our album service is told about each photo after the vault took it. It sometimes fails for a moment. The photo itself must not be sent again for that.
- The result of a write carries the time from `savedAt`.

## `src/describeUpload.ts`

Export `describeUpload(state: TransferState): string`. It takes the state of a transfer and answers one of `messages`.

A photo is "Saved" once it is in the vault, and in the album if there is one to tell. Support had complaints last year: people deleted a photo from their phone because we said that it was saved, and others uploaded it five times because we said that it was not. So say neither when we do not know it.

## Done when

`npm run check` is green. Write tests for what you build. Change neither `src/vault.ts` nor `src/messages.ts`.
