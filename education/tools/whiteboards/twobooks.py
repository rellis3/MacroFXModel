from ._wb import *

# ── The books balance; then oil falls (balance-of-payments-terms-of-trade) ───
# Worked example: current account -70, capital +1, financial +67, errors +2. Oil: Brent 115.19 (19 Jun 2014) to 45.13
# (13 Jan 2015); only the ends are data. Currencies: 19 Jun 2014 to 30 Jan 2015.
CFG = dict(w=600, h=730, intro='A country spends more than it earns. Someone always covers the gap. Then the price of what it sells collapses. Press play, or step through.', steps=[
    step('An invented country sells goods and services to the world, and buys some back. Ships leave with exports; ships arrive with imports.',
         icon('ho', 'factory', 20, 14, 0.8, 'blue', 'the country'),
         icon('wd', 'globe', 500, 14, 0.8, 'purple', 'the world'),
         icon('s1', 'ship', 130, 26, 0.6, 'green'), move('s1', 410, 26, 1300)),
    step('This year it paid out 70 billion more than it earned. That is a current account deficit of 70.',
         dict(hide='s1'),
         box('ca', 170, 30, 260, 62, 'current account', 'red', sub='−70', size=20)),
    step('Nobody ships goods for nothing. Foreigners took shares, bonds, factories and loans worth 64, and the central bank sold 3 of its foreign currency: 67 in all. With 1 from capital transfers and 2 of measuring errors, it comes to exactly 70.',
         chart('b', (20, 130, 560, 200), 'Where the 70 came from (billions)', [0.4, 4.6], [-112, 108], [[0, '0']], [], zero=True, pl=36, pr=16),
         dict(bars='bb', chart='b', data=[[1, -70, '−70', 'red'], [2, 67, '+67', 'green'], [3, 1, '+1', 'green'], [4, 2, '+2', 'amber']], bw=56, ms=1200),
         cnote('l1', 'b', [1, 22], 'deficit', 'red'), cnote('l2', 'b', [2, -24], 'assets sold', 'green'),
         cnote('l3', 'b', [3, -24], 'capital', 'green'), cnote('l4', 'b', [4, -24], 'errors', 'amber')),
    step('The two sides always add to zero. A deficit is not a bill waiting to be paid. It has already been financed. The question is by whom, and whether they will keep doing it.',
         note('z', 300, 352, '−70 + 67 + 1 + 2 = 0', 'green', 21)),
    step('Steady owners, such as companies that built factories, tend to stay. Short-term loans can leave in a week, and then the currency has to fall. That is a sudden stop.',
         icon('f1', 'factory', 60, 372, 0.6, 'green'), note('f2', 205, 402, 'tends to stay', 'green', 19),
         icon('g1', 'cash', 330, 372, 0.6, 'red', sym='$'), note('g2', 480, 402, 'can leave fast', 'red', 19)),
    step('Now the price of what a country sells. Take an oil exporter. In June 2014 a barrel fetched $115. By January 2015 it fetched $45: 61% less for the same barrel.',
         chart('o', (20, 456, 280, 200), 'Brent oil (approx. path)', [0, 7], [30, 128], [[115, '$115'], [45, '$45']], [[0.6, 'Jun 14'], [6.3, 'Jan 15']], pl=56, pr=14),
         series('os', 'o', [[0, 115.2], [2, 103], [3.5, 86], [5.2, 72], [6, 57], [6.9, 45.1]], 'red', ms=1600)),
    step('Its export prices fell against its import prices. That ratio is called the terms of trade. The country works just as hard and can afford less from abroad.',
         note('tt', 300, 678, 'terms of trade = export prices ÷ import prices', 'amber', 20)),
    step('The currencies followed. By the end of January the Canadian dollar had lost 14.8% against the US dollar and the Norwegian krone 21.0%.',
         chart('k', (316, 456, 264, 200), 'Against the US dollar, %', [0.4, 2.6], [-29, 9], [[0, '0']], [], zero=True, pl=34, pr=10),
         dict(bars='kb', chart='k', data=[[1, -14.8, '−14.8', 'red'], [2, -21, '−21.0', 'red']], bw=60, ms=1200),
         cnote('k1', 'k', [1, 4], 'Canada', 'red'), cnote('k2', 'k', [2, 4], 'Norway', 'red')),
    step('Treat all this as slow background. It helps explain where a currency sits over years. Over months, models like this have not reliably beaten simply guessing "no change".',
         note('en', 300, 710, 'a backdrop, not a timing tool', 'purple', 21)),
])
BOARD = dict(name='twobooks', lesson='balance-of-payments-terms-of-trade', title='Who covers the gap, and what cheap oil does', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=7)
