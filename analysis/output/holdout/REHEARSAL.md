# Rehearsal of the sealed range test (data to 2026-08-21)

**Verdict by Amendment H1: FAIL**

| condition | needed | got |
|---|---|---|
| 1. loss against the plain line, whole 95% interval | below 1 | 0.9690 [0.9646, 0.9731] |
| 2. largest regime miss | smaller than the plain line's 5.9% | 0.9% |
| 3. ratio in every class | at most 1.005 | fx_crosses 0.976, fx_majors 0.974, gold 0.963, indices 0.943 |
| 4. one 5-minute bar crosses the minimum stop | at most 5% of days | fx_crosses long 5.1% short 5.1%, fx_majors long 4.2% short 4.4%, gold long 3.8% short 4.9%, indices long 3.6% short 3.5% |

82969 instrument-sessions on 2459 days; 25632 used implied vol.
HL p75 passed (25% is right): chosen quiet 25.9%, normal 24.3%, busy 25.4%; plain quiet 30.9%, normal 24.3%, busy 20.0%.

**This is not a result.** The chosen line was fitted on these same sessions, so it looks better here than it can on new ones. It shows that the script runs, that both lines are the site's own, and fixes the regime cut points.
