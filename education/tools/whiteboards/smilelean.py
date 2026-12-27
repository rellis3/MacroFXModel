from ._wb import *

# ── The smile, its lean, and a falling market (implied-vol-smile-skew) ───────
# The lesson's curve: IV(x) = 20 - 0.5x + 0.05x^2, x in % from today's price.
def iv(x): return round(20 - 0.5 * x + 0.05 * x * x, 3)
def cv(a, b): return [[x, iv(x)] for x in range(a, b + 1)]
CFG = dict(w=600, h=710, intro='Options on the same market, for the same date, do not all assume the same volatility. Here is the shape, and what it does when the market falls. Press play, or step through.', steps=[
    step('An option is insurance on a price. The more the market is expected to swing, the more it costs. That expected swing is the implied volatility.',
         icon('um', 'umbrella', 24, 14, 0.72, 'blue'),
         box('a', 130, 24, 440, 56, 'bigger expected swings → dearer option', 'blue', size=20)),
    step('Take the option at today\'s price. Its implied volatility is 20.',
         chart('c', (20, 104, 560, 280), 'Implied volatility at each strike', [-8, 8], [16, 30], [[20, '20'], [25, '25']], [[-6, '−6%'], [-3, '−3%'], [0, 'today'], [3, '+3%'], [6, '+6%']], pl=44, pr=20),
         dot('m', 'c', [0, 20], '20', 'amber', dx=14, dy=-16)),
    step('Now options that pay if the market falls. 3% below today\'s price the implied volatility is 21.95, and it keeps climbing. People pay extra for protection against a fall.',
         series('l', 'c', cv(-8, 0)[::-1], 'red', ms=1300),
         dot('p', 'c', [-3, iv(-3)], '21.95', 'red', dx=16, dy=-14, anchor='start')),
    step('On the other side, 3% above, it is only 18.95. Fewer people pay up for insurance against a rise.',
         series('r', 'c', cv(0, 8), 'green', ms=1300),
         dot('q', 'c', [3, iv(3)], '18.95', 'green', dx=0, dy=22)),
    step('Join them up and you have the smile, and it leans. The lean has a number, the risk reversal: 18.95 − 21.95 = −3. Negative means protection against a fall costs more.',
         box('rr', 60, 402, 480, 58, 'risk reversal = 18.95 − 21.95 = −3', 'amber', size=21)),
    step('Now let the market fall 3%, with the curve staying where it is. The option at the new price is the one that used to be 3% below.',
         series('mv', 'c', [[0, 17.2], [-3, 17.2]], 'purple', width=5, ms=900),
         cnote('mn', 'c', [-4.9, 17.2], 'price falls', 'purple')),
    step('So the volatility at today\'s price slides up the curve, from 20 to 21.95. Nobody had to panic. The shape alone turns a falling price into a higher volatility.',
         box('at', 130, 482, 340, 64, 'volatility at the current price', 'purple', sub='20.00', size=19),
         dict(count='at', **{'from': 20, 'to': 21.95, 'dp': 2, 'ms': 1500})),
    step('It was not always like this. Before 19 October 1987 the curve on US shares was close to flat. That day the index fell 20.5%. The extra price on the downside has been there ever since.',
         chart('h', (20, 566, 250, 132), 'Before 1987', [-8, 8], [16, 30], [], [], pl=20, pr=14),
         series('h1', 'h', [[-8, 20.6], [0, 20], [8, 20.4]], 'blue', ms=700),
         chart('k', (330, 566, 250, 132), 'Since', [-8, 8], [16, 30], [], [], pl=20, pr=14),
         series('k1', 'k', cv(-8, 8), 'red', ms=900),
         note('ar', 300, 636, '→', 'red', 26)),
    step('Read the lean as the price of insurance. It tells you what people fear and what protection costs. It does not tell you which way the market will go.',
         dict(pulse='rr')),
])
BOARD = dict(name='smilelean', lesson='implied-vol-smile-skew', title='Why the smile leans, and what happens when the market falls', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 03</span></div>\n  <h2>It actually happened', deck_after=5)
