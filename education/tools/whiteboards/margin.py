from ._wb import *

# ── Margin call, stop-out and a gap (leverage-margin-order-types) ────────────
# Worked example: $5,000, one lot of EUR/USD at 1.2000 = $120,000, 30:1 so $4,000 margin, $10 a pip.
EQ = [[0, 5000], [300, 2000]]
CFG = dict(w=600, h=690, intro='$5,000 controls $120,000. Watch what a falling price does to the account, and what a gap does to the safety net. Press play, or step through.', steps=[
    step('You have $5,000 in a trading account.',
         icon('you', 'person', 16, 14, 0.75, 'blue', 'you'),
         box('eq', 120, 22, 180, 68, 'your money', 'green', sub='$5,000', size=20)),
    step('You buy one standard lot of EUR/USD at 1.2000: 100,000 euros, worth $120,000. That is 24 times your money. One pip is worth $10.',
         box('pos', 330, 22, 250, 68, 'the position', 'blue', sub='$120,000 = 24 × yours', size=20),
         arrow('eq', 'pos')),
    step('The broker allows 30:1, so it holds $120,000 ÷ 30 = $4,000 as a deposit. This is the margin. It is not a fee, and it is not the most you can lose.',
         box('mg', 330, 112, 250, 60, 'deposit held (margin)', 'amber', sub='$4,000', size=19),
         box('fr', 120, 112, 180, 60, 'free', None, sub='$1,000', size=19)),
    step('Now let the price fall. Each pip takes $10 straight from your money, because the loss is on the whole $120,000.',
         chart('c', (20, 196, 560, 310), 'Your money as the price falls', [0, 650], [-1700, 5600],
               [[5000, '$5,000'], [2000, '$2,000'], [0, '$0']], [[0, '0'], [100, '100'], [300, '300'], [500, '500'], [600, '600 pips']], zero=True, pl=76, pr=20),
         series('e1', 'c', [[0, 5000], [100, 4000]], 'blue', ms=900),
         dict(sub='eq', text='$4,000'), dict(sub='fr', text='$0')),
    step('Down 100 pips, a 0.83% move, your $4,000 only just covers the $4,000 deposit. That is a margin call: no new trades, and add money or close.',
         dot('mc', 'c', [100, 4000], 'margin call', 'amber', dx=12, dy=-10, anchor='start')),
    step('Down 300 pips, a 2.5% move, you have $2,000: half the deposit. At that point, under EU and UK retail rules, the broker closes the trade for you. This is the stop-out. You have lost 60%.',
         series('e2', 'c', [[100, 4000], [300, 2000]], 'blue', ms=1100),
         dot('so', 'c', [300, 2000], 'stop-out', 'red', dx=12, dy=-10, anchor='start'),
         dict(sub='eq', text='$2,000')),
    step('If nothing had stopped it, 500 pips, a 4.17% move, would have taken everything. That is 1 ÷ 24: the more you borrow, the smaller the move that ends you.',
         series('e3', 'c', [[300, 2000], [500, 0]], 'red', dash=True, ms=900),
         dot('ze', 'c', [500, 0], 'all gone', 'red', dx=10, dy=-14, anchor='start')),
    step('But the safety net needs a price to trade at. Say the market shuts on Friday at 1.1720 and reopens at 1.1400. There was no price in between, so the stop-out happens 600 pips down.',
         series('e4', 'c', [[280, 2200], [600, -1000]], 'red', ms=700),
         dot('gp', 'c', [600, -1000], '−$1,000', 'red', dx=-14, dy=6, anchor='end')),
    step('The loss is $6,000 on a $5,000 account. Whether you owe the extra $1,000 depends on where your broker is regulated.',
         dict(sub='eq', text='−$1,000'),
         box('owe', 40, 524, 520, 62, 'a gap jumps over the stop:\nlost $6,000 from a $5,000 account', 'red', size=19)),
    step('A stop order works the same way. It is a trigger, not a promised price: once touched, it deals at the next price there is. Usually that is close. On 15 January 2015, in the Swiss franc, it was not.',
         icon('w', 'warn', 40, 604, 0.62, 'amber'),
         note('en', 330, 638, 'stop = trigger, not a guaranteed price', 'amber', 21)),
])
BOARD = dict(name='margin', lesson='leverage-margin-order-types', title='From margin call to stop-out to a gap', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=7)
