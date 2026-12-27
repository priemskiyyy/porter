# Does a skill help?

`app` is a small application with a ticket, `hidden` holds the tests that grade the work, and `solution` is our own answer. `pnpm test:evals` proves that the app alone passes none of the 13 tests and the solution all.

```sh
node evals/run.mjs prepare /somewhere/else [--without-skills]
node evals/run.mjs grade /somewhere/else
```

Give the folder to an agent, tell it to read `TICKET.md`, and in a folder with skills `AGENTS.md` too, and grade what it leaves behind.

## 2026-12-27

One small model, one ticket, six runs:

| Folder                     | Hidden tests passed | Failed                                                                                     |
| -------------------------- | ------------------- | ------------------------------------------------------------------------------------------ |
| without skills             | 13 of 13            |                                                                                            |
| without skills             | 12 of 13            | a photo in the vault, but not in the album, was called "we could not find out"             |
| with the skills            | 13 of 13            |                                                                                            |
| with the skills            | 12 of 13            | the album was not told again: a plain error of `confirm` was not mapped to a retryable one |
| with the skills, corrected | 13 of 13            |                                                                                            |
| with the skills, corrected | 13 of 13            |                                                                                            |

This does not show that the skills help: the first four runs came out even, the model finds much in the types alone, and six runs are few. The last two are no proof either, since the skill was corrected for the mistake they were graded on.

It did show something else. No page said that Porter retries a confirmation only when it throws a retryable `PorterError`, and the README of the HTTP adapter promised more. Both the pages and the skill say it now.
