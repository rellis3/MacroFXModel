from ._wb import *

# ── A crowded yen short (positioning-cot-report) ─────────────────────────────
# Legacy futures-only report: 2 July 2024 long 36,714, short 220,937, net -184,223; 13 August net +23,104.
CFG = dict(w=600, h=720, intro='Counting who already holds a trade: what the positions report shows, and what it cannot tell you. Press play, or step through.', steps=[
    step('Twice a week the US futures regulator counts who holds what. Monday\'s photograph comes out on Wednesday afternoon and Wednesday\'s on Friday afternoon, so it is already two days old.',
         icon('ck', 'clock', 20, 14, 0.75, 'amber', 'Mon, Wed'), icon('sc', 'scroll', 160, 14, 0.75, 'blue', 'Wed, Fri'),
         arrow('ck', 'sc')),
    step('On 2 July 2024 speculators in the yen held 36,714 contracts betting it would rise, and 220,937 betting it would fall.',
         chart('b', (300, 14, 280, 200), 'Contracts, thousands', [0.4, 2.6], [0, 285], [[100, '100'], [200, '200']], [[1, 'yen up'], [2, 'yen down']], pl=48),
         dict(bars='bb', chart='b', data=[[1, 36.7, '37', 'green'], [2, 220.9, '221', 'red']], bw=60, ms=1100)),
    step('Take one from the other: a net short of 184,223 contracts, the biggest since 2007. More than half of all contracts outstanding.',
         box('n', 20, 132, 260, 66, 'net bet', 'red', sub='184,223 on a fall', size=20)),
    step('Everyone in a crowded trade shares one way out. To close a bet against the yen you have to buy yen. If many must do it together, they push the price against each other.',
         icon('cr', 'crowd', 30, 226, 0.8, 'red', 'all short yen'),
         box('dr', 330, 236, 240, 66, 'one exit: buy yen', 'amber', size=20),
         arrow('cr', 'dr', None, 'red')),
    step('Then the reasons came: soft US inflation, Japan buying yen, a Japanese rate rise, a weak US jobs report. The dollar fell from 161.73 yen on 10 July to 143.95 on 5 August.',
         chart('y', (20, 342, 270, 200), 'Yen per dollar', [0, 26], [138, 168], [[161.7, '162'], [144, '144']], [[3, '10 Jul'], [23, '5 Aug']], pl=48, pr=14),
         series('ys', 'y', [[0, 161.73], [26, 143.95]], 'red', ms=1300)),
    step('Six weeks after the extreme reading, the whole bet had gone and flipped: speculators were net long 23,104.',
         chart('p', (310, 342, 270, 200), 'Net position, thousands', [0.4, 2.6], [-235, 80], [[0, '0']], [[1, '2 Jul'], [2, '13 Aug']], zero=True, pl=34),
         dict(bars='pb', chart='p', data=[[1, -184.2, '−184', 'red'], [2, 23.1, '+23', 'green']], bw=60, ms=1200)),
    step('So was it a signal? Be careful. In late April the reading was just as extreme, and eleven weeks later the dollar was even higher. Selling on that reading would have hurt.',
         icon('w', 'warn', 30, 560, 0.62, 'amber'),
         note('ap', 340, 590, 'just as extreme in April → no turn for weeks', 'amber', 19)),
    step('And it is a small window. Those contracts were worth about $14 billion, in a market trading trillions of dollars a day. Use it to ask who would have to act if they are wrong, not to guess when.',
         box('en', 40, 640, 520, 62, 'shows who is exposed, not when it turns', 'purple', size=21)),
])
BOARD = dict(name='crowdedexit', lesson='positioning-cot-report', title='A crowded trade and its one exit', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 05</span></div>\n  <h2>It actually happened', deck_after=6)
