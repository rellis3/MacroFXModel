from ._wb import *

# ── Two ways to borrow a dollar (cross-currency-basis) ───────────────────────
# Worked example: spot 1.1000, forward 1.1060, 5.00% dollars, 3.00% euros. Direct repay 101,250,000; swap 101,299,545.45.
CFG = dict(w=600, h=730, intro='A European bank needs dollars for three months. There are two ways to get them, and they do not cost the same. Press play, or step through.', steps=[
    step('A European bank needs $100 million for three months.',
         icon('eb', 'bank', 20, 14, 0.8, 'blue', 'European bank', sym='€'),
         box('nd', 170, 26, 300, 60, 'needs $100,000,000', 'amber', size=21)),
    step('Route 1: borrow the dollars directly at 5% a year. After a quarter it repays $101,250,000.',
         box('r1', 20, 134, 270, 66, 'Route 1: borrow dollars', 'blue', sub='5.00% a year', size=19),
         box('p1', 340, 134, 240, 66, 'pay back', 'blue', sub='$101,250,000', size=19), arrow('r1', 'p1')),
    step('Route 2: borrow euros at home at 3%: €90,909,091. Then swap them for dollars today at 1.1000. Now it has its $100 million.',
         box('r2', 20, 234, 270, 66, 'Route 2: borrow euros, swap', 'purple', sub='€90,909,091 at 3%', size=18),
         icon('e', 'cash', 150, 302, 0.5, 'purple', '€', sym='€', lsize=17), move('e', 300, 302, 1000)),
    step('The swap also fixes the way back. In three months the bank returns dollars and gets its euros, at a rate agreed today: 1.1060.',
         icon('fw', 'scroll', 400, 302, 0.5, 'amber', 'back at 1.1060', lsize=17)),
    step('With interest it owes €91,590,909, and buying those at 1.1060 costs $101,299,545.',
         box('p2', 340, 234, 240, 66, 'pay back', 'purple', sub='$101,299,545', size=19), arrow('r2', 'p2')),
    step('So hidden inside the swap is a dollar interest rate: about 5.20% a year, against 5.00% directly.',
         chart('b', (20, 384, 270, 170), 'Dollar rate, % a year', [0.4, 2.6], [4.7, 5.38], [[5, '5.00'], [5.2, '5.20']], [[1, 'direct'], [2, 'swap']], pl=52),
         series('b1', 'b', [[0.7, 5.0], [1.3, 5.0]], 'blue', width=8, ms=500), series('b2', 'b', [[1.7, 5.198], [2.3, 5.198]], 'purple', width=8, ms=500)),
    step('The gap is the cross-currency basis: 5.00 − 5.20 = −0.20%. Negative means dollars cost extra through the swap. Here, $49,545 more for one quarter.',
         box('ba', 310, 396, 270, 66, 'the basis', 'red', sub='−0.20% a year', size=20),
         note('mo', 445, 490, '$49,545 extra', 'red', 20)),
    step('Before 2007 banks would step in, pocket the difference and close the gap. Now doing that uses up their limited balance sheets, so it stays open, and gets wider when everybody wants dollars.',
         note('wh', 445, 528, 'closing it uses up\nscarce bank balance sheet', 'amber', 18)),
    step('March 2020: everybody wanted dollars. The gap widened several-fold in days. The Federal Reserve lent dollars to other central banks, who passed them on: $206 billion by 25 March and $449 billion at the peak in May.',
         chart('l', (20, 570, 560, 130), 'Dollars lent through swap lines, $bn', [0.4, 3.6], [0, 640], [[0, '0']], [[1, '18 Mar'], [2, '25 Mar'], [3, '27 May']], pl=36),
         dict(bars='lb', chart='l', data=[[1, 0.045, '0.05', 'green'], [2, 206, '206', 'green'], [3, 448.9, '449', 'green']], bw=80, ms=1300)),
    step('Once dollars could be had, the gap closed. The basis is a price tag for dollar shortage. Just check the calendar first: it also jumps at quarter-ends, for bookkeeping reasons.',
         note('en', 300, 716, 'a price tag for scarce dollars (check for quarter-end)', 'green', 19)),
])
BOARD = dict(name='swapdollar', lesson='cross-currency-basis', title='Two ways to borrow a dollar', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=5)
