# Options tab — proposed layout (mockup, 2026-12-18)

A **static mockup**, not wired to anything. No route, no surface in `js/terminal/tabRegistry.js`, no core dataset.
Open `options-tab-mock.html` in a browser.

## Why

OI Lab v2 (`oi-dashboard-v2.html`) puts ~31 controls above its first chart: 11 header buttons, 2 near/whole-book
pills, 5 timeframe pills and 13 layer pills in one wrapped row. That is the "clunky" the owner meant.

The data question is already settled: `oi` is a layer-1 core dataset (`js/core/oi.js`, `/api/core/oi`, adopted
2026-12-04, 29 readers). OI Lab v2 and the terminal's Options tab already read the same numbers, and
`panel.opt.gammalive` (added 2026-12-17) is already "the same chart as OI Lab v2". So this is a **surface** job only.

## What the mockup proposes

1. **A pinned context bar.** Market / expiry / bars / sub-section chosen once, at the top, sticky. Every panel
   below obeys it. Today those choices are repeated inside four separate panels.
2. **The six-question brief as the spine.** The brief OI Lab v2 already writes (`oi-dashboard-v2.html:244`)
   promoted to six answer cards at the top of the tab, each a door to its deep panel. Gives "decision first,
   depth on demand" without a second six-page nav inside a tab bar that already has twenty entries.
3. **One Layers popover** on the chart, replacing the 13-pill row. The button reads how many layers are on.
4. **Evidence tag inline on every number**, not a legend in a corner. Anything with no banked entry reads
   `DESCRIPTIVE`.

## What it deliberately does not build

The reference design (ChatGPT, in chat 2026-12-18) had two panels that break house rules:

- **"Today's Plan" with action checkboxes** ("favour fades near key levels"). That is a trade instruction —
  the `trade` hidden-reason category in `js/terminal/tabRegistry.js:11`.
- **Per-level 1H/4H/8H hit rates under a "TESTED · CALIBRATED" badge.** We can compute P(touch)
  (`js/forecastPathCore.js:656-701`), but the Evidence Book records OI lines as reaction levels coming back
  **null against shifted placebo lines** three times (`js/deskEvidence.js:5475-5477`: our own nightly capture,
  3.5 years of Databento gold, 6 years of euro), and P(touch) **calibration is untested**. The numbers are
  computable; the badge is the problem.

## Known faults in the mockup itself

- The gamma band shading is too heavy — almost every band is green at some opacity, so the eye cannot rank
  them. A real build should colour only the top three or four zones by magnitude.
- The six-card spine is tight at 1600px and wraps to 3x2 on a laptop, so the question order reads
  left-right-then-down. Decide whether the order matters enough to force a scrolling row.

## Files

| File | What it is |
|---|---|
| `options-tab-mock.html` | the mockup; mockup-only CSS is in its own `<style>` block, labelled |
| `terminal-core.css` | **a point-in-time copy** of the inline `<style>` of `desk-terminal.html` (lines 15-287) as at 2026-12-18. It will drift from the real terminal. Do not import it from anything; re-copy it if this mockup is revisited |
| `terminal-tabs.css` | a copy of `js/terminal/terminal-tabs.css`, same caveat |
| `full.png`, `chart-closed.png` | renders at 1600px, Layers popover open and closed |

---

## What was built from this (2026-12-18)

- **The context bar**: the sub-section pills moved into the existing sticky `#opt-mkt-bar` (they used to sit above it and
  scroll away), plus the spot the book was read against and the book's as-of. `js/terminal/terminalTabs.js`.
- **The read**: `panel.opt.read`, a new surface — `js/terminal/optionsRead.js` + test, reading `/api/core/oi` (layer 1).
- **The Layers popover was NOT built.** The mockup collapsed 13 layer pills into a popover; that count is OI Lab v2's.
  The terminal's gamma panel has **four** switches (`js/terminal/gammaLivePanel.js` SWITCHES: bands, lines, vol, bars).
  Hiding four switches behind a click costs a click and hides their state for no gain.
- **The read sits UNDER the chart, not above it.** The mockup put it first; `js/terminal/optionsGroups.test.mjs` pins
  "the live gamma chart is on top (owner 2026-12-17)". That decision is a day old and was not revisited, so it stands.
  Moving the read above it is two lines: `PANELS` in `optionsGroups.js` and the markup order in `renderOptions`.
- **The gamma card in the mockup was wrong** and is fixed in the shipped version. The mockup tagged "LONG γ — dealers
  lean against moves" as TESTED on NQ. The Evidence Book says: report GEX as a RANGE statement and never a direction;
  the directional layer beside it was falsified at 48.8% out-of-sample; `gex-range` (NQ) is UNDERPOWERED and
  `gex-range-es` (SPX500) VALIDATED; and "say nothing from GEX on FX -- it was tested there and does not carry".
  So the shipped card is a range sentence on the indices and reads "not carried here" on FX and commodities.
