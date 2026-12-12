from ._wb import *

# ── Dark pools: hide the order, not the trade (dark-pools-off-exchange-trading) ──────────────
# Numbers are the lesson's own: NBBO 100.00 / 100.04, midpoint 100.02, sell 1,000,000 shares,
# half-spread saving 2 cents = $20,000; worked example h=2, I=20, a=4, L=3 bp, f=30% gives
# 18.7 bp vs 22 bp all-lit, breakeven fill 3/21 = 14.3%. Reporting: FINRA TRF within 10 seconds;
# weekly ATS volume 2 weeks (Tier 1) / 4 weeks (other NMS stocks). Barclays LX: NYAG suit 25 June 2014;
# 31 Jan 2016 settlement $70m (admitted), Credit Suisse $84.3m (Crossfinder).

DARK = dict(w=600, h=900, intro='A lit book everyone can watch, a dark pool next door, and what hiding a big order really buys. The lesson\'s own numbers, step by step.', steps=[
    step('The lit exchange shows its whole book. The best bid is 100.00 and the best offer 100.04, and everyone watching can see every size.',
         box('o2', 20, 34, 200, 34, '100.05 offer', 'red', size=17),
         box('o1', 20, 74, 200, 34, '100.04 offer', 'red', size=17),
         box('b1', 20, 124, 200, 34, '100.00 bid', 'green', size=17),
         box('b2', 20, 164, 200, 34, '99.99 bid', 'green', size=17),
         note('lt', 120, 22, 'lit exchange: book is public', 'blue', 17),
         icon('crowd', 'crowd', 238, 70, 0.55, None, 'everyone sees', lsize=15)),
    step('A fund needs to sell a million shares. If it shows that order on the lit book, every algorithm watching sees a big seller, and the bids step back before it has sold much.',
         icon('fund', 'person', 20, 226, 0.6, 'purple', 'fund', lsize=16),
         chip('ord', 150, 262, 'SELL 1,000,000', 'purple'),
         note('drop', 340, 262, '← shown on the book, bids pull back', 'red', 16, 'start')),
    step('So it goes next door, to a dark pool. A dark pool shows no resting orders to anyone. The order waits there, invisible.',
         dict(hide='drop'),
         box('dp', 372, 34, 210, 164, 'dark pool (ATS)\norders hidden', 'purple', sub='?  ?  ?', size=18),
         move('ord', 477, 170, 1100)),
    step('The dark pool has no book of its own, so it cannot discover a price. It borrows one: the midpoint of the lit market\'s best bid and offer, 100.02.',
         arrow('o1', 'dp', 'midpoint 100.02', 'amber', bend=-30)),
    step('Selling at the midpoint instead of hitting the 100.00 bid saves half the spread: 2 cents a share, $20,000 on a million shares, if it all fills.',
         box('sav', 330, 226, 252, 74, 'saved vs hitting the bid', 'green', sub='$0', size=17),
         dict(count='sav', **{'from': 0, 'to': 20000, 'dp': 0, 'pre': '$', 'ms': 1300})),
    step('Catch one: nobody promises a fill. Say 30% crosses in the dark. The other 70% still has to be sold on the lit market, later.',
         dict(hide='ord'),
         chip('fill', 420, 330, '30% filled', 'green'),
         chip('rest', 420, 370, '70% still to sell', 'amber'),
         move('rest', 120, 370, 1100)),
    step('Catch two: who filled you? Often a faster trader who has seen the lit price start to fall, and buys from you a moment before it does. That is adverse selection.',
         icon('fast', 'bolt', 250, 312, 0.5, 'red', 'faster trader', lsize=15),
         note('as', 300, 420, 'fills just before the price moves against you', 'red', 16)),
    step('Put numbers on it. All-lit costs the 2 bp half-spread plus 20 bp of impact: 22 bp. Dark first: 30% of fills at 4 bp of adverse selection, 70% lit at 25 bp. That blends to 18.7 bp.',
         chart('c', (10, 440, 580, 230), 'Cost, bp, by share filled in the dark', [0, 100], [0, 30],
               [[0, '0'], [10, '10'], [20, '20'], [30, '30']], [[0, '0%'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '100%']], pl=44),
         series('lit', 'c', [[0, 22], [100, 22]], 'red', dash=True, label='all-lit 22', lat=[78, 22]),
         series('dk', 'c', [[0, 25], [100, 4]], 'purple', label='dark first', lat=[80, 8.2]),
         dot('now', 'c', [30, 18.7], '30% → 18.7 bp', 'purple', dy=18)),
    step('Where the lines cross is the breakeven fill: 3 ÷ 21, about 14.3%. Fill less than that and the dark attempt cost more than it saved.',
         dot('be', 'c', [14.3, 22], 'breakeven 14.3%', 'amber', dy=-16)),
    step('And the trade is not secret. Every dark fill is reported within 10 seconds and printed on the public tape, flagged as off-exchange.',
         box('tape', 10, 690, 580, 70, 'the public tape: printed within 10 seconds', 'blue', sub='flagged off-exchange', size=18)),
    step('FINRA also publishes each dark pool\'s weekly volume: two weeks later for the largest stocks, four weeks for the rest. Hidden before the trade, public after it.',
         dict(sub='tape', text='weekly totals per pool: 2 weeks (Tier 1) · 4 weeks (others)')),
    step('2014: New York sued Barclays, saying its pool, LX, misled clients about predatory high-frequency traders inside. In January 2016 Barclays admitted it and paid $70 million; Credit Suisse paid $84.3 million over Crossfinder the same day.',
         icon('warn', 'warn', 14, 778, 0.6, 'red'),
         box('lx', 90, 776, 500, 74, 'Barclays LX: admitted, $70m (2016)', 'red', sub='Credit Suisse Crossfinder: $84.3m', size=18)),
    step('One line: a dark pool hides your order, not your trade, borrows its price from the lit market, and only pays if enough of you fills.',
         note('end', 300, 880, 'hide the order, not the trade · it pays only if enough fills', 'green', 18)),
])


BOARD = dict(name='dark_pools', lesson='dark-pools-off-exchange-trading',
             title='Hiding a big order, drawn step by step', cfg=DARK,
             before='  <div class="tl-box scenario">',
             deck_after=6)
