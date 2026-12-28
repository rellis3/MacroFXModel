from ._wb import *

# ── The slope, the slide and the day oil went below zero (futures-curve-roll) ─
# Illustrative curve: spot 70, r 4%, u 3%, y 0 -> 75.08 at 12 months; y 12% -> 66.59. Roll example: next month 71, spot 70.
# Real settlements (CFTC interim staff report): 17 April 2020 May 18.27, June 25.03; 20 April May -37.63, June 20.43.
CFG = dict(w=600, h=740, intro='Why later oil has a different price, what the slope does to a holder, and what happens when the tanks are full. Press play, or step through.', steps=[
    step('Oil costs $70 today. To deliver a barrel in a year you could buy it now, borrow the money and rent a tank.',
         icon('b', 'barrel', 20, 14, 0.75, 'amber', '$70 today'),
         box('r', 150, 26, 200, 60, '+ interest', 'amber', sub='4% a year', size=19),
         box('u', 370, 26, 200, 60, '+ storage', 'red', sub='3% a year', size=19)),
    step('So a barrel for next year is worth about $75.08. Later costs more: that is contango. Nobody has to expect oil to rise.',
         chart('c', (20, 122, 560, 230), 'The futures curve (illustrative)', [0, 13.6], [63.5, 78.5],
               [[70, '$70'], [75.08, '$75.08'], [66.59, '$66.59']], [[0, 'spot'], [6, '6 months'], [12, '12 months']], pl=74, pr=16),
         series('sp', 'c', [[0, 70], [13.6, 70]], 'blue', dash=True, ms=500),
         series('up', 'c', [[0, 70], [3, 71.24], [6, 72.49], [9, 73.77], [12, 75.08]], 'red', ms=1100),
         cnote('cu', 'c', [6, 74.6], 'contango', 'red')),
    step('If oil is badly wanted now, having it in hand is worth paying for. Take off 12% a year for that and next year falls to $66.59. Later costs less: backwardation.',
         series('dn', 'c', [[0, 70], [3, 69.13], [6, 68.27], [9, 67.42], [12, 66.59]], 'green', ms=1100),
         cnote('cd', 'c', [6, 65.9], 'backwardation', 'green')),
    step('Every contract must meet the spot price on its last day. If oil stays at $70, the red one slides down and its buyer loses $5.08. The green one climbs and its buyer gains $3.41.',
         series('ud', 'c', [[12, 75.08], [12, 70]], 'red', dash=True, ms=700),
         series('dd', 'c', [[12, 66.59], [12, 70]], 'green', dash=True, ms=700)),
    step('To stay in, you roll: sell the old month at $70, buy the next at $71. That swap loses nothing. They are two different contracts, each at a fair price.',
         box('o', 20, 372, 170, 60, 'sell old', 'amber', sub='$70', size=19), box('n', 230, 372, 170, 60, 'buy next', 'amber', sub='$71', size=19),
         arrow('o', 'n'), note('z', 498, 402, 'lost today: $0', 'green', 19)),
    step('The loss comes while you hold. The $71 contract slides to $70 by its last day: $1,000 on 1,000 barrels. After twelve months of that you are $12,000 down and oil has not moved.',
         note('l', 300, 458, 'each month held: −$1,000 · a year: −$12,000', 'red', 20)),
    step('Now a real curve. On Friday 17 April 2020 US oil for May settled at $18.27 and for June at $25.03. Demand had collapsed and the tanks were filling.',
         chart('m', (20, 480, 330, 210), 'WTI, $ a barrel', [0.5, 2.5], [-46, 36], [[0, '0'], [-37.63, '−37.63']], [[1, 'Fri 17 Apr'], [2, 'Mon 20 Apr']], zero=True, pl=62, pr=12),
         dot('m1', 'm', [1, 18.27], 'May', 'red', dx=-8, dy=18, anchor='end'),
         dot('j1', 'm', [1, 25.03], 'June', 'green', dx=-8, dy=-10, anchor='end')),
    step('On Monday the May contract settled at minus $37.63. Holders with nowhere to put the oil paid to be rid of it. June settled at $20.43.',
         series('ms', 'm', [[1, 18.27], [2, -37.63]], 'red', ms=1300),
         series('js', 'm', [[1, 25.03], [2, 20.43]], 'green', ms=700)),
    step('Staying in May lost $55,900 on one contract. Rolling into the dearer June on Friday lost $4,600.',
         box('a', 370, 500, 210, 64, 'stayed in May', 'red', sub='−$55,900', size=19),
         box('k', 370, 584, 210, 64, 'rolled on Friday', 'green', sub='−$4,600', size=19)),
    step('You never own "oil". You own one contract on a curve, and the slope is part of your result.',
         note('en', 300, 716, 'you own a contract, not the oil price', 'purple', 21)),
])
BOARD = dict(name='rollslide', lesson='futures-curve-roll', title='The slope, the slide and oil below zero', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=5)
