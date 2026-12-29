# COG Replay — standalone isolated service

A **fully self-sufficient** service that exposes ONLY the COG Forecast Replay pagex
(`cog-replay.html`) and the four API endpoints it needs. Deploy this folder on its own
so you can share the COG replay URL publicly **without exposing the rest of the
dashboard** — no other page, no other `/api` route, and none of the main app's code
ships with it.

It does **not** depend on the main dashboard at all (so it keeps working even when the
main site is locked down). It talks **directly** to:

- **Cloudflare KV** — the *same* namespace the main app uses, so references saved here
  land in the shared store the main site reads (that's what lets others keep it current
  in your absence), and
- **OANDA** — for the chart candles.

Every path that isn't the page, one of these four endpoints, or the podcast player's routes returns **404**:

| Method | Path | Purpose |
|---|---|---|
| GET | `/cog-replay.html` (and `/`) | the page |
| GET | `/api/vol-forecast/reference-dump` | every stored COG reference date, parsed |
| GET | `/api/vol-forecast/reference/:date` | load one day's raw export |
| POST | `/api/vol-forecast/reference/:date` | save a day's export to the shared KV |
| GET | `/api/ohlc-range` | OANDA candles for the chart |
| GET | `/podcast` (and `/podcast/`, `/podcast?ep=<id>[&t=<seconds>]`) | the H.E.L.I.X. podcast player (`podcast.html`); `?ep=` deep-links one episode |
| GET | `/podcast/cover.svg`, `/podcast/cover.png` | the generated show cover (`podcast-cover.svg`; the PNG is rendered from it, for podcast apps and the lock screen) |
| GET | `/api/podcast/episodes` | proxy: the main app's PUBLIC episode list (`/api/helix/podcast/public/episodes`), re-checked, cached 60 s |
| GET | `/api/podcast/feed.xml` | proxy: the public RSS feed, every address rewritten to this host (subscribe by URL) |
| GET | `/api/podcast/<id>.mp3` | proxy: streams one public episode, HTTP Range passed through (206/416); `?download=1` saves it |
| GET | `/robots.txt` | disallows `/podcast` and `/api/podcast` |

### The podcast player (2026-11-28)

Shared with a **small group of friends**: not commercial, not for discovery. The page carries
`noindex,nofollow`, every podcast route sends `X-Robots-Tag: noindex`, robots.txt disallows it,
and the feed keeps `<itunes:block>Yes</itunes:block>` so it is never listed in a podcast directory
(friends can still subscribe by pasting the feed URL). No analytics, no cookies; the page only
keeps each listener's resume position, speed and volume in their own browser.

The proxies only ever call the main app's `/api/helix/podcast/public/*` routes
(`js/jarvis/helixPodcastPublic.js`): the real two-voice show only (parts podcast-weekly,
podcast-flash, podcast-daily; never a video soundtrack), minus the owner's hidden lists. Nothing owner-only is reachable through here.
To take an episode off the public list, the owner POSTs `/api/helix/podcast/hide {id}` on the main app.

Optional env var on this service: `MAIN_APP_URL` (default `https://macrofxmodel-production.up.railway.app`).
On the main app, `HELIX_PODCAST_PUBLIC_BASE` (default this service's Railway domain) sets the host the
main app's own feed names; this service rewrites it to its own host anyway.

The page (`podcast.html`, 2026-12-26) wears the desk terminal's default colours and shows one view at a time (Listen, Episodes, Shows,
Hosts, Schedule, and one episode at `/podcast?ep=<id>`) over a player bar that keeps playing between them. Artwork and the hosts' portraits
are inline SVG in the page: a new subject is a line in `DRAW` / `SUBJECT`, a new host a `<symbol id="av-Name">` (without one, an initial).
Bios, shows and the schedule come from the main app (`js/jarvis/helixPodcastPublic.js`), so they are edited there.

An episode can carry a transcript with speakers (2026-12-29): `/api/podcast/transcript/<id>` proxies the main app's public transcript route and the page shows it
under the episode, the line being spoken lit, and as a subtitle above the player. The laptop makes it at build time (`jarvis_broadcast/podcast_cues.py`): the
script says who speaks each line and the voice check's Whisper pass says when.

`server.test.mjs` checks the allow-list (everything else 404s and never reaches the main app) and the proxies.

## Required env vars

Set these on the new Railway service — the **same values** as your main app:

| Var | For | Notes |
|---|---|---|
| `OANDA_KEY` | candles | required |
| `OANDA_ENV` | candles | `live` (default) or `practice` — must match the key |
| `CF_ACCOUNT_ID` | KV | required |
| `CF_API_TOKEN` | KV | token with KV read+write on the namespace |
| `CF_KV_NAMESPACE_ID` | KV | optional — defaults to the shared namespace (`37e6…b3bb`) |
| `MAIN_APP_URL` | podcast proxies | optional — defaults to `https://macrofxmodel-production.up.railway.app` |

Check `/api/config` after deploy — it reports `cloudflare_kv: true` / `oanda: true` when
both backends are configured.

## Deploy on Railway

1. **New service** → deploy from this repo.
2. **Settings → Root Directory:** `cog-standalone`
   (Railway then builds **only** this folder — the rest of the repo is not included,
   and only `express` is installed.)
3. **Variables:** add the env vars above.
4. **Settings → Networking → Generate Domain** — that URL is the one you share.

Start command and healthcheck are pinned by `cog-standalone/railway.json`
(`node server.js`, healthcheck `/api/config`) so Railway can't use stale settings.

### If the deploy fails on "Network › Healthcheck"

Build + Deploy succeed but Healthcheck fails ⇒ the process isn't answering. The usual
cause is a **stale dashboard override** from an earlier attempt beating `railway.json`:

1. **Settings → Deploy → Custom Start Command** — make sure it is **empty** (or exactly
   `node server.js`). A leftover value like `node cog-standalone/server.js` is wrong once
   Root Directory is `/cog-standalone` (it would look for `cog-standalone/cog-standalone/…`)
   and the process never starts.
2. **Settings → Deploy → Healthcheck Path** — empty or `/api/config`.
3. Redeploy. `/api/config` always returns 200 (no env needed), so a healthy process
   passes; `page_loaded` / `cloudflare_kv` / `oanda` in its JSON tell you what's still
   missing.

## Read-only share

To make the shared link **view-only** (no one can Save references through it), delete the
`app.post('/api/vol-forecast/reference/:date', …)` handler in `server.js`.

## Keeping the page in sync

`cog-replay.html` here is a deploy copy of the repo-root `cog-replay.html`. If the
root page changes, copy it in again:

```bash
cp ../cog-replay.html ./cog-replay.html
```

## Run locally

```bash
cd cog-standalone
npm install
OANDA_KEY=… CF_ACCOUNT_ID=… CF_API_TOKEN=… npm start
# → http://localhost:3000
```
