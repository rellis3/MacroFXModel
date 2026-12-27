from ._wb import *

# ── What a currency trade costs (fx-market-basics) ───────────────────────────
# The lesson's first worked trade: EUR/USD 1.1000 bid, 1.1001 ask, 50,000 euros, so a pip is $5.
PL = [[0, -5], [20, 95]]
CFG = dict(w=600, h=700, intro='One small currency trade, from the first quote to the profit, and why you always start a little behind. Press play, or step through.', steps=[
    step('A currency pair is one price. EUR/USD at 1.1000 means one euro costs 1.10 dollars. The first currency is what you buy or sell; the second is what you pay in.',
         icon('you', 'person', 20, 14, 0.8, 'blue', 'you'),
         icon('dl', 'bank', 500, 14, 0.8, 'purple', 'dealer', sym='€'),
         box('pair', 180, 24, 240, 66, 'EUR/USD', None, sub='€1 = $1.1000', size=22)),
    step('The dealer always quotes two prices. You can sell to them at the lower one, the bid, or buy from them at the higher one, the ask.',
         box('bid', 150, 112, 140, 62, 'bid: you sell', 'red', sub='1.1000', size=18),
         box('ask', 310, 112, 140, 62, 'ask: you buy', 'green', sub='1.1001', size=18)),
    step('The gap between them is the spread. Here it is 0.0001, which is one pip: the usual smallest step in a price. It is the dealer\'s charge.',
         note('sp', 300, 194, 'spread = 0.0001 = 1 pip', 'amber', 20)),
    step('You buy 50,000 euros, half a standard lot, at 1.1001. One pip on that size is worth 0.0001 × 50,000 = $5.',
         icon('eu', 'cash', 440, 14, 0.5, 'green', '€50,000', sym='€', lsize=17),
         move('eu', 100, 14, 1100),
         note('pip', 300, 220, '1 pip × 50,000 = $5', 'green', 20)),
    step('Nothing has moved, and you are already down $5. If you sold straight back you would get the bid, one pip lower than you paid.',
         chart('pl', (20, 244, 560, 220), 'Your result as the price rises', [0, 20], [-15, 105], [[0, '$0'], [50, '$50'], [100, '$100']], [[0, '0'], [10, '10 pips'], [20, '20 pips']], zero=True, pl=58, pr=60),
         dot('st', 'pl', [0, -5], '−$5', 'red', dx=12, dy=-14, anchor='start')),
    step('The price must rise by the spread before you break even. After that, every pip adds $5.',
         series('ln', 'pl', PL, 'green', ms=1600)),
    step('A 20-pip rise pays 19 pips, not 20: $95 instead of $100. On a small target the spread takes a big share. On a 10-pip target it takes a tenth.',
         dot('en', 'pl', [20, 95], '$95', 'green', dx=8, dy=0, anchor='start')),
    step('The spread is not the same all day. The market follows the sun: Asia first, then London, then New York (times are New York time). It is cheapest to trade when London and New York are both open.',
         note('t0', 30, 490, '5pm', None, 17, 'start'), note('t1', 570, 490, '5pm', None, 17, 'end'),
         box('as', 75, 508, 202, 38, 'Asia 7pm–4am', 'purple', size=17),
         box('ld', 255, 554, 202, 38, 'London 3am–noon', 'blue', size=17),
         box('ny', 367, 600, 203, 38, 'New York 8am–5pm', 'green', size=17)),
    step('It is dearest around 5pm New York, when the trading day rolls over and few dealers are quoting, and around big news.',
         dict(line='roll', points=[[570, 504], [570, 642]], tone='red', width=4, ms=500),
         note('rl', 556, 530, 'spreads widest', 'red', 17, 'end')),
    step('And sometimes the quote vanishes. On 15 January 2015 the Swiss central bank dropped its floor under the euro. Dealers stopped quoting, and EUR/CHF fell from 1.20 to about 0.85 within minutes. A price is only as good as the dealer willing to stand behind it.',
         dict(cross='bid'),
         note('chf', 300, 672, 'EUR/CHF, 15 Jan 2015: 1.20 → about 0.85 in minutes', 'red', 19)),
])
BOARD = dict(name='fxbasics', lesson='fx-market-basics', title='What a currency trade costs, drawn step by step', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=8)
