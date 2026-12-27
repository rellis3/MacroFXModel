from ._wb import *

# ── Size from the stop, and what losing runs do (stops-volatility-targeting) ─
# Worked example: $10,000, 1% risk, ATR 80 pips, 1.5 × ATR stop, $10 a pip a lot. Runs: 0.99^n and 0.95^n.
def run(r): return [[n, round(100 * (1 - r) ** n, 1)] for n in range(11)]
CFG = dict(w=600, h=720, intro='Most people pick a size, then a stop. This does it the other way round, and shows why the small number matters. Press play, or step through.', steps=[
    step('Start with the loss, not the size. You have $10,000 and decide that one wrong idea may cost you 1% of it: $100.',
         icon('pg', 'piggy', 20, 14, 0.75, 'blue', '$10,000', sym='$'),
         box('rk', 130, 26, 190, 66, 'risk 1%', 'amber', sub='$100', size=21)),
    step('Next, ask the market how much it normally moves. Its average daily range, the ATR, is 80 pips. A stop closer than that gets hit by ordinary noise.',
         icon('rl', 'scales', 350, 14, 0.75, 'purple', 'ATR 80 pips')),
    step('Put the stop one and a half normal days away: 1.5 × 80 = 120 pips. If the price gets there, the idea was probably wrong.',
         box('st', 440, 26, 146, 66, 'stop', 'red', sub='120 pips', size=21)),
    step('Now the size is just arithmetic. $100 ÷ (120 pips × $10 a pip for a full lot) = 0.083. Round down to 0.08 lots.',
         box('sz', 130, 138, 340, 72, '$100 ÷ (120 × $10)', 'green', sub='= 0.083 → 0.08 lots', size=21)),
    step('A wilder market would need a wider stop, so the same $100 buys a smaller size. The loss stays the same; only the size moves.',
         note('wd', 300, 236, 'stop twice as wide → half the size → same $100', 'green', 19)),
    step('Why only 1%? Because losses come in runs. Here is the account after each loss in a row, risking 1% each time. After ten, 90.4% is left.',
         chart('r', (20, 262, 560, 260), 'Account left after losses in a row', [0, 10], [40, 108], [[100, '100%'], [80, '80%'], [60, '60%']], [[0, '0'], [5, '5'], [10, '10 losses']], pl=60, pr=76),
         series('r1', 'r', run(0.01), 'green', ms=1500),
         dot('d1', 'r', [10, 90.4], '90.4%', 'green', dx=8, dy=0, anchor='start')),
    step('The same ten losses at 5% each leave 59.9%. To get back to where you started you would need a gain of about 67%.',
         series('r5', 'r', run(0.05), 'red', ms=1500),
         dot('d5', 'r', [10, 59.9], '59.9%', 'red', dx=8, dy=0, anchor='start')),
    step('A whole portfolio can use the same idea: when markets get twice as wild, hold half as much. That is volatility targeting. It steadies the risk. Whether it also raises returns is disputed.',
         box('vt', 40, 542, 520, 62, 'exposure = target volatility ÷ actual volatility', 'purple', size=19)),
    step('One warning. A stop is an order, not a guarantee. If the price jumps past it you lose more than planned. And if everyone cuts at the same moment, as on 5 February 2018, the cutting itself moves the price.',
         icon('w', 'warn', 40, 624, 0.66, 'red'),
         note('en', 330, 660, 'price can jump over a stop', 'red', 21)),
])
BOARD = dict(name='sizing', lesson='stops-volatility-targeting', title='Size from the stop, and why losing runs matter', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=7)
