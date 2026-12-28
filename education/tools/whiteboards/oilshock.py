from ._wb import *

# ── Small shortage, big move (oil-energy-markets) ───────────────────────────
# Rule: rise = shortage / (0.12 + 0.08), Baumeister and Hamilton 2024. Abqaiq: Brent futures closes 60.22 (13 Sep 2019),
# 69.02 (16 Sep), 58.89 (1 Oct). 2026: Brent spot (FRED DCOILBRENTEU) 71.32 on 27 Feb, 138.21 on 7 Apr.
CFG = dict(w=600, h=730, intro='Lose two barrels in a hundred and the price can jump by a tenth. Watch why, and what decides whether the jump lasts. Press play, or step through.', steps=[
    step('The world burns about 105 million barrels a day. Next week people still have to travel, whatever oil costs. So buyers hardly react.',
         icon('ho', 'house', 20, 14, 0.75, 'blue', 'still drives'), box('d', 130, 24, 210, 62, 'price up, buyers use', 'blue', sub='+10% → 1.2% less', size=20)),
    step('Producers cannot hurry either. New wells take months. Between them, a 10% rise closes a gap of only 2%.',
         icon('fa', 'factory', 20, 116, 0.75, 'green', 'slow to add'), box('s', 130, 126, 210, 62, 'price up, wells add', 'green', sub='+10% → 0.8% more', size=20)),
    step('Turn that round. If 2% of supply goes missing, the price has to rise about 10%: from $80 to $88. Lose 5% and it is 25%.',
         chart('r', (360, 14, 220, 190), 'Price rise', [0, 6], [0, 32], [[10, '10%'], [25, '25%']], [[2, '2% lost'], [5, '5%']], pl=44, pr=14),
         series('rs', 'r', [[0, 0], [6, 30]], 'amber', ms=1100), dot('r1', 'r', [2, 10], '', 'red'), dot('r2', 'r', [5, 25], '', 'red')),
    step('Two things can soften the blow: oil already in tanks, and spare wells that can be switched on. That is the cushion.',
         icon('ba', 'barrel', 60, 226, 0.75, 'purple', 'oil in tanks'), box('c', 200, 236, 370, 62, 'the cushion', 'purple', sub='stocks + spare wells', size=20)),
    step('September 2019. An attack at Abqaiq in Saudi Arabia stops 5.7 million barrels a day, about 5% of world supply. Brent jumps from $60.22 to $69.02 in one trading day.',
         chart('a', (20, 340, 275, 220), '2019: Brent futures, $', [0, 13], [54, 72], [[60.22, '60'], [69.02, '69']], [[1.4, '13 Sep'], [11.6, '1 Oct']], pl=38, pr=12),
         series('a1', 'a', [[0, 60.22], [1, 69.02]], 'red', ms=700)),
    step('But Saudi stocks keep exports moving, and repairs take weeks. By 1 October Brent is $58.89, lower than before the attack.',
         series('a2', 'a', [[1, 69.02], [2, 64.55], [3, 63.6], [4, 64.4], [5, 64.28], [6, 64.77], [7, 63.1], [8, 62.39], [9, 62.74], [10, 61.91], [11, 60.78], [12, 58.89]], 'green', ms=1500)),
    step('February 2026. War closes the Strait of Hormuz, the way out of the Gulf. This time the spare wells are stuck behind it. Brent goes from $71 to $138 in under six weeks.',
         chart('b', (305, 340, 275, 220), '2026: Brent spot, $', [0, 26], [54, 150], [[71.32, '71'], [138.21, '138']], [[3, '27 Feb'], [23, '7 Apr']], pl=42, pr=12),
         series('b1', 'b', [[0, 71.32], [1, 77.24], [5, 95.74], [9, 102.38], [13, 118.09], [16, 103.79], [20, 121.47], [22, 126.69], [26, 138.21]], 'red', ms=1600)),
    step('Same kind of news, opposite endings. The difference was not only how much oil was lost. It was for how long, and whether anything could replace it.',
         note('q', 300, 600, 'how much?   for how long?   replaced by what?', 'amber', 22)),
    step('Nobody knew the dates in advance. That is why a sudden oil move is a reason to stay small, whichever way you lean.',
         box('en', 40, 640, 520, 62, 'how long matters as much as how much', 'purple', size=21)),
])
BOARD = dict(name='oilshock', lesson='oil-energy-markets', title='Small shortage, big move: two oil shocks', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=8)
