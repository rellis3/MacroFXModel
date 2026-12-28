from ._wb import *

# ── Two minus signs and no recession (growth-gdp-pmi) ────────────────────────
# BEA first prints 2022: Q1 -1.4% (28 Apr), Q2 -0.9% (28 Jul). As published in December 2026: Q1 -1.0%, Q2 +0.6%.
CFG = dict(w=600, h=720, intro='The year the US printed two falling quarters, kept hiring, and later found that one of the falls was not there. Press play, or step through.', steps=[
    step('A popular rule says two falling quarters in a row make a recession. In the US it is only a rule of thumb.',
         box('r', 20, 20, 260, 76, 'rule of thumb', 'amber', sub='two falling quarters', size=20)),
    step('The US call belongs to a committee of economists at the National Bureau of Economic Research, the NBER. It looks at income, jobs, spending, sales and production.',
         box('n', 320, 20, 260, 76, 'the NBER committee', 'green', sub='jobs, income, sales, output', size=20)),
    step('In 2022 the first quarter printed −1.4%. Then the second printed −0.9%. Both are annual rates: the pace for a whole year if the quarter had carried on.',
         chart('c', (20, 116, 280, 220), 'First prints, 2022, %', [0.4, 2.6], [-2, 1], [[0, '0'], [-1, '−1']], [[1, 'Q1'], [2, 'Q2']], zero=True, pl=40, pr=8),
         dict(bars='b', chart='c', data=[[1, -1.4, '−1.4', 'red'], [2, -0.9, '−0.9', 'red']], bw=62, ms=1100)),
    step('Two minus signs. But look at the people. Unemployment went from 4.0% in January to 3.6% in June, and about 2.5 million jobs were added in six months.',
         icon('cr', 'crowd', 390, 120, 0.8, 'green', 'still being hired'),
         note('u', 445, 252, 'unemployment 4.0% → 3.6%', 'green', 19), note('j', 445, 282, 'about +2.5 million jobs', 'green', 19)),
    step('And look inside the first quarter. Households spent more. Trade took 3.2 points off, partly because imports jumped, and imports are subtracted.',
         note('tr', 445, 318, 'Q1: spending up, trade −3.2', 'blue', 19)),
    step('Then the second quarter was revised. −0.9% became −0.6% in August 2022, then +0.3% in September 2024. In December 2026 it reads +0.6%.',
         chart('v', (20, 356, 560, 200), 'The second quarter of 2022, as published over time, %', [0.4, 4.6], [-1.5, 1.2], [[0, '0']], [[1, 'Jul 2022'], [2, 'Aug 2022'], [3, 'Sep 2024'], [4, 'Dec 2026']], zero=True, pl=40, pr=10),
         dict(bars='vb', chart='v', data=[[1, -0.9, '−0.9', 'red'], [2, -0.6, '−0.6', 'red'], [3, 0.3, '+0.3', 'green'], [4, 0.6, '+0.6', 'green']], bw=66, ms=1300)),
    step('The NBER never dated a recession in 2022. The first quarter still reads as a fall, −1.0%, so on today\'s figures there was one minus sign, not two.',
         note('o', 300, 594, 'today: Q1 −1.0%, Q2 +0.6%, no NBER recession', 'purple', 20)),
    step('The first print is a first draft. Ask what drove it, check it against jobs, and leave room for the revision.',
         box('en', 40, 626, 520, 68, 'a first draft, not the final answer', 'amber', size=22)),
])
BOARD = dict(name='twominuses', lesson='growth-gdp-pmi', title='Two minus signs and no recession', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 08</span></div>\n  <h2>It actually happened', deck_after=9)
