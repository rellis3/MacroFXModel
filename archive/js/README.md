# archive/js: retired code, history only

Modules nothing on the site loaded, retired on 2026-12-31 (owner: "Yeah go for it"). Do not import from here.

- `newsletterV2.js`: wrapper for the V2 newsletter layout; V3 replaced it on 2026-10-29 and builds on the same `layout: 'v2'` path in `js/newsletter.js`, which the tests still cover.
- `mve/factorModel.js`, `mve/signalAdapter.js`: July market-valuation work (shared-factor loadings and the signal-score nudge); `mve.html` never loaded them. Their test blocks are in `mve/removed_tests.mjs.txt`.
- `journal-replay-worker.js`: M1 bar replay worker for the journal, from May; the journal page no longer starts it.
