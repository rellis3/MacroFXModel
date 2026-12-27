from ._wb import *

# ── Up by the stairs, down by the lift (carry-trade) ─────────────────────────
# Worked example: $10,000, a $50,000 position, 0.5% against 4.5%. October 1998: the Fed's noon rates.
CFG = dict(w=600, h=720, intro='Getting paid every day to hold a position, and the week that takes it all back. Press play, or step through.', steps=[
    step('Interest rates differ between countries. Here one bank charges 0.5% a year to borrow its currency, and another pays 4.5% on its own.',
         icon('lo', 'bank', 34, 14, 0.8, 'amber', 'borrow at 0.5%', sym='¥'),
         icon('you', 'person', 260, 14, 0.8, 'blue', 'you'),
         icon('hi', 'bank', 500, 14, 0.8, 'green', 'earns 4.5%', sym='A$')),
    step('Borrow the cheap one, change it, and hold the dear one. You put down $10,000 of your own and hold $50,000 worth: five times your money.',
         icon('m', 'cash', 105, 28, 0.5, 'amber', sym='¥'), move('m', 185, 28, 800),
         move('m', 420, 28, 1200),
         note('sz', 300, 142, '$10,000 of yours holds $50,000', 'blue', 20)),
    step('You keep the gap: 4% of $50,000 is $2,000 a year, or about $5.48 every night, if the exchange rate stays still. That is 20% a year on your $10,000.',
         box('cr', 160, 166, 280, 64, 'the gap pays you', 'green', sub='$5.48 a night', size=20)),
    step('Year after year the small payments add up. After three quiet years: $6,000.',
         chart('c', (20, 250, 560, 230), 'Your gain on $10,000 ($)', [0, 3.6], [-900, 7200], [[0, '0'], [2000, '2,000'], [6000, '6,000']], [[1, 'year 1'], [2, 'year 2'], [3, 'year 3']], zero=True, pl=66, pr=20),
         series('up', 'c', [[0, 0], [1, 2000], [2, 4000], [3, 6000]], 'green', ms=2200)),
    step('Then the exchange rate falls 12% in one week. On $50,000 that is $6,000: three years of income, gone. Up by the stairs, down by the lift.',
         series('dn', 'c', [[3, 6000], [3.08, 0]], 'red', ms=600),
         dot('dd', 'c', [3.08, 0], '−$6,000', 'red', dx=2, dy=-16, anchor='start')),
    step('Why so sudden? Many people hold the same trade with borrowed money. To get out, they must all buy back the currency they borrowed. That pushes it up, which forces the next one out.',
         icon('cw', 'crowd', 30, 494, 0.62, 'red'),
         note('ex', 340, 526, 'everyone must buy back the same currency', 'red', 19)),
    step('It happened in October 1998. After Russia defaulted and a big hedge fund had to be rescued, people who had borrowed yen rushed out together. The dollar went from 134.54 yen on Monday to 118.85 on Thursday.',
         chart('y', (20, 562, 330, 146), 'Yen per dollar, October 1998', [5, 8.6], [114, 139], [[134.5, '134.5'], [118.9, '118.9']], [[5, 'Mon 5'], [8, 'Thu 8']], pl=58, pr=16),
         series('ys', 'y', [[5, 134.54], [6, 131.15], [7, 123.97], [8, 118.85]], 'red', ms=1500)),
    step('That is 11.7% in three sessions, against a gap paying roughly 5% a year: about 2.3 years of income. The carry is real, and so is this. It is best understood as being paid to carry crash risk.',
         box('en', 366, 570, 218, 126, '−11.7% in 3 days\n≈ 2.3 years\nof carry', 'red', size=21)),
])
BOARD = dict(name='carryunwind', lesson='carry-trade', title='Up by the stairs, down by the lift', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=7)
