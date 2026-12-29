/* Generated from the lessons' own titles and read times — edit the path definitions, not this file.
   Checked by js/lessonPaths.test.mjs. */
window.TL_PATHS = {
 "core": {
  "name": "Core",
  "lessons": [
   "fx-market-basics",
   "primer-stats-normal",
   "primer-probability",
   "primer-correlation-regression",
   "primer-returns-compounding",
   "bayesian-inference",
   "hypothesis-testing-p-values",
   "multiple-testing",
   "research-pipeline-hypothesis-to-backtest",
   "loss-aversion-prospect-theory",
   "process-vs-outcome-decision-journals"
  ]
 },
 "paths": [
  {
   "id": "trader",
   "name": "Trader Foundations",
   "icon": "🎓",
   "ownFirst": true,
   "who": "For anyone who has never placed a trade, or who started without the basics: what a price means, what a trade costs, how much to risk, and what moves markets.",
   "stages": [
    {
     "name": "How the market works",
     "lessons": [
      "fx-market-basics",
      "leverage-margin-order-types"
     ]
    },
    {
     "name": "Staying in the game",
     "lessons": [
      "stops-volatility-targeting",
      "drawdowns-risk-of-ruin",
      "trade-management-exits"
     ]
    },
    {
     "name": "What moves prices",
     "lessons": [
      "risk-on-risk-off-dollar-smile",
      "central-bank-policy",
      "inflation-cpi-pce-data-releases"
     ]
    },
    {
     "name": "Two classic styles",
     "lessons": [
      "trend-following-momentum",
      "carry-trade"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "loss-aversion-prospect-theory",
      "disposition-effect",
      "process-vs-outcome-decision-journals"
     ]
    }
   ],
   "deliverable": {
    "title": "Your first trade plan, on paper",
    "what": "One page for one trade you will not place: what you would trade, what it costs, how much you would risk, where you are wrong, and what you will write down afterwards. No money needed.",
    "steps": [
     {
      "text": "Pick one currency pair and work out what a pip is worth and what the spread costs at the size you have in mind",
      "lesson": "fx-market-basics"
     },
     {
      "text": "Work out the margin it ties up, and how far price must move against you before you are closed out",
      "lesson": "leverage-margin-order-types"
     },
     {
      "text": "Set the stop from how much the market normally moves, then work the position size back from the most you accept losing",
      "lesson": "stops-volatility-targeting"
     },
     {
      "text": "Write down what kind of day it is, and which scheduled release could hit the trade",
      "lesson": "inflation-cpi-pce-data-releases"
     },
     {
      "text": "Say why you expect the move, whether it is a trend, a carry or a view, and what would show you are wrong",
      "lesson": "trend-following-momentum"
     },
     {
      "text": "Follow it for a week, then judge the decision separately from the result",
      "lesson": "process-vs-outcome-decision-journals"
     }
    ]
   }
  },
  {
   "id": "handson",
   "name": "Hands-On Analyst",
   "icon": "🧪",
   "who": "For anyone who learns by doing. You open real price files, measure them, test an idea on them, and find out how easily a wrong answer can look right. Python or a spreadsheet, your choice.",
   "stages": [
    {
     "name": "Your first analysis",
     "lessons": [
      "python-first-analysis",
      "data-cleaning-outliers-missing-data"
     ]
    },
    {
     "name": "Is it luck?",
     "lessons": [
      "hypothesis-testing-p-values",
      "bootstrapping-monte-carlo"
     ]
    },
    {
     "name": "Not fooling yourself",
     "lessons": [
      "feature-engineering-leakage-reproducibility",
      "walk-forward-purged-cv"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "process-vs-outcome-decision-journals"
     ]
    }
   ],
   "deliverable": {
    "title": "The lab: ten exercises on real prices",
    "what": "Ten exercises on four public data files, from counting missing days to a trading rule tested after costs. You work in Python or a spreadsheet, and the page checks each answer.",
    "steps": [
     {
      "text": "Load a real file, count the gaps and measure how much the price moves",
      "lesson": "python-first-analysis"
     },
     {
      "text": "Join two files by date, and see what a wrong join does to the answer",
      "lesson": "data-cleaning-outliers-missing-data"
     },
     {
      "text": "Test a rule against doing nothing, and against chance",
      "lesson": "hypothesis-testing-p-values"
     },
     {
      "text": "Check that no line of your work uses tomorrow's price",
      "lesson": "feature-engineering-leakage-reproducibility"
     },
     {
      "text": "Take off the costs, then write down what you found, even if it is nothing",
      "lesson": "process-vs-outcome-decision-journals"
     }
    ]
   }
  },
  {
   "id": "futures",
   "name": "Futures & Commodities",
   "icon": "🛢️",
   "who": "For anyone who wants to trade or follow futures: what one contract commits you to, why every month has its own price, and what moves gold and oil.",
   "stages": [
    {
     "name": "How futures work",
     "lessons": [
      "leverage-margin-order-types",
      "futures-contracts-ticks-margin",
      "futures-curve-roll"
     ]
    },
    {
     "name": "Gold and oil",
     "lessons": [
      "real-yields-term-premium",
      "gold-what-drives-it",
      "oil-energy-markets"
     ]
    },
    {
     "name": "Who is in the trade",
     "lessons": [
      "positioning-cot-report",
      "balance-of-payments-terms-of-trade"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "drawdowns-risk-of-ruin"
     ]
    }
   ],
   "deliverable": {
    "title": "One futures trade, costed to the tick",
    "what": "One page for one futures trade you will not place: the contract, the money it ties up, the month you would hold, what drives the price and who already owns it.",
    "steps": [
     {
      "text": "Pick one contract. Work out its full value, what one tick is worth, and whether a smaller version exists",
      "lesson": "futures-contracts-ticks-margin"
     },
     {
      "text": "Say how much cash it needs, and how far the price can move before a margin call",
      "lesson": "leverage-margin-order-types"
     },
     {
      "text": "Look up the prices of the next few months. Say whether holding on costs you or pays you",
      "lesson": "futures-curve-roll"
     },
     {
      "text": "Name the two or three things that move this market, and which of them is moving now",
      "lesson": "gold-what-drives-it"
     },
     {
      "text": "Check who already holds the position, and how crowded it is",
      "lesson": "positioning-cot-report"
     },
     {
      "text": "Decide the loss that would make you stop",
      "lesson": "drawdowns-risk-of-ruin"
     }
    ]
   }
  },
  {
   "id": "releases",
   "name": "Data & Releases",
   "icon": "📅",
   "who": "For anyone who has watched a market jump at 13:30 and wondered why: what the big reports count, how wrong the first number can be, and what was already in the price.",
   "stages": [
    {
     "name": "The big three",
     "lessons": [
      "inflation-cpi-pce-data-releases",
      "jobs-report-payrolls",
      "growth-gdp-pmi"
     ]
    },
    {
     "name": "What was expected",
     "lessons": [
      "central-bank-policy",
      "fed-funds-futures-rate-expectations"
     ]
    },
    {
     "name": "On the day",
     "lessons": [
      "event-trading-playbook",
      "intraday-patterns-volume"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "overconfidence-overtrading"
     ]
    }
   ],
   "deliverable": {
    "title": "A one-page release plan",
    "what": "For one report in the next month: what it counts, what is expected, how big a miss could be chance alone, and what you would do before, during and after.",
    "steps": [
     {
      "text": "Pick one report. Write down what it counts, what it leaves out, and when it is published",
      "lesson": "inflation-cpi-pce-data-releases"
     },
     {
      "text": "Write down the forecast, the last figure, and how much the number is usually revised",
      "lesson": "growth-gdp-pmi"
     },
     {
      "text": "Work out how big a miss would have to be before it is more than noise",
      "lesson": "jobs-report-payrolls"
     },
     {
      "text": "Read what rate futures expect now, so you can see afterwards what changed",
      "lesson": "fed-funds-futures-rate-expectations"
     },
     {
      "text": "Write what you will do before, during and after, including doing nothing",
      "lesson": "event-trading-playbook"
     },
     {
      "text": "Afterwards, write down what happened, and judge the plan separately from the result",
      "lesson": "overconfidence-overtrading"
     }
    ]
   }
  },
  {
   "id": "markets",
   "name": "Shares, Credit & the Trading Day",
   "icon": "🏛️",
   "who": "For anyone who follows the S&P 500 or the Nasdaq: what an index really measures, what lenders and option traders are saying, and how a trading day is shaped.",
   "stages": [
    {
     "name": "What you are looking at",
     "lessons": [
      "equity-indices-basics",
      "credit-spreads-cds"
     ]
    },
    {
     "name": "How nervous is everyone?",
     "lessons": [
      "vix-uncertainty-not-fear",
      "risk-on-risk-off-dollar-smile",
      "investor-mood-forced-selling"
     ]
    },
    {
     "name": "Inside the day",
     "lessons": [
      "intraday-patterns-volume",
      "limit-order-books",
      "dark-pools-off-exchange-trading"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "herding-narratives-bubbles"
     ]
    }
   ],
   "deliverable": {
    "title": "A market health check",
    "what": "One page on one share index: what is carrying it, whether lenders agree, how nervous the options market is, and what a normal day looks like.",
    "steps": [
     {
      "text": "Pick one index. Find its ten biggest members and how much of it they make up",
      "lesson": "equity-indices-basics"
     },
     {
      "text": "Compare it with its equal-weighted version, and say whether most shares agree with the headline",
      "lesson": "equity-indices-basics"
     },
     {
      "text": "Look up the extra yield on risky company bonds, and say whether lenders look worried",
      "lesson": "credit-spreads-cds"
     },
     {
      "text": "Read how much movement the options market expects over the next month",
      "lesson": "vix-uncertainty-not-fear"
     },
     {
      "text": "Sketch the normal shape of its day, and mark the hours when your stop would be too tight",
      "lesson": "intraday-patterns-volume"
     },
     {
      "text": "Write down the popular story about this market, and one fact that does not fit it",
      "lesson": "herding-narratives-bubbles"
     }
    ]
   }
  },
  {
   "id": "volatility",
   "name": "Volatility & Options",
   "icon": "🌋",
   "who": "For anyone who wants to read the options market: what vol is pricing, who is hedging what, and what that does to the range.",
   "stages": [
    {
     "name": "The four positions",
     "lessons": [
      "options-four-positions",
      "options-contract-mechanics",
      "payoff-shape-vs-greek-signs",
      "covered-call-equals-short-put",
      "black-scholes"
     ]
    },
    {
     "name": "The Greeks and dealer flows",
     "lessons": [
      "theta-decay",
      "vega-volatility-surface",
      "implied-vol-smile-skew",
      "fx-options-quoting-rr-bf",
      "second-order-greeks",
      "delta-hedging-gamma-scalping",
      "gamma-exposure-dealer-hedging",
      "open-interest-walls-max-pain"
     ]
    },
    {
     "name": "Measuring and modelling volatility",
     "lessons": [
      "vix-uncertainty-not-fear",
      "variance-risk-premium",
      "garch-volatility",
      "merton-jump-diffusion",
      "heston-model",
      "sabr-model"
     ]
    },
    {
     "name": "The tails",
     "lessons": [
      "extreme-value-theory",
      "tail-risk-hedging-convexity",
      "cornish-fisher-expansion"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "overconfidence-overtrading",
      "drawdowns-risk-of-ruin"
     ]
    }
   ],
   "deliverable": {
    "title": "A weekly volatility read",
    "what": "For one index, a one-page read of what the options market is pricing for the coming week: a range, never a direction, with every claim marked tested or untested.",
    "steps": [
     {
      "text": "Turn the VIX into an expected one-week move, in points, with its ±1σ band",
      "lesson": "vix-uncertainty-not-fear"
     },
     {
      "text": "State the term structure (contango or inverted) and what an inversion has been followed by here",
      "lesson": "vix-uncertainty-not-fear"
     },
     {
      "text": "Compare implied with recent realised volatility and say which way the gap has tended to close",
      "lesson": "garch-volatility"
     },
     {
      "text": "Give the dealer gamma sign and what it does and does not tell you (range, Nasdaq only, never direction)",
      "lesson": "gamma-exposure-dealer-hedging"
     },
     {
      "text": "Mark where the skew and the tails say a normal-distribution band is too narrow",
      "lesson": "vega-volatility-surface"
     },
     {
      "text": "Write the range expectation, and next to each sentence say whether the claim behind it has been tested, and what was found",
      "lesson": "four-markets-four-questions"
     }
    ]
   }
  },
  {
   "id": "options-practice",
   "name": "Options in Practice",
   "icon": "🎯",
   "who": "For anyone who is about to trade options, or already does: what you are actually buying, the five ways people use them, how to pick the contract, why selling premium pays until it doesn't, and how to size and hedge.",
   "deliverable": {
    "title": "A trade ticket for one options position",
    "what": "For one real or imagined position, a one-page ticket that a sceptical colleague could check: the view, the structure, the contract, the worst case and the size, with every number computed rather than guessed.",
    "steps": [
     {
      "text": "State what you are betting on (direction, size of move, volatility, or protection) and which of the five styles that is",
      "lesson": "options-trading-styles"
     },
     {
      "text": "Choose the structure and write its maximum loss, maximum gain and break-evens",
      "lesson": "options-spreads-and-structures"
     },
     {
      "text": "Pick the expiry and strike by comparing the break-even with the market's expected move, and note what you pay in time value and spread",
      "lesson": "options-trade-selection"
     },
     {
      "text": "Say whether you are paid for the risk: implied against your own estimate of realised volatility",
      "lesson": "variance-risk-premium"
     },
     {
      "text": "Write the worst case in a stress grid (price and volatility) and size the position so that loss is a number you can survive",
      "lesson": "short-premium-risk-and-sizing"
     },
     {
      "text": "Say what, if anything, the position is hedging and what that hedge costs",
      "lesson": "hedging-with-options"
     }
    ]
   },
   "stages": [
    {
     "name": "What you are trading",
     "lessons": [
      "options-four-positions",
      "options-contract-mechanics",
      "payoff-shape-vs-greek-signs",
      "covered-call-equals-short-put"
     ]
    },
    {
     "name": "Ways to trade them",
     "lessons": [
      "options-trading-styles",
      "options-spreads-and-structures",
      "options-trade-selection"
     ]
    },
    {
     "name": "Where the money is made and lost",
     "lessons": [
      "theta-decay",
      "vega-volatility-surface",
      "implied-vol-smile-skew",
      "variance-risk-premium",
      "delta-hedging-gamma-scalping"
     ]
    },
    {
     "name": "Staying alive",
     "lessons": [
      "short-premium-risk-and-sizing",
      "hedging-with-options",
      "tail-risk-hedging-convexity",
      "trade-management-exits"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "loss-aversion-prospect-theory",
      "process-vs-outcome-decision-journals"
     ]
    }
   ]
  },
  {
   "id": "macro",
   "name": "Macro & FX",
   "icon": "🌍",
   "who": "For anyone who wants to read the macro board: what each market is answering, how a shock travels, and what the plumbing is doing underneath.",
   "stages": [
    {
     "name": "How markets talk to each other",
     "lessons": [
      "four-markets-four-questions",
      "domino-chain-cross-asset",
      "investor-mood-forced-selling",
      "vix-uncertainty-not-fear",
      "yield-curve-growth-expectations"
     ]
    },
    {
     "name": "Rates and bonds",
     "lessons": [
      "time-value-of-money",
      "bond-pricing-ytm",
      "duration-convexity",
      "yield-curve-construction",
      "nelson-siegel-svensson",
      "real-yields-term-premium",
      "swap-curves-ois",
      "short-rate-models-vasicek-cir-hull-white"
     ]
    },
    {
     "name": "Central banks and plumbing",
     "lessons": [
      "central-bank-policy",
      "inflation-cpi-pce-data-releases",
      "event-trading-playbook",
      "taylor-rule",
      "fed-corridor-iorb-srf-discount-window",
      "qe-qt-balance-sheet",
      "collateral-margin-repo-markets",
      "rehypothecation-collateral-chains",
      "shadow-banking-repo-chain"
     ]
    },
    {
     "name": "Currencies",
     "lessons": [
      "interest-rate-parity",
      "fx-options-quoting-rr-bf",
      "fx-fixings-wm-reuters",
      "purchasing-power-parity",
      "balance-of-payments-terms-of-trade",
      "carry-trade",
      "fx-intervention",
      "positioning-cot-report",
      "cross-currency-basis",
      "cointegration"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "herding-narratives-bubbles",
      "overconfidence-overtrading"
     ]
    }
   ],
   "deliverable": {
    "title": "A morning macro read",
    "what": "A short note on today's board that asks each market its own question, traces the one chain that is moving, and labels which claims this desk has tested and which failed.",
    "steps": [
     {
      "text": "Ask each market its own question: equities, Treasuries, the VIX, the dollar",
      "lesson": "four-markets-four-questions"
     },
     {
      "text": "Split the 10-year move into its real-yield and breakeven legs",
      "lesson": "yield-curve-growth-expectations"
     },
     {
      "text": "Trace the one domino chain that is moving today, link by link",
      "lesson": "domino-chain-cross-asset"
     },
     {
      "text": "Check the plumbing: where SOFR sits in the corridor and whether it is just the calendar",
      "lesson": "fed-corridor-iorb-srf-discount-window"
     },
     {
      "text": "State the policy path the curve is pricing and how far it sits from a Taylor-rule estimate",
      "lesson": "taylor-rule"
     },
     {
      "text": "Give the rate differential behind each major FX move, and say what has NOT predicted direction here",
      "lesson": "interest-rate-parity"
     }
    ]
   }
  },
  {
   "id": "plumbing",
   "name": "Macro Plumbing & Reading Research",
   "icon": "🔧",
   "who": "For anyone who reads funding, debt and gold research and wants to check it: how overnight money and the Fed's balance sheet work, what the curve prices, and the statistics that separate a finding from a trend, a small sample or the calendar.",
   "stages": [
    {
     "name": "The plumbing",
     "lessons": [
      "collateral-margin-repo-markets",
      "fed-corridor-iorb-srf-discount-window",
      "qe-qt-balance-sheet",
      "shadow-banking-repo-chain"
     ]
    },
    {
     "name": "Rates and the curve",
     "lessons": [
      "yield-curve-construction",
      "yield-curve-growth-expectations"
     ]
    },
    {
     "name": "Checking the numbers",
     "lessons": [
      "primer-correlation-regression",
      "stationarity-acf-pacf",
      "regression-diagnostics"
     ]
    },
    {
     "name": "Putting it together",
     "lessons": [
      "reading-macro-research"
     ]
    }
   ],
   "deliverable": {
    "title": "A checked research note",
    "what": "Take one macro research page (funding, debt, gold or the dollar) and write a one-page check of it: which numbers are evidence, which are a trend, a small sample, the calendar or a model's leftovers, and one dated prediction that would settle it.",
    "steps": [
     {
      "text": "Place every funding claim on the corridor: which wall the rate is leaning on, and what day of the month it is",
      "lesson": "fed-corridor-iorb-srf-discount-window"
     },
     {
      "text": "Say whether reserves are growing or shrinking, and why, from the Fed's balance sheet",
      "lesson": "qe-qt-balance-sheet"
     },
     {
      "text": "Name what the curve is pricing at the horizon the page talks about",
      "lesson": "yield-curve-growth-expectations"
     },
     {
      "text": "Re-run the page's headline correlation on changes and against a time trend",
      "lesson": "stationarity-acf-pacf"
     },
     {
      "text": "Count the independent points and look at what the model's residual holds",
      "lesson": "regression-diagnostics"
     },
     {
      "text": "Write the verdict: what holds, what is the calendar, what is too thin, and one dated prediction",
      "lesson": "reading-macro-research"
     }
    ]
   }
  },
  {
   "id": "systems",
   "name": "System Building",
   "icon": "🛠️",
   "who": "For anyone building a trading system: clean data, a signal worth testing, a test that cannot fool you, and execution and sizing that survive real costs and real drawdowns.",
   "stages": [
    {
     "name": "Data you can trust",
     "lessons": [
      "data-pipeline-raw-to-trading-ready",
      "data-cleaning-outliers-missing-data",
      "corporate-actions-series-continuity",
      "point-in-time-data-survivorship-bias",
      "data-architecture-storage-versioning"
     ]
    },
    {
     "name": "Signals and models",
     "lessons": [
      "stationarity-acf-pacf",
      "ou-mean-reversion",
      "hurst-variance-ratio",
      "cointegration",
      "hidden-markov-models",
      "kalman-filter",
      "regularized-regression-lasso-ridge",
      "gradient-boosting",
      "regression-diagnostics",
      "model-selection-aic-bic",
      "arima-var",
      "trend-cycle-filters",
      "change-point-detection"
     ]
    },
    {
     "name": "Testing without fooling yourself",
     "lessons": [
      "feature-engineering-leakage-reproducibility",
      "walk-forward-purged-cv",
      "bootstrapping-monte-carlo",
      "sharpe-family-deflated",
      "emh"
     ]
    },
    {
     "name": "Execution and sizing",
     "lessons": [
      "market-microstructure",
      "execution-algorithms",
      "fx-fixings-wm-reuters",
      "market-impact-almgren-chriss",
      "kelly-criterion",
      "trade-management-exits",
      "coherent-risk-measures",
      "limit-order-books",
      "vpin-order-flow-toxicity",
      "dark-pools-off-exchange-trading"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "drawdowns-risk-of-ruin",
      "disposition-effect",
      "overconfidence-overtrading"
     ]
    }
   ],
   "deliverable": {
    "title": "One honestly tested strategy",
    "what": "A single strategy idea taken from written hypothesis to verdict, documented so that someone else could reproduce it and would believe the result, including if the result is null.",
    "steps": [
     {
      "text": "Write the hypothesis, the base rate and the pass bar down before touching the data",
      "lesson": "research-pipeline-hypothesis-to-backtest"
     },
     {
      "text": "Build the dataset point-in-time, with survivors and dead instruments both included",
      "lesson": "point-in-time-data-survivorship-bias"
     },
     {
      "text": "Check every feature for leakage and record exactly how the data was produced",
      "lesson": "feature-engineering-leakage-reproducibility"
     },
     {
      "text": "Run a purged walk-forward test and count how many variants you tried",
      "lesson": "walk-forward-purged-cv"
     },
     {
      "text": "Report the deflated Sharpe ratio, not the raw one",
      "lesson": "sharpe-family-deflated"
     },
     {
      "text": "Subtract realistic costs and check the edge clears the spread",
      "lesson": "execution-algorithms"
     },
     {
      "text": "Size it, and simulate the drawdowns and losing streaks you must be willing to sit through",
      "lesson": "drawdowns-risk-of-ruin"
     },
     {
      "text": "Log the decision in a journal before you know how it turns out",
      "lesson": "process-vs-outcome-decision-journals"
     }
    ]
   }
  },
  {
   "id": "risk",
   "name": "Risk & Portfolio",
   "icon": "🧭",
   "who": "For anyone responsible for a book: how to combine positions, measure what can go wrong, and notice when the correlations you relied on are changing.",
   "stages": [
    {
     "name": "Building a portfolio",
     "lessons": [
      "markowitz-black-litterman",
      "risk-parity-erc",
      "hierarchical-risk-parity",
      "factor-based-portfolio-construction",
      "active-portfolio-management",
      "alpha-beta-separation",
      "merton-portfolio-problem"
     ]
    },
    {
     "name": "Measuring what can go wrong",
     "lessons": [
      "coherent-risk-measures",
      "cornish-fisher-expansion",
      "quantile-regression",
      "extreme-value-theory",
      "stress-testing-scenario-analysis"
     ]
    },
    {
     "name": "When correlations change",
     "lessons": [
      "pca-factors",
      "correlation-networks-mst",
      "copulas",
      "systemic-risk-networks",
      "random-matrix-theory",
      "graph-theory-centrality"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "drawdowns-risk-of-ruin",
      "herding-narratives-bubbles"
     ]
    }
   ],
   "deliverable": {
    "title": "A one-page risk report",
    "what": "A risk report for a small multi-asset portfolio that a manager could act on: what it holds in risk terms, how bad a bad month gets, and what would break the assumptions.",
    "steps": [
     {
      "text": "Allocate by risk contribution, not capital, and show the two side by side",
      "lesson": "risk-parity-erc"
     },
     {
      "text": "Report expected shortfall as well as VaR, with a fat-tail adjustment",
      "lesson": "coherent-risk-measures"
     },
     {
      "text": "Run one historical and one hypothetical stress scenario",
      "lesson": "stress-testing-scenario-analysis"
     },
     {
      "text": "Show how many independent bets the portfolio really holds, and what that falls to in a crisis",
      "lesson": "pca-factors"
     },
     {
      "text": "Name the one assumption whose failure would hurt most, and how you would see it coming",
      "lesson": "copulas"
     }
    ]
   }
  },
  {
   "id": "foundations",
   "name": "Maths from Scratch",
   "icon": "🧮",
   "who": "For anyone whose maths is rusty, or who wants the tools under every other lesson: from algebra to the solvers that fit models.",
   "stages": [
    {
     "name": "Back to basics",
     "lessons": [
      "foundation-algebra-functions",
      "foundation-trig-logs-exponentials",
      "foundation-complex-numbers"
     ]
    },
    {
     "name": "Calculus that finance uses",
     "lessons": [
      "foundation-multivariable-calculus",
      "calculus-for-finance",
      "limits-integrals-annuity-factors"
     ]
    },
    {
     "name": "Matrices and optimisation",
     "lessons": [
      "linear-algebra-matrices",
      "foundation-optimization-basics",
      "convex-optimization",
      "linear-quadratic-programming"
     ]
    },
    {
     "name": "Making a computer do it",
     "lessons": [
      "newton-raphson-gradient-descent",
      "numerical-integration"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "process-vs-outcome-decision-journals"
     ]
    }
   ],
   "deliverable": {
    "title": "A bond and a portfolio, worked by hand",
    "what": "One page where you price a bond, solve for its yield and build a two-asset minimum-variance portfolio, showing every step, then check each answer with a calculator.",
    "steps": [
     {
      "text": "Turn a 5% annual return into a log return and back, and say why the two differ",
      "lesson": "foundation-trig-logs-exponentials"
     },
     {
      "text": "Price a 5-year, 4% coupon bond at a 5% yield with the annuity factor, not by summing every coupon",
      "lesson": "limits-integrals-annuity-factors"
     },
     {
      "text": "Work out how much the price moves for a 1-point change in yield, using the derivative",
      "lesson": "calculus-for-finance"
     },
     {
      "text": "Given only the price, solve for the yield with three Newton-Raphson steps and show each one",
      "lesson": "newton-raphson-gradient-descent"
     },
     {
      "text": "Write two assets' covariance as a matrix and find the minimum-variance weights",
      "lesson": "linear-algebra-matrices"
     },
     {
      "text": "Add a no-short-selling rule and say whether the answer changes, and why",
      "lesson": "linear-quadratic-programming"
     }
    ]
   }
  },
  {
   "id": "stochastic",
   "name": "Stochastic Calculus & Pricing",
   "icon": "📐",
   "who": "For the deep end: the continuous-time maths under option pricing and rate models, and how to simulate it when no formula exists.",
   "stages": [
    {
     "name": "Calculus for random paths",
     "lessons": [
      "ito-lemma",
      "sde-existence-uniqueness",
      "girsanov-risk-neutral"
     ]
    },
    {
     "name": "Simulating and solving",
     "lessons": [
      "sde-numerical-schemes",
      "multivariate-correlated-sdes",
      "fokker-planck-equation",
      "fft-option-pricing-carr-madan"
     ]
    },
    {
     "name": "Beyond Brownian motion",
     "lessons": [
      "fractional-brownian-motion",
      "short-rate-models-vasicek-cir-hull-white",
      "stochastic-pdes",
      "neural-sdes-spdes"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "overconfidence-overtrading"
     ]
    }
   ],
   "deliverable": {
    "title": "One option, priced three ways",
    "what": "A European call priced by simulation, by Fourier transform and by the Black-Scholes formula, with the three answers compared and every gap explained.",
    "steps": [
     {
      "text": "Apply Ito's lemma to geometric Brownian motion and write down the distribution of the log price",
      "lesson": "ito-lemma"
     },
     {
      "text": "Switch to the risk-neutral measure and say exactly what changes in the drift, and what does not",
      "lesson": "girsanov-risk-neutral"
     },
     {
      "text": "Simulate 10,000 paths with Euler-Maruyama and price the call by Monte Carlo, with a standard error",
      "lesson": "sde-numerical-schemes"
     },
     {
      "text": "Price the same call with the Carr-Madan FFT and compare",
      "lesson": "fft-option-pricing-carr-madan"
     },
     {
      "text": "Check both against the Black-Scholes formula and explain any gap bigger than the Monte Carlo error",
      "lesson": "black-scholes"
     },
     {
      "text": "Plot the simulated terminal prices against the density the Fokker-Planck equation predicts",
      "lesson": "fokker-planck-equation"
     }
    ]
   }
  },
  {
   "id": "quantml",
   "name": "Quant Methods & Machine Learning",
   "icon": "🤖",
   "who": "For anyone who wants the modern toolkit: Bayesian models, filters, signal processing and machine learning, and the discipline to tell when they beat something simple.",
   "stages": [
    {
     "name": "Bayesian models",
     "lessons": [
      "bayesian-conjugate-priors",
      "mcmc-metropolis-gibbs",
      "hierarchical-bayesian-models",
      "hamiltonian-monte-carlo-nuts"
     ]
    },
    {
     "name": "Hidden states and filters",
     "lessons": [
      "kalman-smoother-ekf-ukf",
      "particle-filter",
      "regime-switching-state-space",
      "change-point-detection"
     ]
    },
    {
     "name": "Information and signals",
     "lessons": [
      "entropy-kl-mutual-information",
      "transfer-entropy-causality",
      "mdl-information-criteria",
      "fourier-analysis-frequency-domain",
      "wavelets-time-frequency",
      "graph-theory-centrality"
     ]
    },
    {
     "name": "Machine learning",
     "lessons": [
      "decision-trees-random-forests",
      "clustering-market-structure",
      "anomaly-detection-isolation-autoencoders",
      "recurrent-networks-lstm-gru",
      "attention-transformers-time-series",
      "nlp-trading-signals-sentiment"
     ]
    },
    {
     "name": "Learning to act",
     "lessons": [
      "mdp-bellman-equation",
      "q-learning-temporal-difference",
      "policy-gradients-actor-critic",
      "deep-q-networks"
     ]
    },
    {
     "name": "The human side",
     "lessons": [
      "overconfidence-overtrading",
      "drawdowns-risk-of-ruin"
     ]
    }
   ],
   "deliverable": {
    "title": "One model against a simple baseline",
    "what": "A single machine-learning model tested honestly against a plain linear baseline on the same data, with the result reported even if the simple model wins.",
    "steps": [
     {
      "text": "Write the hypothesis and the pass bar before fitting anything",
      "lesson": "research-pipeline-hypothesis-to-backtest"
     },
     {
      "text": "Fit the plain baseline and check its residuals",
      "lesson": "regression-diagnostics"
     },
     {
      "text": "Fit a random forest on the same features",
      "lesson": "decision-trees-random-forests"
     },
     {
      "text": "Compare both with purged walk-forward splits, never a random shuffle",
      "lesson": "walk-forward-purged-cv"
     },
     {
      "text": "Score both on information criteria, so extra complexity has to pay for itself",
      "lesson": "model-selection-aic-bic"
     },
     {
      "text": "Count every model and setting you tried, and correct for it",
      "lesson": "multiple-testing"
     }
    ]
   }
  }
 ],
 "lessons": {
  "dark-pools-off-exchange-trading": {
   "t": "Dark Pools & Off-Exchange Trading",
   "min": 23,
   "micro": true
  },
  "primer-stats-normal": {
   "t": "Descriptive Statistics & the Normal Distribution",
   "min": 20,
   "micro": true
  },
  "primer-probability": {
   "t": "Probability & Random Variables",
   "min": 18,
   "micro": true
  },
  "primer-correlation-regression": {
   "t": "Correlation & Linear Regression",
   "min": 19,
   "micro": true
  },
  "primer-returns-compounding": {
   "t": "Returns, Log-Returns & Compounding",
   "min": 18,
   "micro": true
  },
  "bayesian-inference": {
   "t": "Bayesian Inference & Updating",
   "min": 17,
   "micro": true
  },
  "multiple-testing": {
   "t": "Multiple Testing & the Look-Elsewhere Effect",
   "min": 19,
   "micro": true
  },
  "research-pipeline-hypothesis-to-backtest": {
   "t": "The Research Pipeline: Hypothesis to Honest Backtest",
   "min": 20,
   "micro": true
  },
  "loss-aversion-prospect-theory": {
   "t": "Why a Loss Hurts Twice as Much",
   "min": 21,
   "micro": true
  },
  "process-vs-outcome-decision-journals": {
   "t": "Judge the Decision, Not the Result",
   "min": 23,
   "micro": true
  },
  "options-four-positions": {
   "t": "The Four Option Positions",
   "min": 22,
   "micro": true
  },
  "payoff-shape-vs-greek-signs": {
   "t": "Same Greeks, Different Risk",
   "min": 19,
   "micro": true
  },
  "covered-call-equals-short-put": {
   "t": "The Covered Call Is a Short Put",
   "min": 20,
   "micro": true
  },
  "black-scholes": {
   "t": "Black-Scholes-Merton Option Pricing",
   "min": 26,
   "micro": true
  },
  "theta-decay": {
   "t": "Theta Decay",
   "min": 21,
   "micro": true
  },
  "vega-volatility-surface": {
   "t": "Vega & the Volatility Surface",
   "min": 22,
   "micro": true
  },
  "second-order-greeks": {
   "t": "Second-Order Greeks: Vanna, Charm, Vomma & More",
   "min": 21,
   "micro": true
  },
  "gamma-exposure-dealer-hedging": {
   "t": "Gamma Exposure & Dealer Hedging Flows",
   "min": 22,
   "micro": true
  },
  "open-interest-walls-max-pain": {
   "t": "Open Interest Walls, Max Pain & Squeeze Trading",
   "min": 21,
   "micro": true
  },
  "vix-uncertainty-not-fear": {
   "t": "The VIX Is an Uncertainty Index, Not a Fear Gauge",
   "min": 18,
   "micro": true
  },
  "garch-volatility": {
   "t": "GARCH & Volatility Clustering",
   "min": 21,
   "micro": true
  },
  "merton-jump-diffusion": {
   "t": "The Merton Jump-Diffusion Model",
   "min": 21,
   "micro": true
  },
  "heston-model": {
   "t": "The Heston Model",
   "min": 19,
   "micro": true
  },
  "sabr-model": {
   "t": "The SABR Model",
   "min": 20,
   "micro": true
  },
  "extreme-value-theory": {
   "t": "Extreme Value Theory & Tail Risk",
   "min": 23,
   "micro": true
  },
  "tail-risk-hedging-convexity": {
   "t": "Tail Risk Hedging & Portfolio Convexity",
   "min": 18,
   "micro": true
  },
  "cornish-fisher-expansion": {
   "t": "Cornish-Fisher Expansion",
   "min": 17,
   "micro": true
  },
  "overconfidence-overtrading": {
   "t": "Overconfidence and the Cost of Trading Too Much",
   "min": 21,
   "micro": true
  },
  "drawdowns-risk-of-ruin": {
   "t": "Drawdowns, Risk of Ruin, and Why Good Systems Get Abandoned",
   "min": 25,
   "micro": true
  },
  "four-markets-four-questions": {
   "t": "Four Markets, Four Questions",
   "min": 21,
   "micro": true
  },
  "domino-chain-cross-asset": {
   "t": "The Domino Effect: One Shock Through the Whole Board",
   "min": 22,
   "micro": true
  },
  "investor-mood-forced-selling": {
   "t": "Mood, the Quote and Forced Selling",
   "min": 22,
   "micro": true
  },
  "yield-curve-growth-expectations": {
   "t": "What the Yield Curve Says About Growth",
   "min": 18,
   "micro": true
  },
  "time-value-of-money": {
   "t": "Time Value of Money",
   "min": 18,
   "micro": true
  },
  "bond-pricing-ytm": {
   "t": "Bond Pricing & Yield to Maturity",
   "min": 23,
   "micro": true
  },
  "duration-convexity": {
   "t": "Duration & Convexity",
   "min": 21,
   "micro": true
  },
  "yield-curve-construction": {
   "t": "Bootstrapping the Yield Curve",
   "min": 20,
   "micro": true
  },
  "nelson-siegel-svensson": {
   "t": "Curve Fitting: Nelson-Siegel & Svensson",
   "min": 22,
   "micro": true
  },
  "swap-curves-ois": {
   "t": "Swap Curves & OIS Discounting",
   "min": 22,
   "micro": true
  },
  "central-bank-policy": {
   "t": "Central Bank Policy",
   "min": 24,
   "micro": true
  },
  "taylor-rule": {
   "t": "The Taylor Rule",
   "min": 22,
   "micro": true
  },
  "fed-corridor-iorb-srf-discount-window": {
   "t": "The Fed's Corridor: IORB, the SRF and the Discount Window",
   "min": 25,
   "micro": true
  },
  "qe-qt-balance-sheet": {
   "t": "QE and QT: What the Fed's Balance Sheet Actually Does",
   "min": 24,
   "micro": true
  },
  "collateral-margin-repo-markets": {
   "t": "Collateral, Margin & Repo Markets",
   "min": 21,
   "micro": true
  },
  "rehypothecation-collateral-chains": {
   "t": "Rehypothecation & Collateral Chains",
   "min": 19,
   "micro": true
  },
  "shadow-banking-repo-chain": {
   "t": "Shadow Banking & the Repo Chain: Where the Leverage Sits",
   "min": 22,
   "micro": true
  },
  "interest-rate-parity": {
   "t": "Interest Rate Parity — Covered vs. Uncovered",
   "min": 22,
   "micro": true
  },
  "purchasing-power-parity": {
   "t": "Purchasing Power Parity",
   "min": 20,
   "micro": true
  },
  "cointegration": {
   "t": "Cointegration & Statistical Arbitrage",
   "min": 25,
   "micro": true
  },
  "herding-narratives-bubbles": {
   "t": "Herding, Narratives and Bubbles",
   "min": 22,
   "micro": true
  },
  "data-pipeline-raw-to-trading-ready": {
   "t": "The Data Pipeline: Raw Feeds to Trading-Ready Data",
   "min": 18,
   "micro": true
  },
  "data-cleaning-outliers-missing-data": {
   "t": "Data Cleaning: Outliers, Bad Ticks & Missing Data",
   "min": 18,
   "micro": true
  },
  "corporate-actions-series-continuity": {
   "t": "Corporate Actions & Series Continuity",
   "min": 17,
   "micro": true
  },
  "point-in-time-data-survivorship-bias": {
   "t": "Point-in-Time Data & Survivorship Bias",
   "min": 16,
   "micro": true
  },
  "data-architecture-storage-versioning": {
   "t": "Data Architecture for Systematic Trading: Storage, Versioning & Reproducibility",
   "min": 18,
   "micro": true
  },
  "stationarity-acf-pacf": {
   "t": "Stationarity, ACF & PACF",
   "min": 17,
   "micro": true
  },
  "ou-mean-reversion": {
   "t": "The Ornstein-Uhlenbeck Process & Mean Reversion",
   "min": 20,
   "micro": true
  },
  "hurst-variance-ratio": {
   "t": "The Hurst Exponent & Variance Ratio Test",
   "min": 20,
   "micro": true
  },
  "hidden-markov-models": {
   "t": "Hidden Markov Models & Regime Detection",
   "min": 21,
   "micro": true
  },
  "kalman-filter": {
   "t": "The Kalman Filter & Adaptive Relationships",
   "min": 18,
   "micro": true
  },
  "regularized-regression-lasso-ridge": {
   "t": "Regularized Regression: LASSO & Ridge",
   "min": 17,
   "micro": true
  },
  "gradient-boosting": {
   "t": "Gradient Boosting",
   "min": 15,
   "micro": true
  },
  "feature-engineering-leakage-reproducibility": {
   "t": "Feature Engineering, Leakage & Reproducibility",
   "min": 20,
   "micro": true
  },
  "walk-forward-purged-cv": {
   "t": "Walk-Forward & Purged Cross-Validation",
   "min": 20,
   "micro": true
  },
  "bootstrapping-monte-carlo": {
   "t": "Bootstrapping & Monte Carlo Simulation",
   "min": 18,
   "micro": true
  },
  "sharpe-family-deflated": {
   "t": "Sharpe, Sortino, Calmar & the Deflated Sharpe Ratio",
   "min": 23,
   "micro": true
  },
  "emh": {
   "t": "The Efficient Market Hypothesis",
   "min": 20,
   "micro": true
  },
  "market-microstructure": {
   "t": "Market Microstructure: Price Impact & the Bid-Ask Spread",
   "min": 20,
   "micro": true
  },
  "execution-algorithms": {
   "t": "Execution Algorithms: TWAP, VWAP, POV, IS",
   "min": 20,
   "micro": true
  },
  "market-impact-almgren-chriss": {
   "t": "Market Impact Models & Almgren-Chriss",
   "min": 19,
   "micro": true
  },
  "kelly-criterion": {
   "t": "The Kelly Criterion & Position Sizing",
   "min": 20,
   "micro": true
  },
  "coherent-risk-measures": {
   "t": "Coherent Risk Measures: VaR, CVaR & the Artzner Axioms",
   "min": 21,
   "micro": true
  },
  "disposition-effect": {
   "t": "Selling Winners, Holding Losers",
   "min": 18,
   "micro": true
  },
  "markowitz-black-litterman": {
   "t": "Markowitz & Black-Litterman",
   "min": 21,
   "micro": true
  },
  "risk-parity-erc": {
   "t": "Risk Parity & Equal Risk Contribution",
   "min": 18,
   "micro": true
  },
  "hierarchical-risk-parity": {
   "t": "Hierarchical Risk Parity",
   "min": 18,
   "micro": true
  },
  "factor-based-portfolio-construction": {
   "t": "Factor-Based Portfolio Construction",
   "min": 18,
   "micro": true
  },
  "active-portfolio-management": {
   "t": "Active Portfolio Management",
   "min": 21,
   "micro": true
  },
  "alpha-beta-separation": {
   "t": "Alpha vs. Beta Separation",
   "min": 17,
   "micro": true
  },
  "quantile-regression": {
   "t": "Quantile Regression",
   "min": 18,
   "micro": true
  },
  "stress-testing-scenario-analysis": {
   "t": "Stress Testing, Scenario Analysis & Reverse Stress Tests",
   "min": 19,
   "micro": true
  },
  "pca-factors": {
   "t": "Principal Component Analysis & Factor Regimes",
   "min": 21,
   "micro": true
  },
  "correlation-networks-mst": {
   "t": "Correlation Networks & Minimum Spanning Trees",
   "min": 18,
   "micro": true
  },
  "copulas": {
   "t": "Copulas — Modeling Dependence Beyond Correlation",
   "min": 20,
   "micro": true
  },
  "systemic-risk-networks": {
   "t": "Systemic Risk & Financial Contagion Networks",
   "min": 18,
   "micro": true
  },
  "random-matrix-theory": {
   "t": "Random Matrix Theory & the Marchenko-Pastur Law",
   "min": 16,
   "micro": true
  },
  "anomaly-detection-isolation-autoencoders": {
   "t": "Anomaly Detection: Isolation Forests & Autoencoders",
   "min": 17,
   "micro": true
  },
  "arima-var": {
   "t": "ARIMA & Vector Autoregression (VAR)",
   "min": 19,
   "micro": true
  },
  "attention-transformers-time-series": {
   "t": "Attention & Transformers for Time Series",
   "min": 17,
   "micro": true
  },
  "bayesian-conjugate-priors": {
   "t": "Conjugate Priors & Bayesian Updating in Practice",
   "min": 16,
   "micro": true
  },
  "calculus-for-finance": {
   "t": "Calculus for Finance: Derivatives, Integrals & Taylor Series",
   "min": 17,
   "micro": true
  },
  "change-point-detection": {
   "t": "Change-Point Detection",
   "min": 20,
   "micro": true
  },
  "clustering-market-structure": {
   "t": "Clustering for Market Structure: k-Means & Hierarchical Clustering",
   "min": 18,
   "micro": true
  },
  "convex-optimization": {
   "t": "Convex Optimization",
   "min": 19,
   "micro": true
  },
  "decision-trees-random-forests": {
   "t": "Decision Trees & Random Forests",
   "min": 18,
   "micro": true
  },
  "deep-q-networks": {
   "t": "Deep Q-Networks & Function Approximation",
   "min": 16,
   "micro": true
  },
  "entropy-kl-mutual-information": {
   "t": "Entropy, KL Divergence & Mutual Information",
   "min": 19,
   "micro": true
  },
  "fft-option-pricing-carr-madan": {
   "t": "FFT Option Pricing (Carr-Madan)",
   "min": 17,
   "micro": true
  },
  "fokker-planck-equation": {
   "t": "The Fokker-Planck Equation",
   "min": 18,
   "micro": true
  },
  "foundation-algebra-functions": {
   "t": "Algebra & Functions Refresher",
   "min": 16,
   "micro": true
  },
  "foundation-complex-numbers": {
   "t": "Complex Numbers",
   "min": 15,
   "micro": true
  },
  "foundation-multivariable-calculus": {
   "t": "Partial Derivatives & Multivariable Calculus",
   "min": 17,
   "micro": true
  },
  "foundation-optimization-basics": {
   "t": "Optimization Basics: Unconstrained & Constrained",
   "min": 18,
   "micro": true
  },
  "foundation-trig-logs-exponentials": {
   "t": "Trigonometry, Logarithms & Exponentials",
   "min": 16,
   "micro": true
  },
  "fourier-analysis-frequency-domain": {
   "t": "Fourier Analysis & the Frequency Domain",
   "min": 16,
   "micro": true
  },
  "fractional-brownian-motion": {
   "t": "Fractional Brownian Motion & Long Memory",
   "min": 17,
   "micro": true
  },
  "girsanov-risk-neutral": {
   "t": "Girsanov's Theorem & the Risk-Neutral Measure",
   "min": 17,
   "micro": true
  },
  "graph-theory-centrality": {
   "t": "Graph Theory Fundamentals & Centrality Measures",
   "min": 18,
   "micro": true
  },
  "hamiltonian-monte-carlo-nuts": {
   "t": "Hamiltonian Monte Carlo & NUTS",
   "min": 18,
   "micro": true
  },
  "hierarchical-bayesian-models": {
   "t": "Hierarchical Bayesian Models & Partial Pooling",
   "min": 15,
   "micro": true
  },
  "ito-lemma": {
   "t": "Itô's Lemma",
   "min": 18,
   "micro": true
  },
  "kalman-smoother-ekf-ukf": {
   "t": "The Kalman Smoother & Extended/Unscented Kalman Filters",
   "min": 20,
   "micro": true
  },
  "limit-order-books": {
   "t": "Limit Order Books & Queue Dynamics",
   "min": 21,
   "micro": true
  },
  "limits-integrals-annuity-factors": {
   "t": "Limits, Integrals & Annuity Factors",
   "min": 19,
   "micro": true
  },
  "linear-algebra-matrices": {
   "t": "Linear Algebra & Matrices",
   "min": 17,
   "micro": true
  },
  "linear-quadratic-programming": {
   "t": "Linear & Quadratic Programming",
   "min": 17,
   "micro": true
  },
  "mcmc-metropolis-gibbs": {
   "t": "MCMC: Metropolis-Hastings & Gibbs Sampling",
   "min": 16,
   "micro": true
  },
  "mdl-information-criteria": {
   "t": "Minimum Description Length & Information Criteria",
   "min": 16,
   "micro": true
  },
  "mdp-bellman-equation": {
   "t": "MDPs, Value Functions & the Bellman Equation",
   "min": 16,
   "micro": true
  },
  "merton-portfolio-problem": {
   "t": "Merton's Continuous-Time Portfolio Problem",
   "min": 21,
   "micro": true
  },
  "model-selection-aic-bic": {
   "t": "Model Selection: AIC & BIC",
   "min": 18,
   "micro": true
  },
  "multivariate-correlated-sdes": {
   "t": "Multivariate & Correlated SDEs",
   "min": 14,
   "micro": true
  },
  "neural-sdes-spdes": {
   "t": "Neural SDEs & Neural SPDEs",
   "min": 14,
   "micro": true
  },
  "newton-raphson-gradient-descent": {
   "t": "Newton-Raphson & Gradient Descent",
   "min": 20,
   "micro": true
  },
  "nlp-trading-signals-sentiment": {
   "t": "NLP for Trading Signals: Sentiment, Embeddings & FinBERT",
   "min": 16,
   "micro": true
  },
  "numerical-integration": {
   "t": "Numerical Integration",
   "min": 17,
   "micro": true
  },
  "particle-filter": {
   "t": "The Particle Filter (Sequential Monte Carlo)",
   "min": 18,
   "micro": true
  },
  "policy-gradients-actor-critic": {
   "t": "Policy Gradients & Actor-Critic Methods",
   "min": 17,
   "micro": true
  },
  "q-learning-temporal-difference": {
   "t": "Q-Learning & Temporal-Difference Methods",
   "min": 16,
   "micro": true
  },
  "recurrent-networks-lstm-gru": {
   "t": "Recurrent Networks for Sequential Data: LSTM & GRU",
   "min": 19,
   "micro": true
  },
  "regime-switching-state-space": {
   "t": "Regime-Switching State Space Models",
   "min": 20,
   "micro": true
  },
  "regression-diagnostics": {
   "t": "Regression Diagnostics: Durbin-Watson, Breusch-Pagan & Jarque-Bera",
   "min": 17,
   "micro": true
  },
  "sde-existence-uniqueness": {
   "t": "Existence & Uniqueness of SDE Solutions",
   "min": 17,
   "micro": true
  },
  "sde-numerical-schemes": {
   "t": "Numerical Schemes: Euler-Maruyama & Milstein",
   "min": 14,
   "micro": true
  },
  "short-rate-models-vasicek-cir-hull-white": {
   "t": "Short-Rate Models: Vasicek, CIR & Hull-White",
   "min": 17,
   "micro": true
  },
  "stochastic-pdes": {
   "t": "Stochastic PDEs",
   "min": 19,
   "micro": true
  },
  "transfer-entropy-causality": {
   "t": "Transfer Entropy & Information-Theoretic Causality",
   "min": 16,
   "micro": true
  },
  "trend-cycle-filters": {
   "t": "Trend/Cycle Filters: Hodrick-Prescott, Butterworth & Baxter-King",
   "min": 19,
   "micro": true
  },
  "vpin-order-flow-toxicity": {
   "t": "Order Flow Toxicity & VPIN",
   "min": 18,
   "micro": true
  },
  "wavelets-time-frequency": {
   "t": "Wavelets & Time-Frequency Analysis",
   "min": 16,
   "micro": true
  },
  "fx-fixings-wm-reuters": {
   "t": "FX Fixings & the WM/Reuters 4pm Fix",
   "min": 26,
   "micro": true
  },
  "fx-options-quoting-rr-bf": {
   "t": "FX Options Quoting: Delta, Risk Reversals & Butterflies",
   "min": 24,
   "micro": true
  },
  "trade-management-exits": {
   "t": "Managing the Trade: R-Multiples, Stops & Exits",
   "min": 23,
   "micro": true
  },
  "event-trading-playbook": {
   "t": "The Event-Trading Playbook: Payrolls, CPI and Central Banks",
   "min": 25,
   "micro": true
  },
  "options-contract-mechanics": {
   "t": "Options Contract Mechanics: What You Actually Trade",
   "min": 25,
   "micro": true
  },
  "options-trading-styles": {
   "t": "Five Ways to Trade Options, and How Each One Fails",
   "min": 25,
   "micro": true
  },
  "options-spreads-and-structures": {
   "t": "Option Spreads & Structures",
   "min": 32,
   "micro": true
  },
  "options-trade-selection": {
   "t": "From View to Trade: Choosing the Expiry and Strike",
   "min": 27,
   "micro": true
  },
  "variance-risk-premium": {
   "t": "The Variance Risk Premium: Why Implied Volatility Usually Beats Realised",
   "min": 23,
   "micro": true
  },
  "delta-hedging-gamma-scalping": {
   "t": "Delta Hedging & Gamma Scalping",
   "min": 24,
   "micro": true
  },
  "short-premium-risk-and-sizing": {
   "t": "Short Premium: Risk, Margin & Sizing",
   "min": 29,
   "micro": true
  },
  "hedging-with-options": {
   "t": "Hedging with Options: Puts, Collars and FX Cover",
   "min": 31,
   "micro": true
  },
  "reading-macro-research": {
   "t": "Reading Macro Research: How to Check Someone Else's Numbers",
   "min": 21,
   "micro": true
  },
  "fx-market-basics": {
   "t": "Currency Pairs, Pips, Spreads & Sessions",
   "min": 14,
   "micro": true
  },
  "leverage-margin-order-types": {
   "t": "Leverage, Margin & Order Types",
   "min": 16,
   "micro": true
  },
  "stops-volatility-targeting": {
   "t": "Stops, Position Size & Volatility Targeting",
   "min": 15,
   "micro": true
  },
  "risk-on-risk-off-dollar-smile": {
   "t": "Risk-On, Risk-Off & the Dollar Smile",
   "min": 17,
   "micro": true
  },
  "trend-following-momentum": {
   "t": "Trend Following & Momentum",
   "min": 15,
   "micro": true
  },
  "carry-trade": {
   "t": "The Carry Trade",
   "min": 16,
   "micro": true
  },
  "inflation-cpi-pce-data-releases": {
   "t": "Inflation: CPI, PCE & Reading a Data Release",
   "min": 15,
   "micro": true
  },
  "balance-of-payments-terms-of-trade": {
   "t": "Balance of Payments & Terms of Trade",
   "min": 17,
   "micro": true
  },
  "real-yields-term-premium": {
   "t": "Real Yields & the Term Premium",
   "min": 17,
   "micro": true
  },
  "positioning-cot-report": {
   "t": "Positioning & the COT Report",
   "min": 14,
   "micro": true
  },
  "fx-intervention": {
   "t": "FX Intervention",
   "min": 16,
   "micro": true
  },
  "cross-currency-basis": {
   "t": "The Cross-Currency Basis",
   "min": 17,
   "micro": true
  },
  "implied-vol-smile-skew": {
   "t": "The IV Smile & Skew",
   "min": 15,
   "micro": true
  },
  "python-first-analysis": {
   "t": "Your First Market Analysis in Python",
   "min": 19,
   "micro": true
  },
  "hypothesis-testing-p-values": {
   "t": "Is It Luck? P-values, Confidence Intervals & Sample Size",
   "min": 19,
   "micro": true
  },
  "futures-contracts-ticks-margin": {
   "t": "Futures: Contracts, Ticks & Daily Margin",
   "min": 18,
   "micro": true
  },
  "futures-curve-roll": {
   "t": "The Futures Curve: Contango, Backwardation & the Roll",
   "min": 18,
   "micro": true
  },
  "gold-what-drives-it": {
   "t": "Gold: What Drives the Price",
   "min": 17,
   "micro": true
  },
  "oil-energy-markets": {
   "t": "Oil: Supply, Stocks & the Shape of the Curve",
   "min": 18,
   "micro": true
  },
  "jobs-report-payrolls": {
   "t": "The Jobs Report: Payrolls, Unemployment & Wages",
   "min": 21,
   "micro": true
  },
  "growth-gdp-pmi": {
   "t": "Measuring Growth: GDP, PMIs & Nowcasts",
   "min": 21,
   "micro": true
  },
  "fed-funds-futures-rate-expectations": {
   "t": "What Is Priced In: Reading Rate Expectations",
   "min": 18,
   "micro": true
  },
  "equity-indices-basics": {
   "t": "Share Indices: What the S&P 500 and Nasdaq-100 Are",
   "min": 19,
   "micro": true
  },
  "credit-spreads-cds": {
   "t": "Credit Spreads & CDS: The Price of Default",
   "min": 18,
   "micro": true
  },
  "intraday-patterns-volume": {
   "t": "The Shape of the Trading Day: Volume, Range & the Open",
   "min": 20,
   "micro": true
  }
 }
};
