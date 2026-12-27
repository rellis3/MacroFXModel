# BUILD_IDEAS

See README.md. Newest at the bottom.

### A "letter" layer on the newsletter (2026-12-06, Nicholas Crown, informational)
Above the generated sections: the owner's own view in a few lines, then the three things that matter today, ranked. Each gets positioning (COT), gamma (dealer GEX) and the macro and chart reasons, plus a level and the price that proves it wrong. Every view is logged as a call to score. Model: Gartman's format with MacNeil Curry-style levels.
Source: [note](../intake/informational/crown/2026-12-06-crown-macro-letter-origin.md)

### Helix as a desk assistant: memory, since-last, short speech (2026-12-12, Quant Guild, technical)
From QG's live Jarvis build:
- a compressed memory of past questions, so follow-ups work;
- a "what changed since I last looked" snapshot as the opener;
- spoken answers of two or three sentences with no questions back, plus a fast path and a "looking now" cue while the slow agent runs;
- a read-only view of the live book.
The model never places orders. Built in the same session (Ask agent: memory, since_last, voice mode, wider tools).
Source: [note](../intake/technical/quant-guild/2026-12-12-jarvis-portfolio-manager-livestream.md)

### Non-bank leverage beside the SOFR plumbing block (2026-12-12, C.OG, cog)
On `rates.html`'s plumbing block, add the lines C.OG says matter more than reserves: CFTC TFF leveraged-fund Treasury
shorts (basis-trade size), and SOFR 99th minus SOFR (dispersion) next to 99th minus IORB. Display only; both are context
on the Evidence Book.
Source: [note](../intake/cog/2026-12-12-vip-repo-stress-early-warning.md)

### "What the market is reacting to" (2026-12-13, Marilee Cordova)
1. Add credit (daily change in HY OAS, FRED BAMLH0A0HYM2) as a 5th factor in the Desk Terminal's Correlations factors,
next to dollar, US 2y, S&P and oil (`js/terminal/corrMath.js` FACTORS). 2. Add one line per index: 20-day vs 126-day
correlation to the 2y, labelled "growth-led" when it is positive and "inflation-led" when it is negative, with the
`stock-bond-flip` duration base rate (median 5 sessions). Display only; CONTEXT.
Source: [note](../intake/informational/marilee-cordova/2026-12-13-rates-up-stocks-up-growth-not-inflation.md)

### Strategy health band per system (2026-12-20, MatFinOg, technical)
For each live or shadow system, show where its last 10/20/30/50/100 trades sit in its own backtest bootstrap band, as an
inside/outside chip, starting with the signal copier. It reads the same band as `model-audits` Q6. It is a display only
until `prop-ev` Q5 says whether a switch-off gate beats always-on.
Sources: [scale-500k](../intake/technical/matfinog/2026-12-20-scale-500k-funded-process.md),
[algo trading](../intake/technical/matfinog/2026-12-20-reintroduce-algo-trading.md)
### A conditional row on the stats page: opens inside the prior day's first-hour range (2026-12-21, Morad Askar)
Askar says that when a session opens inside the prior day's initial balance, the break is more likely and larger.
Corrected 2026-12-22: the break-rate row was already on `market-stats.html` ("…if it opens inside yesterday's IB") and
shows no lift (NQ 94.9% inside against 96.8% outside). The extension split (`ext*_after_first|inPrev` / `outPrev`) was
added to `scripts/market-stats/run.py` (prereg A4) and fills at the next refresh. Done as a build; description only.
Source: [note](../intake/informational/titans-of-tomorrow/2026-12-21-askar-statistical-order-flow-trader.md)

- 2026-12-23 Quant Guild (our idea from his demo): beside any expectancy on a forward record or tool, show how many trades are needed to tell it from zero (from the per-trade sd), and how many there are. [note](../intake/technical/quant-guild/2026-12-23-full-course-8h.md)

- 2026-12-27 Max Cole (Colez Trades): he says his new Dubai quant research firm will publish a free weekly report. Not a build yet: when it exists, send the first issues through intake and judge it on content (no firm name or track record given). [note](../intake/informational/colez-trades/2026-12-27-max-cole-my-journey-lessons.md)
