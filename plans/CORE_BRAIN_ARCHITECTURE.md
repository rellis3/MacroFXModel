# Core Brain: architecture and build tracker

**Read this first before any work on the desk terminal's data, engines or calls.** This file is the living record of the migration to one layered brain: what each layer is, the contract every layer follows, what has been built, and what is next. Update the tracker and the log in the same commit as the code.

- **Started:** 2026-12-02 (owner decision).
- **Owner's doc (pictures, before and after):** https://claude.ai/artifact/BypcfDhksF1HAeFDPnekaG
- **Contract in code:** `js/core/registry.js`, served at `/api/core/registry`.
- **Guard:** `js/core/registry.test.mjs`. It fails if a core module or route is unregistered, or if a dataset is missing from the tracker below.
- **Migration check page:** `core-brain.html`.

## Why

The terminal is a flat fan of about 15 engines. Each reads the raw stores on its own, and the same number is calculated several ways. For example, central-bank pricing is calculated 5 or 6 ways, and on 2026-12-02 they disagreed by up to 21bp. Pages, the desk run, Helix and Jarvis can therefore say different things.

The aim is one central brain. Fundamentals sit at the base, analysis is layered on top, and every product gives the same message in the same structure. There is one visualisation per dataset.

## The layers

| # | Layer | What it holds | Reads |
|---|---|---|---|
| 0 | Raw stores | Feeds as fetched: KV, R2, FRED, OANDA, IBKR pulls, scraped releases | (outside) |
| 1 | Core datasets | One store per dataset: one number per thing | 0 |
| 2 | Core fundamental engine | Per-currency pillars. Today this is the macro scorecard, with its maths **unchanged** | 1 |
| 3 | Derived engines | Factor scorecard, terms of trade, financial conditions, Taylor, regimes | 1–2 |
| 4 | Decision rules | Rules start the call; the desk argues adjustments | 1–3 |
| 5 | Narrative | Desk write-up, newsletters, Helix, Jarvis explain the call | 1–4 |
| 6 | Views | One visualisation per dataset, plus a track record per layer | any API |

## The rules

1. **Each layer reads only the layer below it, through that layer's API.** Nothing reaches past a layer to the raw stores or recomputes its numbers.
2. **Every core answer has the same envelope:**
   - `ok`, `dataset`, `layer`, `version`, `builtAt`, `asOf`, `stale`, `staleWhy`;
   - `sources` [{id, label, asOf, ageH}];
   - `data`;
   - `notes`.

   Build it with `envelope()` and check it with `checkEnvelope()`, both in `js/core/registry.js`. Readers never meet a missing field.
3. **Build alongside, compare, switch, delete.**
   - A new store is built next to the old code and runs in shadow.
   - `/api/core/compare/<dataset>` checks every old way against it daily, with one summary per day in KV `core_compare_log_v1`.
   - Readers switch one at a time, one push each.
   - The old ways are deleted after about two weeks clean.
   - Never a big-bang cutover, never a cloned terminal.
4. **In-server calls use functions, not HTTP.** Routes are for pages and outside readers. Self-fetch costs memory on Railway. The shadow compare route self-fetches only so that it sees exactly what the old readers see.
5. **History is never rewritten.**
   - Saved desk runs, newsletters, Helix, Jarvis and the records stay as they are.
   - A record that spans a switch is split at the switch date, not pooled.
   - Old derived series keep the `version` that made them, and can be recomputed from raw data and shown side by side.
6. **The fundamental engine's maths does not change during the migration.** Improvements come later, chosen by the owner, with evidence from the per-layer records.
7. **Products keep their routes.** The desk run, newsletters, Helix and Jarvis keep their names and shapes. Behind them, they start reading the core.

## Adding a dataset (checklist)

1. Add an entry to `DATASETS` in `js/core/registry.js`. Give it: layer, status `shadow`, module, routes, shape, builtOn, oldWays, readers.
2. Write `js/core/<name>.js`. It must be pure, take `now` as a parameter, and return `envelope(...)`. Add a `compare()` covering every old way, plus a test.
3. Add routes `/api/core/<dataset>` and `/api/core/compare/<dataset>` in server.js, next to the cb-pricing ones. Write the compare summary to `core_compare_log_v1`.
4. Add a section to `core-brain.html`.
5. Update the tracker table and the log below.
6. Run `node js/core/registry.test.mjs`, then the pre-push guard.

## Switching a reader (checklist)

1. Confirm the reader's numbers in the compare. Each difference must be explained, or the core must be right.
2. Point the reader at the core function (in the server) or the route (pages). One reader per push.
3. Move the dataset's status to `switching`, then to `adopted` once all readers are moved. Log the date. Split any record that spans the switch date.
4. After about 14 days clean on the compare log, delete the old way. Set the status to `retired` and log it.

## Tracker

Status values: `planned` → `shadow` → `switching` → `adopted` → `retired`.

| Dataset | Layer | Status | Core | Replaces | Next |
|---|---|---|---|---|---|
| `cb-pricing` Central-bank pricing | 1 | shadow (2026-12-02) | `js/core/cbPricing.js`, `/api/core/cb-pricing` | cb-expectations rungs + meeting solve, fed-path zq, Jarvis lanes | Switch the Macro summary 3m column, Helix week, Helix fact-check |
| `yield-2y` 2-year yields | 1 | shadow (2026-12-03) | `js/core/yield2y.js`, `/api/core/yield-2y` | global-yields board + series, g10-rates archive, yield-curve US leg, rates-board, fx-fair-value pull | Owner: a true UK 2y (today it is the 5y), and a second daily build before afternoon readers switch |
| `surprise-z` Data surprise z | 1 | shadow (2026-12-03) | `js/core/surpriseZ.js`, `/api/core/surprise-z` | macro board z, eco grid z, live reader log, roll-up, fx-factors column, bias surprise-rule, release-history | Owner: dedupe the store (298 duplicate prints); one z scale for the calendar and live readers |
| `cot` COT positioning | 1 | shadow (2026-12-03) | `js/core/cot.js`, `/api/core/cot` | cot-state, the raw-contract percentile, history readers, old /api/cot pull, fx-factors, bias engine driver | Owner: retire the raw-contract scale (heat map, Global Read alert, morning brief read it) |
| `ccy-strength` Currency strength | 1 | shadow (2026-12-03) | `js/core/ccyStrength.js`, `/api/core/ccy-strength` | replay, World matrix, live layer, Jarvis CURRENCIES, desk.html card, price-read rule, Market Read, evening issue | Owner: a since-the-open window in the core, or those readers move to rolling 24h |
| `risk-state` Risk state | 1 | shadow (2026-12-03) | `js/core/riskState.js`, `/api/core/risk-state` | risk flags as direction, world stress, regime barometer, Global Read axis, V2 / Through the day R, HMM (context) | World stress stays a separate stress board (layer 3); owner: neutral band 0.5 or 0.3 |
| `fundamental-core` Core fundamental pillars | 2 | shadow (2026-12-03) | `js/core/fundamentalCore.js`, `/api/core/fundamental-core` (macro scorecard, unchanged) | bias engine V1/V2 composites, factor scorecard composite (as the de facto core) | Owner: which composite anchors the desk (today fx-factors); V2's second staleness rule |

Layers 3–6 get rows as their work starts (migration steps 3–6 in the owner's doc).

## Findings

- **2026-12-02, `cb-pricing`:** 38 checks, 29 agree, 9 differ.
  - **Agree:** the week change at 6 months (the bias engine's input, 7 of 7); the second fed funds pull (within 2bp); the BoE OIS path (exact); the Jarvis lanes (10 of 10).
  - **Differ:**
    - The "priced by 3 months" rung reads one quarterly contract, which averages over the quarter, instead of the meetings inside it (CAD 36 vs 57bp, EUR 20 vs 37bp). The Macro summary's 3-month column, Helix week and the fact-check read it.
    - The old ECB/BoE/BoJ meeting solve prices 22bp at the 17 Dec BoE meeting, against 4bp on the BoE's own OIS curve. Helix week reads it.

## Log

- **2026-12-02:** Owner chose layered APIs, built alongside and switched one reader at a time.
  - Step 1: `cb-pricing` core store and compare are live in shadow (commit 232095506). `core-brain.html` added.
  - Contract (`js/core/registry.js`), envelope, guard test and this tracker added.
