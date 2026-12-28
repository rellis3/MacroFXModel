from ._wb import *

# ── What a credit spread pays for, and the cushion under it (credit-spreads-cds) ──
# Worked example (illustrative): $100,000 at a 1.20% spread, 0.5% default a year, 40% recovery.
# March 2020 high-yield levels from FEDS Notes, 7 October 2020: about 4%, about 11% on 23 March, around 6% in early June.
CFG = dict(w=600, h=740, intro='Why a company pays more than a government to borrow, and what happens to that extra when things go wrong. Press play, or step through.', steps=[
    step('A government borrows at 4.00%. A company borrows for the same time at 5.20%. The extra 1.20% is the credit spread.',
         icon('gv', 'govt', 20, 12, 0.7, 'blue', '4.00%'), icon('co', 'factory', 150, 12, 0.7, 'red', '5.20%'),
         box('sp', 290, 24, 290, 60, 'credit spread', 'red', sub='5.20% − 4.00% = 1.20%', size=20)),
    step('Lend $100,000 and the spread brings in $1,200 a year. Now suppose one company in 200 defaults each year, and lenders lose 60% when it does. That costs $300 a year on average.',
         chart('b', (20, 116, 560, 180), 'Where $1,200 a year goes', [0.4, 2.6], [0, 1180], [[300, '$300'], [900, '$900']], [[1, 'expected loss'], [2, 'pay for risk']], pl=56, pr=16),
         dict(bars='b1', chart='b', data=[[1, 300, '$300', 'red']], bw=90, ms=800)),
    step('The other $900 is pay for taking the risk. Defaults come together, in bad times, and a single one costs $60,000.',
         dict(bars='b2', chart='b', data=[[2, 900, '$900', 'amber']], bw=90, ms=800)),
    step('Turn the sum round. Divide the spread by the share you lose and you get the default rate in the price: 2% a year. It is too high to be a forecast, because the pay for risk is mixed in.',
         note('rr', 300, 322, '1.20% ÷ 0.60 = 2% a year', 'purple', 22)),
    step('Now look inside the company. It owns 100 and owes 80. Lenders are paid first, so the 20 that belongs to shareholders is a cushion under them.',
         box('d1', 30, 392, 120, 92, 'debt', 'blue', sub='80', size=20), box('e1', 30, 346, 120, 44, 'shares 20', 'green', size=19)),
    step('The business loses 10%. It is worth 90, the debt is still 80, and the shares have halved to 10. The cushion is thinner, so lenders ask for a wider spread.',
         box('d2', 180, 392, 120, 92, 'debt', 'blue', sub='80', size=20), box('e2', 180, 358, 120, 32, 'shares 10', 'amber', size=17),
         note('cu', 455, 420, 'thinner cushion,\nwider spread', 'red', 20)),
    step('You can insure the debt. With a credit default swap you pay a premium, and if there is a credit event you are paid the loss. For Lehman in 2008 that was 91.375 cents on the dollar.',
         icon('sh', 'shield', 326, 338, 0.5, 'green'), note('cd', 478, 366, 'CDS: Lehman paid 91.375c', 'green', 17)),
    step('In March 2020 the high-yield spread went from about 4% to about 11%, as everyone rushed for cash.',
         chart('m', (20, 500, 560, 180), 'US high-yield spread, 2020 (sketch between dated levels)', [0, 10], [2, 13.5], [[4, '4%'], [6, '6%'], [11, '11%']], [[1, 'Feb'], [4, '23 Mar'], [9, 'early Jun']], pl=50, pr=20),
         series('m1', 'm', [[0, 4], [1.5, 4], [2.5, 6.5], [4, 11]], 'red', ms=1300)),
    step('On 23 March the Federal Reserve said it would buy company bonds. The spread fell to around 6% by early June. The first purchase came only on 12 May, so a promise did much of the work.',
         series('m2', 'm', [[4, 11], [5.5, 8.5], [7, 7.2], [9, 6]], 'green', ms=1300)),
    step('Shares made their low that same day. Credit and shares describe the same companies, so they tend to turn together. A wide spread says lenders are worried now, not what comes next.',
         note('en', 300, 714, 'a reading of worry now, not a forecast', 'purple', 21)),
])
BOARD = dict(name='defaultprice', lesson='credit-spreads-cds', title='What a credit spread pays for', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=9)
