from ._wb import *

# ── One dollar down the repo chain (shadow-banking-repo-chain) ───────────────
# Numbers are the lesson's own: $1bn equity at a 2% haircut holds $50bn (1/0.02 = 50x); at 4% it holds $25bn,
# so half must be sold (1 - 2/4). September 2019 from FRED: SOFR 2.20 (13 Sep), 2.43 (16), 5.25 (17), 2.55 (18),
# 1.95 (19), 1.86 (20); IOER 2.10 until the 18 Sep cut, then 1.80; reserves ~ $1.4tn (WRESBAL 1,394bn on 18 Sep).
# New York Fed repo operation 17 Sep 2019: $53bn.

XS = [20, 230, 440]

SB = dict(w=600, h=700, intro='Follow one dollar from a money fund to a hedge fund, see what the haircut does to the position, then watch September 2019. Press play, or step through.', steps=[
    step('Start with a money market fund. Its investors can take their cash back any day, so it lends that cash only overnight.',
         icon('mmf', 'piggy', XS[0], 10, 0.8, 'blue', 'money fund', sym='$', lsize=16),
         chip('cash', XS[0] + 30, 130, 'cash', 'blue')),
    step('It lends to a dealer in repo, taking Treasuries as collateral. The dealer is the middle of the chain.',
         icon('dealer', 'bank', XS[1], 10, 0.8, 'green', 'dealer', lsize=16),
         move('cash', XS[1] + 30, 130, 1000),
         arrow('mmf', 'dealer', 'cash →', 'blue')),
    step('The dealer lends the same cash on to a hedge fund, which uses it to hold Treasuries: often the basis trade, bond bought, future sold.',
         icon('hf', 'up', XS[2], 10, 0.8, 'amber', 'hedge fund', lsize=16),
         move('cash', XS[2] + 30, 130, 1000),
         arrow('dealer', 'hf', 'cash →', 'blue'),
         chip('tsy', XS[2] + 10, 170, 'Treasuries', 'purple')),
    step('The Treasuries travel back up the chain as collateral. Every night the whole chain is rolled again.',
         move('tsy', XS[0] + 10, 170, 1600),
         note('roll', 300, 222, 'rolled every night: will they lend again, and at what haircut?', 'amber', 17)),
    step('Where are the bank reserves? At the Fed, beside the dealer\'s bank. Not under the hedge fund. So reserves can look ample while the end of the chain is short of cash.',
         box('res', 200, 240, 200, 56, 'reserves at the Fed', 'purple', size=17),
         arrow('res', 'dealer', None, 'purple', dash=True)),
    step('Now the leverage. The lender keeps a haircut, say 2%, which the fund pays from its own money. So $1 billion of equity carries one over 0.02, fifty times: $50 billion of bonds.',
         box('eq', 20, 320, 170, 70, 'equity', 'blue', sub='$1bn', size=18),
         box('pos', 215, 320, 170, 70, 'bonds held', 'green', sub='$0bn', size=18),
         box('hc', 410, 320, 170, 70, 'haircut', 'amber', sub='2%', size=18),
         dict(count='pos', **{'from': 0, 'to': 50, 'dp': 0, 'pre': '$', 'suf': 'bn', 'ms': 1400})),
    step('In a rough week the dealer raises the haircut to 4%. Same equity, so the fund can carry only $25 billion. Half the book must be sold, whatever the fund\'s size: one minus two over four.',
         dict(sub='hc', text='4%'), dict(pulse='hc'),
         dict(count='pos', **{'from': 50, 'to': 25, 'dp': 0, 'pre': '$', 'suf': 'bn', 'ms': 1400}),
         box('sell', 215, 404, 170, 56, 'forced sale', 'red', sub='$25bn', size=17)),
    step('September 2019. The Fed paid 2.10% on reserves, and banks held about $1.4 trillion. Overnight repo, measured by SOFR, sat just above at 2.20% on Friday the 13th.',
         chart('sep', (10, 476, 580, 190), 'SOFR vs interest on reserves, Sep 2019 (%)', [9.5, 20.5], [1.5, 5.7],
               [[2, '2'], [3, '3'], [4, '4'], [5, '5']], [[10, '10'], [13, '13'], [16, '16'], [17, '17'], [18, '18'], [20, '20']], pl=34),
         series('ioer', 'sep', [[10, 2.10], [18, 2.10], [19, 1.80], [20, 1.80]], 'purple', dash=True, label='IOER'),
         series('sofr', 'sep', [[10, 2.14], [11, 2.15], [12, 2.20], [13, 2.20]], 'blue', label='SOFR')),
    step('Monday the 16th was corporate tax day and a Treasury coupon settlement. Cash drained into the Treasury\'s account, and on Tuesday the 17th SOFR printed 5.25%.',
         series('sofr2', 'sep', [[13, 2.20], [16, 2.43], [17, 5.25]], 'red'),
         dot('pk', 'sep', [17, 5.25], '5.25%', 'red', dx=10, dy=4, anchor='start')),
    step('That morning the New York Fed lent $53 billion in its first repo operation since 2008. SOFR fell back, and in 2021 the backstop became permanent as the Standing Repo Facility.',
         series('sofr3', 'sep', [[17, 5.25], [18, 2.55], [19, 1.95], [20, 1.86]], 'green'),
         dot('fed', 'sep', [18, 2.55], 'Fed lends $53bn', 'green', dx=10, dy=-14, anchor='start')),
    step('The lesson: reserves tell you the banks\' cash. The haircut and the repo rate tell you how much everyone else can borrow, and that is where the forced sellers sit.',
         note('end', 300, 690, 'reserves = banks\' cash · haircut + repo rate = everyone else\'s borrowing', 'green', 16)),
])


BOARD = dict(name='shadow_banking', lesson='shadow-banking-repo-chain',
             title='One dollar down the repo chain, drawn step by step', cfg=SB,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>',
             deck_after=7)
