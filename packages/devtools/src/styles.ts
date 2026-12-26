import { Z_INDEX_DEVTOOLS } from "src/utils/constants/panel";

// Scoped by the shadow root, so selectors stay short and host styles never leak in.
export const styles = `
:host {
  --bg: #0c1214; --raised: #121a1d; --hover: #182226; --border: #233036; --text: #e4eef0; --muted: #82969b; --field: #52666c;
  --accent: #5eead4; --accent-text: #99f6e4; --ok: #3fd99a; --warn: #f0b653; --error: #ff7d8c; --info: #7dd3fc; --well: #080d0f;
  --font: 12px/1.5 ui-sans-serif, system-ui, -apple-system, sans-serif; --mono: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  color-scheme: dark; color: var(--text); font: var(--font); text-align: left;
}
@media (prefers-color-scheme: light) {
  :host {
    --bg: #ffffff; --raised: #f4f8f8; --hover: #eaf1f1; --border: #d9e3e4; --text: #172326; --muted: #586b6f; --field: #7f9094;
    --accent: #0f766e; --accent-text: #115e59; --ok: #15803d; --warn: #b45309; --error: #c81e1e; --info: #0369a1; --well: #f1f6f6; color-scheme: light;
  }
}
*, *::before, *::after { box-sizing: border-box; }
button, input { font: inherit; color: inherit; letter-spacing: normal; }
button { cursor: pointer; border: 1px solid var(--border); border-radius: 8px; background: var(--raised); padding: 5px 11px; transition: background 120ms, border-color 120ms; }
button:hover { background: var(--hover); }
:is(button, input, summary, [tabindex]):focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
p { margin: 0; }
code, pre { font: var(--mono); background: none; padding: 0; }
.failure { position: fixed; z-index: ${Z_INDEX_DEVTOOLS}; right: 20px; bottom: 20px; max-width: min(420px, calc(100vw - 40px)); padding: 9px 15px; border: 1px solid var(--error); border-radius: 14px; background: var(--bg); color: var(--error); }
.brand-icon { flex-shrink: 0; color: var(--accent); }
.dot { display: inline-block; flex-shrink: 0; width: 7px; height: 7px; border-radius: 50%; background: var(--muted); }
.dot[data-state="active"] { background: var(--ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ok) 18%, transparent); }
.dot[data-state="error"] { border-radius: 2px; background: var(--error); box-shadow: 0 0 0 3px color-mix(in srgb, var(--error) 25%, transparent); }
.launcher { position: fixed; z-index: ${Z_INDEX_DEVTOOLS}; right: 20px; bottom: 20px; display: inline-flex; align-items: center; gap: 10px; border-radius: 999px; padding: 9px 15px 9px 12px; background: var(--bg); background: color-mix(in srgb, var(--bg) 92%, transparent); backdrop-filter: blur(10px); box-shadow: 0 12px 32px -12px #000c; box-shadow: 0 12px 32px -12px #000c, inset 0 1px 0 color-mix(in srgb, var(--text) 8%, transparent); font-weight: 500; transition: transform 120ms, background 120ms; }
.launcher:hover { transform: translateY(-1px); }
.panel { container-type: inline-size; position: fixed; z-index: ${Z_INDEX_DEVTOOLS}; left: 16px; right: 16px; bottom: 16px; max-height: calc(100dvh - 24px); display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--border); border-radius: 14px; background: var(--bg); background: color-mix(in srgb, var(--bg) 94%, transparent); backdrop-filter: blur(16px); box-shadow: 0 28px 80px -24px #000d; }
.panel[data-position="right"] { top: 16px; left: auto; max-width: calc(100vw - 24px); padding-left: 8px; }
.resize { flex-shrink: 0; height: 8px; cursor: row-resize; touch-action: none; background: var(--raised); border-bottom: 1px solid var(--border); }
.resize::after { content: ""; display: block; width: 40px; height: 3px; margin: 2px auto 0; border-radius: 2px; background: var(--border); }
.resize[data-position="right"] { position: absolute; top: 0; bottom: 0; left: 0; width: 8px; height: auto; cursor: col-resize; border-bottom: 0; border-right: 1px solid var(--border); }
.resize[data-position="right"]::after { width: 3px; height: 40px; margin: 0; position: absolute; top: 50%; left: 2px; transform: translateY(-50%); }
.resize:hover::after, .resize:focus-visible::after { background: var(--accent); }
.header { display: flex; align-items: center; gap: 10px; min-height: 42px; padding: 4px 14px; border-bottom: 1px solid var(--border); font-size: 13px; }
.status { display: inline-flex; align-items: center; gap: 7px; padding: 2px 9px 2px 8px; border: 1px solid var(--border); border-radius: 999px; font: var(--mono); white-space: nowrap; }
.status[data-state="active"] { border-color: color-mix(in srgb, var(--ok) 40%, transparent); color: var(--ok); }
.counters { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--muted); white-space: nowrap; }
.icon-button { display: inline-flex; padding: 5px; border: 0; background: transparent; color: var(--muted); }
.icon-button:hover { color: var(--text); background: var(--hover); }
.body { flex: 1; min-height: 0; display: grid; grid-template-columns: 280px minmax(0, 1fr); }
.storages { display: block; overflow: auto; padding: 8px; border-right: 1px solid var(--border); }
.storage { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; width: 100%; margin: 0 0 2px; padding: 7px 10px; border-color: transparent; background: transparent; text-align: left; }
.storage[aria-pressed="true"] { background: var(--hover); border-color: var(--border); background: color-mix(in srgb, var(--accent) 12%, transparent); border-color: color-mix(in srgb, var(--accent) 30%, transparent); color: var(--accent-text); }
.storage-name { display: flex; align-items: center; gap: 9px; overflow-wrap: anywhere; font: var(--mono); }
.storage small { width: 100%; color: var(--muted); font-size: 10px; overflow-wrap: anywhere; }
.storage-empty { padding: 4px 10px 6px; color: var(--muted); font-size: 11px; font-style: italic; }
.count { margin-left: auto; padding: 0 6px; border-radius: 999px; background: var(--hover); font-size: 10px; font-variant-numeric: tabular-nums; }
.main { min-height: 0; display: flex; flex-direction: column; }
.transfers { flex-shrink: 0; max-height: 40%; overflow: auto; overscroll-behavior: contain; border-bottom: 1px solid var(--border); }
.transfers table { width: 100%; border-collapse: collapse; font: var(--mono); }
.transfers th { position: sticky; top: 0; padding: 6px 12px; background: var(--raised); color: var(--muted); font-weight: 500; text-align: left; white-space: nowrap; border-bottom: 1px solid var(--border); }
.transfers td { padding: 5px 12px; white-space: nowrap; border-bottom: 1px solid var(--border); font-variant-numeric: tabular-nums; }
.transfers tr:last-child td { border-bottom: 0; }
.transfer-status[data-status="running"] { color: var(--accent-text); }
.transfer-status[data-status="retrying"] { color: var(--warn); }
.transfer-status[data-status="succeeded"] { color: var(--ok); }
.transfer-status[data-status="failed"], .transfer-error { color: var(--error); }
.transfer-status:is([data-status="queued"], [data-status="cancelled"]) { color: var(--muted); }
.note { padding: 6px 14px; color: var(--muted); font-size: 11px; }
.transfers-empty { padding: 10px 14px; color: var(--muted); font-size: 11px; font-style: italic; }
.timeline { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 8px 12px 6px; }
.toolbar input[type="search"] { flex: 1; min-width: 160px; height: 30px; border: 1px solid var(--field); border-radius: 8px; padding: 6px 10px; background: var(--bg); }
.toolbar input::placeholder { color: var(--muted); }
.toolbar button[data-paused] { border-color: var(--warn); color: var(--warn); }
.total { color: var(--muted); font-size: 10px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.kinds { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 8px; border-bottom: 1px solid var(--border); }
.chip { display: inline-flex; align-items: center; gap: 6px; padding: 2px 9px 2px 8px; border-radius: 999px; background: transparent; font-size: 11px; }
.chip::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--muted); }
.chip[data-kind="ERROR"]::before { background: var(--error); }
.chip[data-kind="TRANSFER"]::before { background: var(--accent); }
.chip[data-kind="ATTEMPT"]::before { background: var(--info); }
.chip[aria-pressed="true"] { background: var(--hover); border-color: var(--border); background: color-mix(in srgb, var(--accent) 12%, transparent); border-color: color-mix(in srgb, var(--accent) 30%, transparent); color: var(--accent-text); }
.chip .count { margin-left: 0; background: color-mix(in srgb, var(--text) 8%, transparent); }
.events { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.event { border-bottom: 1px solid var(--border); }
.event summary { display: grid; grid-template-columns: 84px 150px 100px 70px minmax(0, 1fr) 10px; gap: 12px; align-items: center; padding: 7px 14px; cursor: pointer; list-style: none; font: var(--mono); }
.event summary::-webkit-details-marker { display: none; }
.event summary:hover { background: var(--hover); }
.event summary > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.event time { color: var(--muted); font-size: 10px; font-variant-numeric: tabular-nums; }
.event-type { color: var(--accent-text); }
.event-storage, .event-transfer, .event-summary { color: var(--muted); }
.event[data-kind="TRANSFER"] { box-shadow: inset 2px 0 0 var(--accent); }
.event[data-kind="TRANSFER"] .event-type { font-weight: 500; }
.event[data-kind="ATTEMPT"] .event-type { color: var(--info); }
.event[data-kind="PORTER"] .event-type { color: var(--muted); }
.event[data-kind="ERROR"] { box-shadow: inset 2px 0 0 var(--error); }
.event[data-kind="ERROR"] :is(.event-type, .event-summary) { color: var(--error); }
.expand { color: var(--muted); transition: transform 120ms; }
details[open] .expand { transform: rotate(180deg); }
.details { position: relative; background: var(--well); }
.details pre { margin: 0; padding: 12px 80px 12px 20px; overflow: auto; max-height: 260px; color: var(--text); line-height: 1.6; }
.visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.copy { position: absolute; top: 8px; right: 12px; padding: 3px 10px; font-size: 11px; }
.empty { margin: auto; padding: 30px; max-width: 420px; text-align: center; color: var(--muted); }
.empty strong { display: block; margin-bottom: 8px; font-weight: 500; color: var(--text); }
.empty button { margin-top: 14px; }
/* Only the fixed panel box follows the viewport. Everything inside follows the panel width. */
@media (max-width: 650px) {
  .panel { left: 6px; right: 6px; bottom: 6px; max-height: calc(100dvh - 12px); }
}
@container (max-width: 650px) {
  .header { gap: 8px; padding: 4px 10px; }
  .body { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(96px, 24%) minmax(0, 1fr); }
  .storages { border-right: 0; border-bottom: 1px solid var(--border); }
  /* No room for the storage and transfer columns at phone width. They are in the sidebar and the expanded details. */
  .event summary { grid-template-columns: 82px 150px minmax(0, 1fr) 10px; gap: 6px; padding: 7px 9px; }
  .event-storage, .event-transfer { display: none; }
}
@container (max-width: 420px) {
  .counters { visibility: hidden; }
}
@media (forced-colors: active) {
  .dot { border: 2px solid CanvasText; background: Canvas; box-shadow: none; }
  .dot[data-state="active"] { background: Highlight; }
  .dot[data-state="error"] { border-radius: 0; background: Mark; }
  .chip::before { background: CanvasText; }
  .event[data-kind="ERROR"] { border-left: 3px solid CanvasText; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
`;
