from ._wb import *

# ── Fourteen days, a 3-day average, six trades (trend-following-momentum) ────
P = [100, 102, 99, 101, 98, 100, 104, 108, 112, 116, 119, 116, 118, 115]
MA = [[i + 1, round(sum(P[i - 2:i + 1]) / 3, 2)] for i in range(2, 14)]
def seg(a, b): return [[d, P[d - 1]] for d in range(a, b + 1)]
CH = (20, 14, 560, 300)
CFG = dict(w=600, h=700, intro='The simplest trend rule there is, on fourteen made-up days. It loses five trades out of six. Watch the total. Press play, or step through.', steps=[
    step('A made-up price over its first days. It wobbles around 100 and goes nowhere.',
         chart('c', CH, 'Price and its 3-day average', [1, 14], [95, 123], [[100, '100'], [110, '110'], [120, '120']], [[1, 'day 1'], [6, '6'], [12, '12'], [14, '14']], pl=48, pr=22),
         series('p1', 'c', seg(1, 6), 'blue', ms=1200)),
    step('Add the average of the last three days. The rule: when the price is above it, own one unit. When it is below, bet on a fall. No opinion needed.',
         series('m1', 'c', MA[:4], 'amber', dash=True, ms=600),
         note('rl', 300, 338, 'above the average: buy   ·   below: sell', 'amber', 20)),
    step('In a market going nowhere the rule keeps being wrong-footed. It switches side three times and loses each time: −2, −3, −2. This is called whipsaw.',
         chart('b', (20, 364, 560, 220), 'Points made or lost on each trade', [0.4, 6.6], [-7, 20], [[0, '0'], [10, '10']], [], zero=True, pl=48, pr=22),
         dict(bars='b1', chart='b', data=[[1, -2, '−2', 'red'], [2, -3, '−3', 'red'], [3, -2, '−2', 'red']], bw=44, ms=1000)),
    step('Then a trend starts. On day 6 the price closes above its average, so the rule buys at 100 and simply stays in.',
         series('p2', 'c', seg(6, 11), 'green', ms=1500), series('m2', 'c', MA[3:9], 'amber', dash=True, ms=900),
         dot('in', 'c', [6, 100], 'in at 100', 'green', dx=26, dy=20)),
    step('It does not sell at the top, 119. Nobody rings a bell. It waits until the price drops below its average, and gets out at 116: a gain of 16.',
         series('p3', 'c', seg(11, 12), 'red', ms=500), series('m3', 'c', MA[8:10], 'amber', dash=True, ms=400),
         dot('out', 'c', [12, 116], 'out at 116', 'green', dx=-4, dy=24),
         dict(bars='b2', chart='b', data=[[4, 16, '+16', 'green']], bw=44, ms=1000)),
    step('The market turns choppy again and the rule loses twice more: −2 and −3.',
         series('p4', 'c', seg(12, 14), 'red', ms=700), series('m4', 'c', MA[9:], 'amber', dash=True, ms=500),
         dict(bars='b3', chart='b', data=[[5, -2, '−2', 'red'], [6, -3, '−3', 'red']], bw=44, ms=800)),
    step('Five losses and one win. But the losses are small and the win is big: 16 − 12 = +4 points. Being wrong most of the time is how this method normally feels.',
         note('sm', 300, 610, '5 small losses (−12) + 1 big win (+16) = +4', 'green', 21)),
    step('Two honest notes. Just holding from day 1 made 15, far more than 4. And at 0.3 points a trade, costs would take 1.8, nearly half the profit. The rule earns its keep in long moves, up or down, and it has had long weak stretches.',
         note('h1', 300, 644, 'just holding: +15', 'red', 19), note('h2', 300, 674, 'trading costs: −1.8 of the +4', 'red', 19)),
])
BOARD = dict(name='trendrule', lesson='trend-following-momentum', title='A trend rule that loses five trades in six', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 06</span></div>\n  <h2>It actually happened', deck_after=6)
