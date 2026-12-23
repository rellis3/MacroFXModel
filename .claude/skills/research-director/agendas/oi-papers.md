# Agenda: OI papers (what the dealer-gamma literature adds to our OI analysis)

Set 2026-12-22 by research-director, at the owner's request ("review and suggest next investigations from the papers").
Theme keywords for `evidence_map.mjs`: `gamma gex pinning "max pain" wall expiry "open interest"`. Sister agenda:
`gex-range.md` (dealer gamma and how far price travels). Hand chosen cards to `research-protocol` to claim.

## What was read, and how well

| Paper | Read | What it says (its own numbers) |
|---|---|---|
| Baltussen, Da, Lammers, Martens, "Hedging demand and market intraday momentum", JFE 142 (2021) | the paper | 60+ futures (equities, bonds, commodities, currencies; gold is in the sample), 1974-2020. The return to the last 30 minutes predicts the last 30 minutes. On the S&P the effect is present when net gamma exposure is negative and stronger the more negative it is. Gamma comes from SPX options (SqueezeMetrics), not from futures options. Currency futures are the weak panel (coefficients positive, insignificant when conditioned). No costs. |
| Pearson, Poteshman, White, "Does option trading have a pervasive impact on underlying stock prices?" (2006 draft of the 2021 RFS paper) | the draft | US single stocks 1990-2001. Net gamma of likely hedgers is MEASURED from CBOE open interest split by investor type, not assumed. One s.d. of net gamma goes with 37 bp of a 310 bp average absolute daily return (about 12%). |
| Barbon and Buraschi, "Gamma fragility" (2021) | abstract only | Single stocks: momentum under negative gamma imbalance, reversal under positive, stronger in illiquid names. No numbers read. |
| Adams et al., "Do S&P500 options increase market volatility? Evidence from 0DTEs" (SSRN 5641974) | a third-party summary | S&P volatility 60 annualised bp lower on 0DTE days; the extra hedging need on expiry day comes from older positions (24 bp) far more than new same-day ones (3 bp); intraday effects gone after about an hour. |
| Elms, "From pinning to amplification" (SSRN 6564078) | a third-party summary | SPY 2016-2025, 2,294 days: no pinning; days with high near-expiry at-the-money open interest run about 16% wider. The author calls it a hypothesis. |
| Ni, Pearson, Poteshman, "Stock price clustering on option expiration dates", JFE (2005) | not read (cited inside the 2006 draft) | Closing prices of optioned stocks cluster at strikes on expiry dates. |
| On the shelf already: "Do gamma-exposure walls exhibit strike-local effects?" (doi:10.2139/ssrn.7082418) | desk note | Pre-registered SPY test: the rank-1 wall is no different from rank 2-5 nodes for break-resistance, pinning or vol dampening. |

Everything above is equities or the S&P except Baltussen's futures panel, and there the gamma link is shown on the S&P
only. Nothing here is evidence about gold or FX options.

## Evidence map (what our own record already says)

- **Walls and lines as reaction levels: null, many times.** `oi-profile-lines-s1/s2`, `oi-profile-gold-history-g1..g3`,
  `oi-gold-magnet-m1..m3`, `wall-placebo`, `ripple-book-walls`, `oi-strike-cross-section-hist-q1..q3`; euro replication
  of the two gold leads failed (`oi-wall-touch-eur-asia`, `-flip`). The shelf paper (ssrn.7082418) and Elms say the
  same on SPY. The papers add nothing that reopens this.
- **Gamma and how far price travels: present on NQ/ES, mostly priced.** `gex-range-es` +0.147 [+0.006, +0.289] after
  return controls; `gex-range-iv`: implied vol absorbs two-thirds to three-quarters of it. Gold: `gex-range-gold`
  -0.031 [-0.209, +0.148], an NQ-sized effect ruled out. FX: null (`gamma-real-iv`).
- **Baltussen's test has been run here.** `close-window-momentum-gamma`: NQ negative-gamma slope -0.017
  [-0.042, +0.011] against the paper's 0.066; ES underpowered. Stated limit: the CME book is about 5% of Nasdaq dealer
  gamma, with no SPX/SPY/QQQ. `noise-area-fx`: no intraday continuation on gold or the majors after the spread.
- **Pinning at expiry: too small a sample each time.** `oi-max-pain` NULL; `oi-gold-magnet-m4` +5.67pp
  [-4.04, +16.29] on 54 sites ("revisit only with more years or more instruments"); `flow-columns-expiry` 54 touches,
  CI [-36.8, +28.6]; `opex-cycle-range` +0.055 [-0.014, +0.124].
- **The one open candidate points the other way from Elms.** `oi-strike-cross-section-q2`: strikes whose gamma is
  mostly 0-7 days out were followed by SMALLER 60-minute moves, -0.142 [-0.255, -0.013], Holm p 0.21, needs about 260
  capture dates. Elms reports WIDER days when near-expiry at-the-money open interest is high.
- **Size of the book, not the strikes.** `hedge-flow` NQ +0.083 [+0.033, +0.131], and strike-shifted books give the same.
- **Data.** Own nightly captures from 2026-08-21 (about 87 weekdays, 21 markets, weeklies included). Databento history:
  gold monthlies 2022-11 to 2026-04, FX monthlies 2020-09 to 2026-09, NQ/ES quarterlies; no weeklies. Full SPX book
  from IBKR (`index_book_ibkr_spx_v1`) only since December 2026.

## Questions, in rank order

### Q1. Near-expiry at-the-money open interest and the size of the day — score 11/15

> Build the share of the book's open interest that sits near the money and expires within a week, and place each day
> in that market's own history of it. At its high end, is the next session wider or narrower than a random walk at
> the same vol, across a family of horizons from the first hour to the full session, and is anything left once
> implied vol is in the benchmark?

| | |
|---|---|
| Construct | near-expiry ATM share = open interest within a set distance of spot (in day-moves) expiring in 0-7 days, over total open interest; sign-free, no dealer convention |
| Knowable when | the capture before the session (CME publishes OI(D) during D+1: pair with session D+2 on history, as `gex-range-es`) |
| Condition | the top against the bottom of the market's own trailing distribution of the share |
| Horizons | first hour, to the London close, full session; then sessions 2 and 3 |
| Noise threshold | date-shifted labels (the same share from a random other day of that market) |
| Outcome distribution | range against a vol-matched random walk (DR), and the 60-minute move after a strike touch (to meet q2 on its own ground) |
| Benchmark / control / mirror | Brownian at trailing vol; then with ln(IV/RV) added (`gex-range-iv` found IV absorbs most of the gamma effect); mirror: the 8-45 day share |
| Mechanism | hedgers of options about to expire trade the most per point of move. Which way that pushes the range depends on who holds them, which is why the variable is left unsigned and the test two-sided |
| Builds on | `oi-strike-cross-section-q2` (smaller moves, -0.142, unconfirmed); Elms (about 16% wider, SPY, summary only); `opex-cycle-range` (+0.055, underpowered); `hedge-flow` |
| Data & power | own captures: about 87 dates x 11-21 markets, clustered by date: detects roughly a 0.13 log-range gap, so a 16% effect is borderline. History: expiry weeks only (monthlies), gold about 41 expiries, FX about 72 x 6 |
| If yes → | one sign-free "near-dated weight" read on the Options tab and the OI Replay regime strip, stated as size only |
| If no → | the q2 candidate is dropped, and no page says near-dated gamma calms or widens the day |
| Falsifier | CI inside +-0.05 log range at every horizon, or the effect gone once IV is in the benchmark |

### Q2. Does the dealer sign add anything over the size of the book? — score 10/15

> Take the days where gamma does relate to range (NQ, ES). Score the same next-session range three ways: with our signed
> net gamma, with the unsigned size of gamma near spot, and with the sign convention flipped. Read which of the three
> the range follows, against shifted-label noise.

| | |
|---|---|
| Construct | signed net GEX (as shipped), unsigned gamma within one day-move of spot, and the mirror convention |
| Knowable when | as `gex-range-es` (OI(D) to session D+2) |
| Condition | terciles of each, on the same sessions |
| Horizons | next session; sessions 2 and 3 |
| Noise threshold | the 130 label shifts already used in `gex-range` |
| Outcome distribution | DR against the vol-matched random walk, with trailing return and drawdown controls |
| Benchmark / control / mirror | the flipped convention is the mirror; gold as the instrument that should show nothing (book 97% long gamma under the convention) |
| Mechanism | Pearson, Poteshman and White measure who holds the options; we assume it. If the unsigned size explains the range as well as the signed number, our sign carries no information |
| Builds on | `gex-range-es` +0.147; `hedge-flow` (size, not strikes); `gex-split-book` NULL; `level-local-gamma-gold` (97% long) |
| Data & power | 770 sessions each on NQ and ES, already built: a re-score of existing outputs |
| If yes (sign adds) → | the "dealers long / short gamma" wording stays |
| If no → | the pages say "a large book near price" and stop naming a dealer side; the regime strip is re-labelled |
| Falsifier | signed and unsigned within each other's interval, or the flipped convention scoring the same |

### Q3. Pinning at the expiry cut, all markets pooled — score 8/15

> On expiry days only, across every market we hold, measure where price stands at the option's own expiry time
> against the biggest expiring strike. Is it closer than to a strike the same distance away with little open interest,
> and does the gap grow with the size of the expiring strike?

| | |
|---|---|
| Construct | distance from price to the largest expiring strike at the expiry cut, in day-moves; dose = that strike's share of expiring open interest |
| Knowable when | OI two business days before expiry (history), the prior capture (own data). The cut time per product must be taken from the CME specifications first: earlier tests scored the session close |
| Condition | expiry day; then the day before |
| Horizons | the last 30, 60 and 120 minutes into the cut |
| Noise threshold | distance-matched listed strikes with low open interest |
| Outcome distribution | share of days within 0.1 day-moves, and the full distance distribution |
| Benchmark / control / mirror | the same clock time on non-expiry days |
| Mechanism | hedging of options about to expire is largest at the strike (Ni, Pearson, Poteshman 2005, single stocks). Elms reports it gone on SPY since 2016 |
| Builds on | `oi-gold-magnet-m4` +5.67pp [-4.04, +16.29], n 54; `flow-columns-expiry` n 54; `oi-max-pain` NULL |
| Data & power | pooled monthlies and quarterlies: roughly 500 expiry days against 54 before; power to be computed in the prereg |
| If yes → | an expiry-day note on the Options tab, expiry days only |
| If no → | "pin" and "magnet" wording comes off the expiry views for good |
| Falsifier | CI inside +-3pp pooled |

## Parked

- **Baltussen with the real index book.** Last-30-minute continuation on ES and NQ by the sign of the full SPX book
  (`index_book_ibkr_spx_v1`), which is the paper's own design; our CME-book version is banked null. The store starts
  December 2026: needs about 250 sessions, so not before late 2027. Start the forward tally now only if the owner wants it.
- **Adams intraday.** Next-10-minute volatility against net gamma needs intraday option data; the 15-minute IBKR
  capture (gold, NQ, ES) starts 2026-12-10. Too few days. Note what the paper implies meanwhile: same-day flow added
  little to hedging need, which argues against rushing the intraday capture into the levels.
- **Short-lived reversal on high positive gamma days** (added 2026-12-23, from a Jesse Rogers video citing an unnamed study on Cboe
  market-maker data). After an ES drop, is the next 30 minutes a bounce when the full index book is long gamma, and gone by 60? Needs
  the same full book as Baltussen above, so the same wait. Find the paper first. [note](../../../../education/intake/informational/jesse-rogers/2026-12-23-gex-trading-becomes-easy.md)
- **Barbon and Buraschi.** Single stocks and an illiquidity interaction; only the abstract was read. No card.

## Not reopened

Walls, flips, max pain and gamma peaks as support, resistance or magnets; direction from gamma; FX gamma and range.
None of the papers offers a new mechanism for these, and two of them (ssrn.7082418, Elms) report the same nulls.

## Owner calls

- 2026-12-22: owner "Do the investigations then". All three run the same day, corrected after an independent audit.
  - **Q1** `near-atm-oi-range` NULL on six years of monthlies (-0.9% [-6.6, +4.7]); `near-atm-oi-range-own` UNDERPOWERED (+8.3% [-3.7, +20.2], 71 dates). Re-read at about 260 capture dates.
  - **Q2** `gex-sign-vs-size` UNDERPOWERED. The "flip the convention" arm was dropped: it is the same regression with the sign reversed, so it can never discriminate.
  - **Q3** `expiry-cut-pin` NULL (thin on drift, clear on ending near the strike).
- Follow-ups these leave: none on CME history. What would move the subject is a book with known holders or the full SPX book (parked above).
