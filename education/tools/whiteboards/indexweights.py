from ._wb import *

# ── How an index is weighted (equity-indices-basics) ─────────────────────────
# Invented companies: Alpha $100 x 1,000m x 80% = $80bn, Beta $50 x 1,000m = $50bn, Gamma $400 x 50m = $20bn.
# Real figures: ten largest lines 36.9% of the S&P 500 (end Nov 2026); 27 Jan 2025 S&P -1.5%, equal weight +0.1%, Dow +0.7%.
CFG = dict(w=600, h=720, intro='An index is a rule for averaging share prices. Watch the same three companies give different answers under different rules. Press play, or step through.', steps=[
    step('Three companies. Take the share price, times the number of shares, times the part outside investors can buy. That is what each one is worth to the index.',
         box('a', 20, 16, 176, 70, 'Alpha', 'blue', sub='$80bn', size=22), box('b', 212, 16, 176, 70, 'Beta', 'green', sub='$50bn', size=22),
         box('g', 404, 16, 176, 70, 'Gamma', 'amber', sub='$20bn', size=22)),
    step('Each company\'s weight is its share of the $150 billion total: 53%, 33% and 13%.',
         chart('w', (20, 108, 270, 200), 'Weight by market value, %', [0.4, 3.6], [0, 90], [[0, '0'], [50, '50']], [[1, 'Alpha'], [2, 'Beta'], [3, 'Gamma']], pl=40),
         dict(bars='wb', chart='w', data=[[1, 53.3, '53', 'blue'], [2, 33.3, '33', 'green'], [3, 13.3, '13', 'amber']], bw=48, ms=1000)),
    step('A company moves the index by its weight times its own move. Alpha rises 10%, so the index gains 53.3% × 10% = 5.33%.',
         note('f', 300, 336, 'effect = weight × move', 'purple', 22)),
    step('The Dow uses another rule: the share price alone. Prices of 100, 50 and 400. Now Gamma, the smallest company, is 73%.',
         chart('p', (310, 108, 270, 200), 'Weight by share price, %', [0.4, 3.6], [0, 90], [[0, '0'], [50, '50']], [[1, 'Alpha'], [2, 'Beta'], [3, 'Gamma']], pl=40),
         dict(bars='pb', chart='p', data=[[1, 18.2, '18', 'blue'], [2, 9.1, '9', 'green'], [3, 72.7, '73', 'amber']], bw=48, ms=1000)),
    step('Gamma splits its shares 4-for-1. The company is worth the same, but its price drops to 100 and its weight in a price index falls from 73% to 40%. The divisor is cut so the level does not move.',
         box('s', 60, 356, 480, 58, 'split: 73% → 40% by price', 'red', sub='by market value: still 13%', size=20)),
    step('In a real index the giants dominate. At the end of November 2026 the ten largest lines were 36.9% of the S&P 500. Counted equally, ten of 500 would be 2%.',
         box('t', 20, 432, 270, 66, 'ten largest lines', 'amber', sub='36.9% of the S&P 500', size=20)),
    step('On 27 January 2025 Nvidia, about 7% of the index, fell about 17%. That is 1.2% off the index from one share.',
         icon('d', 'down', 30, 514, 0.8, 'red', 'Nvidia −17%'), note('n', 215, 556, '7% × −17%\n= −1.2%', 'red', 21)),
    step('The S&P 500 lost 1.5%. Yet about 70% of its shares rose, the equal-weighted version gained about 0.1% and the Dow gained 0.7%.',
         chart('r', (310, 432, 270, 200), '27 January 2025, %', [0.4, 3.6], [-2.1, 1.3], [[0, '0']], [[1, 'S&P 500'], [2, 'equal'], [3, 'Dow']], zero=True, pl=34),
         dict(bars='rb', chart='r', data=[[1, -1.5, '−1.5', 'red'], [2, 0.1, '+0.1', 'purple'], [3, 0.7, '+0.7', 'green']], bw=48, ms=1200)),
    step('So when somebody says the market fell, ask who. An index is a weighted average. It is not a head count.',
         box('en', 40, 648, 520, 58, 'a weighted average, not a head count', 'purple', size=21)),
])
BOARD = dict(name='indexweights', lesson='equity-indices-basics', title='Three companies, two rules, one index', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=7)
