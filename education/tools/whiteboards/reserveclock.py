from ._wb import *

# ── One side has a clock (fx-intervention) ───────────────────────────────────
# $100bn of usable reserves sold at $4bn a day lasts 25 days (T = uR0/s). Black Wednesday figures are the lesson's.
CFG = dict(w=600, h=720, intro='A central bank can fight the market in two directions. Only one of them runs out. Press play, or step through.', steps=[
    step('Traders are selling a currency and its price is sinking. The central bank decides to step in and buy it.',
         icon('cb', 'bank', 20, 14, 0.85, 'blue', 'central bank', sym='£'),
         icon('mk', 'crowd', 495, 14, 0.85, 'red', 'sellers')),
    step('To buy its own currency it must pay with somebody else\'s: dollars or euros it saved up earlier. These are its reserves.',
         box('rs', 150, 24, 250, 64, 'foreign reserves', 'green', sub='$100bn', size=20)),
    step('Say it has $100bn it can use and must sell $4bn a day to hold the line.',
         icon('m', 'cash', 110, 100, 0.5, 'green', '$4bn a day', sym='$', lsize=17), move('m', 440, 100, 1500)),
    step('Then there is a clock: 100 ÷ 4 = 25 days. Everyone in the market can do this sum, so they keep selling.',
         chart('w', (20, 190, 272, 220), 'Holding a weak currency', [0, 30], [0, 225], [[100, '100'], [200, '200']], [[0, '0'], [25, 'day 25']], pl=48, pr=14),
         series('ws', 'w', [[0, 100], [25, 0]], 'red', ms=1500),
         dot('we', 'w', [25, 0], 'empty', 'red', dx=-4, dy=-18),
         dict(count='rs', **{'from': 100, 'to': 0, 'dp': 0, 'pre': '$', 'suf': 'bn', 'ms': 1500})),
    step('Now the other way round. If a currency is too strong, the bank sells its own money, which it can create, and collects foreign money. Its reserves grow. No clock.',
         chart('s', (308, 190, 272, 220), 'Holding down a strong one', [0, 30], [0, 225], [[100, '100'], [200, '200']], [[0, '0'], [25, 'day 25']], pl=48, pr=14),
         series('ss', 's', [[0, 100], [25, 200]], 'green', ms=1500)),
    step('It can still stop by choice. Switzerland held its franc down this way from 2011, then gave up on 15 January 2015, when it no longer wanted to.',
         note('ch', 300, 434, 'strong side: no limit but willingness', 'green', 20)),
    step('Now the weak side for real. In 1992 Britain had promised to keep the pound above about 2.78 Deutsche Marks. On the morning of 16 September the Bank of England was buying pounds as fast as they were sold.',
         box('a', 20, 462, 150, 70, 'morning', 'blue', sub='buy pounds', size=20)),
    step('It was not enough. The government raised interest rates from 10% to 12%, then announced 15% for the next day. The pound did not lift.',
         box('b', 208, 462, 184, 70, 'midday on', 'amber', sub='10% → 12% → 15%', size=19),
         arrow('a', 'b')),
    step('That evening Britain left the system. Within a month the pound was more than 10% below its old floor. The Treasury later put the cost at about £3.3 billion.',
         box('c', 430, 462, 150, 70, 'evening', 'red', sub='out', size=20),
         arrow('b', 'c'),
         note('co', 300, 566, 'cost: about £3.3bn, and the floor went anyway', 'red', 20)),
    step('So does it work? Often for days or weeks: it can slow a fall and shake out one-sided bets. It rarely turns a trend that interest rates are driving.',
         icon('sh', 'shield', 40, 604, 0.75, 'purple'),
         note('en', 340, 646, 'buys time; rarely changes direction', 'purple', 22)),
])
BOARD = dict(name='reserveclock', lesson='fx-intervention', title='One side has a clock', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=6)
