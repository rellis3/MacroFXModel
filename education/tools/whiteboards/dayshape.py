from ._wb import *

# ── The shape of the trading day (intraday-patterns-volume) ──────────────────
# Both profiles are schematic teaching shapes, the same numbers the lesson's chart uses. Not market data.
_VOL = [14, 9, 7.5, 6.5, 6, 5.5, 5, 5, 5.5, 6, 6.5, 8.5, 15]                                    # % of the day per half-hour, 9:30 to 16:00 New York
_FX = [6, 7, 7, 6, 6, 7, 10, 16, 19, 16, 14, 13, 15, 22, 23, 24, 19, 14, 12, 11, 9, 6, 5, 5]    # pips per hour, London winter clock
CFG = dict(w=600, h=730, intro='Markets have rush hours. Watch the shape of the day draw itself, then see what it does to one 15-pip stop. Press play, or step through.', steps=[
    step('US shares trade from 9:30 to 16:00 in New York. Cut the day into half-hours and the volume makes a U: busy, quiet, busy. (A sketch of the usual shape, not data.)',
         chart('v', (20, 14, 560, 170), 'Share volume by half-hour, % (sketch)', [0, 14], [0, 19], [[0, '0'], [10, '10']], [[1, '9:30'], [7, '12:30'], [13, '15:30']], pl=40),
         dict(bars='vb', chart='v', data=[[i + 1, x, '', 'amber' if i in (0, 12) else 'blue'] for i, x in enumerate(_VOL)], bw=28, ms=1400)),
    step('The open is busy because news piled up overnight and everyone acts at once. The close is busy because funds need the closing price.',
         note('o', 40, 204, 'news has piled up', 'green', 18, 'start'), note('c', 560, 204, 'funds need the close', 'green', 18, 'end')),
    step('Currencies trade round the clock and make two humps: a step up when London arrives, and the big one when London and New York are both at work.',
         chart('x', (20, 224, 560, 180), 'A currency pair: range by hour, pips (sketch, London time)', [-1, 24], [0, 30], [[0, '0'], [10, '10'], [20, '20']], [[3, '03:00'], [8, '08:00'], [15, '15:00'], [21, '21:00']], pl=40),
         dict(bars='xb', chart='x', data=[[h, x, '', 'green' if h == 3 else 'red' if h == 15 else 'purple'] for h, x in enumerate(_FX)], bw=16, ms=1600)),
    step('Put a 15-pip stop on it. At 03:00 a typical hour covers 6 pips, so the stop is 15 ÷ 6 = 2.5 typical hours away. Wide.',
         box('a', 20, 422, 270, 62, '03:00 · 6 pips an hour', 'green', sub='2.5 hours of room', size=19)),
    step('At 15:00 a typical hour covers 24 pips. The same stop is 15 ÷ 24 = 0.63 of an hour away. Ordinary movement can hit it.',
         box('b', 310, 422, 270, 62, '15:00 · 24 pips an hour', 'red', sub='0.63 of an hour', size=19)),
    step('For the same room at 15:00, use 2.5 × 24 = 60 pips and a quarter of the size. The money at risk stays the same.',
         note('s', 300, 506, '60 pips, a quarter of the size, same risk', 'blue', 20)),
    step('Read volume the same way. Divide by the usual volume at this time of day, not by the last bar. 3.0 million at lunch, when 2.0 million is usual, is 1.5 times normal.',
         box('r', 40, 526, 520, 56, 'relative volume = now ÷ usual at this time', 'purple', size=20)),
    step('On 24 August 2015 the biggest US index fund opened 5.2% down, was 7.8% down by 9:35, was back above its opening price by 9:40, and closed 4.2% down. The open is crowded and thin at once.',
         icon('w', 'warn', 30, 594, 0.6, 'amber'), note('au', 330, 624, '24 Aug 2015: −5.2% → −7.8% → −4.2%', 'red', 20)),
    step('So before you ask whether a move is big, ask what time it is.',
         box('en', 40, 660, 520, 56, 'first ask: what time is it?', 'amber', size=22)),
])
BOARD = dict(name='dayshape', lesson='intraday-patterns-volume', title='The rush hours of a trading day', cfg=CFG,
             before='  <div class="tl-section-mark"><span>Section 06</span></div>\n  <h2>It actually happened', deck_after=7)
