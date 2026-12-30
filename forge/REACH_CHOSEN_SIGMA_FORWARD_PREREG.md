# reach-chosen-sigma-forward — do the chances on the chosen size stay better on days nobody had seen?

**Registered 2026-12-30, before the first scored day.** Confirms: `reach-chosen-sigma`.

- **Frozen**: `js/levelReachParams.js` (version 4926bba63951b587), `js/forecastLadderPersistParams.js` as of 2026-12-30, `reachSigmaPct` in `js/levelReach.js`.
- **Record**: the level-scenario shadow log (`js/levelScenarioShadowRoutes.js`) stores each level, distance, range used and outcome in the plain size; the forecast scorecard (`snapP`) stores the chosen size each morning. Both run already. The chosen arm is worked out from the two at scoring time, so nothing new is recorded and nothing can be refitted.
- **Sessions**: 2026-12-31 onward. The indices count from here only: before 2026-12-30 their chosen size was built on the wrong bars (DATA_SPEC fault 36).
- **Score, once, at 120 weekday sessions (about 2027-06-18)**: Brier skill of the chosen size over the plain one, `end` window, date-block bootstrap, seed 20261230.
- **Power**: 120 dates against 424 in the 2025-26 block: MDE about 1.9% of Brier, above the 1 to 1.7% seen. So this look can only catch a reversal: skill interval wholly below zero = withdraw the change. Interval above zero = CONFIRMED. Anything else = keep, second and last look at 424 sessions.
