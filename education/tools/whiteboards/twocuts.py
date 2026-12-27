from ._wb import *

# ── One yield, cut two ways (real-yields-term-premium) ───────────────────────
# 2013: 1 May 1.66 / TIPS -0.64 / breakeven 2.30; 5 Sep 2.98 / 0.92 / 2.06. Kim-Wright -0.17 to +0.60, ACM +0.26 to +1.57.
CFG = dict(w=600, h=720, intro='"Yields rose." It can mean three different things. Cut one yield two ways to see which. Press play, or step through.', steps=[
    step('You lend the US government money for ten years. In May 2013 it paid you 1.66% a year. That is the yield.',
         icon('g', 'govt', 20, 14, 0.75, 'blue', 'US Treasury'),
         box('y', 150, 24, 250, 66, '10-year yield', 'blue', sub='1.66%', size=21),
         icon('you', 'person', 505, 14, 0.75, None, 'you')),
    step('First cut. Some of that only makes up for rising prices. There is a second kind of bond that protects you from inflation, so its yield is the real one. It paid −0.64%: you were losing a little each year after inflation.',
         note('c1', 20, 138, 'Cut 1', 'purple', 21, 'start'),
         box('re', 90, 118, 220, 62, 'real yield', 'purple', sub='−0.64%', size=20)),
    step('The difference between the two is the breakeven, 2.30%. It is a rough guide to the inflation people expect. It is not a clean forecast, because the two bonds are not equally easy to sell.',
         box('be', 350, 118, 230, 62, 'breakeven', 'amber', sub='+2.30%', size=20),
         note('pl', 330, 150, '+', None, 24)),
    step('That spring the Federal Reserve, the US central bank, was buying $85 billion of bonds a month. On 22 May its chairman said it might slow down. It said nothing about raising its interest rate.',
         icon('mp', 'megaphone', 30, 200, 0.6, 'red'),
         note('mb', 340, 232, 'the Fed may buy fewer bonds', 'red', 21)),
    step('In four months the yield went from 1.66% to 2.98%.',
         chart('c', (20, 276, 560, 210), '10-year yields, 1 May to 5 Sep 2013', [0, 1], [-1.3, 3.7], [[0, '0%'], [2, '2%']], [[0.05, '1 May'], [0.95, '5 Sep']], zero=True, pl=50, pr=86),
         series('n', 'c', [[0, 1.66], [1, 2.98]], 'blue', ms=1300),
         dot('n1', 'c', [1, 2.98], '2.98', 'blue', dx=10, dy=0, anchor='start'),
         dict(count='y', **{'from': 1.66, 'to': 2.98, 'dp': 2, 'suf': '%', 'ms': 1300})),
    step('Was it inflation? No. The real yield rose even more, from −0.64% to +0.92%, and the breakeven slipped to 2.06%. All of the rise was in the real part.',
         series('r', 'c', [[0, -0.64], [1, 0.92]], 'purple', ms=1300),
         dot('r1', 'c', [1, 0.92], '0.92', 'purple', dx=10, dy=0, anchor='start'),
         dict(count='re', **{'from': -0.64, 'to': 0.92, 'dp': 2, 'suf': '%', 'ms': 1300}), dict(sub='be', text='+2.06%')),
    step('Second cut. Any long yield is also the average short rate people expect, plus extra pay for tying money up in a bond whose price swings. That extra is the term premium.',
         note('c2', 20, 522, 'Cut 2', 'green', 21, 'start'),
         box('ps', 90, 502, 220, 56, 'expected short rates', 'blue', size=19), box('tp', 350, 502, 230, 56, 'term premium', 'green', size=20),
         note('p2', 330, 530, '+', None, 24)),
    step('You cannot see the term premium, only estimate it. The two standard models put most of the 2013 rise there: up 0.77 points in one, 1.31 in the other. They agree on the direction, not on the level.',
         chart('m', (20, 574, 330, 136), 'Term premium, rise (points)', [0.4, 2.6], [0, 1.95], [[1, '1']], [], pl=36, pr=12),
         dict(bars='mb2', chart='m', data=[[1, 0.77, '+0.77', 'green'], [2, 1.31, '+1.31', 'green']], bw=70, ms=1000)),
    step('So "yields rose" in 2013 meant: not inflation, and mostly not a higher policy rate. Lenders wanted more pay to hold long bonds once the biggest buyer hinted at leaving.',
         box('en', 368, 584, 212, 118, 'same headline,\ndifferent cause', 'amber', size=21)),
])
BOARD = dict(name='twocuts', lesson='real-yields-term-premium', title='One yield, cut two ways: the 2013 taper tantrum', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 06</span></div>\n  <h2>It actually happened', deck_after=6)
