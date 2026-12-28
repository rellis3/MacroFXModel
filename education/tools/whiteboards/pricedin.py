from ._wb import *

# ── What one futures price says about a Fed meeting (fed-funds-futures-rate-expectations) ──
# Worked example (illustrative): 30-day month, 10 days at 4.00, price 95.90 -> average 4.10 -> 4.15 after -> 15/25 = 60%.
# September 2024: FedWatch 63% on 50bp, 37% on 25bp -> 40.75bp priced; 50 delivered, 9.25 of news.
CFG = dict(w=600, h=740, intro='From a futures price to "a 60% chance of a hike", and then what was left to move the market on the day. Press play, or step through.', steps=[
    step('You can trade a contract on America\'s overnight interest rate, one for each month. Its price is 100 minus the average rate over that month.',
         box('p', 20, 16, 250, 66, 'futures price', 'blue', sub='95.90', size=20)),
    step('So 95.90 means the month is expected to average 4.10%.',
         box('a', 330, 16, 250, 66, 'average for the month', 'amber', sub='100 − 95.90 = 4.10%', size=20), arrow('p', 'a')),
    step('The rate today is 4.00%, and the Fed meets on day 10. Those first ten days are already known.',
         chart('c', (20, 102, 560, 230), 'The overnight rate, day by day', [0, 30], [3.93, 4.22], [[4.0, '4.00%'], [4.1, '4.10%'], [4.15, '4.15%']], [[0, 'day 0'], [10, 'meeting'], [29, 'day 30']], pl=66, pr=20),
         series('s1', 'c', [[0, 4.0], [10, 4.0]], 'blue', ms=800)),
    step('To lift the whole month to 4.10%, the last twenty days must average more than that: 4.15%.',
         series('av', 'c', [[0, 4.1], [30, 4.1]], 'amber', dash=True, ms=800),
         series('s2', 'c', [[10, 4.15], [30, 4.15]], 'green', ms=900)),
    step('That is a rise of 15 basis points. A normal move is 25. Fifteen out of 25 is 60%: the market prices a 60% chance of a hike.',
         note('pr', 300, 362, '(4.15 − 4.00) ÷ 0.25 = 60%', 'green', 23)),
    step('If the meeting is in the last days of the month, use the next month\'s contract instead, as long as it has no meeting. Every day in it is at the new rate.',
         note('lt', 300, 396, 'late meeting → read next month', 'purple', 20)),
    step('Now a real one. On the eve of 18 September 2024 the price gave a half-point cut 63% and a quarter-point cut 37%. Together that is 40.75 basis points already in the market.',
         chart('b', (20, 418, 560, 200), 'September 2024, basis points of cuts', [0.4, 3.6], [0, 66], [[25, '25'], [50, '50']], [[1, 'priced'], [2, 'delivered'], [3, 'news']], pl=44, pr=16),
         dict(bars='b1', chart='b', data=[[1, 40.75, '40.75', 'amber']], bw=80, ms=900)),
    step('The Fed cut by 50. The headline was 50, but the news was only 9.25.',
         dict(bars='b2', chart='b', data=[[2, 50, '50', 'blue'], [3, 9.25, '9.25', 'red']], bw=80, ms=1000)),
    step('This is why an expected cut does not have to hurt a currency. In December 2024 a cut was 97% priced, the Fed projected fewer cuts for 2025, and the dollar went up.',
         note('dc', 300, 652, 'only the unpriced part is news', 'red', 22)),
    step('One caution. The percentage comes from a price, so it includes a charge for risk. It tells you what would be a surprise, not what will happen.',
         box('en', 40, 674, 520, 54, 'a guide to the price, not a forecast', 'purple', size=20)),
])
BOARD = dict(name='pricedin', lesson='fed-funds-futures-rate-expectations', title='From a futures price to the odds of a hike', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 04</span></div>\n  <h2>It actually happened', deck_after=7)
