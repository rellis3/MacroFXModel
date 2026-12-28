from ._wb import *

# ── The revisions were the news (jobs-report-payrolls) ───────────────────────
# BLS report of 1 Aug 2025: July +73k, May 144k -> 19k, June 147k -> 14k (258k in all). 90% band ±122k (Dec 2026 report).
CFG = dict(w=600, h=720, intro='How to read a jobs report: how wide the error band is, and the day the revisions mattered more than the headline. Press play, or step through.', steps=[
    step('Once a month the US publishes the change in jobs. It comes from asking about 119,000 businesses and government agencies, not everyone. So it is an estimate.',
         icon('f', 'factory', 30, 14, 0.8, 'blue', 'a sample'), box('p', 330, 30, 240, 66, 'the payroll number', 'blue', size=20),
         arrow('f', 'p')),
    step('In December 2026 the statistics bureau, the BLS, put the 90% band at about 122,000 either side of the printed number.',
         note('bd', 300, 160, '90% band: print ± 122,000', 'amber', 24)),
    step('So a miss of 20,000 against the forecast is a sliver of the band. It could be nothing more than who was asked.',
         box('wide', 60, 184, 480, 40, 'band: 244,000 wide', 'amber', size=18), box('sl', 280, 236, 40, 30, '', 'red'),
         note('sn', 340, 258, 'a 20,000 miss', 'red', 19, 'start')),
    step('Now a real morning. On 1 August 2025 the July number was 73,000, against about 100,000 expected. A miss, but inside the band.',
         note('t', 300, 312, '1 August 2025: +73,000 vs about 100,000', 'blue', 21)),
    step('The bigger news was in the revisions. May went from 144,000 to 19,000, and June from 147,000 to 14,000.',
         chart('c', (20, 330, 340, 210), 'Monthly jobs, thousands', [0.4, 4.6], [0, 190], [[50, '50'], [100, '100'], [150, '150']], [[1, 'May'], [2, 'cut to'], [3, 'June'], [4, 'cut to']], pl=44, pr=8),
         dict(bars='b', chart='c', data=[[1, 144, '144', 'blue'], [2, 19, '19', 'red'], [3, 147, '147', 'blue'], [4, 14, '14', 'red']], bw=46, ms=1200)),
    step('Together that is 258,000 jobs that people had been counting on. The three-month average was not about 150,000 but 35,000.',
         box('g', 380, 340, 200, 80, 'revised away', 'red', sub='258,000 jobs', size=19),
         box('a', 380, 446, 200, 80, 'monthly average', 'amber', sub='150,000 → 35,000', size=19)),
    step('The two-year bond yield fell from 3.94% to 3.69%, and the S&P 500 lost 1.6%. New tariffs and company results were in the news that day as well.',
         note('y', 300, 580, '2-year yield 3.94% → 3.69%  ·  S&P 500 −1.6%', 'purple', 20)),
    step('So read three things together: the headline, the revisions and the three-month average. It will not tell you where prices go. It stops you treating noise as news.',
         box('en', 40, 620, 520, 70, 'headline + revisions + three-month average', 'green', size=21)),
])
BOARD = dict(name='noisyjobs', lesson='jobs-report-payrolls', title='The day the revisions were the news', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 08</span></div>\n  <h2>It actually happened', deck_after=8)
