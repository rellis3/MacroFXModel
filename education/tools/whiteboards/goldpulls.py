from ._wb import *

# ── What pulls on gold (gold-what-drives-it) ────────────────────────────────
# Rule: -10 x change in 10y real yield (DFII10) - 1 x change in broad dollar (DTWEXBGS). Gold: COMEX front-month closes.
# 2013 -28.2; 2022-24 +44.4; 2025 +64.4; 2026 to end Nov -15.6. March 2020: 1,674.50 (9 Mar) to 1,477.30 (18 Mar).
CFG = dict(w=600, h=720, intro='Gold earns nothing. So what sets its price, and how well do the usual reasons hold up? Press play, or step through.', steps=[
    step('Nearly all the gold ever mined is still here: about 224,200 tonnes. A year of mining adds about 1.6%. So the price is set by the people who hold it.',
         icon('g', 'gold', 20, 14, 0.8, 'amber', '224,200 t'), icon('m', 'factory', 160, 14, 0.8, 'blue', '+1.6% a year')),
    step('Gold pays nothing. A safe bond pays the real yield, what is left after inflation. The higher it is, the more you give up by holding gold.',
         box('ry', 300, 24, 280, 62, 'real yield up', 'blue', sub='gold costs more to hold', size=20)),
    step('Gold is priced in dollars. When the dollar rises, gold gets dearer for everyone else, and the dollar price tends to slip.',
         box('us', 300, 100, 280, 62, 'dollar up', 'green', sub='dearer for other buyers', size=20)),
    step('Try a rough rule: gold falls 10% for each point on real yields and 1% for each 1% on the dollar. In 2013 it says down 17%. Gold fell 28%. Right direction.',
         chart('c', (20, 184, 560, 270), 'The rule (blue) against what gold did (amber), %', [0.3, 8.7], [-66, 86], [[-40, '−40'], [0, '0'], [40, '40']], [[1.5, '2013'], [3.5, '2022–24'], [5.5, '2025'], [7.5, '2026*']], zero=True, pl=48),
         dict(bars='b1', chart='c', data=[[1.1, -17.4, '−17', 'blue'], [1.9, -28.2, '−28', 'amber']], bw=40, ms=1100)),
    step('From 2022 to 2024 real yields and the dollar both rose sharply. The rule says down 45%. Gold rose 44%.',
         dict(bars='b2', chart='c', data=[[3.1, -44.9, '−45', 'blue'], [3.9, 44.4, '+44', 'amber']], bw=40, ms=1200)),
    step('One reason people give: after Russia\'s reserves were frozen in 2022, central banks bought more than 1,000 tonnes a year for three years. It fits, but it cannot be proved.',
         icon('cb', 'bank', 60, 500, 0.75, 'purple', 'over 1,000 t a year', sym='$')),
    step('In 2025 the rule says up 10.5% and gold rose 64%. In 2026, up to the end of November, it says down 12% and gold fell 16%.',
         dict(bars='b3', chart='c', data=[[5.1, 10.5, '+10.5', 'blue'], [5.9, 64.4, '+64', 'amber'], [7.1, -12.3, '−12', 'blue'], [7.9, -15.6, '−16', 'amber']], bw=40, ms=1300),
         note('st', 500, 472, '* to end November', None, 15)),
    step('And in a panic? From 9 to 18 March 2020 gold fell 11.8%. People needed cash, and gold was easy to sell. It was at a record by August.',
         chart('p', (250, 486, 330, 158), 'Gold futures, March 2020', [0, 7], [1440, 1710], [[1674.5, '1,674'], [1477.3, '1,477']], [[0.5, '9 Mar'], [6.4, '18 Mar']], pl=56, pr=14),
         series('ps', 'p', [[0, 1674.5], [1, 1659.1], [2, 1641.4], [3, 1589.3], [4, 1515.7], [5, 1485.9], [6, 1524.9], [7, 1477.3]], 'red', ms=1500)),
    step('So name the driver you think is in charge before the move, and check afterwards. Quite often the honest answer is: none of them.',
         box('en', 30, 656, 540, 54, 'no single driver holds in every period', 'purple', size=21)),
])
BOARD = dict(name='goldpulls', lesson='gold-what-drives-it', title='What pulls on gold, and when it stops working', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=9)
