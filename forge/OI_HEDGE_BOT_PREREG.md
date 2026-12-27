# oi-hedge-bot — does a bot that trades the textbook dealer-hedging playbook at our option levels make money after costs, and more than the same bot at shifted lines?

**Pre-registered 2026-12-27, before any trade at a real line was computed.** Owner 2026-12-27: "yes run the backtest and add the trade markers".

| | |
|---|---|
| ID / ledger id | `oi-hedge-bot` |
| Branch | `main` (laptop); prereg also pushed to `research/oi-hedge-bot` before the run |
| Register row | `plans/RESEARCH_REGISTER.md` → `oi-hedge-bot` |
| Data | Our nightly QuikStrike captures 2026-08-21 → 2026-12-24 (weekly and daily expiries included), 11 markets: EURUSD GBPUSD USDJPY AUDUSD USDCAD USDCHF GOLD NQ SPX500 US30 US2000. Prices: OANDA M1 with bid and ask. 819 market-days on 88 dates (`count.json`) |
| Seed | `20261227` |
| Uncertainty | bootstrap over whole dates (every market of a date together), B = 4000 |
| Scripts / outputs | `scripts/oi-hedge-bot/` (`lib.py`, `build.py`, `score.py`) → `analysis/output/oi-hedge-bot/` |
| Harness | own script: the bot needs per-expiry strikes, bid/ask minute fills and its own level build |

## 1. The claim
The standard dealer-hedging reading of an option book, as the owner asked for it ("all your knowledge on oi ... how would a bot trade it") and as GEX educators teach it (Nicholas Crown 2026-12-24, ASND, Faiz SMC,
Jesse Rogers, TanukiTrade intake notes): above the gamma flip dealers buy dips and sell rallies, so walls hold and price pins to the big expiring strike; below it they sell falls, so breaks run.
Mechanism: forced hedging flow. The dealer side is an assumption (long calls, short puts), not data.

## 2. Why it is not already settled
- `oi-profile-lines-s1/-s2`, `oi-profile-gold-history`, `wall-placebo`, `wall-dte-style`: do lines hold a first touch more than shifted lines. Reaction rates, no entries, stops or costs.
- `gamma-regime-trades` (NQ) and `-fx` NULL: fade or follow the **forecast p75 line** by regime, on the CME monthly and quarterly book. Not option levels, no near-dated expiries, no pin trade.
- `expiry-cut-pin` NULL: drift toward the biggest expiring strike. No trade rule.
- `oi-bots-forward-audit`: the old OI bots' live record, different rules.
No entry scores a full rule set (regime, walls, flip break, pin, stops, targets, costs) on the captures that hold daily expiries. A pass here would contradict several nulls on the parts; that is what the shifted-line gate is for.

## 3. Definitions, fixed in advance
- **Market-day**: a capture saved that London morning before 12:00, not a repeat of the day before. **Left out**: the roll weeks where the stored futures offset is wrong (DATA_SPEC #31): currencies 7-11 Sep and 7-11 Dec, indices 15-18 Sep and 14-18 Dec. Index days-to-expiry corrected by one, gold from its code (#30).
- **Window**: indices 09:45-16:00 New York; currencies 07:00 London to the 10:00 New York option cut; gold 07:00 London to 13:30 New York. All levels are fixed at the window start from the morning book and the last price before it.
- **Expected move EM**: the straddle of the option expiring that day, as a share of its future, times price; if none, 0.8 x the forecast day move.
- **Book**: expiries of 0 to 7 days. Black-76 gamma at each expiry's own implied vol; time runs to that expiry's cut (floor 0.1 day). Dealers long calls, short puts.
- **Flip**: the price nearest the start price where net gamma crosses from negative below to positive above (grid of ±3 EM). **Regime** at a price: above the flip = positive; no flip = the sign of net gamma at the start price.
- **Call wall / put wall**: the strike above / below the start price, 0.10 to 1.0 EM away, with the largest sum of open interest / (implied vol x root days to expiry). **Pin strike**: the largest open interest expiring today within 1 EM.
- **Volatility flag**: implied vol of the expiry nearest 30 days against its prior settlement, both in the morning capture. A long needs it not rising, a short not falling.
- **Signals** on 5-minute closes (New York clock), entry at the next minute's open on the ask (long) or bid (short), never in the signal bar. First match wins:
  - **B1 flip break**: previous close above the flip, this close below → short. Stop flip + 0.25 EM. Target: the put wall or the lower edge (start − 1 EM), whichever is nearer and at least 0.25 EM away, else 0.5 EM. Once a day.
  - **B2 put-wall break**: negative regime, previous close at or above the put wall, this close below → short. Stop wall + 0.25 EM. Target the lower edge, else 0.5 EM. Once a day.
  - **A wall fade**: positive regime, the bar reached the wall and closed back inside, and no earlier 5-minute close beyond it (the price-only "wall is dead" rule) → trade away from it. Stop 0.25 EM beyond the wall. Target: the average price since the start or the pin strike, the nearer that is at least 0.25 EM away; none → no trade.
  - **C pin**: in the last 2 hours before the cut, close 0.15 to 0.30 EM from the pin strike → trade toward it. Stop 0.25 EM from entry, target the strike. At most two a day.
- **Risk rules**: one position per market; no entry in the last 30 minutes, at 08:20-08:40 or 09:50-10:10 New York, or 13:50-14:40 on Fed-decision days; no new trade after two losses that day; flat 5 minutes before the cut.
- **Fills**: stop on the bid (long) or ask (short) at the stop or the bar's open if worse; target at its price; a bar that reaches both counts as the stop. Bars stored without a spread get that market's median spread.
- **Outcome**: R = profit over the entry-to-stop distance, spread included.
- **Shifted lines**: the same bot with every level moved together by ±0.25, ±0.5, ±0.75 and ±1.0 EM (8 runs, pooled). Also reported: 100 runs with each day's levels borrowed from another day of the same market.
- **Halves**: first and last 44 dates.

## 4. Hypotheses, expectation first
| # | Question | Expectation |
|---|---|---|
| a | The bot's mean R a trade is above zero after costs | No |
| b | It beats the same bot at shifted lines | No, or small |
| **GATE** | All five: G1 mean R > 0, 95% interval above 0; G2 mean R minus shifted lines, interval above 0; G3 mean R > 0 in both halves; G4 mean R > 0 with the spread charged twice; G5 mean R > 0 without the best market | |
| **MIRROR** | None scored: the shifted lines are the control | |

**Verdict**: all gates → VALIDATED (in sample; a forward record must follow). Otherwise NULL if the top of the interval is below +0.10 R, else UNDERPOWERED.

## 5. Power
From `score.py --power`: the bot on the eight shifted line sets only; no real line was traded.

| Cell | Planned n | SD of R | SE (date bootstrap) | MDE (80%) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| all markets, all trade types | about 280 trades | 1.10 | 0.072 | **0.20 R** | 0.10 R | UNDERPOWERED by design for 0.10; can see 0.20 and a clear loss |

Trade types at shifted lines: pin 135, put-wall break 80, flip break 50, wall fade 19. Currencies 170, indices 87, gold 26. 30% longs.

## 6. Multiplicity
One scored cell. Descriptive, BH q 0.10, never a result: each trade type (and long / short for fades and pins), currencies / gold / indices, each market, and the bot without the volatility flag.

## 7. What this does NOT test
The full US option book (SPX, SPY, QQQ): index levels here are CME futures options only. The intraday strike-volume rule (two weeks of data). Slippage beyond the quoted spread. Other parameter choices: none was tuned, and none may be tuned on these results.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - own captures begin 2026-08-20, so every session is after the lockbox cut; owner rule "analysis shows all data" (2026-12)
**QA exemption:** UNDERPOWERED - owner asked to see what the bot would do on the data we hold (2026-12-27); a miss is banked as underpowered, never null, unless the interval rules out +0.10 R

## 8. What each verdict changes
- **Pass** → a frozen forward record on paper before anything else; markers stay on the OI Replay tab.
- **Null** → banked; the markers stay as a worked example of the playbook losing, with the shifted-line result beside them.
- **Underpowered** → banked; re-read once at 180 capture dates with these scripts unchanged.

## Amendments

### A1 — 2026-12-27 — POST-HOC (results seen)
The first run gave NULL (355 trades, -0.133 R [-0.244, -0.028]; real minus shifted -0.025 [-0.130, +0.078]). The independent bug audit then found code faults. They are fixed and the study re-run once; a post-hoc
change can only demote or describe, and the verdict rule is unchanged. No rule constant was changed.
- **Spread (costs)**: currency and gold bars appended from 2026-12-06 22:00 UTC come from a feed with spreads 4 to 10 times tighter. Any such bar below the market's earlier median spread now gets that median.
- **Dow weeklies**: the quarterly-index filter (options that settle at the open, dropped on their last day; not written in section 3) also removed YM1-YM4 weeklies. It now matches quarterly codes only.
- **Days to expiry**: taken from each code's expiry date in the same capture's settlement table (fixes gold monthlies and the index count around US holidays); the old rule only where the table has no row.
- **Unbooked trades**: a position open when the bars ran out (two half days) is closed on the last bar; three trades were missing.
- **Blackouts and the last 30 minutes** are tested on the entry minute, as section 3 says, not the signal minute.
- **Late forecasts**: a day whose expected move came from a forecast stamped after the window start is dropped (10 market-days, no trades).
- **Run time**: 40 borrowed-day runs, not 100.
Stated for the record, not changed: the lower edge (start - 1 EM) and the no-flip regime sign are not moved in the shifted runs; "once a day" for B1 and B2 means once traded; with no 20-45 day expiry the volatility
flag is neutral; a capture after the window start moves the start to one minute after it (72 market-days).
