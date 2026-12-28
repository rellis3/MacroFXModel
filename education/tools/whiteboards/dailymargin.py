from ._wb import *

# ── Settled every evening (futures-contracts-ticks-margin) ───────────────────
# Illustrative: one MNQ ($2 a point) bought at 25,000, account $5,000, initial margin $4,400, maintenance $4,000.
# Settlements 25,100 / 24,700 / 24,450 / 24,800 -> 5,200 / 4,400 / 3,900 (call, +500 = 4,400) / 5,100.
CFG = dict(w=600, h=720, intro='One futures contract, four evenings. Watch the cash move before anyone closes the trade. Press play, or step through.', steps=[
    step('You buy one Micro Nasdaq future. Someone else sells it. You never meet: the clearing house stands between you, as buyer to every seller and seller to every buyer.',
         box('bu', 20, 20, 140, 64, 'you: long', 'blue', size=20), box('ch', 220, 20, 160, 64, 'clearing house', 'amber', size=20),
         box('se', 440, 20, 140, 64, 'seller: short', 'green', size=20), arrow('bu', 'ch'), arrow('se', 'ch')),
    step('The contract is worth $2 for each index point. At 25,000 that is $50,000. The smallest step, one tick, is 0.25 of a point: 50 cents.',
         box('no', 20, 108, 270, 64, 'one contract', 'blue', sub='$2 × 25,000 = $50,000', size=19),
         box('tk', 310, 108, 270, 64, 'one tick', 'purple', sub='0.25 × $2 = $0.50', size=19)),
    step('You have $5,000. You need $4,400 to open: the initial margin. The floor is $4,000: the maintenance margin. These figures are made up; real ones change all the time.',
         chart('c', (20, 196, 560, 320), 'Your account each evening', [0, 4.5], [3500, 5550],
               [[5000, '$5,000'], [4400, '$4,400'], [4000, '$4,000']], [[0, '25,000'], [1, '25,100'], [2, '24,700'], [3, '24,450'], [4, '24,800']], pl=74, pr=20),
         series('in', 'c', [[0, 4400], [4.5, 4400]], 'amber', dash=True, ms=600),
         series('mt', 'c', [[0, 4000], [4.5, 4000]], 'red', dash=True, ms=600),
         dot('d0', 'c', [0, 5000], 'start', 'blue', dx=12, dy=26, anchor='start')),
    step('Evening one. The index settles 100 points up, at 25,100. $200 arrives in your account tonight, from the seller, though nobody has closed anything.',
         series('s1', 'c', [[0, 5000], [1, 5200]], 'blue', ms=800)),
    step('Evening two. It settles 400 points lower. $800 goes the other way. You have $4,400.',
         series('s2', 'c', [[1, 5200], [2, 4400]], 'blue', ms=900)),
    step('Evening three. Another 250 points down costs $500. You settle at $3,900, under the floor. That is a margin call.',
         series('s3', 'c', [[2, 4400], [3, 3900]], 'red', ms=900),
         dot('mc', 'c', [3, 3900], 'margin call', 'red', dx=-12, dy=16, anchor='end')),
    step('You must pay back up to $4,400, the initial level, not just to the floor. That is $500. If you do not, the broker closes you here.',
         series('s4', 'c', [[3, 3900], [3, 4400]], 'amber', ms=500),
         box('py', 40, 536, 250, 64, 'pay in $500', 'amber', sub='back to $4,400', size=20),
         box('cl', 310, 536, 250, 64, 'or you are closed', 'red', sub='near the low', size=20)),
    step('Evening four. The index settles 350 points up. If you paid, $700 comes back and you have $5,100. If you did not, you missed it.',
         series('s5', 'c', [[3, 4400], [4, 5100]], 'green', ms=900)),
    step('You can be right in the end and still be out by Wednesday. So work out how far the price can go before you are asked for money: here, $1,000 of room ÷ $2 a point = 500 points.',
         icon('w', 'warn', 30, 622, 0.6, 'amber'),
         note('en', 335, 655, 'room = (account − floor) ÷ $ per point', 'purple', 21)),
])
BOARD = dict(name='dailymargin', lesson='futures-contracts-ticks-margin', title='One contract, settled every evening', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=6)
