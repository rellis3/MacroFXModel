from ._wb import *
from math import comb

# ── Is it luck? (hypothesis-testing-p-values) ──
# Exact fair coin, 100 flips: P(>=60 or <=40) = 5.7%. Trades: mean +0.12 R, SD 1.2 R; 100 -> t 1.0, p 0.32; 400 -> t 2.0, p 0.046.
# Sample size: (1.96 + 0.84)^2 x SD^2 / edge^2 = 3,140 at 0.05 R and SD 1 R; power with 400 trades 17%.
_b = lambda k: round(comb(100, k) / 2 ** 100 * 100, 3)
CFG = dict(w=600, h=740, intro='A coin, a strategy, and one question: how easily could luck have done this? Press play, or step through.', steps=[
    step('Flip a fair coin 100 times. Mostly you land close to 50 heads. Each bar is how often you get that number.',
         chart('h', (20, 14, 560, 190), 'Heads in 100 flips of a fair coin', [33, 67], [0, 9.4], [], [[40, '40'], [50, '50'], [60, '60']], pl=20, pr=20),
         dict(bars='m', chart='h', data=[[k, _b(k), '', 'blue'] for k in range(41, 60)], bw=10, ms=900)),
    step('You get 60. How often would a fair coin land at least that far from 50, on either side? Add the red bars: 5.7%. That is the p-value.',
         dict(bars='r', chart='h', data=[[k, _b(k), '', 'red'] for k in list(range(34, 41)) + list(range(60, 67))], bw=10, ms=900),
         note('p', 480, 70, 'p = 5.7%', 'red', 24)),
    step('It asks how odd the result is if nothing is going on. It is not the chance that your idea is wrong, not the size of the effect, and not the chance it will repeat.',
         box('d', 40, 222, 520, 56, '\u201cif nothing were going on, how odd is this?\u201d', 'blue', size=20)),
    step('Now a strategy. 100 trades average +0.12 R, where R is what you risk, and single trades vary by 1.2 R. Luck alone moves that average by 1.2 ÷ √100 = 0.12.',
         box('a', 40, 300, 240, 64, '100 trades', 'red', sub='0.12 ÷ 0.12 = 1.0', size=20)),
    step('So the result is one unit of luck from zero: t = 1.0. A strategy with no edge does that about one time in three. With 400 trades and the same average, luck shrinks by half and t = 2.0.',
         box('b', 320, 300, 240, 64, '400 trades', 'green', sub='0.12 ÷ 0.06 = 2.0', size=20), arrow('a', 'b')),
    step('Draw the range of true values that fits. With 100 trades it includes zero. With 400 it only just clears it, before costs.',
         dict(line='z', points=[[220, 386], [220, 470]], width=2), note('z0', 220, 490, 'zero', None, 17),
         dict(line='i1', points=[[148, 408], [442, 408]], tone='red', width=6), note('t1', 512, 414, '100 trades', 'red', 18),
         dict(line='i2', points=[[222, 450], [368, 450]], tone='green', width=6), note('t2', 440, 456, '400 trades', 'green', 18)),
    step('How many trades do you need? Say the true edge is 0.05 R and trades vary by 1 R. With 400 trades the test finds it only 17% of the time.',
         chart('n', (20, 508, 560, 150), 'Chance of finding a real 0.05 R edge, %', [0.4, 2.6], [0, 112], [], [[1, '400 trades'], [2, '3,140 trades']], pl=20, pr=20),
         dict(bars='q1', chart='n', data=[[1, 17, '17', 'amber']], bw=80, ms=900)),
    step('For an 80% chance you need about 3,140 trades. Work that out before you start. Then take off costs, count separate bets, and count how many ideas you tried.',
         dict(bars='q2', chart='n', data=[[2, 80, '80', 'green']], bw=80, ms=900),
         note('en', 300, 702, 'sample size first, then the test', 'purple', 22)),
])
BOARD = dict(name='isitluck', lesson='hypothesis-testing-p-values', title='Is it luck? A coin, a strategy and 3,140 trades', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 07</span></div>\n  <h2>It actually happened', deck_after=8)
