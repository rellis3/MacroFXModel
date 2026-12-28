# Theory Lab

A from-scratch, math-explained curriculum in the quantitative concepts behind
this repo's FX/macro research — 34 numbered theory lessons, a 5-lesson
Foundation Mathematics tier for readers starting from GCSE-level maths, 8
background primers, and eighteen further categories spanning fixed income,
numerical methods, market microstructure, options Greeks, Bayesian/state-space
extensions, information theory, signal processing, graph theory, reinforcement
learning, risk management, portfolio construction, research methodology,
stochastic differential equations (including SPDEs and the Fokker-Planck
equation), institutional data engineering, tree-based/ensemble machine
learning, collateral/funding market structure, and deep learning/modern ML for
trading. Covers everything from algebra and Euler's formula to the Heston
model, Random Matrix Theory, Merton's continuous-time portfolio problem,
Nelson-Siegel yield curves, dealer gamma exposure, MCMC, DebtRank, the Bellman
equation, Neural SDEs, the HJM/Musiela forward-curve SPDE, gradient boosting,
rehypothecation, LSTMs and Transformers, and the data-pipeline mechanics
underneath all of it.

Every lesson also carries an **Explain Like I'm 5** toggle (off by default) —
a purely additive plain-language pass alongside the full technical content,
never a replacement for it.

Every card on the hub carries a **Beginner/Intermediate/Advanced** difficulty
pill (`.tl-pill.tl-diff-pill`), and a filter bar at the top of the page
(`.tl-diff-filter`) toggles by level — client-side, vanilla JS, no
dependencies, driven by a `data-level` attribute on each `.tl-cat` block.
The level is assigned **per category, not per lesson**, except in the four
categories added on 2026-12-27 (Hands-On, Futures, Data, Markets), which mix
beginner and intermediate lessons (Foundation Math/Math
Primer/Deeper Foundations → Beginner; categories named "Advanced ..." plus
State Space Models Extensions → Advanced; everything else → Intermediate) —
keep new categories consistent with that rule rather than hand-tuning
individual lessons.

**Start at [`index.html`](./index.html)**, the start page (served at `/theory-lab/`, and where
sign-in lands): where to begin, learning paths, practice and explore. Its "Browse every lesson"
door leads to [`hub.html`](./hub.html), the all-lessons list, which has a sticky section bar built
from its headings. Both are also linked from the dashboard's **Learn ▾** nav menu on the root `index.html`.

Looking for the applied, practitioner-workflow lessons converted from this
repo's own raw study notes, or the "COG" case study (a real trader's
reverse-engineered forecast and the gated trading system it inspired)? Those
live in the sibling **[COG Hub](../cog/hub.html)**, not here — see
`../cog/README.md`.

Building or restyling a lesson? See
[`../education/LESSON_STYLE_GUIDE.md`](../education/LESSON_STYLE_GUIDE.md) —
every component in `assets/theory.css`, when to use it, copy-pasteable
markup, the house content order, and a verification checklist.

## Sharing: the desk-only layer

Material about the owner's own desk and codebase sits inside
`<!-- DESK:START -->…<!-- DESK:END -->` markers. The education **admin**
login sees everything; every other reader (and anyone not logged in) gets
the same pages with that material stripped server-side, and the capstone
workbenches, Reading the Tape, the desk-verdict/capstone-board feeds and the
`/education/` notes folder
return 404. Set `HIDE_DESK_EDUCATION=0` to serve everything to everyone.
Details in the style guide (§5.18).

## What every lesson page contains

- Plain-English intuition before any math.
- The math, step by step, with every symbol defined.
- An inline SVG chart illustrating the concept — many are interactive
  (sliders/buttons that recompute the math live), all hand-built, no chart
  library, no external requests.
- A numerically worked example, **plus a named, concrete real-world trading
  scenario** that walks the same numbers through an actual trading decision
  (the amber `.tl-box.scenario` box).
- An honest status badge — CONCEPT means explained here, not a claim about
  this project's own build status. Lessons no longer name which internal
  file/module a technique maps to (that mapping now lives in the
  dashboard-only `../repo-brick-map.html`, not in the shared curriculum).
- Common pitfalls, a self-test, and further reading (real, correctly
  attributed sources).
- A TL;DR at the top and the Further Reading section collapsed by default,
  so the full depth is opt-in rather than mandatory reading.
- A link to the [Notation Glossary](./glossary.html) — every symbol used
  across the curriculum in plain language, including which Greek letters
  mean genuinely different things in different lessons.

## Curriculum map

- **Start here** (`start.html`) — the newcomer's page: how a lesson is laid
  out and where to begin by background. Visual-guide sentences sit inside
  `<!-- MICRO:START -->…<!-- MICRO:END -->` and go when visual guides are hidden.
- **From Analysis to Action** (8, full + visual guide, **admin only**:
  `lessons/action-*.html` 404 for everyone else and the hub category sits in
  DESK markers) — the bridge from a finished analysis to a usable decision:
  trade plan, expected value, combining signals, costs, vol → size,
  calibration scoring, base rates, edge decay. Each ends in a working tool.
- **Stories** (`stories.html`) — the episode-first way in: 38 real episodes
  (Black Monday to the 2024 yen carry unwind), each with its causal chain
  and a link to every lesson section that tells it. Built from the lessons'
  own `.tl-story` boxes, which carry stable `id="story-N"` anchors.
- **The Human Side** (6, full + visual guide) — the person at the screen:
  loss aversion & prospect theory, the disposition effect, overconfidence &
  overtrading, herding & bubbles, drawdowns & risk of ruin, and judging
  decisions not results (with a decision journal). Each has a self-audit.
- **The hands-on lab** (`lab.html`) — ten exercises on four frozen public-domain
  data files (`lab/*.csv`, built by `education/tools/build_lab.py`), checked in the
  browser. It is the capstone of the Hands-On Analyst route. Checked by
  `js/lab.test.mjs`.
- **Learning paths** (`paths.html`) — fourteen goal-based routes sharing one
  core, each ending in a capstone: eleven applied ones (Trader Foundations,
  Hands-On Analyst, Futures & Commodities, Data & Releases, Shares, Credit &
  the Trading Day, Volatility & Options,
  Options in Practice, Macro & FX, Macro Plumbing & Reading Research, System
  Building, Risk & Portfolio) and three for the maths
  underneath (Maths from Scratch, Stochastic Calculus & Pricing, Quant Methods
  & Machine Learning). Every lesson except the admin-only institutional ones
  sits on at least one path. Defined in `assets/paths-data.js`; every lesson
  on a path shows an "On your path" bar (`assets/paths.js`). Checked by
  `node js/lessonPaths.test.mjs`. System Building and Risk & Portfolio have
  public fill-in workbenches (`capstone-systems.html`, `capstone-risk.html`, `capstone-trader.html`).
- **Teaching four ways (VARK)** — every lesson carries the same idea as a
  summary picture and a term-by-term equation build (visual), a two-voice
  spoken version plus "Quiz me aloud" (aural), the text and self-test
  (read), and a predict-first task and a dated scenario drill you commit to
  (kinesthetic), with a "Where this fits" box pointing to what to read first
  and next. Behaviour in `assets/vark.js`; markup in the style guide §5.19.
- **Spaced review** — the hub and Start page show a "Due for review" card
  with three self-test questions from lessons you finished a week or more
  ago (`assets/review.js`, this browser only).
- **Prerequisites and gaps** — each lesson's "Prereqs:" line is resolved to
  lessons (`js/buildPracticeIndex.mjs` → `lesson-index.js`). A lesson shows
  "Before this lesson" with your standing on each prerequisite and a
  one-question quick check; the skill tree marks the lesson you are on with an
  amber "!" when a prerequisite is not mastered; practice.html's "Fix my gaps"
  ranks weak lessons and unmastered prerequisites, foundations first
  (`assets/prereq.js`, style guide §5.27). Nothing is locked.
- **Where it breaks** (`.tl-breaks`) — in 9 core-model lessons (normal/CLT,
  correlation, Black-Scholes, GARCH, Heston, Kelly, Markowitz, cointegration,
  VaR): each assumption, the dated episode that broke it, and what to do.
- **"How it reached trading"** (`.tl-origin` + `.tl-role`) — in 59 maths/ML
  lessons: who brought the idea into markets and what it let traders do, plus
  its job in the analysis pipeline (Data → Model → Signal → Test → Size & risk
  → Execute); real-world episodes (`.tl-story`) now in 78 — every public lesson has one or the other.
- **Theory in the Real World** (10, each with a full lesson and a visual
  guide) — the story layer: hard theory told through real episodes, real
  causal chains (`.tl-chain`), and this desk's own tested verdict on each
  folk claim (`.tl-verdict`). Three sequences: *Options from the Ground Up*
  (the four positions, payoff shape vs Greek signs, covered call ≡ short
  put), *Market Plumbing* (the Fed corridor — IORB, SRF, discount window;
  QE/QT), and *How Markets Talk to Each Other* (the domino chain, forced
  selling, the VIX as uncertainty, the yield curve and growth, four markets
  four questions). Sits above Foundation Mathematics on the hub.
- **Options in Practice** (8, each with a full lesson, a visual guide and a
  whiteboard) — how options are actually traded and how it goes wrong:
  contract mechanics, five trading styles, spreads and structures, choosing
  the expiry and strike, the variance risk premium, delta hedging and gamma
  scalping, short-premium risk and sizing, hedging with options. Sits after
  *Options from the Ground Up* on the hub and has its own learning path
  (`options-practice`).
- **Foundation Mathematics** (5) — algebra/functions, trigonometry/logs/
  exponentials, complex numbers, partial derivatives/multivariable calculus,
  optimization basics. Start here if you've only done GCSE-level maths —
  read this before the Math Primer below.
- **0 · Math Primer** (4) — descriptive stats/normal distribution,
  probability/CLT, correlation/regression, returns/compounding. Start here
  if you're new to statistics.
- **0.5 · Deeper Foundations** (5) — linear algebra, calculus, stationarity/
  ACF/PACF, time value of money, and limits/integrals/the annuity factor
  (formalizes the limit underneath a derivative and an integral, then
  derives duration, DV01, and the annuity factor from first principles).
  Not sequential — read one alongside whichever later lesson calls for it.
- **1 · Foundations & Epistemics** (3) — EMH, Bayesian inference, multiple
  testing.
- **2 · Time Series & Regimes** (5) — Ornstein-Uhlenbeck, Hurst/variance
  ratio, GARCH, Hidden Markov Models, Kalman filters.
- **3 · Cross-Asset & Structure** (2) — cointegration, PCA.
- **4 · Options & Derivatives** (2) — Black-Scholes-Merton, Merton
  jump-diffusion.
- **5 · Risk & Sizing** (2) — Kelly criterion, Extreme Value Theory.
- **6 · Macro & FX Theory** (4) — Interest Rate Parity & the carry trade,
  Purchasing Power Parity, the Taylor Rule, Central Bank Policy (hawkish/
  dovish, the dot plot, QE/QT, and the surprise-vs-priced rule for what
  actually moves FX).
- **7 · Applied Statistics & Validation** (7) — regression diagnostics,
  AIC/BIC, ARIMA & VAR, copulas, Sharpe/Sortino/Calmar & the Deflated
  Sharpe Ratio, walk-forward & purged cross-validation, bootstrapping &
  Monte Carlo.
- **8 · Advanced Stochastic Calculus & Derivatives** (4) — Itô's Lemma,
  Girsanov's theorem & the risk-neutral measure, the Heston model, SABR.
- **9 · Advanced Portfolio & Market Structure** (5) — Random Matrix Theory,
  fractional Brownian motion & long memory, Markowitz & Black-Litterman,
  alpha vs. beta separation (portable alpha), Merton's continuous-time
  portfolio problem.
- **10 · Fixed Income Mathematics** (5) — bond pricing & YTM, duration &
  convexity, bootstrapping the yield curve, Nelson-Siegel & Svensson curve
  fitting, swap curves & OIS discounting.
- **11 · Numerical Methods** (5) — Newton-Raphson & gradient descent, convex
  optimization, linear & quadratic programming, numerical integration, FFT
  option pricing (Carr-Madan — pricing a whole strike strip in one FFT call
  via a model's characteristic function, cross-linking Heston).
- **12 · Market Microstructure** (5) — Kyle's Lambda & Glosten-Milgrom
  (promoted out of category 9 into its own category), limit order books &
  queue dynamics, market impact models & Almgren-Chriss, order flow
  toxicity & VPIN, execution algorithms (TWAP/VWAP/POV/IS).
- **13 · The Greeks** (2) — gamma exposure & dealer hedging flows (the
  dealer-GEX formula, hedge-flow-rate, the gamma-flip level), open interest
  walls & max pain (the economic derivation, plus squeeze mechanics). Builds
  on Black-Scholes-Merton's own Greeks derivation rather than repeating it.
  Three further "deep dive" lessons — Theta Decay, Vega & the Volatility
  Surface, and Second-Order Greeks (Vanna/Charm/Vomma/Speed/Color/Zomma) —
  exist in `lessons/` and are cross-linked from within these two, but are
  deliberately not surfaced as their own hub cards, to keep this category's
  footprint on the curriculum map to the two core lessons.
- **14 · Bayesian Statistics Extensions** (4) — conjugate priors & Bayesian
  updating, MCMC (Metropolis-Hastings & Gibbs sampling), hierarchical models
  & partial pooling, Hamiltonian Monte Carlo & NUTS (the gradient-informed
  sampler behind Stan/PyMC — makes the hierarchical models practical to fit
  at scale). Direct sequels to Foundations & Epistemics' Bayesian inference
  lesson.
- **15 · State Space Models Extensions** (4) — the particle filter
  (sequential Monte Carlo), the Kalman smoother & extended/unscented Kalman
  filters, regime-switching state space models (Kim's filter), change-point
  detection (CUSUM, Bayesian Online Changepoint Detection). Direct sequels
  to the Kalman filter and Hidden Markov Model lessons.
- **16 · Information Theory** (3) — entropy/KL divergence/mutual information,
  transfer entropy & information-theoretic causality, minimum description
  length & information criteria (rederives BIC from coding theory).
- **17 · Signal Processing** (3) — Fourier analysis & the frequency domain,
  wavelets & time-frequency analysis, trend/cycle filters (Hodrick-Prescott,
  Butterworth, Baxter-King — including HP's documented end-point-bias flaw).
- **18 · Graph Theory & Networks** (3) — graph fundamentals & centrality
  measures, correlation networks & minimum spanning trees, systemic risk &
  financial contagion networks (DebtRank).
- **19 · Reinforcement Learning** (4) — MDPs/value functions/the Bellman
  equation, Q-learning & temporal-difference methods, policy gradients &
  actor-critic methods, Deep Q-Networks (swapping the Q-table for a neural
  function approximator, plus the replay-buffer/target-network tricks that
  make that substitution stable).
- **20 · Risk Management Deep Dive** (5) — coherent risk measures (VaR/CVaR
  & the Artzner axioms), tail risk hedging & portfolio convexity, stress
  testing/scenario analysis/reverse stress tests, the Cornish-Fisher
  expansion (skew/kurtosis-adjusted VaR, with its own non-monotonicity
  pitfall), quantile regression (the conditional alternative to the same
  VaR question).
- **21 · Advanced Portfolio Construction** (4) — risk parity & equal risk
  contribution, Hierarchical Risk Parity, factor-based portfolio
  construction, active portfolio management (Information Ratio, the
  Fundamental Law of Active Management, Active Share vs. tracking error,
  and Sharpe's zero-sum-before-costs accounting identity). Direct sequels
  to Markowitz & Black-Litterman.
- **22 · Quantitative Research Process** (2) — the research pipeline
  (hypothesis to honest backtest), feature engineering/leakage/
  reproducibility. The methodology layer underneath every other category.
- **23 · Stochastic Differential Equations** (7) — existence & uniqueness of
  SDE solutions, numerical schemes (Euler-Maruyama & Milstein), multivariate
  & correlated SDEs, short-rate models (Vasicek/CIR/Hull-White), the
  Fokker-Planck equation (the forward Kolmogorov PDE a process's own
  density satisfies — Itô's Lemma's mirror-image question, and the
  forward/backward contrast underneath Black-Scholes), Stochastic PDEs
  (the HJM/Musiela SPDE for the whole forward curve — generalizing the
  short-rate models to the full infinite-dimensional curve dynamic — and
  the Zakai equation the particle/Kalman filters approximate), Neural
  SDEs & Neural SPDEs (explicitly flagged as unvalidated research
  machinery, not built or tested in this repo).
- **24 · Institutional Data Engineering** (5) — the raw-feed-to-trading-ready
  data pipeline (bar construction: time/tick/volume/dollar bars), data
  cleaning (bad ticks, stale quotes, missing-data tradeoffs, and cleaning
  with whole-sample stats as a lookahead-bias bug), corporate actions &
  futures-roll series continuity, point-in-time data & survivorship bias,
  and data architecture (storage, versioning, lineage). The first category
  focused on data infrastructure/process rather than math theory.
- **25 · Tree-Based & Ensemble Machine Learning** (2) — decision trees &
  Random Forests (bagging, feature importance), gradient boosting (the
  sequential residual-fitting algorithm behind XGBoost/LightGBM/CatBoost),
  with a mandatory honest framing that being the dominant method on tabular
  data says nothing about any specific FX/macro feature set having edge.
- **26 · Collateral, Funding & Rehypothecation** (2) — collateral, margin &
  repo markets (initial/variation margin, haircuts, the repo mechanism
  underneath SOFR), rehypothecation & collateral chains (the Lehman/LBIE
  case, SEC Rule 15c3-3 vs. UK practice, and collateral re-use chains as a
  real-world instance of the contagion-network framework already built).
- **27 · Deep Learning & Modern ML for Trading** (6) — recurrent networks
  (LSTM/GRU, and why plain RNNs forget), attention & Transformers for time
  series, regularized regression (LASSO/Ridge/Elastic Net and the
  diamond-vs-circle constraint geometry behind LASSO's exact zeroing),
  clustering for market structure (k-means & hierarchical clustering,
  cross-linked to this curriculum's own Hierarchical Risk Parity lesson as
  the same technique applied narrowly), anomaly detection (Isolation Forests
  & autoencoders for bad ticks and structural breaks), and NLP for trading
  signals (word embeddings, FinBERT-style sentiment, and the lag/lookahead
  traps in backtesting text-derived features). Every lesson carries the same
  honest "method, not strategy" framing as categories 25-26.

Nothing in this folder is a trading signal. A lesson explaining a technique
well is not evidence the technique works here — per `CLAUDE.md`'s Lego
Principle #5, any idea from this series only earns trust after it's built
and cleared the repo's real out-of-sample bar.

## Structure

```
theory-lab/
  index.html          — the start page (served at /theory-lab/); sign-in lands here
  hub.html            — every lesson, grouped by section, with a section jump bar
  glossary.html       — searchable notation glossary
  practice.html       — daily mixed scenario drill, calibration chart, self-test mastery
  errors.html         — spot-the-error exercises from real corrections
  checklist.html      — pre-trade checklist linked to lessons
  journal.html        — trade journal tagged by lesson (localStorage, CSV/JSON export)
  cheatsheet.html     — printable per-path cheat sheet built from the lessons
  replay.html         — desk only: replay a real day bar by bar (/api/ohlc-range)
  audio/              — recorded two-voice dialogues (education/tools/build_audio.py)
  assets/theory.css   — shared stylesheet (dark theme, MathJax, interactive-
                         chart, real-world-scenario, and skim-path classes)
  lessons/*.html      — 216 full lessons, each with a <slug>-micro.html visual
                        guide (360 files as of 2026-10-17; the breakdown below
                        is the original 122-file layout): 5 Foundation Mathematics + 9
                        primers/foundations + 34 numbered theory lessons +
                        5 Fixed Income Mathematics + 5 Numerical Methods
                        (incl. FFT option pricing) + 4 further Market
                        Microstructure lessons alongside the pre-existing
                        one + 2 The Greeks lessons + 3 Greeks deep-dive
                        lessons not listed on hub.html + the wave-2/wave-3
                        categories: Bayesian Statistics Extensions (4),
                        State Space Models Extensions (4), Information
                        Theory (3), Signal Processing (3), Graph Theory &
                        Networks (3), Reinforcement Learning (4, incl. Deep
                        Q-Networks), Risk Management Deep Dive (5), Advanced
                        Portfolio Construction (4), Quantitative Research
                        Process (2), Stochastic Differential Equations (7,
                        incl. Fokker-Planck and Stochastic PDEs),
                        Institutional Data Engineering (5), Tree-Based &
                        Ensemble Machine Learning (2), Collateral/Funding/
                        Rehypothecation (2), and Deep Learning & Modern ML
                        for Trading (6, incl. LSTM/GRU, Transformers,
                        LASSO/Ridge, clustering, anomaly detection, and NLP
                        sentiment) + every lesson now carries an Explain
                        Like I'm 5 toggle)
```
