# Environment variables (set in Railway — values live there, never in git)

Moved here word for word from `MD files/CLAUDE.md` on 2026-12-31. Names only; never write a value into the repo.

These are the **names** the server/worker read; the secret **values** are
configured in the Railway service env (and the Cloudflare worker), never
committed. If a feature returns auth errors or empty data, check the matching
var is set in Railway first.

| Var | Used for |
|---|---|
| `OANDA_KEY`, `OANDA_ENV`, `OANDA_ACCOUNT_ID` | OANDA D1/M1 + live prices (`fetchD1`, vol-forecast). `OANDA_ENV` = `live`/`practice` — must match the key |
| `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET` | R2 store: M1 parquet + the forecast-analysis dataset / per-line book |
| `FRED_KEY`, `FINNHUB_KEY`/`FINHUB_KEY`, `TWELVE_KEY`, `NEWS_KEY`, `MYFXBOOK_SESSION` | macro / quotes / news data feeds |
| `ANT_KEY` | Claude API (AI analysis) |
| `CF_ACCOUNT_ID`, `CF_API_TOKEN` | Cloudflare API (worker/KV ops) |
| `KV_WRITE_SECRET` | **opt-in** auth for credential/config KV writes — if set, the dashboard write path must present it (server.js injects it when proxying). Unset ⇒ writes allowed (see `_worker.js`) |
| `DASHBOARD_PASSWORD`, `EDUCATION_PASSWORD`, `COOKIE_SIGNING_SECRET` | site login gate (`server.js`, `requireAuth`) — two independent zones, each its own password + signed 30-day cookie; a zone's cookie never unlocks the other. `education/*` and `theory-lab/*` require `EDUCATION_PASSWORD`; every other page requires `DASHBOARD_PASSWORD`. `/api/*` stays unauthenticated (Railway healthcheck hits `/api/config`). Gate is fully disabled unless **all three** vars are set |
| `DESK_PASSWORD` | the **desk login** (2026-11-13): a third zone that opens ONLY `/desk-terminal` and its static assets (`js/`, `css/`), as role `viewer`. Unset ⇒ the zone is disabled and only the main login reaches the terminal. Sign-in: `/login?zone=desk&next=/desk-terminal.html`. What a viewer sees is the owner's switch panel `desk-admin.html` (KV `desk_tab_access_v1`). A request carrying a desk cookie is held to `js/deskAccess.js` (`viewerMayCall`): GET only, no owner-data routes, no ops paths, no POSTs except the shared once-a-day reads. `/api/*` is still ungated for cookie-less callers (owner's decision: obfuscation for read data) |
| `ANALYSER_ADMIN_PASSWORD` | forecast-analyser admin/refresh gate |
| `VOL_PLAN_UTC_HOUR` / `VOL_PLAN_UTC_MIN` | when the volatility-bot daily plan refreshes (default 23:05 UTC) |
| `VOL_FORECAST_UTC` | when the vol-forecast recompute runs |
| `TDE_PAIRS`, `TDE_REFRESH_MIN` | Trade Decision Engine live slow loop — pairs to keep snapshots warm (off if unset) + refresh cadence (default 5 min) |
| `TDE_BACKFILL_UTC`, `TDE_BACKFILL_DAILY` | Trade Decision Engine nightly incremental backfill — time (default `03:05` UTC, **on by default**); `TDE_BACKFILL_DAILY=0` disables |
| `SVC_<ID>`, `SERVICES_OFF`, `SERVICES_ON`, `SERVICE_PROFILE` | **background-job switches** — every scheduler in `server.js` and every bot in `start.sh` can be turned off from the Railway env without a code change. Registry: `js/serviceFlags.js`; live state + per-job timings: `/api/services`; operator guide: `MD files/RAILWAY_SERVICE_FLAGS.md` |
| `SVC_STATS_PERSIST`, `SVC_STATS_FLUSH_MS`, `SVC_STATS_R2_KEY` | `/api/services`'s day counters → R2 (`ops/service-stats.json`), flushed every 15 min + on SIGTERM so a redeploy does not reset them. Writes only when Railway's own env vars are present, so a dev sandbox never merges into production's history; `SVC_STATS_PERSIST=1` forces it on |
