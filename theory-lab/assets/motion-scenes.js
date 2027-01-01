/* Theory Lab — the moving scenes themselves (see assets/motion.js for the kit and the rules).
 * All times are seconds from the start of the scene in the recording each was written for; the sentence starts of those
 * recordings are at the foot of the file. An answer never shows before the narration gives it. */
(function () {
  'use strict';
  const M = window.TLMotion; if (!M) return;
  const { C, kit, key, ramp, clamp, arc, along, mk } = M;

  // ── money moving ──────────────────────────────────────────────────────────────────────────────────────────────
  M.add('fed-makes-money', { build(st) {
    const k = kit(st, 'money made, money unmade', 'When the Fed buys bonds its total and the banks’ reserves rise together; when bonds run off and banks pay, both fall together.');
    const tot = t => key([[2.6, 8], [4, 8.5], [13.9, 8.5], [15, 8], [18.4, 8], [20.2, 7.5]], t), res = t => key([[5.4, 3], [7.4, 3.5], [13.9, 3.5], [15, 3], [21.4, 3], [23.4, 2.5]], t);
    k.col(70, 150, 395, 33, tot, { tone: 'blue', label: 'what the Fed owns', ref: 8 });
    k.col(580, 150, 395, 33, res, { tone: 'green', label: 'banks’ reserves', ref: 3 });
    const bonds = [[570, 240], [235, 240]], cash = [[235, 180], [570, 180]], back = [[570, 180], [235, 180]], off = [[235, 255], [400, 262], [400, 345]];
    k.pipe(bonds, { on: 1.2, off: 13.4 }); k.pipe(cash, { on: 3.9, off: 13.4 }); k.pipe(off, { on: 16.4 }); k.pipe(back, { on: 20.4 });
    k.flow(bonds, 1.5, 4.2, { kind: 'bond', n: 4 }); k.flow(cash, 4.2, 7.6, { n: 6 }); k.flow(off, 16.7, 20.4, { kind: 'bond', n: 4 }); k.flow(back, 20.7, 23.8, { n: 6 });
    k.text(400, 268, 'the Fed buys bonds', { tone: 'blue', on: 1.4, off: 13.4 }); k.text(400, 152, 'and pays with new money', { tone: 'green', on: 4.2, off: 13.4 });
    k.text(400, 372, 'bonds end, not replaced', { tone: 'blue', on: 16.7 }); k.text(400, 152, 'the banks’ cash pays', { tone: 'green', on: 20.7 });
    k.text(400, 92, 'QE: quantitative easing', { size: 25, on: 7.7, off: 13.4 }); k.text(400, 92, 'QT: quantitative tightening', { size: 25, on: 23 });
    k.text(400, 424, 'both up', { size: 21, tone: 'amber', on: 10.5, off: 13.4 }); k.text(400, 424, 'headline and cash agree, so far', { size: 21, tone: 'amber', on: 29.2 });
    return k.done();
  } });

  M.add('who-pays-the-bill', { build(st) {
    const k = kit(st, 'who pays the bill?', 'Bonds run off again, but the money funds pay from the RRP, so bank reserves do not move.');
    k.col(60, 140, 395, 33, t => key([[29.9, 8], [31.6, 7.5]], t), { tone: 'blue', label: 'what the Fed owns', ref: 8 });
    k.col(345, 110, 395, 33, t => key([[24.6, 1.8], [27, 1.3]], t), { tone: 'purple', label: 'money funds’ cash (RRP)', ref: 1.8 });
    k.col(610, 130, 395, 33, () => 3, { tone: 'green', label: 'banks’ reserves' });
    const off = [[205, 150], [290, 150], [290, 85]], pay = [[340, 360], [210, 360]];
    k.pipe(off, { on: 1.2 }); k.flow(off, 1.5, 4.8, { kind: 'bond', n: 4 }); k.text(330, 120, '$0.5tn of bonds run off', { tone: 'blue', on: 1.6, anchor: 'start' });
    k.pipe(pay, { on: 4.8 }); k.flow(pay, 5.2, 9.6, { kind: 'purple', n: 7 }); k.flow(pay, 24.4, 27.4, { kind: 'purple', n: 6 });
    k.text(400, 250, 'the money funds pay', { tone: 'purple', on: 5, off: 34 });
    k.text(675, 215, '?', { size: 60, tone: 'amber', on: 10, off: 22.4 }); k.text(675, 225, 'no change', { size: 25, tone: 'green', on: 22.9 });
    k.text(480, 170, '2023: the RRP drained,\nreserves held up', { size: 21, on: 36.8 }); k.text(425, 250, 'ask who paid, not just how much', { size: 21, tone: 'amber', on: 43.9 });
    return k.done();
  } });

  M.add('net-liquidity', { build(st) {
    const k = kit(st, 'net liquidity', 'The total minus the two buckets. Through five moves, net liquidity always changes by the same amount as bank reserves.');
    k.box(80, 66, 448, 52, t => t < 8.6 ? '' : 'net liquidity: 5.6', { tone: 'green', size: 22 }); k.text(400, 138, 'the total: 8.0', { on: 3.4, off: 8.4, size: 22 });
    k.box(528, 66, 48, 52, '0.6', { tone: 'red', size: 18, at: t => [14 * ramp(t, 5.8, 6.8), 0] }); k.box(576, 66, 144, 52, '1.8', { tone: 'purple', size: 21, at: t => [28 * ramp(t, 7, 8), 0] });
    k.text(566, 136, 'TGA', { size: 18, tone: 'red', on: 6.2 }); k.text(676, 136, 'RRP', { size: 18, tone: 'purple', on: 7.4 });
    const mid = 290, H = 130, D = [[.5, .5], [-.5, -.5], [-.5, 0], [0, -.4], [0, .4]], X = i => 120 + 140 * i, sg = v => v > 0 ? '+' + v : v < 0 ? '−' + -v : '0';
    k.line([[50, mid], [750, mid]], { tone: 'mute', width: 2, on: 13 });
    D.forEach((d, i) => {
      k.text(X(i), 403, 'move ' + (i + 1), { size: 18, tone: 'mute', on: 13 });
      [['blue', d[0], -44, 15.7], ['green', d[1], 4, 18.4]].forEach(q => {
        const a = q[3] + i * .35, r = mk('rect', { x: X(i) + q[2], width: 40, rx: 3, fill: C[q[0]] }, k.group({ on: a }));
        k.every(t => { const h = Math.max(3, Math.abs(q[1]) * H * ramp(t, a, a + .6)); r.setAttribute('height', h); r.setAttribute('y', q[1] > 0 ? mid - h : mid); });
        k.text(X(i) + q[2] + 20, mid + (q[1] > 0 ? -1 : 1) * (Math.abs(q[1]) * H + 24), sg(q[1]), { size: 18, tone: q[0], on: a + .4 });
      });
      if (d[0] !== d[1]) k.box(X(i) - 56, 186, 112, 204, '', { tone: 'amber', fill: 'none', on: 21.6 + (i - 2) * .6, off: 28.4 });
      mk('path', { d: 'M0,-11L11,0L0,11L-11,0Z', fill: C.chalk, stroke: C.bg, 'stroke-width': 2 }, k.group({ on: 30.5 + i * .5, at: t => [X(i) + 24, mid - d[1] * H * ramp(t, 30.6 + i * .5, 31.3 + i * .5)] }));
    });
    k.text(190, 166, 'change in the total', { size: 18, tone: 'blue', on: 15.7 }); k.text(400, 166, 'change in reserves', { size: 18, tone: 'green', on: 18.4 }); k.text(620, 166, '◆ change in net liquidity', { size: 18, on: 30.5 });
    k.text(400, 428, 'three times out of five, blue and green disagree', { size: 21, tone: 'amber', on: 21.8, off: 28.2 }); k.text(400, 428, 'net liquidity = green, five times out of five', { size: 21, tone: 'green', on: 33.4 });
    return k.done();
  } });

  // a pair of scales: left pan is what you own, right pan what you owe; tip(t) from -1 to 1 (1 = left down)
  function scales(k, cx, cy, name, tip, o = {}) {
    const g = k.group(o), L = 130, y = t => 30 * tip(t);
    k.line([[cx, cy], [cx, cy + 96]], { in: g, tone: 'mute', width: 5 }); k.line([[cx - 45, cy + 98], [cx + 45, cy + 98]], { in: g, tone: 'mute', width: 5 });
    k.line(t => [[cx - L, cy + y(t)], [cx + L, cy - y(t)]], { in: g, width: 5 });
    k.text(cx, cy + 124, name, { in: g, size: 21 }); k.text(cx - 76, cy + 66, 'owns\n(assets)', { in: g, size: 18, tone: 'mute' }); k.text(cx + 76, cy + 66, 'owes\n(liabilities)', { in: g, size: 18, tone: 'mute' });
    return { left: t => [cx - 76, cy + y(t) * .58 - 3], right: t => [cx + 76, cy - y(t) * .58 - 3] };
  }
  M.add('qe-is-a-swap', { build(st) {
    const k = kit(st, 'QE is a swap, not a gift', 'The Fed’s scales: a bond lands on one side and new reserves on the other, so they balance. The seller swaps a bond for a deposit of the same size.');
    const g = k.group({ at: t => [-200 * ramp(t, 31.4, 32.4), 0] }), F = scales(k, 400, 285, 'the Fed', t => key([[13, 0], [14.2, 1], [22.6, 1], [23.8, 0]], t), { in: g });
    const W = [-62, -42, 124, 40];
    k.box(...W, 'the rest', { tone: 'mute', size: 18, in: g, at: F.left }); k.box(...W, 'the rest', { tone: 'mute', size: 18, in: g, at: F.right });
    const drop = (side, name, tone, from, land) => k.box(...W, name, { tone, size: 18, in: g, on: from, op: t => 1 - ramp(t, 63.2, 64), at: t => { const p = F[side](t); return [p[0], p[1] - 44 - 100 * (1 - ramp(t, from, land)) - 80 * ramp(t, 62.4, 64)]; } });
    drop('left', 'bonds +X', 'blue', 11, 13.4); drop('right', 'reserves +X', 'green', 21.4, 23);
    k.text(400, 78, 'both sides always balance', { on: 7.7, off: 10.4, size: 22 }); k.text(400, 78, 'the Fed buys X of bonds: it owns more', { tone: 'blue', on: 13, off: 19.4, size: 22 });
    k.text(400, 78, 'it pays with new reserves, typed into its own books', { tone: 'green', on: 21.4, off: 31, size: 22 });
    const P = scales(k, 600, 285, 'the pension fund', () => 0, { on: 32 }), rest = { on: 32, tone: 'mute', size: 18 };
    k.box(...W, 'the rest', { ...rest, at: P.left }); k.box(...W, 'the rest', { ...rest, at: P.right });
    k.box(...W, 'bond X', { tone: 'blue', size: 18, on: 32.4, op: t => 1 - ramp(t, 36.8, 37.4), at: t => { const p = P.left(t), u = ramp(t, 35.3, 37.4); return [p[0] - 300 * u, p[1] - 44 - 70 * Math.sin(u * Math.PI)]; } });
    k.box(...W, 'deposit X', { tone: 'green', size: 18, on: 36, at: t => { const p = P.left(t), u = ramp(t, 36, 38); return [p[0] + 120 * (1 - u), p[1] - 44 - 80 * (1 - u)]; } });
    k.text(600, 88, 'it swaps a bond for a deposit', { on: 32.6, off: 39.8 }); k.text(600, 88, 'its wealth: −X + X = 0', { size: 23, tone: 'amber', on: 40 });
    k.text(200, 88, 'real new money, matched\none for one by a bond', { tone: 'green', on: 46.4, off: 53 });
    k.text(200, 88, 'left out here: currency,\nthe Treasury’s account', { size: 19, tone: 'mute', on: 53.4, off: 61.6 }); k.text(200, 88, 'QT: the same, in reverse', { size: 22, tone: 'amber', on: 62 });
    return k.done();
  } });

  M.add('qe-machine', { build(st) {
    const k = kit(st, 'each operation: $250bn', 'Three operations of 250 billion dollars run one after another, moving reserves, Fed securities and deposits.');
    const r = t => key([[39, 3000], [41, 3250], [52, 3250], [54, 3500], [67.4, 3500], [69.6, 3250]], t), s = t => key([[41.5, 5000], [44, 5250], [53.6, 5250], [55.6, 5500], [67.4, 5500], [69.6, 5250]], t), d = t => key([[58, 0], [61, 250], [67.4, 250], [69.6, 0]], t);
    const bn = v => '$' + (Math.round(v / 10) * 10).toLocaleString('en-GB') + 'bn', q = .036;
    k.col(60, 140, 318, q, r, { tone: 'purple', label: 'reserves', ref: 3000, fmt: bn }); k.col(270, 140, 318, q, s, { tone: 'blue', label: 'Fed securities', ref: 5000, fmt: bn });
    k.line([[480, 318], [620, 318]], { tone: 'mute', width: 2 }); k.col(480, 140, 318, q, d, { tone: 'green', label: 'deposits: change', ref: 0, fmt: v => v < 5 ? 'none' : '+$' + Math.round(v) + 'bn' });
    const step = (on, off, s) => k.box(645, 104, 140, 86, s, { tone: 'amber', size: 18, on, off });
    step(37.3, 50.2, 'QE\nfrom a bank'); step(50.5, 66.6, 'QE\nfrom a pension\nfund'); step(66.8, undefined, 'QT\na bond matures');
    k.text(715, 238, 'the bank swaps\none asset for\nanother', { size: 18, on: 46, off: 50.2 }); k.text(715, 228, 'deposits\ngrow too', { size: 18, tone: 'green', on: 56.5, off: 66.6 }); k.text(715, 238, 'the seller\nonly changes\ndeposits', { size: 18, on: 73.2 });
    k.text(400, 72, 'bank, then pension fund, then QT: where do reserves end?', { size: 21, on: 26.7, off: 37 });
    const X = v => 400 + (v - 3000) * .12;   // the lesson's own scale
    [[40, 144, 'scarce', 'red'], [184, 144, 'near the edge', 'amber'], [328, 432, 'ample', 'green']].forEach(z => k.box(z[0], 378, z[1], 34, z[2], { tone: z[3], size: 18 }));
    mk('path', { d: 'M0,0L-10,-15H10Z', fill: C.purple }, k.group({ at: t => [X(r(t)), 376] }));
    k.text(400, 431, 'illustrative zones: nobody knows the real line in advance', { size: 18, tone: 'mute' });
    return k.done();
  } });

  M.add('qt-runoff', { build(st) {
    const k = kit(st, 'QT: don’t refill the jar', 'Bonds mature month by month up to a cap, without being replaced; then the money is followed from a private buyer to the Fed.');
    const A = k.group({ off: 26.4 }), home = i => [-38 + (i % 3) * 38, 36 - Math.floor(i / 3) * 32];
    const jar = (cx, tilt, left, tone, name) => {
      const g = k.group({ in: A, at: t => [cx, 250, tilt(t)] }); k.line('M-62,-95V40Q-62,55 -48,55H48Q62,55 62,40V-95M-76,-95H-62M62,-95H76', { in: g, tone, width: 4 });
      for (let i = 0; i < 12; i++) { const c = mk('circle', { r: 15, fill: '#7c4a14', stroke: C.amber, 'stroke-width': 2 }, g); k.every(t => { const p = left(t, i); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); c.setAttribute('opacity', p[2]); }); }
      k.text(cx, tone === 'red' ? 372 : 335, name, { in: A, size: 21, tone });
    };
    jar(220, () => 0, (t, i) => { const h = home(i), a = 1.8 + (11 - i) * 3, u = ramp(t, a, a + .7); return [h[0], h[1] - 70 * u, 1 - u]; }, 'green', 'let it run down');
    jar(580, t => 125 * ramp(t, 3.6, 4.6), (t, i) => { const h = home(i), u = ramp(t, 4.3 + (11 - i) * .07, 5.3 + (11 - i) * .07); return [h[0], h[1] - 230 * u, 1 - ramp(u, .7, 1)]; }, 'red', 'tip it out');
    k.line([[500, 120], [680, 330]], { tone: 'red', width: 6, draw: [10.4, 11.1], in: A }); k.text(580, 402, 'the Fed didn’t sell', { in: A, tone: 'red', on: 17.5 });
    k.text(220, 380, 'a monthly cap; anything above it\nwas reinvested', { in: A, size: 19, on: 20.2 });
    k.text(400, 200, 'The Fed never sells a bond.\nSo how do reserves fall?', { size: 28, on: 27, off: 41.6 });
    const N = [[130, 120, 'the Fed', 'securities −X', 'blue'], [670, 120, 'the Treasury', '', 'chalk'], [670, 310, 'a private buyer', 'Treasuries +X', 'purple'], [130, 310, 'the buyer’s bank', 'reserves −X', 'green']];
    N.forEach((n, i) => k.box(n[0] - 105, n[1] - 42, 210, 84, t => n[2] + (t < 56 || !n[3] ? '' : '\n' + n[3]), { tone: n[4], size: 21, on: 42 + [0, 1.8, 4.4, 8][i], lit: n[3] ? [56] : [] }));
    const old = [[240, 138], [560, 138]], nb = [[650, 166], [650, 264]], pay = [[690, 264], [690, 166]], dep = [[240, 310], [560, 310]], cash = [[560, 102], [240, 102]];
    k.pipe(old, { on: 43.4 }); k.flow(old, 43.8, 45.6, { kind: 'bond', n: 1, trip: 1.8 }); k.text(400, 164, 'an old bond matures', { size: 19, tone: 'blue', on: 43.8 });
    k.pipe(nb, { on: 46.6 }); k.flow(nb, 47, 49.8, { kind: 'bond', n: 2 }); k.text(622, 215, 'a new bond is sold', { size: 19, tone: 'blue', anchor: 'end', on: 47 });
    k.pipe(dep, { on: 50 }); k.flow(dep, 50.3, 53.4, { n: 4 }); k.text(400, 337, 'cash leaves the bank', { size: 19, tone: 'green', on: 50.3 });
    k.pipe(pay, { on: 51 }); k.flow(pay, 51.6, 54.2, { n: 4 }); k.pipe(cash, { on: 52 }); k.flow(cash, 52.8, 55.6, { n: 4 }); k.text(400, 76, 'the Fed is repaid', { size: 19, tone: 'green', on: 52.8 });
    k.text(400, 405, t => t < 65.2 ? 'selling does the same faster, and everyone sees it' : 'runoff does it quietly, on a known schedule', { size: 21, tone: 'amber', on: 61.4 });
    return k.done();
  } });

  M.add('svb-trapped', { build(st) {
    const k = kit(st, 'March 2023', 'Deposits go into a bank and on into long bonds. Rates rise, the bonds are worth less, and the loss becomes real when the bank has to sell.');
    [0, 1, 2].forEach(i => { k.man(60 + i * 42, 262, { on: 2.1 + i * .2 }); k.text(60 + i * 42, 188, '?', { size: 30, tone: 'amber', on: 39.7 + i * .35 }); }); k.text(102, 290, 'young tech firms', { size: 18, on: 2.3 });
    k.box(300, 195, 150, 90, 'the bank', { tone: 'blue', size: 23, on: 2.1, lit: [30.3] });
    const inn = [[195, 240], [290, 240]], buy = [[460, 240], [560, 240]], out = [[560, 240], [460, 240]];
    k.pipe(inn, { on: 2.6 }); k.flow(inn, 2.8, 6.4, { n: 6 }); k.pipe(buy, { on: 6.3, off: 29.8 }); k.flow(buy, 6.6, 10.6, { n: 6 });
    k.col(575, 130, 330, 1.9, t => key([[14.7, 100], [18, 78]], t), { tone: 'green', label: 'long bonds', ref: 100, on: 6.4, ghost: true, fmt: () => '' });
    k.text(640, 120, 'what it paid', { size: 18, tone: 'mute', on: 8 }); k.text(640, 161, 'the loss', { size: 20, tone: 'amber', on: 17.4 });
    k.text(375, 82, 'rates', { size: 20, tone: 'red', on: 14.5 }); k.line(arc([318, 165], [432, 165], -33), { tone: 'red', on: 14.5 });
    k.line(t => { const a = Math.PI * (.85 - .7 * ramp(t, 14.7, 17.6)); return [[375, 165], [375 + 44 * Math.cos(a), 165 - 44 * Math.sin(a)]]; }, { tone: 'red', width: 5, on: 14.5 });
    k.text(400, 400, 'fine, as long as nobody asks for the money', { size: 21, tone: 'green', on: 18, off: 21.6 }); k.text(400, 400, 'like a house worth less than you paid:\nit only hurts if you must sell', { size: 21, on: 22, off: 29.9 });
    k.pipe(out, { on: 30.3, tone: 'red' }); k.flow(out, 30.8, 34.4, { n: 6, kind: 'red' }); k.text(510, 292, 'forced\nto sell', { size: 19, tone: 'red', on: 30.5 });
    k.box(270, 370, 260, 56, '8 March: lost $1.8bn', { size: 22, tone: 'red', on: 34.4 });
    return k.done();
  } });

  M.add('svb-48-hours', { build(st) {
    const k = kit(st, 'five days', 'A timeline of the bank run: the money leaves, the bank closes, a rescue on Sunday, and the two-year yield falls more than a point.');
    const day = d => 60 + (d - 8) * 48, D = { 8: 'Wed', 9: 'Thu', 10: 'Fri', 12: 'Sun', 13: 'Mon', 17: 'Fri', 19: 'Sun', 22: 'Wed' };
    k.line([[50, 388], [750, 388]], { tone: 'mute' }); for (const d in D) { k.line([[day(d), 381], [day(d), 395]], { tone: 'mute' }); k.text(day(d), 418, D[d] + '\n' + d, { size: 18, tone: 'mute' }); }
    const now = t => key([[0, 8.6], [1, 9], [9.2, 9], [10, 10], [18.2, 10], [19, 12], [29.5, 12], [30.3, 13], [57, 13], [59, 19], [64.3, 19], [65.5, 22]], t);
    mk('path', { d: 'M0,0L-10,-16H10Z', fill: C.amber }, k.group({ at: t => [day(now(t)), 378] }));
    // Thursday and Friday: the run
    const a = { off: 17.8 }; k.box(90, 120, 170, 150, '', { tone: 'blue', ...a });
    const w = mk('rect', { x: 94, width: 162, fill: C.green, 'fill-opacity': .35 }, k.group(a)); k.every(t => { const h = 142 * (1 - .96 * ramp(t, .6, 5.4)); w.setAttribute('height', h); w.setAttribute('y', 266 - h); });
    k.text(175, 98, 'the bank’s cash', { tone: 'blue', ...a }); const run = [[264, 215], [400, 215]]; k.pipe(run, { tone: 'red', off: 9 }); k.flow(run, .2, 5.4, { n: 14, kind: 'red', trip: .9 }); [0, 1, 2, 3].forEach(i => k.man(430 + i * 36, 240, { off: 12 }));
    k.text(500, 130, '$42bn asked for in one day', { size: 23, tone: 'red', on: .6, off: 9 }); k.text(500, 290, 'shares down about 60%', { on: 5.7, off: 9 });
    k.box(115, 170, 120, 48, 'CLOSED', { tone: 'red', fill: '#3a1216', size: 24, on: 9.4, off: 17.8 });
    k.text(560, 100, 'betting on higher rates', { size: 20, tone: 'red', on: 12.5, off: 17.8 }); k.text(560, 318, 'betting on cuts', { size: 20, tone: 'green', on: 15.3, off: 17.8 });
    for (let i = 0; i < 14; i++) mk('circle', { r: 7, fill: C.amber }, k.group({ on: 12.5 + i * .04, off: 17.8, at: t => [424 + i * 21, 128 + 160 * ramp(t, 15.3 + i * .07, 16.2 + i * .07)] }));
    // Sunday: a second bank, and the rescue
    const b = { on: 18.2, off: 29.1 }; k.box(100, 120, 220, 74, 'Silicon Valley Bank\nclosed', { tone: 'red', size: 19, ...b }); k.box(100, 220, 220, 74, 'Signature\nclosed', { tone: 'red', size: 19, ...b });
    k.line('M490,90L580,118Q580,255 490,315Q400,255 400,118Z', { tone: 'green', width: 5, draw: [22.3, 24.5], off: 29.1 }); k.text(490, 190, 'every\ndepositor\npaid', { tone: 'green', size: 21, on: 24.4, off: 29.1 }); k.text(680, 190, 'the Fed’s\nrescue\nprogramme', { size: 20, on: 23, off: 29.1 });
    // the two-year
    const c = { on: 29.5, off: 43.3 }, P = k.plot(130, 95, 480, 220, [0, 3], [3.8, 5.3], { ...c, xt: [[0, 'Wed'], [1, 'Thu'], [2, 'Fri'], [3, 'Mon']], yt: [[4, '4%'], [5, '5%']] }), Y2 = [[0, 5.05], [1, 4.9], [2, 4.6], [3, 4.03]].map(P.at);
    k.line(Y2, { tone: 'blue', width: 5, draw: [30.5, 37.5], off: 43.3 }); k.text(380, 78, 'the two-year yield', { size: 20, tone: 'blue', ...c });
    k.text(P.X(0) + 46, P.Y(5.05) - 18, '5.05%', { size: 21, tone: 'blue', on: 34.3, off: 43.3 }); k.text(P.X(3) + 12, P.Y(4.03) - 6, '4.03%', { size: 21, tone: 'blue', anchor: 'start', on: 37, off: 43.3 });
    k.text(520, 140, 'just over one point\nin three trading days', { size: 20, tone: 'amber', on: 39.5, off: 43.3 });
    // the weekly habit
    const e = { on: 43.8, off: 55.7 }; [10, 17].forEach(d => { k.box(day(d) - 62, 120, 124, 62, 'Friday\nreview', { tone: 'blue', size: 19, ...e }); k.line([[day(d), 185], [day(d), 352]], { tone: 'blue', dash: '4 6', ...e }); });
    k.text((day(10) + day(17)) / 2, 262, 'the rescue and the\nbig move: missed', { size: 20, tone: 'amber', on: 48.1, off: 55.7 }); k.line([[day(12) - 10, 318], [day(13) + 10, 318]], { tone: 'amber', width: 9, on: 48.1, off: 55.7 });
    k.text(660, 150, 'an alert beats\na weekly report', { size: 20, on: 50.5, off: 55.7 });
    // the shock travels
    k.text(400, 90, 'the shock travelled', { size: 24, on: 56.2 }); k.line(t => [[day(13), 340], [day(now(t)), 340]], { tone: 'red', width: 6, on: 56.1 });
    k.box(330, 150, 190, 78, 'UBS takes over\nCredit Suisse', { tone: 'red', size: 20, on: 58.5 }); k.line([[480, 232], [day(19), 330]], { tone: 'red', dash: '4 6', on: 58.5 });
    k.box(575, 150, 190, 78, 'the Fed raises\nagain: +25bp', { tone: 'blue', size: 20, on: 65 }); k.line([[day(22), 232], [day(22), 330]], { tone: 'blue', dash: '4 6', on: 65 });
    return k.done();
  } });

  // two people swap two things, then swap them back: repo and the FX swap are the same picture
  function swapBack(k, o) {
    const g = k.group({ off: o.off }); k.man(130, 300, { in: g, scale: 1.5, tone: 'blue' }); k.man(670, 300, { in: g, scale: 1.5, tone: 'green' });
    k.text(130, 328, o.a, { in: g, tone: 'blue', size: 21 }); k.text(670, 328, o.b, { in: g, tone: 'green', size: 21 });
    const top = arc([195, 215], [605, 215], -24), low = arc([605, 248], [195, 248], -24), pos = (r, t) => along(r, key(o.trip, t));
    o.thing(k.group({ in: g, at: t => pos(top, t) })); o.money(k.group({ in: g, at: t => pos(low, t) }));
  }
  M.add('repo-bike', { build(st) {
    const k = kit(st, 'repo: a loan dressed as two trades', 'A bike goes out and comes back while cash goes the other way; a bond does the same in a repo, and the price difference is the interest.');
    swapBack(k, { a: 'you', b: 'your friend', off: 21.2, trip: [[3.4, 0], [5.6, 1], [8, 1], [10.2, 0]],
      thing: g => k.line('M-36,10a13,13 0 1,0 26,0a13,13 0 1,0 -26,0M12,10a13,13 0 1,0 26,0a13,13 0 1,0 -26,0M-23,10L-8,-12H16L25,10M-8,-12L4,10H-23M4,10L16,-12M-8,-12L-11,-19M-17,-19H-5M16,-12L13,-22H23', { in: g, tone: 'amber', width: 3.2 }),
      money: g => { k.token('green', '$', g, 1.4); k.text(0, 36, t => t < 7.6 ? '$100' : '$100.05', { in: g, tone: 'green', size: 22 }); } });
    k.text(400, 100, 'today', { size: 24, on: 2.9, off: 6.4 }); k.text(400, 100, 'tomorrow', { size: 24, on: 7.6, off: 10.5 });
    k.text(400, 100, 'on paper: two sales', { size: 23, on: 10.9, off: 12.6 }); k.text(400, 100, 'really: a $100 loan overnight, for 5 cents', { size: 23, tone: 'green', on: 13, off: 21.2 }); k.text(400, 390, 'the bike was the guarantee the whole time', { size: 21, tone: 'amber', on: 17, off: 21.2 });
    const s = k.group({ on: 21.7 }); k.box(50, 180, 180, 90, 'needs cash', { in: s, tone: 'blue', size: 22 }); k.box(570, 180, 180, 90, 'has cash', { in: s, tone: 'green', size: 22 });
    const up = arc([265, 190], [535, 190], -20), dn = arc([535, 258], [265, 258], -20), u = t => key([[22.4, 0], [24.6, 1], [26, 1], [29.4, 0], [30.1, 0], [31.6, 1], [32.2, 1], [33.8, 0]], t);
    k.token('bond', 'bond', k.group({ in: s, at: t => along(up, u(t)) }), 1.35); const m = k.group({ in: s, at: t => along(dn, u(t)) }); k.token('green', '$', m, 1.4); k.box(-60, 26, 120, 32, '+ interest', { in: m, tone: 'amber', size: 18, op: t => t > 25.4 && t < 29.9 || t > 31.8 ? 1 : 0 });
    k.text(400, 88, t => t < 25.6 ? 'leg 1, today: bond out, cash in' : t < 30 ? 'leg 2, later: bond back, cash and a little more out' : 'the same bond goes out and comes back', { size: 22, on: 22, off: 34.9 });
    k.text(400, 88, 'the price difference is the interest', { size: 23, tone: 'amber', on: 35.3 }); k.text(400, 390, 'the rate it implies: the repo rate', { size: 24, tone: 'green', on: 38.6 });
    return k.done();
  } });

  M.add('fx-swap', { build(st) {
    const k = kit(st, 'an FX swap', 'Euros and dollars change hands today at the spot rate and change back in three months at a forward rate fixed on day one.');
    swapBack(k, { a: 'you have euros', b: 'lender has dollars', off: 29.1, trip: [[6.2, 0], [8.8, 1], [20.2, 1], [23, 0]], thing: g => k.token('blue', '€', g, 2), money: g => k.token('green', '$', g, 2) });
    k.box(120, 375, 230, 50, 'today: at spot', { tone: 'amber', size: 21, on: 10.4, off: 29.1 }); k.box(420, 375, 270, 50, 'in 3 months: at the forward', { tone: 'purple', size: 20, on: 17.3, off: 29.1, lit: [20.2] }); k.line([[354, 400], [416, 400]], { on: 17.3, off: 29.1 });
    k.text(400, 100, 'both rates fixed on day one', { size: 23, on: 13, off: 23.4 }); k.text(400, 100, 'so nobody bets on the exchange rate', { size: 23, on: 24, off: 29.1 });
    k.box(130, 75, 540, 60, 'a loan of one currency, secured by another', { tone: 'green', size: 24, on: 29.6 });
    const g = k.group({ on: 33.8, off: 42.5 }); k.text(400, 200, '$7.5 trillion traded each day, April 2022', { in: g, size: 21 }); k.box(100, 225, 600, 70, '', { in: g, tone: 'mute' });
    const r = mk('rect', { x: 103, y: 228, height: 64, rx: 7, fill: C.blue, 'fill-opacity': .5 }, g); k.every(t => r.setAttribute('width', 297 * ramp(t, 35.5, 37.5))); k.text(250, 261, 'FX swaps: about half', { in: g, size: 21, on: 36.5 });
    k.text(400, 185, 'the long version: a cross-currency basis swap', { size: 23, tone: 'purple', on: 43 }); k.line([[90, 290], [710, 290]], { tone: 'purple', width: 4, draw: [43.2, 46.5] }); k.text(90, 325, 'today', { on: 43 }); k.text(690, 325, '1 to 30 years', { on: 46 });
    for (let i = 1; i < 16; i++) mk('circle', { r: 8, fill: C.amber }, k.group({ on: 48.1 + i * .14, at: t => [90 + i * 38.75, 290 - 16 * Math.sin(Math.PI * clamp((t - 48.1 - i * .14) / .7, 0, 1))] })); k.text(400, 372, 'interest every three months along the way', { tone: 'amber', size: 21, on: 48.4 });
    return k.done();
  } });

  // ── the yield curve ───────────────────────────────────────────────────────────────────────────────────────────
  const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  // a smooth line through points (Catmull-Rom), for curves that bend
  const smooth = p => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let j = 0; j < 10; j++) { const u = j / 10, f = m => .5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u * u * u); o.push([b[0] + (c[0] - b[0]) * u, f(1)]); } } o.push(p[p.length - 1]); return o; };
  const NORMAL = [3, 3.6, 4, 4.4, 4.7], FLAT = [4.2, 4.25, 4.25, 4.3, 4.3], INV = [5.3, 4.9, 4.3, 4.1, 4.2];

  M.add('curve-shapes', { zoomTitle: 'Bend the curve yourself', zoomEnds: ['inverted', 'steep'], zoomAt: 1, build(st) {
    const k = kit(st, 'the yield curve', 'Yields from three months to thirty years join into one line, which bends from normal to flat to inverted and back.');
    const P = k.plot(90, 95, 620, 260, [.7, 5.3], [2.5, 5.6], { xt: [[1, '3m'], [2, '2y'], [3, '5y'], [4, '10y'], [5, '30y']], yt: [[3, '3%'], [4, '4%'], [5, '5%']] });
    const at = t => k.m !== null ? (k.m < .5 ? mix(INV, FLAT, k.m * 2) : mix(FLAT, NORMAL, k.m * 2 - 1)) : t < 17 ? mix(NORMAL, FLAT, ramp(t, 14.7, 16.2)) : t < 25 ? mix(FLAT, INV, ramp(t, 17.2, 19.2)) : mix(INV, NORMAL, ramp(t, 25.3, 27.3));
    const pts = t => at(t).map((v, i) => P.at([i + 1, v])), ton = t => { const s = at(t)[3] - at(t)[1]; return s > .25 ? C.green : s < -.1 ? C.red : C.amber; };
    const ln = k.line(t => smooth(pts(t)), { width: 6, on: 5 }); k.every(t => ln.setAttribute('stroke', ton(t)));
    for (let i = 0; i < 5; i++) { const g = k.group({ on: 2.6 + i * .45, at: t => pts(t)[i] }); mk('circle', { r: 9, fill: C.chalk, stroke: C.bg, 'stroke-width': 3 }, g); }
    k.text(400, 70, t => { const s = at(t)[3] - at(t)[1]; return s > .25 ? 'normal: slopes up' : s < -.1 ? 'inverted: short yields above long' : 'flat'; }, { size: 23, on: 10.8 });
    k.text(400, 418, 'usually a market expecting rate cuts', { size: 21, tone: 'red', on: 21.7, off: 25 });
    // the 2s10s gap, measured
    const a = t => pts(t)[1], b = t => pts(t)[3]; k.line(t => [a(t), [b(t)[0], a(t)[1]]], { tone: 'amber', dash: '6 6', on: 27.9 }); k.line(t => [[b(t)[0], a(t)[1]], b(t)], { tone: 'amber', width: 5, on: 27.9 });
    k.text(400, 418, t => { const q = at(t), s = Math.round((q[3] - q[1]) * 100); return `2s10s = ${q[3].toFixed(2)} − ${q[1].toFixed(2)} = ${s < 0 ? '−' + -s : '+' + s} bp`; }, { size: 23, tone: 'amber', on: 28 });
    return k.done({ slide: 36 });
  } });

  // a small two-ended curve moving from where it was (dashed) to where it went, over and over: d2, d10 in yield
  const MOVES = { 'bull steepener': [-1, -.35, 'green', 'short yields fall most'], 'bear steepener': [.3, 1, 'red', 'long yields rise most'], 'bull flattener': [-.3, -1, 'green', 'long yields fall most'], 'bear flattener': [1, .35, 'red', 'short yields rise most'] };
  function mini(k, x, y, w, h, name, title, sub, on, o = {}) {
    const [a, b, tone] = MOVES[name], g = k.group({ on, op: o.op }), Y = v => y + h / 2 + 4 - v * h * .15, X0 = x + 38, X1 = x + w - 38, s = -.55, l = .55;
    k.box(x, y, w, h, '', { in: g, tone, lit: o.lit }); k.text(x + w / 2, y + 20, title, { in: g, size: 20, tone }); if (sub) k.text(x + w / 2, y + h - 16, sub, { in: g, size: 18 });
    k.line([[X0, Y(s)], [X1, Y(l)]], { in: g, tone: 'mute', dash: '5 6' });
    const u = t => ramp((((t - on - .5) % 4) + 4) % 4, .2, 1.8), p = t => [[X0, Y(s + a * u(t))], [X1, Y(l + b * u(t))]];
    k.line(p, { in: g, tone, width: 5 }); [0, 1].forEach(i => mk('circle', { r: 7, fill: C[tone] }, k.group({ in: g, at: t => p(t)[i] })));
  }

  M.add('curve-moves-two-words', { build(st) {
    const k = kit(st, 'four moves, two words', 'One word says which way yields went, the other what happened to the gap; the four combinations are shown moving.');
    const A = { off: 21.3 }, P = k.plot(180, 110, 440, 220, [0, 1], [2, 6], { ...A, xt: [[.08, 'short'], [.92, 'long']] });
    const s = t => key([[10.1, 3.5], [11.5, 2.6], [13.5, 2.6], [14.8, 4.6], [16.2, 3.5], [17.6, 2.9], [19, 2.9], [20.3, 3.8]], t), l = t => key([[10.1, 4.5], [11.5, 3.6], [13.5, 3.6], [14.8, 5.6], [16.2, 4.5], [17.6, 5.1], [19, 5.1], [20.3, 4.2]], t), q = t => [P.at([.08, s(t)]), P.at([.92, l(t)])];
    k.line([P.at([.08, 3.5]), P.at([.92, 4.5])], { tone: 'mute', dash: '5 6', ...A }); k.line(q, { tone: 'blue', width: 6, ...A }); [0, 1].forEach(i => mk('circle', { r: 9, fill: C.blue }, k.group({ ...A, at: t => q(t)[i] })));
    k.text(400, 78, 'word one: which way did yields go?', { size: 22, on: 7, off: 15.8 }); k.text(400, 78, 'word two: what happened to the gap?', { size: 22, on: 16.3, off: 21.3 });
    k.text(400, 395, 'BULL: yields fell, bond prices rose', { size: 23, tone: 'green', on: 10.2, off: 13.1 }); k.text(400, 395, 'BEAR: yields rose', { size: 23, tone: 'red', on: 13.6, off: 15.8 });
    k.text(400, 395, 'STEEPER: wider', { size: 23, tone: 'amber', on: 16.9, off: 18.8 }); k.text(400, 395, 'FLATTER: narrower', { size: 23, tone: 'purple', on: 19.2, off: 21.3 });
    const dim = n => t => n === 'bear flattener' ? 1 : 1 - .65 * ramp(t, 24.8, 25.6);
    [['bull steepener', 50, 60], ['bear steepener', 410, 60], ['bull flattener', 50, 240], ['bear flattener', 410, 240]].forEach((m, i) => mini(k, m[1], m[2], 340, 168, m[0], m[0], MOVES[m[0]][3], 21.7 + i * .3, { op: dim(m[0]), lit: m[0] === 'bear flattener' ? [24.9, 29.6] : [] }));
    k.text(400, 430, 'often when a central bank is raising rates: the front jumps, the back follows', { size: 19, tone: 'amber', on: 25.2 });
    return k.done();
  } });

  M.add('same-slope-two-mornings', { build(st) {
    const k = kit(st, 'same slope, opposite news', 'From the same start, one morning both yields fall and another morning both rise, and the gap ends at 136 basis points either way.');
    const side = (x, name, tone, on, a, b, da, db, why, whyOn) => {
      const P = k.plot(x, 92, 300, 215, [0, 1], [2, 5.8], { xt: [[.15, '2-year'], [.85, '10-year']] }), g = k.group({ on }), u = t => ramp(t, on + .6, on + 3.2);
      k.line([P.at([.15, 3.6]), P.at([.85, 4.4])], { tone: 'mute', dash: '5 6', width: 4 }); k.text(P.X(.15) - 4, P.Y(3.6) - 20, '3.60', { size: 18, tone: 'mute', off: on }); k.text(P.X(.85), P.Y(4.4) - 20, '4.40', { size: 18, tone: 'mute', off: on });
      const p = t => [P.at([.15, 3.6 + (a - 3.6) * u(t)]), P.at([.85, 4.4 + (b - 4.4) * u(t)])];
      k.line(p, { in: g, tone, width: 6 }); [0, 1].forEach(i => { const q = k.group({ in: g, at: t => p(t)[i] }); mk('circle', { r: 8, fill: C[tone] }, q); k.text(0, tone === 'green' ? 25 : -23, [da, db][i], { in: q, size: 21, tone }); });
      k.text(x + 150, 72, name, { in: g, size: 22, tone }); k.text(x + 150, 356, t => 'gap ' + Math.round(80 + 56 * u(t)), { in: g, size: 25, tone: 'amber' }); k.text(x + 150, 386, why, { size: 19, on: whyOn });
    };
    side(70, 'bull steepener', 'green', 12.9, 2.67, 4.03, '−93', '−37', 'yields down: expecting cuts', 18.9); side(440, 'bear steepener', 'red', 24.6, 3.87, 5.23, '+27', '+83', 'yields up: growth or inflation', 30.1);
    k.text(400, 424, t => t < 6.9 ? 'we start at a gap of 80' : 'one morning the gap is 136: the curve has steepened', { size: 21, tone: 'amber', on: 3.2, off: 12.6 }); k.text(400, 424, 'one number, two different mornings', { size: 22, tone: 'amber', on: 35.2 });
    return k.done();
  } });

  M.add('curve-four-moves', { build(st) {
    const k = kit(st, 'bull, bear, steeper, flatter', 'The two-year and ten-year ends move at different speeds, making four named moves of the curve.');
    const A = { off: 22.2 }, P = k.plot(180, 110, 440, 220, [0, 1], [2, 6], { ...A, xt: [[.08, '2-year'], [.92, '10-year']] });
    const s = t => key([[6.1, 3.5], [7.6, 2.6], [9.7, 2.6], [11, 4.6], [12.4, 3.5], [14, 2.9], [16.3, 2.9], [17.6, 3.8]], t), l = t => key([[6.1, 4.5], [7.6, 3.6], [9.7, 3.6], [11, 5.6], [12.4, 4.5], [14, 5.1], [16.3, 5.1], [17.6, 4.2]], t), q = t => [P.at([.08, s(t)]), P.at([.92, l(t)])];
    k.line([P.at([.08, 3.5]), P.at([.92, 4.5])], { tone: 'mute', dash: '5 6', ...A }); k.line(q, { tone: 'blue', width: 6, ...A }); [0, 1].forEach(i => mk('circle', { r: 9, fill: C.blue }, k.group({ ...A, at: t => q(t)[i] })));
    k.text(400, 395, 'BULL: yields falling, bond prices rising', { size: 22, tone: 'green', on: 6.2, off: 9.3 }); k.text(400, 395, 'BEAR: yields rising', { size: 22, tone: 'red', on: 9.8, off: 12.1 });
    k.text(400, 395, 'STEEPENING: 10-year minus 2-year gets bigger', { size: 22, tone: 'amber', on: 12.6, off: 15.9 }); k.text(400, 395, 'FLATTENING: it shrinks', { size: 22, tone: 'purple', on: 16.4, off: 22.2 }); k.text(400, 78, 'which end did most of the moving?', { size: 22, on: 18.6, off: 22.2 });
    [['bear flattener', 50, 62, 'bear flattening', 'front end up faster: hikes', 22.7], ['bull steepener', 410, 62, 'bull steepening', 'front end down faster: cuts', 33.7], ['bear steepener', 50, 246, 'bear steepening', 'long end up faster: growth', 42.7], ['bull flattener', 410, 246, 'bull flattening', 'long end down faster: fading hopes', 49.6]].forEach(m => mini(k, m[1], m[2], 340, 172, m[0], m[3], m[4], m[5], { lit: [m[5]] }));
    k.text(400, 435, 'how most inversions are made', { size: 19, tone: 'red', on: 27.8, off: 33.3 }); k.text(400, 435, 'typical of the end of an inversion', { size: 19, tone: 'green', on: 39.3, off: 42.3 });
    return k.done();
  } });

  M.add('curve-see-saw', { zoomTitle: 'Tip the see-saw yourself', zoomEnds: ['bank cuts hard', 'bank hikes hard'], zoomAt: .35, build(st) {
    const k = kit(st, 'the curve as a see-saw', 'The short end of the curve goes up or down and the whole plank tips, from steep through flat to inverted.');
    // heights of the two ends above the pivot line, in pixels
    const sh = t => k.m !== null ? -95 + 190 * k.m : key([[4.5, -45], [8, -4], [10.2, -4], [12.4, 62], [13, 62], [16, -85], [18.1, -85], [19.5, -30], [40, -30], [42, -85]], t), lg = t => k.m !== null ? 45 - 30 * k.m : key([[4.5, 45], [10.2, 40], [12.4, 24], [13, 24], [16, 45], [19.5, 50], [40, 50], [42, 32]], t);
    const Y = v => 235 - v, p = t => [[170, Y(sh(t))], [630, Y(lg(t))]], mid = t => (Y(sh(t)) + Y(lg(t))) / 2;
    k.line([[120, 235], [680, 235]], { tone: 'dim', dash: '5 7' }); k.line(t => [[400, mid(t) + 4], [365, 330], [435, 330], [400, mid(t) + 4]], { tone: 'mute', width: 4 });
    const ln = k.line(p, { width: 9 }), inv = t => lg(t) - sh(t); k.every(t => ln.setAttribute('stroke', inv(t) > 30 ? C.green : inv(t) < -8 ? C.red : C.amber));
    [['2-year', 0, 'blue'], ['10-year', 1, 'purple']].forEach(q => { const g = k.group({ at: t => p(t)[q[1]] }); mk('circle', { r: 14, fill: C[q[2]], stroke: C.bg, 'stroke-width': 3 }, g); k.text(0, -32, q[0], { in: g, size: 21, tone: q[2] }); });
    k.text(400, 78, t => inv(t) > 105 ? 'very steep' : inv(t) > 30 ? 'steep' : inv(t) < -8 ? 'inverted: tipped all the way over' : 'flat', { size: 24, op: t => k.m !== null || (t > 4.4 && t < 18) ? 1 : 0 });
    k.text(400, 375, t => t < 12.9 ? 'the central bank is raising rates: the short end goes up' : 'the central bank is cutting: the short end drops', { size: 21, on: 5, off: 17.8, op: () => k.m === null ? 1 : 0 });
    k.box(190, 355, 420, 62, '2-year −30bp, 10-year −10bp\nname the move', { size: 21, tone: 'amber', on: 20.4, off: 39.5, op: () => k.m === null ? 1 : 0 });
    k.text(250, 375, 'yields fall: bull', { size: 21, tone: 'green', on: 40, op: () => k.m === null ? 1 : 0 }); k.text(545, 375, '2s10s up 20bp: steepening', { size: 21, tone: 'amber', on: 42.6, op: () => k.m === null ? 1 : 0 });
    k.text(400, 415, 'bull steepening: cuts being priced', { size: 24, tone: 'green', on: 46.6, op: () => k.m === null ? 1 : 0 });
    return k.done({ slide: 57 });
  } });

  // ── the carry trade ───────────────────────────────────────────────────────────────────────────────────────────
  M.add('carry-trade', { build(st) {
    const k = kit(st, 'borrow cheap, save dear', 'Money is borrowed at 0.1 per cent, carried across to earn 10 per cent, and the difference drips into a jar day by day.');
    const L = t => t < 19.4 ? 'borrow here\n0.1%' : 'owe yen\n0.1%', R = t => t < 19.4 ? 'save there\n10%' : 'hold pesos\n10%';
    k.box(50, 130, 190, 96, L, { tone: 'red', size: 23, lit: [19.5] }); k.box(560, 130, 190, 96, R, { tone: 'green', size: 23, lit: [23] });
    const go = [[245, 160], [552, 160]]; k.pipe(go, { on: 2 }); for (let i = 0; i < 3; i++) k.flow(go, [2.6, 13.4, 20][i], [8, 19, 26][i], { n: 7 }); k.man(400, 148, { on: 2.2, off: 10.8, tone: 'amber' }); k.text(400, 110, 'the carry trade', { size: 25, tone: 'amber', on: 11.4 });
    // the jar: one drip a day
    k.line('M335,275V385Q335,400 350,400H450Q465,400 465,385V275', { tone: 'mute', width: 4, on: 16 }); const f = mk('path', { fill: C.green, 'fill-opacity': .45 }, k.group({ on: 16 })); k.every(t => { const y = 396 - 92 * key([[17, 0], [37, 1]], t, false, true); f.setAttribute('d', `M338,${y}H462V384Q462,397 450,397H350Q338,397 338,384Z`); });
    for (let i = 0; i < 24; i++) k.flow([[590, 228], [470, 250], [400, 262], [400, 330]], 17 + i * .82, 18.3 + i * .82, { n: 1, trip: 1.3, size: .7 });
    k.text(590, 330, 'the difference,\na little every day', { size: 20, tone: 'green', on: 17.6 }); k.text(200, 335, '10% − 0.1%\n= 9.9% a year', { size: 24, tone: 'green', on: 27.1 });
    k.text(400, 428, '“if nothing happens”', { size: 24, tone: 'red', on: 30, op: t => .75 + .25 * Math.cos(Math.max(0, t - 32.6) * 5) });
    return k.done();
  } });

  M.add('carry-leverage', { build(st) {
    const k = kit(st, 'five times leverage', 'A 100 dollar deposit controls a 500 dollar trade, so a 9.9 per cent gain becomes 49.5 per cent and a 15 per cent fall costs a third of the deposit.');
    // the currency's move and what it does to the deposit: 100 grows to 110 before the move, and 100.10 is owed
    const fx = t => key([[28.7, 0], [31, -9], [32.2, -9], [36.5, -15]], t), worth = f => 110 * (1 + f / 100) - 100.1, got = t => t < 28.6 ? 9.9 * ramp(t, 16.9, 19.5) : worth(fx(t)),
      own = t => 5 * (t < 32.2 ? got(t) : worth(key([[39.2, -9], [42.2, -15]], t))), sg = v => (v < -.05 ? '−' : '+') + Math.abs(v).toFixed(1).replace('-0.0', '0.0');
    k.box(60, 62, 110, 56, 'yours: $100', { tone: 'blue', size: 19, on: 6.7 }); k.box(182, 62, 556, 56, '', { tone: 'amber', on: 9, op: () => 1 }); k.text(460, 91, 'the trade it controls: $500 of borrowed yen', { size: 21, tone: 'amber', on: 9.4 });
    for (let i = 1; i < 5; i++) k.line([[182 + i * 111, 106], [182 + i * 111, 116]], { tone: 'amber', width: 2, on: 14.2 });
    const base = 270, q = 1.9; k.line([[80, base], [720, base]], { tone: 'mute', width: 2, on: 16.7 });
    const bar = (x, w, f, name, wait = () => false) => { const g = k.group({ on: 16.7 }), r = mk('rect', { x: x - w / 2, width: w, rx: 4 }, g); k.every(t => { const v = f(t), h = Math.abs(v) * q; r.setAttribute('height', Math.max(2, h)); r.setAttribute('y', v > 0 ? base - h : base); r.setAttribute('fill', v > .3 ? C.green : v < -.3 ? C.red : C.amber); });
      k.text(0, 0, t => wait(t) ? '× 5 = ?' : Math.abs(f(t)) < .05 ? '0%' : sg(f(t)) + '%', { in: k.group({ in: g, at: t => { const v = f(t); return [x, v > 0 ? base - v * q - 20 : base - v * q + 22]; } }), size: 26 }); k.text(x, 395, name, { in: g, size: 20, tone: 'mute' }); };
    bar(180, 90, got, 'the trade'); bar(400, 130, own, 'your money: × 5', t => t > 32.2 && t < 39.2); k.pipe(arc([235, 205], [325, 185], -12), { tone: 'amber', on: 17, off: 28.3 });
    k.line([[620, 170], [620, 370]], { tone: 'mute', width: 4, on: 26.2 }); k.text(620, 143, 'the peso', { size: 20, on: 26.2 }); [0, -5, -10, -15].forEach(v => k.text(648, 170 - v * 13.3, v ? '−' + -v + '%' : '0', { size: 18, tone: 'mute', anchor: 'start', on: 26.2 }));
    mk('circle', { r: 11, fill: C.amber }, k.group({ on: 26.2, at: t => [620, 170 - fx(t) * 13.3] }));
    k.text(400, 430, t => t < 26 ? 'a good year' : t < 32 ? 'a 9% fall wipes out the year' : t < 42 ? 'a 15% fall: the trade loses 6.6%' : t < 45.1 ? 'times five: a third of your money gone' : 'and the lender may close you out before the year is up', { size: 21, tone: 'amber', on: 17, op: t => t > 23.8 && t < 28.6 ? 0 : 1 });
    return k.done();
  } });

  M.add('carry-unwind', { build(st) {
    const k = kit(st, 'why it unwinds in a rush', 'Everyone stands on one side of the boat. The yen rises, losses force people to buy yen, and that lifts it again, faster and faster.');
    const A = { off: 7.2 }, B = k.group({ ...A, at: t => [400, 285, 15 * ramp(t, 3.4, 6.5) + 1.5 * Math.sin(t * 2.4)] });
    k.line('M-190,0H190L140,62H-140Z', { in: B, tone: 'blue', width: 5, fill: '#13233d' }); for (let i = 0; i < 9; i++) k.man(0, 0, { in: B, at: t => [(i - 4) * 38 * (1 - ramp(t, 3.2, 5.6)) + (40 + i * 17) * ramp(t, 3.2, 5.6), -2] });
    k.line(t => { const o = []; for (let x = 60; x <= 740; x += 20) o.push([x, 335 + 6 * Math.sin(x / 40 + t * 2)]); return o; }, { tone: 'blue', width: 4, ...A }); k.text(400, 400, 'everyone owes yen: all on one side', { size: 22, tone: 'amber', on: 3.7, off: 7.2 });
    // the loop, with a token that speeds up each time round
    const G = k.group({ on: 7.6, off: 23.7 }), N = [[400, 110], [610, 285], [190, 285]], T = ['the yen rises', 'debts grow:\nlosses', 'forced to\nbuy yen'], on = [7.6, 9.9, 12.7];
    const hop = [arc([500, 118], [620, 235], -22), arc([510, 300], [290, 300], -18), arc([180, 235], [300, 118], -22)];
    hop.forEach((h, i) => k.pipe(h, { in: G, tone: 'amber', on: [9.6, 12.4, 17.3][i] })); N.forEach((n, i) => k.box(n[0] - 98, n[1] - 42, 196, 84, T[i], { in: G, tone: ['purple', 'red', 'amber'][i], size: 22, on: on[i], lit: [17.4, 19.9, 21.9].map((x, j) => x + (i + 1) * .25) }));
    const laps = t => key([[8.6, 0], [17.3, .67], [19.6, 1.67], [23.9, 5.2]], t, false, true); mk('circle', { r: 11, fill: C.chalk }, k.group({ in: G, on: 8.6, at: t => { const u = laps(t) * 3, i = Math.floor(u) % 3; return along(hop[i], u % 1); } }));
    k.text(400, 215, t => 'round ' + (1 + Math.floor(laps(t))), { in: G, size: 26, on: 17.4 }); k.text(400, 400, 'buying yen lifts the yen, which hurts the next person', { size: 20, tone: 'amber', on: 17.6, off: 23.7 });
    // slow in, all out at once: a sketch
    const c = { on: 24 }, P = k.plot(90, 90, 620, 260, [0, 10], [0, 10], c), W = v => v < 8 ? 2 + v * .72 : 7.76 - 7 * ramp(v, 8, 8.9), e = t => key([[24.2, .1], [27.4, 8], [29.4, 9.4]], t, false, true);
    k.line(t => { const o = []; for (let v = 0; v <= e(t); v += .05) o.push(P.at([v, W(v) + (v < 8 ? .09 * (v * 4 % 1) : 0)])); return o; }, { ...c, tone: 'green', width: 5 }); k.line(t => { const o = []; for (let v = 8; v <= e(t); v += .05) o.push(P.at([v, W(v)])); return o; }, { ...c, tone: 'red', width: 7 });
    mk('circle', { r: 10, fill: C.chalk }, k.group({ ...c, at: t => P.at([e(t), W(e(t))]) })); k.text(330, 130, 'interest drips in, a day at a time', { size: 21, tone: 'green', on: 24.3 }); k.text(520, 318, 'everyone at\nthe same door', { size: 21, tone: 'red', on: 28 }); k.text(400, 392, 'slow in, all out at once', { size: 25, tone: 'amber', on: 29 }); k.text(400, 428, 'a sketch of the shape, not real prices', { size: 18, tone: 'mute', ...c });
    return k.done();
  } });

  M.add('carry-august-2024', { build(st) {
    const k = kit(st, '5 August 2024', 'The dollar falls from about 162 yen in early July to under 142 on 5 August, as Japan raises rates and weak American jobs arrive.');
    const P = k.plot(100, 85, 600, 215, [0, 5], [138, 165], { xt: [[.3, 'early July'], [2.8, '31 July'], [3.75, '2 Aug'], [4.75, '5 Aug']], yt: [[140, '140'], [150, '150'], [160, '160']] });
    // the points the lesson gives; the line only joins them
    const D = [[.3, 162], [1.5, 157], [2.8, 150], [3.75, 146.5], [4.75, 141.7]], e = t => key([[3, .3], [18, .3], [23, 2.8], [30, 2.8], [34, 3.75], [42.3, 3.75], [45.8, 4.75]], t), V = x => { let i = 1; while (i < 4 && x > D[i][0]) i++; const a = D[i-1], b = D[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
    k.line(t => [...D.filter(d => d[0] < e(t)), [e(t), V(e(t))]].map(P.at), { tone: 'blue', width: 6, on: 2.2 });
    const g = k.group({ on: 2.2, at: t => P.at([e(t), V(e(t))]) }); mk('circle', { r: 10, fill: C.chalk, stroke: C.bg, 'stroke-width': 3 }, g);
    k.text(P.X(.3) + 20, P.Y(162) - 2, 'about 162 yen', { size: 20, anchor: 'start', on: 4, off: 18 }); k.text(390, 62, 'yen per dollar (the line joins the points quoted)', { size: 18, tone: 'mute' });
    k.box(410, 95, 310, 62, 'Japan near 0%, America over 5%:\nborrowing yen paid for years', { size: 18, tone: 'green', on: 10.6, off: 17.8 });
    k.box(430, 95, 280, 62, '31 July: Japan raises\nto about 0.25%', { size: 20, tone: 'purple', on: 18.3, off: 29.5 }); k.box(430, 95, 280, 62, '2 August: US jobs 114,000,\nfar weaker than expected', { size: 20, tone: 'blue', on: 30, off: 42 });
    k.box(430, 95, 280, 62, '5 August: Nikkei −12.4%,\nworst day since 1987', { size: 20, tone: 'red', on: 46.8, off: 75 }); k.text(P.X(4.75) + 18, P.Y(141.7) - 4, 'under\n142', { size: 20, anchor: 'start', tone: 'red', on: 45 });
    // the rate gap closing from both ends
    k.text(140, 372, 'the rate gap', { size: 19, tone: 'mute', on: 10.6, off: 53.6 }); const lo = t => 240 + 14 * ramp(t, 19, 21) , hi = t => 640 - 45 * ramp(t, 36.2, 39);
    k.line(t => [[lo(t), 372], [hi(t), 372]], { tone: 'amber', width: 8, on: 10.6, off: 53.6 }); k.text(0, 0, 'Japan', { in: k.group({ on: 10.6, off: 53.6, at: t => [lo(t), 398] }), size: 18 }); k.text(0, 0, t => t < 36 ? 'America' : 'America, expected', { in: k.group({ on: 10.6, off: 53.6, at: t => [hi(t), 398] }), size: 18 }); k.text(440, 428, 'closing from both ends', { size: 20, tone: 'amber', on: 39.3, off: 53.6 });
    // the sum: one scale for both bars
    const c = { on: 54 }, U = 28, bar = (y, v, a, tone, lab, tag) => { k.text(230, y, lab, { size: 19, anchor: 'end', on: a }); const r = mk('rect', { x: 245, y: y - 13, height: 26, rx: 4, fill: C[tone] }, k.group({ on: a })); k.every(t => r.setAttribute('width', v * U * ramp(t, a, a + 2))); k.text(258 + v * U, y, tag, { size: 21, tone, anchor: 'start', on: a + 1.4 }); };
    k.text(400, 345, '162 ÷ 142 = 1.14', { size: 21, ...c }); bar(377, 14, 61, 'red', 'the debt grew', 'about 14%'); bar(413, 5, 64.7, 'green', 'a year’s reward', 'about 5%');
    return k.done();
  } });

  // ── dealers and options ───────────────────────────────────────────────────────────────────────────────────────
  const N = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }, pdf = z => .3989423 * Math.exp(-z * z / 2);

  M.add('stale-hedge', { zoomTitle: 'Move the price yourself', zoomEnds: ['far below the strike', 'far above'], zoomAt: .5, build(st) {
    const k = kit(st, 'the hedge goes stale', 'A dot rides up the delta curve as price rises, and the gamma hill underneath is tallest at the strike.');
    const SD = 124;   // pips: the width at which a 100-pip rise takes delta from 0.50 to 0.79, as the lesson says
    const s = t => k.m !== null ? -350 + 700 * k.m : key([[3.7, 0], [7.5, 100], [17.9, 100], [19, 0], [20, 40], [21, -40], [22.4, 0], [33.3, 0], [37.4, 0], [39.2, 320], [40, 320], [42, -320]], t);
    const X = v => 400 + v * .9, D = v => N(v / SD), Y = d => 225 - d * 140, G = v => 380 - pdf(v / SD) / .3989 * 95, xs = []; for (let v = -350; v <= 350; v += 7) xs.push(v);
    k.line([[85, 225], [715, 225]], { tone: 'dim' }); k.line([[85, 85], [715, 85]], { tone: 'dim', dash: '4 7' }); k.line([[85, 380], [715, 380]], { tone: 'dim' }); k.line([[400, 70], [400, 384]], { tone: 'mute', dash: '4 7', width: 2 }); k.text(400, 404, 'the strike', { size: 18, tone: 'mute' });
    k.line(xs.map(v => [X(v), Y(D(v))]), { tone: 'blue', width: 5 }); k.text(120, 195, 'delta', { size: 21, tone: 'blue', anchor: 'start' }); k.text(78, 85, '1', { size: 18, tone: 'mute', anchor: 'end' }); k.text(78, 225, '0', { size: 18, tone: 'mute', anchor: 'end' });
    k.line(xs.map(v => [X(v), G(v)]), { tone: 'green', width: 5, on: 10.5 }); k.text(120, 345, 'gamma', { size: 21, tone: 'green', anchor: 'start', on: 10.5 });
    const slope = k.line(t => { const v = s(t), g = pdf(v / SD) / SD; return [[X(v - 90), Y(D(v) - g * 90)], [X(v + 90), Y(D(v) + g * 90)]]; }, { tone: 'green', width: 4, on: 10.7, off: 17.8, op: () => k.m === null ? 1 : 0 });
    const ball = k.group({ at: t => [X(s(t)), Y(D(s(t)))] }); mk('circle', { r: 11, fill: C.amber, stroke: C.bg, 'stroke-width': 3 }, ball); k.text(20, 24, t => 'delta ' + D(s(t)).toFixed(2), { in: ball, size: 21, tone: 'amber', anchor: 'start' });
    mk('circle', { r: 9, fill: C.green }, k.group({ on: 10.5, at: t => [X(s(t)), G(s(t))] }));
    k.text(600, 186, 'hedge set for 0.50:\nnow it is wrong', { size: 20, tone: 'red', on: 6.6, off: 10.2, op: () => k.m === null ? 1 : 0 });
    k.text(400, 432, t => k.m !== null ? 'the steeper the delta curve, the bigger the gamma' : t < 18 ? 'gamma: how hard you press the pedal' : t < 23.4 ? 'a small move, a lot of work' : t < 33.2 ? 'delta: how much to hold.  gamma: how much to trade' : 'biggest at the strike, small far away', { size: 21, tone: 'amber', on: 13.8 });
    return k.done({ slide: 40 });
  } });

  // the price drawn on from t0 to t1, and the dealer’s own trades as arrows pushing it
  function pushing(k, price, o) {
    const P = k.plot(70, 95, 470, 235, [0, 1], [-1.25, 1.25], { in: o.in }), t0 = o.t0, t1 = o.t1, u = t => clamp((t - t0) / (t1 - t0), 0, 1);
    k.line(t => { const a = []; for (let i = 0; i <= 90; i++) { const q = i / 90 * u(t); a.push(P.at([q, price(t0 + q * (t1 - t0))])); } return a; }, { in: o.in, width: 5, tone: o.tone }); const at = t => P.at([u(t), price(t)]);
    mk('circle', { r: 12, fill: C.chalk, stroke: C.bg, 'stroke-width': 3 }, k.group({ in: o.in, at })); return { P, at };
  }
  const push = (k, at, when, dir, tone, o = {}) => when.forEach((w, i) => { const g = k.group({ on: w[0], off: w[1], in: o.in, at: t => { const p = at(t); return [p[0], p[1] + dir[i] * 44]; } }), a = -dir[i]; mk('path', { d: `M-9,${-a * 22}H9V${a * 2}H19L0,${a * 24}L-19,${a * 2}H-9Z`, fill: C[tone] }, g); });
  // the dealer's hedge, as a column of futures
  const hedge = (k, f, tone, lab, o = {}) => k.col(600, 110, 330, 150, f, { tone, label: lab, ref: .5, fmt: v => v.toFixed(2), ...o });

  M.add('dealer-chases', { build(st) {
    const k = kit(st, 'the dealer SOLD the call', 'As price rises the dealer has to buy more futures, and as it falls they sell, always pushing the way price is already going.');
    const pr = t => key([[2.6, 0], [7.5, .95], [10.2, .95], [15, -.75], [18.3, -.75], [20, .3], [21.6, -.2], [23, .6], [25, -.9], [28.5, 1.15]], t), dl = t => N(pr(t) * .85);
    const q = pushing(k, pr, { t0: 1, t1: 29, tone: 'blue' }); hedge(k, dl, 'amber', 'futures held');
    // arrows: the dealer's own trade, behind the price, pushing it on
    push(k, q.at, [[6, 9.6], [18.6, 19.8], [22.2, 22.8], [26, 29]], [1, 1, 1, 1], 'green'); push(k, q.at, [[13.8, 16.4], [20.2, 21.4], [23.5, 24.8]], [-1, -1, -1], 'red');
    k.text(655, 72, t => t < 9.9 ? 'too small: buys more' : t < 16.6 ? 'too big: sells some' : 'buys rises, sells falls', { size: 20, tone: 'amber', on: 6.1 });
    k.text(305, 72, 'price', { size: 20, tone: 'blue' }); k.text(305, 372, t => t < 10 ? 'price up, delta up, dealer buys' : 'price down, delta down, dealer sells', { size: 21, on: 4.4, off: 18 }); k.text(305, 372, 'pushing the way price already goes', { size: 21, on: 22.2 }); k.text(400, 420, 'on its own: an accelerator', { size: 25, tone: 'red', on: 25.4 });
    return k.done();
  } });

  M.add('dealer-leans', { build(st) {
    const k = kit(st, 'the dealer OWNS the call', 'The dealer is short futures as a hedge. As price rises they sell more, and as it falls they buy back, always leaning against the move.');
    const pr = t => key([[11.3, 0], [14.6, .85], [28.1, .85], [30.8, -.6], [32, -.6], [34, .3], [36, -.2], [39, .15], [43, 0]], t), dl = t => N(pr(t) * .85);
    const q = pushing(k, pr, { t0: 9, t1: 44, tone: 'blue' });
    // the size of the short follows delta at once in the drawing only after the answer is given
    hedge(k, t => t < 26.8 ? .5 + (dl(t) - .5) * ramp(t, 26.5, 26.8) : .5 + (dl(t) - .5) * ramp(t, 26.8, 27.9), 'purple', 'futures SHORT', { on: 5.1 });
    k.text(655, 78, '?', { size: 54, tone: 'amber', on: 15.2, off: 26.4 }); push(k, q.at, [[27, 28.4], [33.4, 34.6], [37.6, 39.4]], [-1, -1, -1], 'red'); push(k, q.at, [[29.4, 31.6], [35.2, 36.8]], [1, 1], 'green');
    k.text(305, 72, 'price', { size: 20, tone: 'blue' }); k.text(305, 372, 'gains when price rises, so holds a short to stay level', { size: 19, on: 5.2, off: 11 }); k.text(305, 372, 'the short has to get bigger: buy, or sell?', { size: 21, on: 12.6, off: 26.4 });
    k.text(305, 372, t => t < 28 ? 'price up: they sell' : 'price down: they buy some back', { size: 21, on: 26.8, off: 31.2 }); k.text(305, 372, 'every trade is against the move', { size: 21, on: 31.5 });
    k.text(400, 420, t => t < 38.8 ? 'a brake' : 'only the side of the contract has changed', { size: 25, tone: 'green', on: 33.8 });
    return k.done();
  } });

  // two markets with the same news, side by side: long gamma damps it, short gamma stretches it. A sketch.
  const WAVE = v => .5 * Math.sin(v * 14) + .2 * Math.sin(v * 25 + .5) - .096;
  function calmFuel(k, o) {
    const pane = (x, lab, tone, amp, a, b, sub, word, won) => {
      const P = k.plot(x, 135, 320, 190, [0, 1], [-1.35, 1.35], { on: a }), pts = (f, e) => { const r = []; for (let i = 0; i <= 120 * e; i++) r.push(P.at([i / 120, f(i / 120)])); return r; }, e = t => clamp((t - a - .4) / (b - a - .4), .01, 1), F = v => amp(v) * WAVE(v);
      k.box(x, 62, 320, 58, lab, { tone, size: 22, on: a - (o.lead || 0) }); k.line(t => pts(WAVE, e(t)), { tone: 'mute', dash: '5 6', on: a }); k.line(t => pts(F, e(t)), { tone, width: 5, on: a }); mk('circle', { r: 9, fill: C.chalk }, k.group({ on: a, at: t => P.at([e(t), F(e(t))]) }));
      k.text(x + 160, 350, sub, { size: 20, on: a }); k.text(x + 160, 380, word, { size: 22, tone, on: won });
    };
    pane(50, 'LONG gamma: owns options', 'blue', () => .42, o.long, o.longEnd, 'sells rises, buys dips', 'moves get damped', o.damp); pane(430, 'SHORT gamma: sold options', 'red', v => 1.15 + .7 * v, o.short, o.shortEnd, 'buys rises, sells dips', 'moves can run', o.run);
    k.text(400, 408, 'dashed: the same market without the dealers', { size: 18, tone: 'mute', on: o.long + .5 });
  }
  M.add('long-short-gamma', { build(st) {
    const k = kit(st, 'long gamma, short gamma', 'The same wiggly market twice: dealers who own options calm it, dealers who sold them stretch it.');
    k.box(50, 62, 320, 58, 'LONG gamma: owns options', { tone: 'blue', size: 22, on: 3.1, off: 9.4 }); k.box(430, 62, 320, 58, 'SHORT gamma: sold options', { tone: 'red', size: 22, on: 5.8, off: 16.1 });
    calmFuel(k, { long: 9, longEnd: 15, damp: 12.3, short: 15.7, shortEnd: 21.6, run: 18.8 }); k.text(400, 434, t => t < 24 ? 'IF they are big enough' : 'one stream in a big river: an idea, not a measurement', { size: 20, tone: 'amber', on: 22.2 });
    return k.done();
  } });
  M.add('calm-or-fuel', { build(st) {
    const k = kit(st, 'which side the dealer is on decides', 'The same wiggly market twice: long gamma dealers calm it, short gamma dealers stretch it. Open interest does not say which side they are on.');
    k.text(400, 205, 'the same option, the same strike', { size: 25, tone: 'mute', on: 2.6, off: 9.5 }); k.text(400, 250, 'did the dealer buy it, or sell it?', { size: 27, tone: 'blue', on: 5, off: 9.5 });
    calmFuel(k, { long: 9.8, longEnd: 18.5, damp: 15.9, short: 20.7, shortEnd: 30.5, run: 27.9 });
    k.text(400, 434, 'open interest counts contracts, not who owns them', { size: 20, tone: 'amber', on: 33.4, off: 38.1 }); k.text(400, 434, 'every GEX number has a guess built in: who sold, who bought', { size: 20, tone: 'amber', on: 38.5 });
    return k.done();
  } });

  M.add('gamma-gathers', { zoomTitle: 'Run the clock yourself', zoomEnds: ['30 days left', '1 day left'], zoomAt: 1, build(st) {
    const k = kit(st, 'gamma near expiry', 'The gamma hill is low and wide with days to go, then tall and narrow at the strike with one day left, leaving almost nothing 150 pips away.');
    const P = k.plot(90, 70, 620, 270, [-300, 300], [0, .078], { xt: [[-150, '150 below'], [0, 'the strike'], [150, '150 above']], yt: [[.03, '0.03'], [.07, '0.07']] });
    // change in delta per 10 pips; 55 pips a day, which gives the lesson's figures
    const g = (v, d) => 10 * pdf(v / (55 * Math.sqrt(d))) / (55 * Math.sqrt(d)), days = t => k.m !== null ? 30 * Math.pow(1 / 30, k.m) : t < 17.9 ? key([[12.4, 5], [14.8, 1]], t, true) : key([[18, 1], [18.9, 30], [19.3, 30], [22, 1]], t, true);
    const pts = d => { const o = []; for (let v = -300; v <= 300; v += 4) o.push(P.at([v, g(v, d)])); return o; };
    k.line(pts(5), { tone: 'mute', dash: '5 6', on: 12.6 }); k.line(t => [...pts(days(t)), P.at([300, 0]), P.at([-300, 0])], { tone: 'green', width: 5, fill: 'rgba(52,211,153,.14)', on: 6.6 });
    k.text(458, 92, t => { const d = days(t); return d < 1.5 ? '1 day left' : Math.round(d) + ' days left'; }, { size: 25, tone: 'green', anchor: 'start', on: 6.6 }); k.text(458, 122, t => 'peak ' + g(0, days(t)).toFixed(3), { size: 20, anchor: 'start', on: 15 }); k.text(196, 262, '5 days', { size: 18, tone: 'mute', on: 13.4 });
    k.text(0, 0, 'change in delta per 10 pips', { size: 18, tone: 'mute', anchor: 'start', in: k.group({ at: () => [100, 62] }) });
    const X = P.X(150); k.box(X - 17, 262, 34, 78, '', { tone: 'amber', fill: 'rgba(251,191,36,.25)', on: 26.8 }); k.text(X + 2, 240, 'a huge wall', { size: 20, tone: 'amber', on: 26.8 });
    k.text(400, 402, 'more than last week, or less?', { size: 23, tone: 'amber', on: 29.9, off: 41.2 }); k.text(400, 402, t => k.m !== null ? `its gamma: ${g(150, days(t)).toFixed(3)} per 10 pips` : t < 42.7 ? 'less' : 'its gamma: 0.015 down to 0.002', { size: 23, tone: 'green', on: 41.6 });
    k.text(400, 434, 'gamma gathers at the strike price sits on; it does not swell everywhere', { size: 19, on: 48.2 });
    return k.done({ slide: 55 });
  } });

  // when each sentence of the scene starts in its recording (class/<slug>.timing.json), seconds from the scene’s start
  M.cues({
    'fed-makes-money': [0.0, 1.39, 4.16, 7.71, 10.53, 13.92, 16.59, 20.71, 22.96, 25.77, 29.23, 33.93],
    'who-pays-the-bill': [0.0, 1.45, 4.83, 9.97, 12.38, 22.76, 24.4, 27.88, 29.93, 34.48, 36.81, 43.91],
    'net-liquidity': [0.0, 3.46, 8.58, 13.02, 15.63, 18.38, 21.59, 24.57, 28.44, 30.47, 34.44, 36.36, 40.08],
    'qe-is-a-swap': [0.0, 1.71, 7.71, 10.53, 16.95, 19.64, 21.29, 26.07, 28.23, 31.66, 35.31, 39.93, 43.15, 44.41, 46.4, 53.19, 60.1, 62.02],
    'qe-machine': [0.0, 2.61, 10.25, 13.62, 18.49, 26.68, 28.86, 37.23, 45.89, 50.48, 56.38, 62.37, 66.83, 70.19, 73.18, 77.83],
    'qt-runoff': [0.0, 1.6, 6.62, 10.31, 19.85, 26.83, 29.44, 33.64, 42.01, 43.64, 45.99, 50.09, 55.89, 61.44, 65.37],
    'svb-trapped': [0.0, 2.14, 6.26, 10.93, 14.71, 17.74, 21.93, 25.0, 27.16, 30.25, 34.27, 39.71],
    'svb-48-hours': [0.0, 5.7, 9.24, 12.51, 15.29, 18.17, 22.25, 29.46, 34.24, 39.45, 43.74, 48.1, 50.4, 56.06, 57.9, 64.28, 69.23],
    'repo-bike': [0.0, 2.88, 10.72, 12.83, 21.64, 30.12, 32.12, 35.11, 38.55],
    'fx-swap': [0.0, 2.5, 5.83, 10.4, 12.98, 17.27, 20.01, 23.74, 29.51, 33.69, 42.85, 48.08],
    'curve-shapes': [0.0, 2.46, 7.88, 10.72, 14.69, 17.19, 21.65, 25.28, 27.84, 32.07],
    'curve-moves-two-words': [0.0, 2.8, 7.0, 10.12, 13.49, 16.16, 19.64, 21.67, 24.81, 29.51],
    'same-slope-two-mornings': [0.0, 2.12, 3.18, 6.9, 10.44, 12.92, 15.03, 18.92, 20.67, 24.62, 26.05, 30.13, 31.84, 35.11, 38.48, 42.47],
    'curve-four-moves': [0.0, 4.01, 6.15, 9.78, 12.51, 16.31, 18.51, 22.65, 25.84, 27.78, 33.65, 36.62, 39.22, 42.62, 49.53],
    'curve-see-saw': [0.0, 2.05, 4.53, 10.23, 12.96, 18.08, 20.35, 25.34, 28.5, 39.87, 42.54, 46.51, 48.31],
    'carry-trade': [0.0, 2.16, 8.73, 11.38, 13.3, 19.45, 27.0, 29.95, 32.66],
    'carry-leverage': [0.0, 2.78, 4.85, 6.68, 14.18, 16.89, 20.26, 23.57, 26.13, 28.68, 32.03, 34.23, 39.14, 42.02, 45.27, 48.79],
    'carry-unwind': [0.0, 3.56, 7.6, 9.91, 12.66, 17.32, 19.88, 21.93, 24.04, 27.05],
    'carry-august-2024': [0.0, 2.14, 10.59, 15.11, 18.06, 24.46, 25.68, 29.76, 36.1, 39.26, 42.23, 46.73, 54.03, 55.44, 61.07, 64.6, 67.89, 73.46],
    'stale-hedge': [0.0, 1.58, 3.65, 6.13, 10.49, 13.73, 17.96, 23.53, 26.43, 30.13, 33.33, 37.39],
    'dealer-chases': [0.0, 2.71, 4.38, 6.02, 10.23, 11.83, 13.78, 16.85, 18.39, 22.13, 25.35],
    'dealer-leans': [0.0, 1.54, 5.06, 11.27, 15.14, 26.77, 28.09, 31.3, 33.77, 35.42, 38.9],
    'long-short-gamma': [0.0, 3.01, 5.74, 8.95, 12.15, 15.63, 18.77, 22.12, 24.09, 27.97],
    'calm-or-fuel': [0.0, 2.65, 5.94, 9.72, 15.78, 20.56, 23.44, 27.8, 31.89, 33.28, 38.34],
    'gamma-gathers': [0.0, 2.01, 5.17, 6.6, 10.04, 12.43, 14.97, 17.94, 22.94, 26.8, 29.89, 41.57, 42.72, 48.16, 50.62]
  });
})();
