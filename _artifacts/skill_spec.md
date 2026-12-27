# Porter: skill spec

Porter moves files through the storage that a backend already has, and keeps three facts apart: the bytes were sent, the provider stored them, the backend confirmed them. The skills cover what an agent gets wrong without being told: what a lost answer or a cancel says about a file, who confirms it, and what an adapter may claim.

## Domains

| Domain               | Description                                                                                                | Skills           |
| -------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------- |
| Moving files         | The Porter and its storages, writes and their states, the effect, retries, stops, confirmations and reads. | porter-transfers |
| Connecting providers | Storage adapters and HTTP transports for what Porter has no package for.                                   | write-adapter    |

## Skill Inventory

| Skill            | Type | Domain    | Package       | Failure modes |
| ---------------- | ---- | --------- | ------------- | ------------- |
| porter-transfers | core | transfers | packages/core | 5             |
| write-adapter    | core | providers | packages/core | 3             |

## Failure Mode Inventory

### porter-transfers (5 failure modes)

| #   | Mistake                                               | Priority | Source                                                                |
| --- | ----------------------------------------------------- | -------- | --------------------------------------------------------------------- |
| 1   | Calling a cancelled or failed upload "not saved"      | HIGH     | docs/mental-model.md#the-effect-is-what-the-destination-may-have-seen |
| 2   | Showing the file as soon as the bytes are there       | HIGH     | docs/mental-model.md#three-facts                                      |
| 3   | A new Porter in a component                           | HIGH     | docs/mental-model.md#a-porter-owns-storages                           |
| 4   | Writing again from a listener that hears of a failure | HIGH     | docs/retries-and-cancellation.md#writing-again-after-a-failure        |
| 5   | A key from the file's name                            | MEDIUM   | docs/getting-started.md#write-a-file                                  |

### write-adapter (3 failure modes)

| #   | Mistake                                     | Priority | Source                                                         |
| --- | ------------------------------------------- | -------- | -------------------------------------------------------------- |
| 1   | `effect("none")` for every error            | HIGH     | docs/writing-an-adapter.md#the-rules                           |
| 2   | `create` from a check and a write           | HIGH     | docs/writing-an-adapter.md#the-rules                           |
| 3   | Trusting that the SDK reports every failure | HIGH     | docs/adapters/expo.md, docs/adapters/react-native-blob-util.md |
