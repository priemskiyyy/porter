# @priemskiyyy/porter-devtools

An in-page panel for Porter. It shows the storages you configured and what each can do, every transfer with its status, attempt, progress and effect, the queue, and a searchable timeline of what Porter did.

It reads `porter.diagnostics` and nothing else. It never writes, reads, removes or cancels anything, and it shows no key, URL, header or byte, because the diagnostics hold none.

The panel is framework independent. It carries its own small UI runtime inside its bundle (solid-js, MIT, see `THIRD-PARTY-NOTICES.md`) and renders in a shadow root, so your application needs nothing installed for it, and neither side's styles reach the other.

The panel runs in a browser only. It needs a `document` and an element that can host an open shadow root, so it does not run in React Native, where `@priemskiyyy/porter-react` itself does, and in a server render the wrappers mount nothing.

## Installation

```sh
pnpm add -D @priemskiyyy/porter-devtools
```

## Mount it

In React, inside your `PorterProvider`:

<!-- snippet: fragment -->

```tsx
import { PorterDevtools } from "@priemskiyyy/porter-devtools/react";
import { PorterProvider } from "@priemskiyyy/porter-react";

<PorterProvider porter={porter}>
  <Application />
  {import.meta.env.DEV ? <PorterDevtools /> : null}
</PorterProvider>;
```

The other bindings have a wrapper of their own, each reading the Porter from its provider:

| Binding | Import                                | Use                                                                                              |
| ------- | ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| React   | `@priemskiyyy/porter-devtools/react`  | `<PorterDevtools />`                                                                             |
| Vue     | `@priemskiyyy/porter-devtools/vue`    | `<PorterDevtools v-if="isDevelopment" />`                                                        |
| Solid   | `@priemskiyyy/porter-devtools/solid`  | `<PorterDevtools />`, which mounts in its own element on `document.body`                         |
| Svelte  | `@priemskiyyy/porter-devtools/svelte` | `const devtools = createDevtools();` then `<div {@attach devtools}></div>`, Svelte 5.29 or newer |

Every wrapper follows a provider that is given another Porter, and removes the panel when it unmounts. On the server, the React and Vue wrappers render only an empty host element, and the Solid and Svelte wrappers render nothing. The Solid wrapper renders nothing on the client either: it creates the host element after mount and appends it to `document.body`, because hydration never attaches an element the server did not render. In Svelte, a provider given another Porter remounts the panel: the timeline is kept, its filters and its pause are not.

Anywhere else:

```ts
import { PorterDevtools } from "@priemskiyyy/porter-devtools";

const devtools = new PorterDevtools({ porter });

devtools.mount(document.body.appendChild(document.createElement("div")));
```

`porter` is anything with `diagnostics`, so `{ diagnostics: porter.diagnostics }` works as well as the Porter itself.

Keep it out of production builds with a condition your bundler can remove, as above, such as `import.meta.env.DEV` in Vite. The panel is a development tool, and nothing in Porter depends on it.

Mount one panel per page. Every panel keeps its open state, dock and size under the same `localStorage` key, so two of them overwrite each other's memory.

## Options

| Option          | Default | Meaning                                                                                             |
| --------------- | ------- | --------------------------------------------------------------------------------------------------- |
| `porter`        | -       | The Porter to inspect. A wrapper reads it from the provider instead.                                |
| `initialIsOpen` | `false` | Opens the panel until you first open, close, dock or resize it. Later visits restore what you left. |
| `maxEvents`     | `200`   | Events kept in memory, clamped to 1 to 1,000.                                                       |

The class also has `unmount()`, `setPorter(porter)` and `setMaxEvents(count)`. Mounting twice throws `PorterError` with `INVALID_CONFIGURATION`, and so does mounting on an element that cannot host an open shadow root, such as one that already has a closed one; unmounting twice does nothing. Recorded events survive an unmount, so the timeline is still there when the panel is mounted again.

## What it shows

- **Launcher**: a small pill with a status dot. The dot turns red, and square, when something failed while the panel was closed, and clears once you have looked. Its accessible name counts those errors: `Open Porter devtools, 2 new errors`.
- **Header**: whether the Porter is `active` or `disposed`, then how many transfers are running and how many wait in the queue. The panel docks to the bottom or to the right and resizes by dragging its edge or with the arrow keys. Its size, dock and open state are remembered in `localStorage` once you change one of them, and a browser that blocks storage still gets the panel, only without the memory.
- **Storages**: each one with its adapter, its operations, and the sources and modes it writes. Selecting one narrows the transfers and the timeline to it, and to the events that belong to no storage, since a disposed Porter is often why a storage went quiet.
- **Transfers**: every transfer `porter.transfers` lists, with a short id, its storage, status, attempt, progress in exact bytes (of a total, when one is known), effect and error code. It draws the newest 100 and says how many it hides.
- **Timeline**: every diagnostic event, newest first, with its time, type, storage, a short transfer id and a one-line summary. A row expands to the whole event as JSON, which can be copied. Search matches any of those. The kind chips narrow to errors, transfers, attempts or the Porter itself, each with a live count. Pause stops recording, and its button becomes Resume, and Clear empties the timeline. Neither touches Porter. The timeline draws the newest 100 rows of what matches and says how many it hides, while the counts and the total still count everything it kept. A time outside the range of a JavaScript `Date`, from a custom clock, is shown as `--:--:--.---`, and an event type this version does not know is listed under Porter with its whole event as JSON.

Every failure counts as an error: a failed attempt, a failed transfer, a failed cleanup and a failed read, stat, remove or access. A cancellation is not one, but its row says whether the effect is `unknown`.

Recording runs while the panel is mounted, also when it is collapsed. Events never replay, so the timeline starts at the mount; the transfers and the queue come from the snapshot and are there at once. The snapshot is read once for a burst of changes, and the panel draws a bounded number of rows, so a queue of thousands of writes costs the page one screenful of work.

## Privacy

Diagnostic events and the snapshot carry storage names, adapter names, transfer ids, statuses, counts, effects and error codes. They never carry a key, a URL, a header, a provider's message or a byte, and an error's `cause` never reaches them. The panel writes every string it shows as text, never as markup.

## Accessibility

The launcher and every control are native buttons with a visible focus ring. The panel is a labelled complementary landmark, the storages are a labelled navigation, the transfers and the timeline are labelled regions, the resize handle is a focusable separator with a range and a value in pixels, and kind chips and storages state whether they are pressed. Pause is a button that becomes Resume, and copying an event is announced through a status region. Opening moves focus into the panel and Escape closes it and returns focus to the launcher, while a panel restored from a previous visit never steals focus; clearing the filters moves focus to the search box. Motion is removed for people who ask for less of it, and the panel follows the light or dark preference. In forced-colors mode the status dots are drawn in system colours and differ by shape. Text reaches 4.5:1 on every surface it is drawn on, the hovered row included, and the search box border reaches 3:1, in both themes; a test computes it from the tokens.

If the panel itself fails to render, it shows one line saying so and the application is not affected.

## Diagnose a missing file

1. Press the Errors chip. A `transfer-failed` row names its code and effect, and the `attempt-failed` rows before it say what each attempt met.
2. If the effect is `none`, the provider kept nothing and the write can be tried again. If it is `unknown`, bytes may have arrived: stat the file before writing it again in `create` mode.
3. If the transfer is `succeeded`, find its `transfer-succeeded` row. Its completion says whether the provider committed the file, or your application also confirmed it.
4. If nothing failed and nothing succeeded, look at the transfer's status: `queued` waits for a slot in the queue the header counts, and `retrying` waits for the delay its `retry-scheduled` row names.

## Tests

The tests render into a real shadow root in jsdom and query it by role, over a real Porter with the mock storage and the test clock from `@priemskiyyy/porter/mock`. They mount the panel over an object that has only `diagnostics`, count live subscriptions to prove that unmounting leaves none behind, drive the timeline through its chips, search, pause and clear, refuse every `localStorage` access to prove the panel still renders, render each wrapper through its own binding and provider, and render the React and Vue wrappers on the server to prove they are inert there. Resizing by pointer dragging is driven with synthetic pointer events, and the clipboard is a stand-in. A real browser, a touch screen, a screen reader and forced-colors mode are not covered, and the Solid wrapper is hydrated over an empty container, not over the output of a compiled server render.

## License

MIT
