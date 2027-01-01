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

  // ── bonds: yield against price ────────────────────────────────────────────────────────────────────────────────
  const only = k => ({ op: () => k.m === null ? 1 : 0 });
  const usd = (v, d = 2) => (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/, ',');
  // a seesaw: yield on the left arm, price on the right; ang is degrees, positive = yield up, price down
  function seesaw(k, cx, cy, L, R, ang, o = {}) {
    const G = k.group({ on: o.on, off: o.off, op: o.op }); k.line(`M${cx},${cy + 5}L${cx - 24},${cy + 48}H${cx + 24}Z`, { in: G, tone: 'mute', width: 4 });
    const b = k.group({ in: G, at: t => [cx, cy, ang(t)] }); k.line([[-L, 0], [R, 0]], { in: b, width: 9 });
    const end = (d, lab, tone) => { const at = t => { const a = ang(t) * Math.PI / 180; return [cx + d * Math.cos(a), cy + d * Math.sin(a)]; }, g = k.group({ in: G, at }); mk('circle', { r: 13, fill: C[tone], stroke: C.bg, 'stroke-width': 3 }, g); if (d < 0) k.text(0, -29, lab, { in: g, size: 20, tone }); else k.text(22, 2, lab, { in: g, size: 20, tone, anchor: 'start' }); return at; };
    end(-L, 'yield', 'amber'); return end(R, 'price', 'green');
  }

  M.add('bond-price-drops', { zoomTitle: 'Move the yield yourself', zoomEnds: ['2%', '8%'], zoomAt: .67, build(st) {
    const k = kit(st, 'yields rise', 'Your bond pays 5 per cent when new ones pay 6. Each of its payments is worth a little less today, so its price falls from 1000 dollars to 973.27.');
    const A = { off: 23.9 }, row = (x, n, tone, on) => { for (let i = 0; i < n; i++) k.token(tone, '$', k.group({ ...A, on: on + i * .15, at: () => [x + i * 38, 205] })); };
    k.box(60, 80, 310, 86, 'your bond: 5%\n$50 a year', { ...A, tone: 'blue', size: 22, on: .3, lit: [6] }); k.box(430, 80, 310, 86, 'a new bond: 6%\n$60 a year', { ...A, tone: 'green', size: 22, on: 2.6 });
    row(120, 5, 'blue', 6.1); row(471, 6, 'green', 3.6); k.text(400, 250, 'one coin = $10 a year', { ...A, size: 18, tone: 'mute', on: 4.5 });
    k.man(215, 372, { ...A, tone: 'blue', on: 8.4 }); k.text(215, 395, 'you, selling', { ...A, size: 19, tone: 'blue', on: 8.4 }); k.man(585, 372, { ...A, on: 10.2 }); k.text(585, 395, 'a buyer', { ...A, size: 19, on: 10.2 });
    k.text(400, 335, t => t < 22.8 ? 'more than $1000,\nor less?' : 'less', { ...A, size: 26, tone: 'amber', on: 10.4 });
    // the three payments, each divided by (1 + yield) for every year of waiting; the dashed line is its value at 5%
    const B = { on: 24.4, off: 49.5 }, y = t => k.m !== null ? 2 + 6 * k.m : key([[29.9, 5], [32.6, 6], [42.3, 6], [44, 4]], t), pv = (n, r) => (n === 3 ? 1050 : 50) / Math.pow(1 + r / 100, n), sum = r => pv(1, r) + pv(2, r) + pv(3, r);
    [1, 2, 3].forEach(n => k.col(70 + (n - 1) * 155, 105, 335, .2, t => pv(n, y(t)), { ...B, tone: 'blue', ref: pv(n, 5), fmt: usd, size: 21, label: `year ${n}: $${n === 3 ? 1050 : 50}` }));
    k.text(290, 78, t => `each payment, divided by ${(1 + y(t) / 100).toFixed(2)} for every year of waiting`, { ...B, size: 19, tone: 'mute', on: 27.8 });
    k.text(655, 150, 'worth today', { ...B, size: 21, tone: 'mute' }); k.text(655, 195, t => usd(sum(y(t))), { ...B, size: 38, tone: 'green' }); k.text(655, 245, t => `at a yield of ${y(t).toFixed(1)}%`, { ...B, size: 21, tone: 'amber' });
    k.text(400, 412, t => k.m !== null ? 'yields up, prices down' : t < 42.3 ? 'down $26.73, and nobody missed a payment' : 'yields fall to 4% instead: the same bond gains', { ...B, size: 22, tone: 'amber', on: 38 });
    seesaw(k, 400, 235, 230, 230, t => key([[50, 0], [53.7, 0], [55.2, 14]], t), { on: 49.9 }); k.text(400, 365, 'yields up, prices down', { size: 28, tone: 'amber', on: 53.9 }); k.text(400, 408, 'not a theory: just division', { size: 21, on: 56 });
    return k.done({ slide: 45 });
  } });

  M.add('seesaw-length', { zoomTitle: 'Push the yield yourself', zoomEnds: ['yield down', 'yield up'], zoomAt: 1, build(st) {
    const k = kit(st, 'the seesaw has a length', 'Two seesaws are tipped by the same amount. The price end of the long plank swings several times further than the short one.');
    const a = t => k.m !== null ? -12 + 24 * k.m : t < 11.5 ? 2.5 * Math.sin(t * 1.3) * (1 - ramp(t, 10, 11.5)) : 12 * ramp(t, 11.7, 13.8);
    const s = seesaw(k, 190, 118, 105, 75, a, { on: 4.6 }), l = seesaw(k, 190, 275, 105, 480, a, { on: 4.6 });
    k.text(190, 190, 'a short bond', { size: 20, on: 5 }); k.text(190, 347, 'a long bond', { size: 20, on: 7.6 });
    [[265, 118, s], [670, 275, l]].forEach(q => { k.line(t => [[q[0], q[1]], q[2](t)], { tone: 'red', width: 4, dash: '3 7', on: 11.9 }); });
    k.text(350, 130, 'small move', { size: 20, tone: 'red', anchor: 'start', on: 12.4 }); k.text(0, 0, 'big move', { size: 24, tone: 'red', in: k.group({ on: 13, at: t => { const p = l(t); return [p[0] + 72, (p[1] + 262) / 2]; } }) });
    // the plank itself, measured
    const e = t => { const q = a(t) * Math.PI / 180, n = -20; return [[190 - n * Math.sin(q), 275 + n * Math.cos(q)], [190 + 480 * Math.cos(q) - n * Math.sin(q), 275 + 480 * Math.sin(q) + n * Math.cos(q)]]; };
    k.line(e, { tone: 'purple', width: 4, on: 17.5 }); k.text(400, 425, 'duration: the length of the plank', { size: 25, tone: 'purple', on: 19.9 });
    ['years', 'percent', 'dollars'].forEach((w, i) => k.box(430 + i * 112, 62, 102, 50, w, { tone: 'purple', size: 20, on: 25 + i * .7 })); k.text(598, 136, 'one word, three uses', { size: 18, tone: 'mute', on: 25 });
    return k.done({ slide: 16 });
  } });

  // price of a 4% bond paying twice a year, per 100, n years, at yield y
  const px = (y, n) => { const i = y / 200, q = Math.pow(1 + i, -2 * n); return 2 * (1 - q) / i + 100 * q; }, slope4 = n => (px(4.01, n) - px(3.99, n)) / .02;
  M.add('convexity-bend', { zoomTitle: 'Move the yield yourself', zoomEnds: ['1%', '7%'], zoomAt: .5, build(st) {
    const k = kit(st, 'the line and the curve', 'A straight dashed line and a curved price line touch at 4 per cent. Away from there the true price is always a little above the line.');
    const P = k.plot(90, 75, 470, 300, [.9, 7.1], [68, 132], { xt: [[2, '2%'], [4, '4%'], [6, '6%']], yt: [[80, '80'], [100, '100'], [120, '120']] }), D = slope4(10), ln = y => 100 + D * (y - 4), cv = y => px(y, 10), ys = []; for (let y = 1; y <= 7.001; y += .1) ys.push(y);
    k.text(104, 62, 'price of a 10-year 4% bond, by yield', { size: 18, tone: 'mute', anchor: 'start', on: 3.9 });
    k.line([...ys.map(y => P.at([y, cv(y)])), ...ys.slice().reverse().map(y => P.at([y, ln(y)]))], { tone: 'none', fill: 'rgba(167,139,250,.35)', on: 28.5 });
    k.line([P.at([1, ln(1)]), P.at([7, ln(7)])], { tone: 'amber', dash: '8 7', width: 4, on: 6.4 }); k.line(ys.map(y => P.at([y, cv(y)])), { tone: 'green', width: 5, on: 9.5 });
    const y = t => k.m !== null ? 1 + 6 * k.m : key([[12.5, 4], [13.4, 4.3], [14.4, 3.7], [15.1, 4], [17.2, 4], [18.8, 6], [21.6, 6], [23.6, 2], [30.7, 2], [32.5, 2], [35, 6], [60, 6]], t);
    k.line(t => [P.at([y(t), ln(y(t))]), P.at([y(t), cv(y(t))])], { tone: 'purple', width: 6, on: 12.4 }); [[ln, 'amber'], [cv, 'green']].forEach(q => mk('circle', { r: 8, fill: C[q[1]], stroke: C.bg, 'stroke-width': 2 }, k.group({ on: 12.4, at: t => P.at([y(t), q[0](y(t))]) })));
    k.text(675, 110, t => `yield ${y(t).toFixed(1)}%`, { size: 25, on: 12.4 }); k.text(675, 165, t => `the line: ${Math.round(ln(y(t)))}`, { size: 23, tone: 'amber', on: 12.4 }); k.text(675, 205, t => `the truth: ${Math.round(cv(y(t)))}`, { size: 23, tone: 'green', on: 12.4 });
    k.text(675, 255, t => `gap ${(cv(y(t)) - ln(y(t))).toFixed(1)}`, { size: 22, tone: 'purple', on: 28.5 });
    k.text(400, 424, t => k.m !== null || t < 30.7 ? 'convexity: the bend' : t < 37.1 ? 'gain a bit more than the line says, lose a bit less' : `the gap when yields rise 2 points: 10-year ${(cv(6) - ln(6)).toFixed(1)}, 30-year ${(px(6, 30) - 100 - 2 * slope4(30)).toFixed(1)}`, { size: 21, tone: 'purple', on: 28.5 });
    return k.done({ slide: 36 });
  } });

  // ── water down the stairs: one shock through five markets ─────────────────────────────────────────────────────
  const STEP = i => [40 + i * 146, 120 + i * 60], FIVE = ['policy rate', 'bonds', 'currencies', 'shares', 'credit'];
  function stairs(k, wet, named) {
    FIVE.forEach((n, i) => {
      const [x, y] = STEP(i), r = mk('rect', { x, y, width: 140, height: 52, rx: 8, fill: C.blue }, k.svg); k.every(t => r.setAttribute('fill-opacity', (.07 + .33 * ramp(t, wet[i], wet[i] + 1)).toFixed(3)));
      mk('rect', { x, y, width: 140, height: 52, rx: 8, fill: 'none', stroke: C.dim, 'stroke-width': 2.4 }, k.svg); k.text(x + 70, y + 27, `${i + 1}. ${n}`, { size: 19, on: named[i] });
      k.line(t => [[x, y - 3], [x + 146 * ramp(t, wet[i], wet[i] + .9), y - 3]], { tone: 'blue', width: 6, on: wet[i] }); if (i) k.line(t => [[x, y - 63], [x, y - 63 + 60 * ramp(t, wet[i] - .3, wet[i])]], { tone: 'blue', width: 6, on: wet[i] - .3 });
    });
    // drops running down as far as the water has reached
    const R = []; FIVE.forEach((n, i) => { const [x, y] = STEP(i); R.push([x, y - 8], [x + 146, y - 8]); });
    for (let j = 0; j < 12; j++) { const g = mk('circle', { r: 5, fill: '#bfdbfe' }, k.svg); k.every(t => { const p = along(R, ((t / 7 + j / 12) % 1 + 1) % 1), i = Math.min(4, Math.floor((p[0] - 40) / 146)); g.setAttribute('cx', p[0]); g.setAttribute('cy', p[1]); g.style.display = t > wet[i] + .9 ? '' : 'none'; }); }
  }
  // a bar growing sideways
  const hbar = (k, x, y, len, tone, a, o = {}) => { const r = mk('rect', { x, y: y - (o.h || 16) / 2, height: o.h || 16, rx: 3, fill: C[tone] }, k.group({ on: a, off: o.off })); k.every(t => r.setAttribute('width', Math.max(0, typeof len === 'function' ? len(t) : len * ramp(t, a, a + 1.6)).toFixed(1))); };

  M.add('water-staircase', { build(st) {
    const k = kit(st, 'a staircase of water', 'Water poured on the top step runs down through five steps: the policy rate, bonds, currencies, shares and credit.');
    const B = k.group({ at: t => [84, 78, 62 * ramp(t, 2.8, 3.6) * (1 - ramp(t, 9, 10)), 1], off: 12 }); k.line('M-26,-22L-18,22H18L26,-22Z', { in: B, tone: 'mute', width: 4, fill: '#1b3357' }); k.line('M-26,-22Q0,-54 26,-22', { in: B, tone: 'mute', width: 3 });
    stairs(k, [3.4, 4.6, 5.7, 6.7, 7.6], [13.9, 17.2, 19.7, 21.9, 23.6]);
    k.text(560, 105, 'the capital flow hierarchy', { size: 24, tone: 'amber', on: 11.4 }); k.text(250, 392, 'before you act on a step,\nlook at the steps above it', { size: 23, tone: 'amber', on: 30.2 });
    k.pipe([[758, 322], [232, 106]], { tone: 'amber', width: 4, on: 30.4 });
    return k.done();
  } });

  M.add('inflation-morning-one', { build(st) {
    const k = kit(st, 'one inflation morning, part one', 'A higher inflation number wets the top three steps in turn: the chance of a rate cut drops, yields rise and the dollar gains.');
    stairs(k, [15.8, 31.5, 45.9, 999, 999], [0, 0, 0, 0, 0]); k.text(110, 84, t => t < 15.6 ? '8:30' : t < 31.3 ? 'one second' : t < 45.6 ? 'a minute' : 'two minutes', { size: 25, tone: 'amber', on: 10.3 });
    k.box(330, 58, 430, 50, t => t < 12.9 ? 'prices last month: expected +0.3%' : 'expected +0.3%, came out +0.5%', { tone: 'red', size: 21, on: 5.9, lit: [12.9] }); k.text(770, 430, 'the course’s made-up numbers', { size: 18, tone: 'mute', anchor: 'end', on: 2.2 });
    const c = t => key([[18.6, 80], [22.5, 35]], t); k.text(200, 146, t => `chance of a rate cut: ${Math.round(c(t))}%`, { size: 20, anchor: 'start', on: 16.5 }); mk('rect', { x: 480, y: 137, width: 260, height: 18, rx: 4, fill: 'none', stroke: C.dim, 'stroke-width': 2 }, k.group({ on: 16.5 })); hbar(k, 480, 146, t => 2.6 * c(t), 'green', 16.5, { h: 18 });
    k.text(346, 188, '2-year yield +0.12', { size: 19, anchor: 'start', on: 33.6 }); hbar(k, 520, 188, 170, 'red', 34.5); k.text(346, 211, '10-year yield +0.07', { size: 19, anchor: 'start', on: 37.3 }); hbar(k, 520, 211, 99, 'red', 38);
    k.text(492, 256, '$ against yen +0.6%', { size: 18, anchor: 'start', on: 51.3 }); hbar(k, 680, 256, 96, 'green', 51.6); k.text(492, 280, '$ against euro +0.4%', { size: 18, anchor: 'start', on: 53.6 }); hbar(k, 680, 280, 64, 'green', 53.9);
    k.text(235, 385, t => t < 31.3 ? 'prices rising faster:\ncheaper borrowing is less likely' : t < 45.6 ? 'the short one moves more:\na bet on the next few meetings' : t < 57.1 ? 'American yields got better,\nso the dollar gains' : 'three steps wet, and each move\nexplains the next', { size: 21, tone: 'amber', on: 26, op: t => (t > 30.8 && t < 40.7) || (t > 45.2 && t < 47.9) ? 0 : 1 });
    return k.done();
  } });

  M.add('inflation-morning-two', { build(st) {
    const k = kit(st, 'one inflation morning, part two', 'The water reaches shares, where growth firms fall and banks are flat, and then company debt, before a slow effect that takes months.');
    stairs(k, [-9, -9, -9, 1.2, 50.2], [-1, -1, -1, -1, -1]); k.text(110, 84, t => t < 15.7 ? '8:35' : t < 49.7 ? '9:30' : t < 60.3 ? 'the close' : 'weeks later', { size: 25, tone: 'amber', on: .2 });
    k.text(638, 324, 'futures −1.1%', { size: 20, tone: 'red', anchor: 'start', on: 7.4 }); k.text(612, 388, 'spread +0.06', { size: 20, tone: 'red', anchor: 'end', on: 53.2 });
    // the open: two groups of companies, measured down from the same line
    const A = { on: 19, off: 59.6 }; k.line([[480, 112], [770, 112]], { ...A, tone: 'mute', width: 2 }); k.text(555, 92, 'tech growth', { ...A, size: 20, tone: 'purple' }); k.text(695, 92, 'banks', { ...A, size: 20, tone: 'blue' });
    [555, 695].forEach(x => k.text(x, 160, '?', { size: 44, tone: 'amber', on: 24, off: 34.8 })); const r = mk('rect', { x: 510, y: 112, width: 90, fill: C.red, rx: 3 }, k.group({ on: 36.8, off: 59.6 })); k.every(t => r.setAttribute('height', 100 * ramp(t, 36.9, 38.6)));
    k.text(555, 232, '−2%', { size: 24, tone: 'red', on: 38, off: 59.6 }); k.line([[650, 112], [740, 112]], { tone: 'blue', width: 7, on: 38.6, off: 59.6 }); k.text(695, 138, 'flat', { size: 24, tone: 'blue', on: 38.6, off: 59.6 });
    const B = { on: 60.6 }, P = k.plot(490, 80, 280, 150, [0, 10], [0, 10], B), f = v => v < 1 ? 9 - 3.5 * ramp(v, 0, 1) : 5.5 - 4.2 * (1 - Math.exp(-(v - 1) / 4)); k.line(t => { const o = [], e = key([[60.8, .2], [62.6, 1.2], [67.8, 2], [72, 10]], t, false, true); for (let v = 0; v <= e; v += .1) o.push(P.at([v, f(v)])); return o; }, { ...B, tone: 'red', width: 5 });
    k.text(535, 100, 'minutes', { size: 19, tone: 'amber', anchor: 'start', on: 68.1 }); k.text(690, 172, 'months', { size: 19, tone: 'amber', on: 69.6 }); k.text(630, 250, 'a sketch: forecasts cut slowly', { ...B, size: 18, tone: 'mute' });
    k.text(225, 385, t => t < 15.8 ? 'higher yields,\nlower share prices' : t < 35 ? 'which falls further?' : t < 46 ? 'growth profits are far in the future,\nso a higher rate hurts them more' : t < 49.8 ? 'banks can earn more on loans' : t < 60.4 ? 'the last and smallest move' : 'the first reaction is quick,\nthe full effect is slow', { size: 21, tone: 'amber', on: 11.9, op: t => (t > 15.4 && t < 24) || (t > 34.6 && t < 40.7) || (t > 49.5 && t < 57.2) || (t > 60 && t < 68.1) ? 0 : 1 });
    return k.done();
  } });

  // ── noise that cancels ────────────────────────────────────────────────────────────────────────────────────────
  // the same made-up random numbers every time (mulberry32)
  const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const bell = r => { let s = 0; for (let i = 0; i < 12; i++) s += r(); return s - 6; };

  M.add('coin-walk', { build(st) {
    const k = kit(st, 'why noise cancels', 'A walker steps right on heads and left on tails. After sixteen flips the typical distance is four steps, the square root of sixteen.');
    const A = { off: 18 }, X = s => 400 + s * 75, s = t => key([[4.5, 0], [5.3, 1], [6.4, 1], [7.3, 0], [8.8, 0], [9.5, 1], [11.9, 1], [12.4, 2], [12.7, 2], [13.2, 1], [13.5, 1], [14, 2]], t), side = t => t < 6 ? 'H' : t < 8.4 ? 'T' : t < 12.5 ? 'H' : t < 13.3 ? 'T' : 'H';
    k.line([[85, 290], [715, 290]], { ...A, tone: 'mute' }); for (let i = -4; i <= 4; i++) { k.line([[X(i), 283], [X(i), 297]], { ...A, tone: 'mute' }); k.text(X(i), 318, i ? String(Math.abs(i)) : 'start', { ...A, size: 18, tone: 'mute' }); }
    k.man(0, 0, { ...A, tone: 'blue', at: t => [X(s(t)), 284 - 22 * Math.abs(Math.sin(Math.PI * s(t))), 0, 1.3] });
    const c = k.group({ ...A, on: 2.3, at: () => [400, 120] }), q = mk('g', {}, c); mk('circle', { r: 30, fill: '#3a2e10', stroke: C.amber, 'stroke-width': 4 }, q); k.text(0, 2, side, { in: q, size: 30, tone: 'amber', halo: false }); k.every(t => { const sp = [[2.4, 4.4], [5.8, 6.4], [8.5, 8.9], [11.6, 11.9], [12.45, 12.7], [13.25, 13.5]].some(w => t > w[0] && t < w[1]); q.setAttribute('transform', `scale(${sp ? Math.cos(t * 16).toFixed(3) : 1} 1)`); });
    k.text(560, 120, t => t < 6.2 ? 'heads: step right' : 'tails: step left', { ...A, size: 22, on: 4.2, off: 8.2 }); k.text(400, 375, t => t < 11.6 ? '1 flip: one step away' : '4 flips, but two steps away', { ...A, size: 24, tone: 'amber', on: 9.2, op: t => t > 11.3 && t < 14.2 ? 0 : 1 }); k.text(400, 410, 'some lefts cancel some rights', { ...A, size: 20, on: 14.8 });
    // thirty walkers at once, and the square-root line through them
    const B = { on: 18.3 }, P = k.plot(90, 75, 500, 300, [0, 16], [-11, 11], { ...B, xt: [[0, '0'], [4, '4 flips'], [9, '9'], [16, '16']] }), r = dice(7), W = Array.from({ length: 30 }, () => { const w = [0]; for (let i = 0; i < 16; i++) w.push(w[i] + (r() < .5 ? -1 : 1)); return w; });
    const n = t => key([[18.5, .1], [19.8, 4], [21.3, 4], [22.5, 9], [23.8, 9], [25.2, 16]], t), cut = (w, e) => { const i = Math.floor(e), o = w.slice(0, i + 1).map((v, j) => P.at([j, v])); if (i < 16) o.push(P.at([e, w[i] + (w[i+1] - w[i]) * (e - i)])); return o; };
    W.forEach(w => k.line(t => cut(w, n(t)), { ...B, tone: 'blue', width: 1.6, op: () => .55 })); [1, -1].forEach(g => k.line(t => { const o = [], e = n(t); for (let v = 0; v <= e; v += .1) o.push(P.at([v, g * Math.sqrt(v)])); return o; }, { ...B, tone: 'amber', width: 5 }));
    k.text(690, 130, t => Math.round(n(t)) + ' flips', { ...B, size: 26 }); k.text(690, 180, t => `about ${Math.round(Math.sqrt(n(t)))} steps\naway`, { ...B, size: 24, tone: 'amber' }); k.text(690, 260, 'amber: the\ntypical distance', { ...B, size: 18, tone: 'mute' });
    k.line([P.at([4, 0]), P.at([4, 2])], { tone: 'green', width: 6, on: 37.5 }); k.line([P.at([16, 0]), P.at([16, 4])], { tone: 'green', width: 6, on: 38.5 });
    k.text(400, 424, t => t < 37.3 ? '16 flips, but only 4 steps: √16 = 4' : 'four times as long, only twice the wobble', { size: 24, tone: 'amber', on: 28.5 });
    return k.done();
  } });

  M.add('edge-against-noise', { zoomTitle: 'Move along the years yourself', zoomEnds: ['1 day', '6 years'], zoomAt: .7, build(st) {
    const k = kit(st, 'a straight line and a curve', 'An edge of 8 per cent a year is a straight line. A typical swing of 16 per cent grows with the square root of time. They meet at four years.');
    const A = { off: 11.3 }, r = dice(3); k.text(95, 150, 'an edge', { ...A, size: 22, tone: 'green', on: .5 }); k.text(95, 280, 'noise', { ...A, size: 22, tone: 'red', on: 1 });
    for (let i = 0; i < 12; i++) { const on = 2.2 + i * .35, x = 175 + i * 48, l = r() < .5; k.pipe([[x, 150], [x + 34, 150]], { ...A, on, tone: 'green', width: 4 }); k.pipe(l ? [[x + 34, 280], [x, 280]] : [[x, 280], [x + 34, 280]], { ...A, on, tone: 'red', width: 4 }); }
    k.text(430, 195, 'the same way every day: it adds up', { ...A, size: 21, tone: 'green', on: 7 }); k.text(430, 325, 'either way: it mostly cancels', { ...A, size: 21, tone: 'red', on: 8.5 });
    const B = { on: 11.7 }, P = k.plot(90, 75, 620, 290, [0, 6], [0, 48], { ...B, xt: [[1, '1 year'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], yt: [[16, '16%'], [32, '32%'], [48, '48%']] }), to = (f, e) => { const o = []; for (let v = 0; v <= 1.0001; v += 1 / 90) o.push(P.at([v * v * e, f(v * v * e)])); return o; }, E = y => 8 * y, V = y => 16 * Math.sqrt(y);
    k.line(t => to(E, 6 * ramp(t, 13.9, 19.5)), { ...B, tone: 'green', width: 5 }); k.line(t => to(V, 6 * ramp(t, 23, 33.5)), { tone: 'red', width: 5, on: 22.9 }); k.text(P.X(5.3), P.Y(30), 'the edge: 8% a year', { size: 20, tone: 'green', anchor: 'middle', on: 16.6 }); k.text(P.X(2.2), P.Y(33), 'the typical swing', { size: 20, tone: 'red', on: 26.9 });
    const y = t => k.m !== null ? Math.pow(k.m, 2) * (6 - 1 / 252) + 1 / 252 : key([[38, 1 / 252], [43.7, .08], [46.9, .08], [49.6, 4], [52.7, 4], [55.5, 6]], t);
    const S = { on: 35.9 }; k.line(t => [P.at([y(t), E(y(t))]), P.at([y(t), V(y(t))])], { ...S, tone: 'amber', width: 5 }); [[E, 'green'], [V, 'red']].forEach(q => mk('circle', { r: 9, fill: C[q[1]], stroke: C.bg, 'stroke-width': 3 }, k.group({ ...S, at: t => P.at([y(t), q[0](y(t))]) })));
    mk('circle', { r: 44, fill: 'none', stroke: C.amber, 'stroke-width': 3, 'stroke-dasharray': '6 6', cx: P.X(.1), cy: P.Y(2.5) }, k.group({ on: 43.8, off: 46.9, ...only(k) })); k.text(P.X(.1) + 58, P.Y(2.5) - 8, 'day trading lives here', { size: 20, tone: 'amber', anchor: 'start', on: 43.8, off: 46.9, ...only(k) });
    k.text(400, 422, t => { const v = y(t), d = Math.round(v * 252); return `${d < 2 ? '1 day' : d < 21 ? d + ' days' : v < .97 ? Math.round(v * 12) + (v < .125 ? ' month' : ' months') : v.toFixed(1).replace('.0', '') + (v < 1.05 ? ' year' : ' years')}: edge ${E(v).toFixed(v < 1 ? 2 : 0)}%, typical swing ${V(v).toFixed(v < 1 ? 1 : 0)}%`; }, { ...S, size: 22, tone: 'amber' });
    return k.done({ slide: 55 });
  } });

  M.add('many-bets', { zoomTitle: 'Make the 50 bets overlap yourself', zoomEnds: ['not at all', 'completely'], zoomAt: 0, build(st) {
    const k = kit(st, 'the second way out: many bets', 'Fifty wobbly lines average into one steady line. When the bets overlap, the average wobbles again.');
    const r = dice(21), walk = () => { const w = [0]; for (let i = 0; i < 50; i++) w.push(w[i] + bell(r) * .42); return w; }, Z = Array.from({ length: 50 }, walk), z0 = walk(), P = k.plot(70, 75, 500, 285, [0, 50], [-7, 10]);
    const N = t => k.m !== null ? 50 : Math.round(key([[2.6, 1], [7.6, 50], [21.5, 50], [23.6, 10], [31.4, 10], [32.6, 50]], t)), rho = t => k.m !== null ? k.m : key([[24.5, 0], [27.3, .9], [31.3, .9], [32.3, 0], [34.4, 0], [36.4, .1]], t);
    const mix2 = (i, j, a, b) => .05 * j + a * z0[j] + b * Z[i][j];
    Z.forEach((z, i) => k.line(t => { const q = rho(t), a = Math.sqrt(q), b = Math.sqrt(1 - q), o = []; for (let j = 0; j <= 50; j += 2) o.push(P.at([j, mix2(i, j, a, b)])); return o; }, { tone: 'blue', width: 1.6, op: t => i < N(t) ? (N(t) === 1 ? 1 : .4) : 0 }));
    k.line(t => { const q = rho(t), n = N(t), a = Math.sqrt(q), b = Math.sqrt(1 - q), o = []; for (let j = 0; j <= 50; j++) { let s = 0; for (let i = 0; i < n; i++) s += mix2(i, j, a, b); o.push(P.at([j, s / n])); } return o; }, { tone: 'amber', width: 6, on: 2.6 }); k.text(320, 378, 'amber: the average of all the bets (a simulation)', { size: 18, tone: 'mute', on: 3 });
    const gain = t => { const n = N(t); return Math.sqrt(n / (1 + (n - 1) * rho(t))); };
    k.text(685, 120, t => N(t) + (N(t) === 1 ? ' bet' : ' bets'), { size: 28, tone: 'blue' }); k.text(685, 180, t => `edge against noise:\n${gain(t).toFixed(1)} times better`, { size: 20, tone: 'amber', on: 14.9 }); k.text(685, 245, t => `overlap ${rho(t).toFixed(1)}`, { size: 20, on: 24.6 });
    k.text(400, 418, t => k.m !== null ? 'the more they overlap, the less the luck cancels' : t < 14.9 ? 'a casino: a small edge, thousands of spins' : t < 21 ? '50 separate bets: √50 is about 7' : t < 31 ? '10 technology shares: close to one bet' : t < 45 ? 'a little overlap, and 7 times becomes 2.9' : '50 bets, 50 bills', { size: 23, tone: 'amber', on: 8.9, op: t => k.m === null && ((t > 20.9 && t < 24.6) || (t > 30.8 && t < 34.3) || (t > 45 && t < 45.6)) ? 0 : 1 });
    for (let i = 0; i < 6; i++) k.flow([[610 + i * 30, 285], [610 + i * 30, 360]], 45.8 + i * .2, 50.4, { n: 4, trip: .9, kind: 'red', size: .8 });
    return k.done({ slide: 42 });
  } });

  // ── the dollar smile ──────────────────────────────────────────────────────────────────────────────────────────
  // x from −1 (America winning) to 1 (fear); the higher the curve, the stronger the dollar
  const SM = x => Math.pow(Math.abs(x), 1.8), smilePts = (cx, cy, w, h) => { const o = []; for (let x = -1; x <= 1.001; x += .04) o.push([cx + x * w, cy - h * SM(x)]); return o; };
  const smileMini = (k, cx, cy, w, h, balls, o) => { k.line(smilePts(cx, cy, w, h), { ...o, tone: 'amber', width: 5 }); balls.forEach(b => { const g = k.group({ on: b[3], at: () => [cx + b[0] * w, cy - h * SM(b[0]) - 13] }); mk('circle', { r: 11, fill: C[b[2]] }, g); k.text(b[0] < 0 ? 26 : -26, -27, b[1], { in: g, size: 19, tone: b[2] }); }); };

  M.add('dollar-smile', { zoomTitle: 'Roll the ball yourself', zoomEnds: ['America winning', 'the world afraid'], zoomAt: .5, build(st) {
    const k = kit(st, 'the dollar smile', 'A ball rolls along a smile-shaped curve: high on the left when America is winning, low in the middle, high on the right when the world is afraid.');
    const x = t => k.m !== null ? -1 + 2 * k.m : t < 41.3 ? key([[2.9, 0], [4.2, -.9], [6, -.9], [7.8, .9], [9.3, .9], [11.2, 0], [19.2, 0], [20.6, -.85], [27.6, -.85], [29.3, .85], [34.1, .85], [37, 0]], t) : .85 * Math.sin((t - 41.3) * .9);
    k.pipe([[62, 345], [62, 90]], { tone: 'mute' }); k.text(80, 72, 'the dollar, stronger', { size: 18, tone: 'mute', anchor: 'start' }); const pts = smilePts(400, 335, 300, 205);
    k.line(pts, { tone: 'dim', width: 4, on: 2 }); k.line(pts, { tone: 'amber', width: 7, draw: [16.4, 18.4] }); const g = k.group({ on: 2, at: t => [400 + x(t) * 300, 335 - 205 * SM(x(t)) - 19] }); mk('circle', { r: 15, fill: C.green, stroke: C.bg, 'stroke-width': 3 }, g); k.text(0, 1, '$', { in: g, size: 19, tone: '#0b0d13', halo: false });
    k.text(400, 180, t => { const v = x(t); return v < -.45 ? 'strong: America is winning' : v > .45 ? 'strong: the world is frightened' : 'weaker: everyone is growing nicely'; }, { size: 23, on: 3.6, op: t => k.m !== null || t < 19 || t > 41.3 ? 1 : 0 });
    k.text(185, 365, 'high growth, high rates,\nmoney pouring in', { size: 18, on: 21.8 }); k.text(185, 410, 'US exceptionalism', { size: 21, tone: 'green', on: 25 }); k.text(400, 365, 'synchronised growth', { size: 21, tone: 'blue', on: 13.6 }); k.text(615, 365, 'fear: money\nrunning home', { size: 18, on: 28 }); k.text(615, 410, 'global risk-off', { size: 21, tone: 'red', on: 31.6 });
    for (let i = 0; i < 2; i++) k.flow([[[330, 110], [160, 110]], [[470, 110], [640, 110]]][i], [22, 29.8][i], [27, 33.4][i], { n: 7 });
    k.text(400, 105, t => t < 43.6 ? 'a way of thinking: no numbers on it' : 'not “is it strong?” but “why is it strong?”', { size: 23, tone: 'amber', on: 36.2, ...only(k) });
    return k.done({ slide: 45 });
  } });

  M.add('smile-left-2022', { build(st) {
    const k = kit(st, 'the left side: 2022', 'In 2022 the Fed raised its rate by four and a quarter points, the dollar index climbed to about 114, and the yen fell from 115 to about 150 a dollar.');
    const pane = (x, name, tone, on) => { const g = k.group({ on }); mk('path', { d: `M${x},90V265H${x + 205}`, fill: 'none', stroke: C.mute, 'stroke-width': 2 }, g); k.text(x + 102, 72, name, { in: g, size: 21, tone }); k.text(x + 4, 283, 'Jan', { in: g, size: 18, tone: 'mute', anchor: 'start' }); k.text(x + 204, 283, 'Dec', { in: g, size: 18, tone: 'mute', anchor: 'end' }); };
    pane(55, 'the Fed’s rate', 'red', 2.5); pane(300, 'the dollar index', 'green', 11.5); pane(545, 'yen for a dollar', 'purple', 22.5);
    // the Fed's seven rises of 2022, by month
    const H = [[2.5, .25], [4.1, .5], [5.5, .75], [6.9, .75], [8.7, .75], [10.05, .75], [11.45, .5]], st2 = e => { let o = [[55, 255]], v = 0; H.forEach(h => { if (h[0] > e) return; const x = 55 + h[0] * 17; o.push([x, 255 - v * 34]); v += h[1]; o.push([x, 255 - v * 34]); }); o.push([55 + Math.min(12, e) * 17, 255 - v * 34]); return o; };
    k.line(t => st2(12 * ramp(t, 5.3, 10)), { tone: 'red', width: 6, on: 5.1 }); k.text(118, 120, '+4.25\npoints', { size: 22, tone: 'red', on: 8.5 });
    const D = [[300, 245], [340, 236], [380, 200], [420, 170], [453, 120]], Y = [[545, 245], [590, 236], [640, 180], [690, 150], [716, 110]];
    k.line(t => { const u = ramp(t, 13.8, 19.5), s = smooth(D); return s.slice(0, Math.max(1, Math.round(u * (s.length - 1)) + 1)); }, { tone: 'green', width: 6, on: 13.8 }); k.text(453, 100, 'about 114', { size: 20, tone: 'green', on: 19 });
    k.line(t => { const u = ramp(t, 33.4, 38.4), s = smooth(Y); return s.slice(0, Math.max(1, Math.round(u * (s.length - 1)) + 1)); }, { tone: 'purple', width: 6, on: 33.3 }); k.text(570, 218, '115', { size: 21, tone: 'purple', on: 33.6 }); k.text(700, 103, 'about 150', { size: 20, anchor: 'end', tone: 'purple', on: 37.8 }); k.text(695, 232, 'up = a\nweaker yen', { size: 18, tone: 'mute', on: 27.9 });
    k.text(300, 309, 'sketches through the figures quoted', { size: 18, tone: 'mute', on: 14 });
    k.text(560, 365, t => t < 27.9 ? 'the yen is the clue:\nusually a place to hide' : t < 40 ? 'Japan kept its rate near zero,\nso the yen fell hard' : t < 43.4 ? 'not fear: pay' : 'the havens did not join in:\nprobably the left side', { size: 22, tone: 'amber', on: 25, op: t => t > 39.5 && t < 41.9 ? 0 : 1 });
    smileMini(k, 220, 415, 150, 75, [[-.85, '2022', 'green', 43.6]], { on: 41.9 });
    return k.done();
  } });

  M.add('smile-right-2020', { build(st) {
    const k = kit(st, 'the right side: March 2020', 'The Fed cuts to about zero, yet the dollar jumps to about 103 as everyone needs dollars at once, until the Fed lends dollars through swap lines.');
    const P = k.plot(75, 110, 285, 215, [0, 31], [93, 106], { xt: [[9, '9 Mar'], [20, '20 Mar']], yt: [[95, '95'], [103, '103']] }); k.text(215, 88, 'the dollar index', { size: 21, tone: 'green' }); k.text(215, 372, 'a sketch through the figures quoted', { size: 18, tone: 'mute', on: 1 });
    const s = smooth([[1, 97.6], [5, 96.4], [9, 95], [13, 98], [17, 100], [20, 103], [24, 101.5], [28, 98.6]].map(P.at)), e = t => key([[.5, 0], [4, 2], [9.9, 2], [15, 5], [43.6, 5], [46.4, 7]], t, false, true); const at = t => s[Math.min(s.length - 1, Math.round(e(t) * 10))];
    k.line(t => s.slice(0, Math.round(e(t) * 10) + 1), { tone: 'green', width: 6 }); mk('circle', { r: 10, fill: C.chalk }, k.group({ at }));
    k.box(440, 130, 310, 120, t => t < 7.5 ? 'the pandemic arrives:\nthe Fed cuts to about zero' : 'no pay at all for\nholding dollars', { tone: 'blue', size: 22, on: 3, off: 15.8 }); k.text(595, 290, 'and yet the dollar jumps', { size: 22, tone: 'amber', on: 9.9, off: 15.8 });
    // firms all over the world, each owing dollars, selling what they can
    const F = { on: 17.3, off: 46.3 }, ys = [105, 175, 245, 315]; ys.forEach((y, i) => k.box(415, y - 27, 120, 54, 'owes $', { ...F, on: 17.3 + i * .4, tone: 'red', size: 20 }));
    k.box(660, 78, 110, 264, 'sell\nanything\nfor cash', { tone: 'amber', size: 20, on: 25.9, off: 33.2 }); ys.forEach((y, i) => { ['shares', 'bonds', 'gold'].forEach((n, j) => k.flow([[540, y - 9], [655, y - 9]], 26 + j * 1.9 + i * .15, 28.4 + j * 1.9 + i * .15, { n: 1, trip: 2.2, kind: 'bond', sym: n, size: 1.1 })); k.flow([[655, y + 12], [540, y + 12]], 28 + i * .2, 33, { n: 2 }); });
    k.box(660, 78, 110, 264, 'the Fed\nlends $:\nswap lines', { tone: 'blue', size: 20, on: 33.7, off: 46.3, lit: [35.2, 41.5] }); ys.forEach((y, i) => { k.pipe([[655, y], [542, y]], { on: 35.4, off: 46.3 }); k.flow([[655, y], [542, y]], 35.8 + i * .2, 45.8, { n: 9 }); });
    k.text(590, 372, t => t < 31 ? 'everyone needs dollars on the same day' : t < 43.6 ? 'what ended it was supply' : 'the dollar peaks around the 20th', { size: 20, tone: 'amber', on: 20.6, off: 46.3, op: t => t > 30.5 && t < 33.7 ? 0 : 1 });
    smileMini(k, 585, 300, 165, 130, [[-.85, '2022', 'green', 47], [.85, '2020', 'red', 47.6]], { on: 46.8 }); k.text(585, 350, 'the same strong dollar', { size: 21, on: 46.9 }); k.text(400, 418, 'a different reason, and a different ending', { size: 23, tone: 'amber', on: 50.3 });
    return k.done();
  } });

  // ── macro seasons ─────────────────────────────────────────────────────────────────────────────────────────────
  M.add('four-boxes', { build(st) {
    const k = kit(st, 'two questions', 'Two sliding scales, growth and inflation, move together to form a cross. The cross makes four boxes and a dot wanders through them month by month.');
    const u = t => ramp(t, 29.3, 30.6), gx = t => 215 + 185 * u(t), ix = t => 575 - 175 * u(t), half = t => 150 + 130 * u(t), cy = 215;
    const Q = [[120, 75, 'green'], [400, 75, 'amber'], [120, 215, 'blue'], [400, 215, 'red']]; Q.forEach((q, i) => mk('rect', { x: q[0], y: q[1], width: 280, height: 140, fill: C[q[2]], 'fill-opacity': .13 }, k.group({ on: 30.5 + i * .5 })));
    const G = k.group({ on: 2.8, at: t => [gx(t), 0] }); k.line([[0, 352], [0, 79]], { in: G, tone: 'green', width: 5 }); k.text(0, 62, 'growth speeding up', { in: G, size: 20, tone: 'green' }); k.text(0, 374, 'growth slowing down', { in: G, size: 20, tone: 'green' });
    const I = k.group({ on: 10.5 }); k.line(t => [[ix(t) - half(t), cy], [ix(t) + half(t), cy]], { in: I, tone: 'red', width: 5 }); k.text(0, 0, 'inflation\nfalling', { size: 19, tone: 'red', in: k.group({ in: I, at: t => [ix(t) - half(t) + 8 - 50 * u(t), cy + 34 * (1 - u(t))] }) }); k.text(0, 0, 'inflation\nrising', { size: 19, tone: 'red', in: k.group({ in: I, at: t => [ix(t) + half(t) - 8 + 50 * u(t), cy + 34 * (1 - u(t))] }) });
    mk('circle', { r: 12, fill: C.green }, k.group({ on: 3.2, off: 29, at: t => [215, cy - 95 * Math.sin((t - 3) * .9)] })); mk('circle', { r: 12, fill: C.red }, k.group({ on: 10.8, off: 29, at: t => [575 + 110 * Math.sin((t - 10.5) * .9), cy] }));
    k.text(400, 418, '2 answers × 2 answers = ?', { size: 26, tone: 'amber', on: 19.9, off: 29 });
    // a made-up wander, one dot a month
    const r = dice(12), W = []; for (let i = 0; i < 40; i++) { const a = i * .36 + bell(r) * .12; W.push([400 + 185 * Math.sin(a) + bell(r) * 16, cy - 92 * Math.cos(a) + bell(r) * 10]); }
    const e = t => key([[31, 0], [41.5, 39]], t, false, true); W.forEach((w, i) => mk('circle', { r: 5, cx: w[0], cy: w[1], fill: C.mute }, k.group({ op: t => e(t) > i && t > 31 ? .75 : 0 }))); mk('circle', { r: 12, fill: C.chalk, stroke: C.bg, 'stroke-width': 3 }, k.group({ on: 31, at: t => { const q = e(t), i = Math.min(38, Math.floor(q)), f = q - i; return [W[i][0] + (W[i+1][0] - W[i][0]) * f, W[i][1] + (W[i+1][1] - W[i][1]) * f]; } }));
    k.text(400, 418, t => t < 35 ? 'four boxes, and every month lands in one' : t < 39.2 ? 'a simple map leaves things out' : 'a map of the underground does not show the hills', { size: 23, tone: 'amber', on: 30.6 });
    return k.done();
  } });

  M.add('direction-not-level', { build(st) {
    const k = kit(st, 'direction, not level', 'A business survey slides from 60 to 55, still above the 50 growth line. Like a car slowing from 60 to 55, it is moving forward but less quickly.');
    const P = k.plot(85, 85, 365, 250, [0, 6], [46, 63], { xt: [[0, 'now'], [6, '6 months']], yt: [[50, '50'], [55, '55'], [60, '60']], on: 5.6 }), m = t => 6 * ramp(t, 13.4, 17), v = x => 60 - 5 * x / 6;
    k.line([P.at([0, 50]), P.at([6, 50])], { tone: 'amber', dash: '7 7', on: 8.2 }); k.text(P.X(3), P.Y(50) + 20, 'above 50: more firms growing', { size: 18, tone: 'amber', on: 8.6 }); k.text(267, 68, 'the survey score (example numbers)', { size: 18, tone: 'mute', on: 5.8 });
    k.line(t => [P.at([0, 60]), P.at([m(t), v(m(t))])], { tone: 'blue', width: 6, on: 13.2 }); const g = k.group({ on: 13.2, at: t => P.at([m(t), v(m(t))]) }); mk('circle', { r: 11, fill: C.chalk }, g); k.text(0, -27, t => v(m(t)).toFixed(0), { in: g, size: 24 });
    k.text(625, 190, 'speeding up,\nor slowing down?', { size: 26, tone: 'amber', on: 19.4, off: 28.4 });
    const B = { off: 39 }; k.box(510, 90, 230, 84, 'level: above 50\nstill growing', { ...B, tone: 'green', size: 21, on: 30.3 }); k.box(510, 200, 230, 84, 'direction: down\nslowing', { ...B, tone: 'red', size: 21, on: 28.8, lit: [34.4] }); k.text(400, 418, 'the map asks about direction', { ...B, size: 23, tone: 'amber', on: 36 });
    // the car
    const A = { on: 39.4 }, mph = t => key([[40.5, 60], [43.2, 55]], t), D = t => t * 60 - 6 * Math.max(0, t - 41); k.line([[500, 285], [770, 285]], { ...A, tone: 'mute', width: 3 }); for (let i = 0; i < 6; i++) k.line(t => { const x = 500 + (((i * 50 - D(t) * 2) % 300) + 300) % 300; return [[Math.min(x, 770), 302], [Math.min(x + 24, 770), 302]]; }, { ...A, tone: 'amber', width: 5 });
    const c = k.group({ ...A, at: t => [632, 262 + Math.sin(t * 18) * .7] }); k.line('M-62,0V-22L-34,-26L-16,-50H24L42,-26L62,-20V0Z', { in: c, tone: 'blue', width: 4, fill: '#13233d' }); [-36, 36].forEach(x => mk('circle', { cx: x, cy: 4, r: 13, fill: C.bg, stroke: C.chalk, 'stroke-width': 4 }, c));
    k.text(632, 130, t => Math.round(mph(t)) + ' mph', { ...A, size: 38, tone: 'green' }); k.text(632, 177, t => t < 43.3 ? 'slowing' : 'still moving forward', { ...A, size: 20 }); k.text(400, 418, 'still moving, with your foot off the pedal', { size: 23, tone: 'amber', on: 45.4 });
    return k.done();
  } });

  M.add('seasons-change', { build(st) {
    const k = kit(st, 'seasons change', 'A dot drifts from the Goldilocks box towards Reflation while wages, raw materials and expected inflation rise. The warnings are the change itself.');
    const X = 50, Y = 72, w = 205, h = 132; [['GOLDILOCKS', 0, 0, 'green'], ['REFLATION', 1, 0, 'amber'], ['DISINFLATION', 0, 1, 'blue'], ['STAGFLATION', 1, 1, 'red']].forEach(q => { const x = X + q[1] * w, y = Y + q[2] * h; mk('rect', { x, y, width: w - 6, height: h - 6, rx: 8, fill: C[q[3]], 'fill-opacity': .12, stroke: C[q[3]], 'stroke-width': 2.4 }, k.svg); k.text(x + w / 2 - 3, y + 22, q[0], { size: 19, tone: q[3] }); });
    k.text(X + w, 352, 'inflation rising →', { size: 18, tone: 'mute' });
    const c = (a, b) => [X + w * (.5 + a) - 3, Y + h * (.5 + b) + 8]; const at = t => { if (t < 8) { const a = -Math.PI * 3 / 4 + Math.PI * 2 * ramp(t, .4, 7.8); return [X + w - 3 + 103 * Math.SQRT2 * Math.cos(a), Y + h + 5 + 62 * Math.SQRT2 * Math.sin(a)]; } const u = key([[8.6, 0], [19, .32], [24, .42], [31.3, .62], [36, 1]], t, false, true), q = c(u, 0); return [q[0], q[1] + 6 * Math.sin(t * 1.6)]; };
    mk('circle', { r: 13, fill: C.chalk, stroke: C.bg, 'stroke-width': 3 }, k.group({ at }));
    k.text(625, 82, 'warnings for this step', { size: 20, tone: 'amber', on: 8.8 }); [['wages', 12.4], ['raw materials', 14.6], ['expected inflation', 16.6]].forEach((q, i) => { k.box(500, 102 + i * 66, 250, 54, q[0], { tone: 'red', size: 21, on: q[1], lit: [q[1]] }); k.pipe([[772, 150 + i * 66], [772, 110 + i * 66]], { tone: 'red', width: 4, on: q[1] + .3 }); });
    // leaves already falling
    const r = dice(5); for (let i = 0; i < 16; i++) { const x = 500 + r() * 260, s = 1.6 + r() * 1.4, d = r() * 6, g = k.group({ on: 24.6, off: 39.8, at: t => [x + 16 * Math.sin(t * 1.5 + i), 300 + ((t * 20 * s / 2 + d * 20) % 95), 40 * Math.sin(t * 1.3 + i)] }); k.line('M-9,0Q0,-10 9,0Q0,10 -9,0Z', { in: g, tone: i % 2 ? 'amber' : 'red', width: 2, fill: i % 2 ? '#5a4310' : '#4a2020' }); }
    k.text(400, 424, t => t < 27.4 ? 'each one is the season already changing' : t < 32.1 ? 'the first leaves falling, not a calendar' : t < 37.6 ? 'how often were they false? the course does not say' : 'a checklist for noticing', { size: 23, tone: 'amber', on: 24.5 });
    return k.done();
  } });

  // ── when everything moves together ────────────────────────────────────────────────────────────────────────────
  const hum = r => { const a = [1, 2, 3, 5].map(f => [f * (.8 + .4 * r()), r() * 6.28, 1 / Math.sqrt(f)]); return x => a.reduce((s, q) => s + q[2] * Math.sin(q[0] * x * 6.28 + q[1]), 0) / 1.6; };
  M.add('ten-umbrellas', { zoomTitle: 'Turn up the correlation yourself', zoomEnds: ['0', '1'], zoomAt: .3, build(st) {
    const k = kit(st, 'ten friends with umbrellas', 'Ten friends are rained on at different times, then one storm hits all of them. Ten market lines wander apart, then move as one as correlation rises.');
    const A = { off: 20.8 }, order = [3, 7, 1, 9, 5, 0, 8, 2, 6, 4], X = i => 85 + i * 70, rain = (x0, x1, op, n) => { for (let j = 0; j < n; j++) { const x = x0 + (x1 - x0) * (j + .5) / n, s = j * 37 % 100 / 100; k.line(t => { const y = 128 + ((t * 1.6 + s) % 1) * 100; return [[x, y], [x - 4, y + 16]]; }, { ...A, tone: 'blue', width: 3, op }); } };
    const cloud = (x, y, s, op) => k.line('M-30,12H30A14,14 0 0 0 28,-14A18,18 0 0 0 -4,-22A16,16 0 0 0 -28,-10A12,12 0 0 0 -30,12Z', { in: k.group({ ...A, at: () => [x, y, 0, s], op }), tone: 'mute', width: 3, fill: '#2a3147' });
    for (let i = 0; i < 10; i++) { const a = 2.8 + order.indexOf(i) * .92, op = t => ramp(t, a, a + .25) * (1 - ramp(t, a + 1.1, a + 1.4)); cloud(X(i), 110, .9, op); rain(X(i) - 22, X(i) + 22, op, 3); const wet = t => Math.max(op(t), ramp(t, 13.6, 14)); k.man(X(i), 300, { ...A, op: t => 1 - .999 * wet(t) }); k.man(X(i), 300, { ...A, tone: 'blue', op: wet }); }
    const storm = t => ramp(t, 13.1, 13.7); k.line('M90,126H710A26,19 0 0 0 706,88A48,20 0 0 0 610,80A70,22 0 0 0 470,82A80,24 0 0 0 320,80A66,21 0 0 0 190,82A48,19 0 0 0 96,88A26,19 0 0 0 90,126Z', { ...A, op: storm, tone: 'mute', width: 4, fill: '#2a3147' }); rain(70, 730, storm, 46);
    k.text(400, 370, t => t < 13 ? 'rain at different times: somebody is always dry' : t < 18 ? 'one storm hits all ten' : 'ten people, but today they are one', { ...A, size: 23, tone: 'amber', on: 2.6 });
    // two lines: in step, ignoring each other, opposite
    const B = { on: 21.3, off: 33.9 }, r = dice(40), a = hum(r), b = hum(r), rho = t => key([[27.6, 0], [28.8, 1], [29.9, 1], [31.3, -.9]], t), L = (f, y, s) => t => { const o = []; for (let x = 0; x <= 1.001; x += .012) o.push([90 + x * 620, y - f(x + t * .05, t) * s]); return o; };
    k.line(L(x => a(x), 205, 62), { ...B, tone: 'amber', width: 5 }); k.line(L((x, t) => rho(t) * a(x) + Math.sqrt(1 - rho(t) * rho(t)) * b(x), 205, 62), { ...B, tone: 'blue', width: 5 }); k.text(400, 345, t => `correlation ${rho(t) < -.05 ? '−' : ''}${Math.abs(rho(t)).toFixed(1)}`, { ...B, size: 27, on: 25 }); k.text(400, 385, t => rho(t) > .6 ? 'in step' : rho(t) < -.4 ? 'one rises when the other falls' : 'they ignore each other', { ...B, size: 22, tone: 'amber', on: 25.2 });
    // ten lines and the course's three bands
    const D = { on: 34.2 }, c0 = hum(r), Z = Array.from({ length: 10 }, () => hum(r)), q = t => k.m !== null ? k.m : key([[38.6, .3], [39.9, .6], [41.7, .6], [43, .9]], t);
    Z.forEach((z, i) => k.line(L((x, t) => Math.sqrt(q(t)) * c0(x) + Math.sqrt(1 - q(t)) * z(x), 190, 62), { ...D, tone: ['blue', 'green', 'amber', 'purple', 'red'][i % 5], width: 3 }));
    const GX = v => 120 + v * 560; k.line([[GX(0), 360], [GX(1), 360]], { ...D, tone: 'dim', width: 14 }); [[.2, .4, 'green', 'normal', 36.5], [.5, .7, 'amber', 'stress', 39.3], [.8, 1, 'red', 'crisis', 42.3]].forEach(v => { k.line([[GX(v[0]), 360], [GX(v[1]), 360]], { tone: v[2], width: 14, on: v[4] }); k.text(GX((v[0] + v[1]) / 2), 392, v[3], { size: 21, tone: v[2], on: v[4] }); });
    k.text(0, 0, '▼', { size: 26, in: k.group({ ...D, at: t => [GX(q(t)), 338] }) }); k.text(400, 428, t => `ten markets, correlation ${q(t).toFixed(1)}`, { ...D, size: 21, tone: 'mute' });
    return k.done({ slide: 46 });
  } });

  M.add('dash-for-cash', { build(st) {
    const k = kit(st, 'the dash for cash, March 2020', 'Shares fall first while Treasuries and gold hold up. Then funds need cash and sell those too, while the dollar surges, until the Fed steps in.');
    const P = k.plot(50, 80, 400, 290, [2, 58.5], [-1.05, 1.05]), L = { shares: ['red', [[2.5, .5], [9, .4], [14.5, -.8], [55.4, -.85], [58.5, -.5]]], Treasuries: ['blue', [[2.5, .1], [9, .2], [14, .5], [34.5, .55], [39, .08], [50, .12], [58.5, .35]]], gold: ['amber', [[2.5, -.15], [14, .15], [34.5, .12], [41, -.45], [55.4, -.42], [58.5, -.12]]], dollar: ['green', [[2.5, -.4], [34.5, -.3], [43.5, .9], [55.4, .85], [58.5, .6]]] };
    // the names ride at the ends of the lines, nudged apart where lines cross
    const e = t => clamp(t, 2.5, 58.5), tags = t => { const a = Object.entries(L).map(([n, v]) => [n, P.Y(key(v[1], e(t)))]).sort((p, q) => p[1] - q[1]); for (let r = 0; r < 8; r++) for (let i = 1; i < a.length; i++) { const d = 23 - (a[i][1] - a[i-1][1]); if (d > 0) { a[i][1] += d / 2; a[i-1][1] -= d / 2; } } return Object.fromEntries(a); };
    Object.entries(L).forEach(([n, [tone, K]]) => { k.line(t => { const o = []; for (let s = 2.5; s <= e(t); s += .5) o.push(P.at([s, key(K, s)])); o.push(P.at([e(t), key(K, e(t))])); return o; }, { tone, width: 5 }); k.text(8, 0, n, { size: 19, tone, anchor: 'start', in: k.group({ on: 2.5, at: t => [P.X(e(t)), tags(t)[n]] }) }); });
    k.text(250, 64, 'prices, up and down', { size: 18, tone: 'mute' }); k.text(250, 388, 'a sketch of the directions, not real prices', { size: 18, tone: 'mute' });
    k.box(565, 66, 210, 66, 'S&P 500 down\nabout a third', { tone: 'red', size: 19, on: 9.5 }); k.box(565, 144, 210, 66, 'VIX record close:\n82.69', { tone: 'red', size: 19, on: 16.3 }); k.box(565, 222, 210, 66, 'margin calls:\ncash, right now', { tone: 'amber', size: 19, on: 24, lit: [30.6] }); k.box(565, 300, 210, 84, 'the Fed: zero rates,\nbond buying,\nswap lines', { tone: 'blue', size: 19, on: 44.7 });
    k.text(400, 424, t => t < 34.3 ? 'then the selling spreads to the hedges' : t < 44 ? 'they sold what could still be sold' : t < 55.3 ? 'the Fed steps in' : 'only then do the old relationships start to return', { size: 23, tone: 'amber', on: 23.7 });
    return k.done();
  } });

  M.add('tree-collapses', { zoomTitle: 'Push the correlations up yourself', zoomEnds: ['calm', 'all 0.9'], zoomAt: 0, build(st) {
    const k = kit(st, 'when every distance shrinks', 'Five currencies joined in a tree, lengths showing distance. When every correlation goes to 0.9 each line shrinks to 0.45 and the tree collapses into a clump.');
    const U = 165, calm = { EUR: [330, 175] }; const put = (n, f, d, deg) => { const a = deg * Math.PI / 180; calm[n] = [calm[f][0] + d * U * Math.cos(a), calm[f][1] + d * U * Math.sin(a)]; }; put('GBP', 'EUR', .63, 205); put('CHF', 'EUR', .77, 125); put('AUD', 'EUR', 1, 42); put('JPY', 'AUD', 1.1, -48);
    const names = ['EUR', 'JPY', 'AUD', 'CHF', 'GBP'], R = .45 * U / 1.1756 * 1.12, clump = Object.fromEntries(names.map((n, i) => { const a = (-90 + i * 72) * Math.PI / 180; return [n, [400 + R * Math.cos(a), 225 + R * Math.sin(a)]]; }));
    const u = t => k.m !== null ? k.m : ramp(t, 28.3, 32.6), at = n => t => calm[n].map((v, i) => v + (clump[n][i] - v) * u(t));
    names.forEach((a, i) => names.slice(i + 1).forEach(b => k.line(t => [at(a)(t), at(b)(t)], { tone: 'red', width: 2.5, op: t => ramp(u(t), .6, 1) })));
    [['EUR', 'GBP', .63], ['EUR', 'CHF', .77], ['EUR', 'AUD', 1], ['AUD', 'JPY', 1.1]].forEach(e => { k.line(t => [at(e[0])(t), at(e[1])(t)], { tone: 'green', width: 5, op: t => 1 - ramp(u(t), .6, 1) }); k.text(0, 0, t => (e[2] + (.45 - e[2]) * u(t)).toFixed(2), { size: 19, tone: 'green', in: k.group({ op: t => 1 - ramp(u(t), .55, .9), at: t => { const p = at(e[0])(t), q = at(e[1])(t); const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, g = dx > 0 ? 1 : -1; return [(p[0] + q[0]) / 2 + g * dy / l * 24, (p[1] + q[1]) / 2 - g * dx / l * 18]; } }) }); });
    k.pipe(arc([590, 140], [506, 187], -12), { tone: 'amber', width: 4, on: 46.3, ...only(k) }); names.forEach(n => { const g = k.group({ at: at(n) }), c = mk('circle', { r: 27, fill: '#171b26', stroke: C.blue, 'stroke-width': 3 }, g); k.every(t => c.setAttribute('stroke', n === 'JPY' && t > 44 && k.m === null ? C.amber : u(t) > .8 ? C.red : C.blue)); k.text(0, 1, n, { in: g, size: 18, halo: false }); });
    k.text(400, 72, t => u(t) < .5 ? 'the calm tree: length = distance' : 'every line about 0.45', { size: 21, tone: 'mute', op: t => Math.abs(u(t) - .5) > .1 ? 1 : 0 });
    k.text(655, 290, 'the shortest calm\nline was 0.63', { size: 19, tone: 'mute', on: 31.5 }); k.text(400, 372, 'every correlation 0.9: how long is each line?', { size: 23, tone: 'amber', on: 10.7, off: 22.7, ...only(k) }); k.text(400, 372, '√(2 × (1 − 0.9)) = √0.2 ≈ 0.45', { size: 24, tone: 'amber', on: 26.2, ...only(k) });
    k.text(400, 418, t => t < 43.9 ? 'the hub and the outlier are gone: one clump' : 'the far-away one moved in, just when you needed it away', { size: 22, tone: 'red', on: 38.2, ...only(k) });
    return k.done({ slide: 20 });
  } });

  // ── eating through the order book ─────────────────────────────────────────────────────────────────────────────
  const ASK = [1.1005, 1.1006, 1.1007], eaten = (s, Q) => Q.map(q => { const a = Math.max(0, Math.min(s, q)); s -= a; return a; }), paid = (s, Q) => eaten(s, Q).reduce((c, a, i) => c + a * ASK[i], 0), worse = (s, Q) => s < 1 ? 0 : (paid(s, Q) / s - ASK[0]) * 1e4;
  // three price levels, the best at the bottom; size(t) units have been bought so far
  function ladder(k, size, Q, o = {}) {
    const Y = i => 255 - i * 68, U = .62; k.text(150, 78, 'price', { ...o, size: 18, tone: 'mute', anchor: 'end' }); k.text(170, 78, 'units for sale', { ...o, size: 18, tone: 'mute', anchor: 'start' });
    ASK.forEach((p, i) => {
      k.text(150, Y(i), p.toFixed(4), { ...o, size: 23, tone: 'red', anchor: 'end' }); const g = k.group(o), r = mk('rect', { x: 170, y: Y(i) - 22, height: 44, rx: 5, fill: C.red, 'fill-opacity': .22, stroke: C.red, 'stroke-width': 2.4 }, g), f = mk('rect', { x: 170, y: Y(i) - 22, height: 44, rx: 5, fill: C.amber, 'fill-opacity': .8 }, g);
      k.every(t => { r.setAttribute('width', Math.max(0, Q(t)[i] * U)); f.setAttribute('width', Math.max(0, eaten(size(t), Q(t))[i] * U)); }); k.text(0, 0, t => String(Math.round(Q(t)[i] - eaten(size(t), Q(t))[i])), { size: 21, in: k.group({ ...o, at: t => [170 + Q(t)[i] * U + 32, Y(i) + 1] }) });
    });
  }
  const order = (k, left, o = {}) => { k.text(150, 345, 'your order', { ...o, size: 21, tone: 'amber', anchor: 'end' }); const r = mk('rect', { x: 170, y: 323, height: 44, rx: 5, fill: C.amber, 'fill-opacity': .8 }, k.group(o)); k.every(t => r.setAttribute('width', Math.max(0, left(t) * .62))); k.text(0, 0, t => left(t) < 1 ? 'filled' : Math.round(left(t)) + ' to fill', { size: 21, tone: 'amber', anchor: 'start', in: k.group({ ...o, at: t => [180 + left(t) * .62, 346] }) }); };

  M.add('walk-the-book', { zoomTitle: 'Send your own order', zoomEnds: ['50 units', '1000 units'], zoomAt: .58, build(st) {
    const k = kit(st, 'walking the book', 'A 600 unit market buy takes all 200 units at the best price, all 300 at the next and 100 at the third, so its average price is worse than the best.');
    const Q = () => [200, 300, 500], s = t => k.m !== null ? 50 + 950 * k.m : key([[10.4, 0], [14.2, 200], [23, 200], [26.8, 500], [35.3, 500], [38.6, 600]], t); ladder(k, s, Q); order(k, t => 600 - s(t), { on: 2.2, ...only(k) });
    k.text(660, 110, t => 'bought ' + Math.round(s(t)), { size: 25, on: 9 }); k.text(660, 150, t => 'paid ' + paid(s(t), Q()).toFixed(2), { size: 24, tone: 'amber', on: 11 }); k.text(660, 215, t => 'average price\n' + (s(t) < 1 ? '' : (paid(s(t), Q()) / s(t)).toFixed(5)), { size: 22, tone: 'green', on: 11 }); k.text(660, 272, t => `${worse(s(t), Q()).toFixed(2)} pips worse\nthan the best`, { size: 20, tone: 'red', on: 23.5 });
    k.text(400, 418, t => k.m !== null ? `an order of ${Math.round(s(t))} units` : t < 20.5 ? 'level one: all 200, and 400 still to fill' : t < 33.6 ? 'level two: all 300, and 100 still to fill' : t < 46.5 ? 'level three: only 100, the other 400 stay' : 'level after level, at worse and worse prices', { size: 23, tone: 'amber', on: 9 });
    return k.done({ slide: 52 });
  } });

  M.add('thin-book', { build(st) {
    const k = kit(st, 'smaller orders, thinner books', 'A 450 unit order stops at the second level. A 600 unit order into a thinner book reaches further up. The average only ever gets worse as size grows.');
    const A = { off: 81 }, big = [200, 300, 500], thin = [50, 300, 500], Q = t => [200 - 150 * ramp(t, 45.5, 47.2), 300, 500], N = t => t < 45.3 ? 450 : 600, s = t => t < 45.3 ? key([[23.7, 0], [26.3, 200], [29.5, 450]], t) : key([[48.6, 0], [49.3, 50], [51.3, 350], [54, 600]], t); ladder(k, s, Q, A); order(k, t => N(t) - s(t), { ...A, on: 5.5 });
    k.text(660, 130, t => s(t) < 1 ? 'average price?' : 'average price\n' + (paid(s(t), Q(t)) / s(t)).toFixed(5), { ...A, size: 24, tone: 'green', on: 9 }); k.text(660, 205, t => `${worse(s(t), Q(t)).toFixed(2)} pips worse\nthan the best`, { ...A, size: 21, tone: 'red', on: 30.5, op: t => t > 45 && t < 49 ? 0 : 1 });
    k.text(400, 418, t => t < 23.4 ? 'the same ladder, but only 450 units' : t < 38 ? '200, then 250: it never touches level three' : t < 45 ? '450 units: 0.56 pips worse. 600 units: 0.83' : t < 57 ? '600 again, but only 50 at the best price' : t < 60.2 ? '1.33 pips worse, not 0.83' : 'why can it never beat the best price?', { size: 23, tone: 'amber', on: 1.6, off: 81, op: t => t > 60 && t < 62.4 ? 0 : 1 });
    // what the average does as the order grows
    const B = { on: 81.5 }, P = k.plot(110, 85, 560, 260, [0, 1000], [-.1, 1.6], { ...B, xt: [[200, '200'], [500, '500'], [1000, '1000 units']], yt: [[0, 'best'], [.5, '0.5'], [1, '1.0'], [1.5, '1.5']] }), e = t => key([[81.8, 1], [85.3, 200], [89.3, 620], [92.5, 1000]], t), C2 = q => t => { const o = []; for (let v = 1; v <= Math.min(e(t), q[0] + q[1] + q[2]); v += 8) o.push(P.at([v, worse(v, q)])); return o; };
    k.line([P.at([0, 0]), P.at([1000, 0])], { ...B, tone: 'mute', dash: '5 7' }); k.line(C2(big), { ...B, tone: 'green', width: 6 }); k.line(C2(thin), { tone: 'red', width: 6, on: 93.2 }); k.text(200, 68, 'pips worse than the best price', { ...B, size: 18, tone: 'mute' }); k.text(P.X(620), P.Y(.55), '200 at the top', { size: 20, tone: 'green', on: 89 }); k.text(P.X(300), P.Y(1.25), 'only 50 at the top', { size: 20, tone: 'red', on: 93.6 });
    k.text(400, 418, t => t < 85.4 ? 'the first units get the best price' : t < 89.4 ? 'every unit after that: the same price or worse' : t < 92.9 ? 'so the average can only be pulled away' : 'a big order on a thin top: a big gap', { ...B, size: 23, tone: 'amber' });
    return k.done();
  } });

  // ── futures meeting spot ──────────────────────────────────────────────────────────────────────────────────────
  M.add('futures-meet-spot', { zoomTitle: 'Choose what you pay for the contract', zoomEnds: ['$65', '$77'], zoomAt: .8, build(st) {
    const k = kit(st, 'every contract ends at spot', 'With oil flat at 70 dollars, a contract bought at 75.08 slides down to 70 and one bought at 66.59 climbs to 70 by the last day.');
    const P = k.plot(95, 80, 500, 265, [0, 12], [64, 78], { xt: [[0, 'today'], [12, 'last day']], yt: [[65, '$65'], [70, '$70'], [75, '$75']] }), F = (s, m) => 70 + (s - 70) * (1 - m / 12); k.line([P.at([0, 70]), P.at([12, 70])], { tone: 'amber', width: 4, dash: '8 7', on: .4 }); k.text(P.X(3), P.Y(70) + (19), 'spot: oil today, flat at $70', { size: 19, tone: 'amber', on: 1 });
    const run = (s, tone, a, b, o = {}) => { const m = t => 12 * ramp(t, a + .6, b), sv = typeof s === 'function' ? s : () => s; k.line(t => [P.at([0, sv(t)]), P.at([m(t), F(sv(t), m(t))])], { tone, width: 6, on: a, ...o }); mk('circle', { r: 11, fill: C[tone], stroke: C.bg, 'stroke-width': 3 }, k.group({ on: a, ...o, at: t => P.at([m(t), F(sv(t), m(t))]) })); };
    run(73, 'chalk', 2.5, 8.2, { off: 9.5 }); k.text(345, 395, 'on its last day it is a deal for oil right now', { size: 21, on: 4, off: 9.6 });
    run(75.08, 'red', 10, 19.3, only(k)); k.text(P.X(.5), P.Y(75.08) - 20, 'pay $75.08', { size: 21, tone: 'red', anchor: 'start', on: 10.5, ...only(k) }); run(66.59, 'green', 22.7, 28.8, only(k)); k.text(P.X(.5), P.Y(66.59) + 22, 'pay $66.59', { size: 21, tone: 'green', anchor: 'start', on: 23, ...only(k) });
    k.text(695, 130, 'contango:\n$5.08 lost,\noil never moved', { size: 20, tone: 'red', on: 18, ...only(k) }); k.text(695, 290, 'backwardation:\nthe slope paid you', { size: 20, tone: 'green', on: 27.8, ...only(k) }); k.text(695, 190, '−6.8%', { size: 28, tone: 'red', on: 30, ...only(k) }); k.text(695, 335, '+5.1%', { size: 28, tone: 'green', on: 30.6, ...only(k) });
    const s = () => 65 + 12 * (k.m === null ? 0 : k.m), z = { on: 0, op: () => k.m === null ? 0 : 1 }; run(s, 'blue', 0, 2, z); k.text(695, 200, () => `pay $${s().toFixed(2)}\nends at $70`, { ...z, size: 22, tone: 'blue' }); k.text(695, 270, () => { const r = (70 / s() - 1) * 100; return (r < 0 ? '−' : '+') + Math.abs(r).toFixed(1) + '%'; }, { ...z, size: 30, tone: 'blue' });
    k.text(400, 418, 'roll yield: what the slope costs you or pays you', { size: 23, tone: 'amber', on: 29.7 });
    return k.done({ slide: 32 });
  } });

  M.add('the-roll', { build(st) {
    const k = kit(st, 'the roll, and the usual mistake', 'On roll day you sell at 70 and buy at 71, losing nothing. Each new contract then slides from 71 to 70, so twelve rolls lose 12,000 dollars while oil stays flat.');
    const P = k.plot(95, 75, 620, 190, [0, 13], [69.6, 71.5], { xt: [[1, 'roll day'], [13, '12 months on']], yt: [[70, '$70'], [71, '$71']] }); k.line([P.at([0, 70]), P.at([13, 70])], { tone: 'amber', dash: '8 7', width: 4, on: 6 }); k.text(P.X(10.8), P.Y(70) + 18, 'oil: $70 all year', { size: 18, tone: 'amber', on: 6.2 });
    const dot = (v, tone, on, lab, dy, off) => { const g = k.group({ on, at: () => P.at([1, v]) }); mk('circle', { r: 12, fill: C[tone] }, g); k.text(22, dy, lab, { in: g, size: 21, tone, anchor: 'start', off }); }; dot(70, 'red', 1, t => t < 11.8 ? 'this month’s contract' : 'sell at $70', -16, 36); dot(71, 'blue', 5, t => t < 11.8 ? 'the next month’s' : 'buy at $71', -16, 36); k.pipe([P.at([1, 70.17]), P.at([1, 70.83])], { tone: 'mute', on: 4.3, off: 36 });
    k.text(400, 340, 'did the swap lose you $1?', { size: 27, tone: 'amber', on: 17.9, off: 25.5 }); k.box(165, 312, 470, 84, 'two different contracts, each at a fair price:\nnothing lost on the day', { size: 20, tone: 'green', on: 26.9, off: 35.6 });
    const m = t => key([[36.2, 1], [40.6, 2], [44.6, 2], [48.5, 13]], t, false, true), val = x => 71 - (x - 1) % 1;
    k.line(t => { const o = [], e = m(t); for (let j = 1; j < e; j++) { o.push(P.at([j, 71]), P.at([Math.min(e, j + 1), 71 - (Math.min(e, j + 1) - j)])); } return o; }, { tone: 'blue', width: 5, on: 36.1 }); mk('circle', { r: 11, fill: C.chalk }, k.group({ on: 36.1, at: t => P.at([m(t), m(t) >= 13 || (m(t) === 2 && t < 44.6) ? 70 : val(m(t))]) }));
    k.text(400, 335, t => `lost while holding 1,000 barrels: ${usd(Math.round((m(t) - 1) * 100) * 10, 0)}`, { size: 26, tone: 'red', on: 36.3, off: 60 }); k.text(400, 385, t => t < 49.4 ? 'and oil did nothing' : 'the cost is in the holding, not in the roll day', { size: 22, tone: 'amber', on: 47, off: 60 });
    k.text(300, 330, '2020: the front oil contract', { size: 20, anchor: 'end', on: 60.6 }); hbar(k, 320, 330, 105, 'amber', 61.5, { h: 26 }); k.text(440, 330, '−21%', { size: 23, tone: 'amber', anchor: 'start', on: 62.5 }); k.text(300, 372, 'the best known oil fund', { size: 20, anchor: 'end', on: 63.8 }); hbar(k, 320, 372, 340, 'red', 64.5, { h: 26 }); k.text(675, 372, '−68%', { size: 23, tone: 'red', anchor: 'start', on: 66 }); k.text(400, 420, 'not all of that was the slope, but some of it was', { size: 21, tone: 'amber', on: 68.5 });
    return k.done();
  } });

  M.add('glued-chart', { build(st) {
    const k = kit(st, 'the false gap in a backtest', 'Two contracts glued together show a false gain of 1.10. Adding the 1.20 gap to every older price makes the join disappear and shows the real loss of 10 cents.');
    const P = k.plot(95, 75, 610, 225, [-.1, 3.35], [69.7, 72.3], { xt: [[0, 'Mon'], [1, 'Tue'], [2, 'Wed: roll'], [3, 'Thu']], yt: [[70, '$70'], [71, '$71'], [72, '$72']] }), up = t => 1.2 * ramp(t, 27.8, 29.8), old = t => [[0, 70.05], [1, 70.25], [2, 70.4]].map(p => P.at([p[0], p[1] + up(t)]));
    k.line(old, { tone: 'amber', width: 6, on: 3 }); [0, 1, 2].forEach(i => mk('circle', { r: 8, fill: C.amber }, k.group({ on: 3, at: t => old(t)[i] }))); k.text(0, 0, 'the old contract', { size: 20, tone: 'amber', in: k.group({ on: 3.4, at: t => [P.X(.55), P.Y(70.15 + up(t)) - 28] }) }); k.text(P.X(2), P.Y(70.4) + 24, '$70.40', { size: 20, tone: 'amber', on: 8.6, off: 27.4 });
    const n = t => 2 + ramp(t, 13.4, 15); k.line(t => [P.at([2, 71.6]), P.at([n(t), 71.6 - .1 * (n(t) - 2)])], { tone: 'blue', width: 6, on: 9.5 }); [[2, 71.6, 10], [3, 71.5, 14.9]].forEach(q => mk('circle', { r: 8, fill: C.blue }, k.group({ on: q[2], at: () => P.at([q[0], q[1]]) }))); k.text(P.X(2), P.Y(71.6) - 24, '$71.60', { size: 20, tone: 'blue', on: 10.2 }); k.text(P.X(3) + 8, P.Y(71.5) - 24, '$71.50', { size: 20, tone: 'blue', on: 15 });
    k.line([P.at([2, 70.4]), P.at([3, 71.5])], { tone: 'red', width: 4, dash: '8 7', on: 16.8, off: 27.4 }); k.text(P.X(3) + 4, P.Y(70.35), 'the glued chart:\n+$1.10', { size: 21, tone: 'red', on: 17.2, off: 27.4 }); k.text(P.X(2.36), P.Y(71.55) + 28, 'really −$0.10', { size: 21, tone: 'green', on: 22 }); k.text(P.X(.9), P.Y(70.35), 'every older price + $1.20', { size: 21, tone: 'green', on: 29.2 });
    k.text(400, 385, t => t < 32.7 ? 'back-adjusting: the join disappears' : 'skip it, and every roll books $1,200 nobody earned', { size: 24, tone: 'amber', on: 30, off: 38.9 });
    // trading volume: the next month overtakes
    const V = { on: 41.6 }, vb = (i, v, dx, tone) => { const r = mk('rect', { x: P.X(i) + dx, width: 28, rx: 3, fill: C[tone], 'fill-opacity': .8 }, k.group({ on: 41.6 + i * .6 })); k.every(t => { const h = v * 7.5 * ramp(t, 41.6 + i * .6, 42.6 + i * .6); r.setAttribute('height', h); r.setAttribute('y', 412 - h); }); }; [9, 7, 4, 2].forEach((v, i) => vb(i, v, -31, 'amber')); [2, 4, 6, 9].forEach((v, i) => vb(i, v, 3, 'blue'));
    k.line([[95, 412], [705, 412]], { ...V, tone: 'mute', width: 2 }); k.text(42, 375, 'how\nmuch\ntrades', { ...V, size: 18, tone: 'mute' }); k.text(400, 432, 'switch when the next month trades more, and write the rule down', { size: 20, tone: 'amber', on: 44 });
    return k.done();
  } });

  // ── how deep, and how big ─────────────────────────────────────────────────────────────────────────────────────
  M.add('climb-back', { zoomTitle: 'Dig a deeper hole yourself', zoomEnds: ['no loss', 'down 90%'], zoomAt: .55, build(st) {
    const k = kit(st, 'the climb back is steeper', 'An account falls by half and needs a 100 per cent gain to get back. The needed gain shoots up as the fall gets deeper. Ten sweets, halved, must be doubled.');
    const A = { off: 36.1 }, d = t => k.m !== null ? .9 * k.m : t < 24 ? .5 * ramp(t, 5, 7.4) : key([[24, .5], [25.5, .1], [31.5, .8], [33, .5]], t), v = t => 1 - d(t) + (k.m === null ? d(t) * ramp(t, 18.2, 20.6) * (1 - ramp(t, 22.3, 23.2)) : 0);
    k.col(95, 110, 345, 235, v, { ...A, tone: 'blue', ref: 1, ghost: true, fmt: q => Math.round(q * 100) + '% left', size: 23 }); k.text(150, 372, 'the account', { ...A, size: 20, tone: 'blue' }); k.text(240, 112, 'the peak', { ...A, size: 19, anchor: 'start', on: 2.8, off: 22.3, op: () => k.m === null ? 1 : 0 });
    k.text(510, 195, t => t < 15.1 ? 'a gain is a percentage\nof what is left' : 'what is left is smaller,\nso the climb is steeper', { size: 24, tone: 'amber', on: 11, off: 22.3, ...only(k) });
    const B = { on: 22.8, off: 36.1 }, P = k.plot(360, 85, 370, 260, [0, .92], [0, 9.3], { ...B, xt: [[0, '0'], [.5, 'down 50%'], [.9, '90%']], yt: [[1, '100%'], [4, '400%'], [9, '900%']] }), g = x => x / (1 - x), pts = []; for (let x = 0; x <= .9001; x += .01) pts.push(P.at([x, g(x)])); k.line(pts, { ...B, tone: 'red', width: 5 }); k.text(545, 68, 'the gain you need to get back', { ...B, size: 19, tone: 'mute' });
    k.line(t => [P.at([d(t), 0]), P.at([d(t), g(d(t))])], { ...B, tone: 'amber', dash: '5 6' }); mk('circle', { r: 11, fill: C.amber, stroke: C.bg, 'stroke-width': 3 }, k.group({ ...B, at: t => P.at([d(t), g(d(t))]) })); k.text(520, 170, 'gain = d ÷ (1 − d)', { ...B, size: 23, tone: 'purple', on: 24 });
    k.text(400, 418, t => `down ${Math.round(d(t) * 100)}%: you need +${Math.round(g(d(t)) * 100)}%`, { ...B, size: 26, tone: 'amber', on: 24.5 });
    // ten sweets; half a sweet is drawn as half a sweet
    const S = { on: 36.6 }, c = t => key([[39, 10], [40.2, 5], [41.3, 5], [42.5, 7.5], [43.6, 7.5], [43.9, 5], [44.8, 5], [46, 10]], t); for (let i = 0; i < 10; i++) { const x = 130 + i * 60; mk('circle', { cx: x, cy: 200, r: 24, fill: 'none', stroke: C.dim, 'stroke-width': 2, 'stroke-dasharray': '4 5' }, k.group(S)); [0, 1].forEach(h => mk('path', { d: `M${x},176A24,24 0 0 ${h} ${x},224Z`, fill: i < 5 ? C.purple : C.green, stroke: i < 5 ? C.purple : C.green }, k.group({ ...S, op: t => clamp((c(t) - i - h * .5) * 2, 0, 1) }))); }
    k.text(400, 290, t => t < 39 ? '10 sweets' : t < 41.2 ? 'lose half: 5 left' : t < 43.8 ? 'win half of 5: only 7½' : 'double them: back to 10', { ...S, size: 28, tone: 'amber' });
    return k.done({ slide: 34 });
  } });

  M.add('bet-size', { zoomTitle: 'Change the size of the bet yourself', zoomEnds: ['risk 0%', 'risk 30%'], zoomAt: .33, build(st) {
    const k = kit(st, 'ruin is about bet size', 'An account that risks a fixed fraction never reaches zero, but half gone is the end. For a 55 per cent coin, growth peaks when 10 per cent is risked.');
    const A = { off: 12.1 }, v = t => Math.pow(.9, 10 * ramp(t, 2.4, 6.3) + 4 * ramp(t, 6.3, 11.5)); k.col(150, 130, 340, 230, v, { ...A, tone: 'blue', fmt: q => Math.round(q * 100) + '%', label: 'the account' }); k.line([[120, 225], [310, 225]], { ...A, tone: 'red', dash: '8 7', width: 4, on: 6.6 });
    k.text(535, 145, 'lose 10% of it, again and again:\nit shrinks, but never hits zero', { ...A, size: 21, on: 2.6 }); k.text(535, 228, 'half gone = the end', { ...A, size: 25, tone: 'red', on: 6.8 }); k.text(535, 275, 'clients leave, limits trip,\nthe trader quits', { ...A, size: 20, tone: 'mute', on: 9 });
    const B = { on: 12.6, off: 26.3 }; k.text(400, 88, 'E = p × b − q', { ...B, size: 30, tone: 'purple', on: 14 }); k.text(400, 130, 'chance of a win × its size, minus chance of a loss', { ...B, size: 20, on: 15.2 }); [['average win', 'green', 190, 230], ['average loss', 'red', 250, 120]].forEach((q, i) => { k.text(230, 190 + i * 62, q[0], { ...B, size: 20, tone: q[1], anchor: 'end', on: 18.5 + i }); hbar(k, 250, 190 + i * 62, [260, 260][i], q[1], 18.7 + i, { h: 30, off: 26.3 }); });
    k.text(610, 221, 'b = 1 here:\nthe same size', { ...B, size: 20, tone: 'amber', on: 20.6 }); k.text(400, 335, 'E is counted in R: the amount you risk', { ...B, size: 23, tone: 'amber', on: 22.7 });
    const D = { on: 26.8 }, G = f => .55 * Math.log(1 + f) + .45 * Math.log(1 - f), P = k.plot(130, 80, 560, 255, [0, .3], [-.017, .0072], { ...D, xt: [[0, '0'], [.1, 'risk 10%'], [.2, '20%'], [.3, '30%']] }), f = t => k.m !== null ? Math.max(.001, .3 * k.m) : key([[28, .002], [31.6, .1], [34.6, .1], [36.5, .2], [39.5, .29], [42.6, .1]], t); k.line([P.at([0, 0]), P.at([.3, 0])], { ...D, tone: 'dim', dash: '5 6' }); k.text(120, 148, 'grows', { ...D, size: 18, tone: 'green', anchor: 'end' }); k.text(120, 250, 'shrinks', { ...D, size: 18, tone: 'red', anchor: 'end' });
    const o = []; for (let x = 0; x <= .3001; x += .005) o.push(P.at([x, G(x)])); k.line(o, { tone: 'blue', width: 6, draw: [27, 31.5] }); mk('circle', { r: 11, fill: C.amber, stroke: C.bg, 'stroke-width': 3 }, k.group({ on: 28, at: t => P.at([f(t), G(f(t))]) }));
    k.text(P.X(.1), P.Y(.005) - 26, 'Kelly: f* = p − q ÷ b', { size: 22, tone: 'purple', on: 31.9 }); k.text(625, 112, 'p = 0.55, b = 1\nE = 0.1 R', { size: 21, on: 36 });
    k.text(400, 418, t => `risk ${Math.round(f(t) * 100)}% a trade: ${G(f(t)) < -.00005 ? 'shrinks' : 'grows'} ${Math.abs((Math.exp(G(f(t))) - 1) * 100).toFixed(2)}% a trade in the long run`, { size: 22, tone: 'amber', on: 28.5 });
    return k.done({ slide: 45 });
  } });

  // the lesson's own twenty simulated traders: wins in each group of three trades, 300 trades each
  const FLIPS = '1121222221211312123212111212223221302212311222021222112012120321222011213222221222101231132221103113 3322311330332231130021122111220221222312103200230312311223120020223301211211132211223133001311110222 1232231121021231222211211212111311131220322311301112112221113202303313212122230122111112132221211222 1332313111313321122122122321212220303211112211223222010132121221312111321222121011311222122300123123 0122231333212312223223211312221113222121211122202222032322211331031212212110221311203222010221223121 2222320111221121021122033221201123233112233212021223112232221213131301312022312123212121332122012332 0103312012332102133223121112021221221132112010010213211222122233211233121112211012212211210122322221 2121121121323132110113221120321120300220101222120212301223211211211132202132220211133321110203121102 2123201031010121112112221112220321221310103121221212132120121302331122230121222313222122203221203322 0132333221111023320213210122232013221222122021222323130112312102222112122200321010132121310221021100 1123021233222222121111212211131221103022233213102112201223112331312113232222223210323112211211112012 3113213123222122312123111023223221112312120111211113121133131321102312101320322131122213121321231121 3212123313121111121211120222223213222203011331232312233332311212122322112222011131112112323121111221 1123113021331302132223331130103112112122112022001121023312023033222220222031122112233111232011201112 1331022122320210221232222331323213121323101200011111331321110112112322221121332222312121231122132222 1220122131012221022112022032331223232110002302322322322213132231031202212202232112320212212120222123 2322222012230211222020222121111003221211211222132121223010111212102312212233221321123221311101300123 3121122121322121101021211122113122221212222232222121201222221211221302231112211211333312311331011133 1320121003212111220220112211232122111231330223213230301322122221121220121132121232221121122203210132 2102113221121111121121021222113313232111132232232312110321311220302230112221222312112220332231233222'.split(' ');
  M.add('forty-traders', { zoomTitle: 'Change the bet yourself', zoomEnds: ['risk 1%', 'risk 20%'], zoomAt: .47, build(st) {
    const k = kit(st, 'twenty traders, one coin, two bets', 'The same twenty traders and the same 300 trades. Risking 2 per cent, nobody touches half. Risking 10 per cent, eight of the twenty do.');
    const path = (w, f) => { const a = Math.log2(1 + f), b = Math.log2(1 - f), o = [0]; let c = 0; for (const x of w) { c += x * a + (3 - x) * b; o.push(c); } return o; }, yt = [[-4, '1/16'], [-1, 'half'], [0, 'start'], [2, '4×'], [4, '16×'], [6, '64×']];
    const pane = (x, on, a, b, risk) => {
      const P = k.plot(x, 95, 290, 265, [0, 100], [-5.2, 7.4], { on, yt, xt: [[0, '0'], [50, '150 trades'], [100, '300']] }); k.line([P.at([0, -1]), P.at([100, -1])], { on: Math.max(on, 7.5), tone: 'red', dash: '8 6', width: 4 }); let F = null, W;
      const e = t => k.m !== null ? 100 : Math.round(100 * clamp((t - a) / (b - a), 0, 1)), all = t => { const f = risk(); if (f !== F) { F = f; W = FLIPS.map(w => { const p = path(w, f); return { p, hit: p.findIndex(v => v <= -1) }; }); } return W; };
      FLIPS.forEach((_, i) => { const n = k.line(t => all(t)[i].p.slice(0, e(t) + 1).map((v, j) => P.at([j, clamp(v, -5.2, 7.4)])), { on, width: 2, op: () => .85 }); k.every(t => { const h = all(t)[i].hit; n.setAttribute('stroke', h >= 0 && h <= e(t) ? C.red : C.blue); }); });
      k.text(x + 145, 72, () => `risking ${Math.round(risk() * 100)}% a trade`, { size: 22, tone: on < 5 ? 'blue' : 'amber', on }); k.text(x + 145, 402, t => { const c = all(t).filter(q => q.hit >= 0 && q.hit <= e(t)).length; return `${c || 'nobody'} of 20 touched half`.replace('nobody of 20', 'nobody'); }, { size: 20, on: on + 1 }); return P;
    };
    pane(75, 1.2, 1.5, 9.6, () => .02); pane(480, 13.8, 14, 20.2, () => k.m === null ? .1 : Math.round((.01 + .19 * k.m) * 100) / 100);
    k.text(400, 434, t => t < 31 ? 'the lesson’s 2,000 traders: 0.1% at the small bet, 42% at the big one' : 'same coin, same trades: only the bet changed', { size: 20, tone: 'amber', on: 24, ...only(k) });
    return k.done({ slide: 37 });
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
    'gamma-gathers': [0.0, 2.01, 5.17, 6.6, 10.04, 12.43, 14.97, 17.94, 22.94, 26.8, 29.89, 41.57, 42.72, 48.16, 50.62],
    'bond-price-drops': [0.0, 2.01, 5.94, 8.35, 10.08, 13.69, 22.78, 24.38, 27.61, 29.85, 33.78, 37.88, 42.28, 49.92, 53.72, 55.9],
    'seesaw-length': [0.0, 1.84, 4.51, 6.49, 11.28, 17.32, 19.88, 22.27],
    'convexity-bend': [0.0, 3.91, 6.38, 9.35, 12.38, 15.18, 17.21, 21.76, 28.2, 30.68, 33.65, 37.13],
    'water-staircase': [0.0, 2.82, 9.07, 13.7, 17.16, 19.68, 21.86, 23.38, 27.63, 30.13, 33.31],
    'inflation-morning-one': [0.0, 2.14, 5.76, 10.23, 12.94, 15.59, 18.15, 24.72, 25.86, 31.26, 33.56, 37.34, 40.67, 45.6, 47.89, 51.35, 57.11, 59.59],
    'inflation-morning-two': [0.0, 2.56, 9.14, 11.78, 15.84, 18.94, 20.9, 24.0, 34.99, 36.83, 40.58, 46.05, 49.78, 52.11, 57.17, 60.44, 62.6, 68.12, 72.26],
    'coin-walk': [0.0, 2.18, 3.97, 6.15, 8.57, 11.6, 14.63, 18.37, 21.18, 23.7, 26.74, 28.43, 31.07, 37.33, 40.08],
    'edge-against-noise': [0.0, 2.05, 6.9, 11.68, 13.86, 16.53, 20.78, 22.93, 26.95, 29.53, 35.7, 38.15, 43.66, 46.95, 49.36, 52.69],
    'many-bets': [0.0, 2.54, 8.75, 10.82, 14.86, 21.31, 23.65, 27.37, 31.28, 34.18, 40.97, 45.54, 48.63],
    'dollar-smile': [0.0, 2.88, 9.44, 13.53, 16.35, 19.24, 21.78, 25.02, 27.69, 29.72, 31.62, 34.14, 36.09, 41.34, 43.56, 45.72],
    'smile-left-2022': [0.0, 2.41, 5.08, 11.27, 13.83, 22.29, 24.96, 27.86, 33.3, 40.03, 41.93, 43.42],
    'smile-right-2020': [0.0, 2.75, 4.85, 9.89, 16.18, 17.32, 20.54, 25.88, 28.25, 31.02, 33.59, 35.21, 41.46, 43.71, 46.74, 50.15],
    'four-boxes': [0.0, 2.67, 5.87, 10.42, 13.54, 17.17, 19.86, 22.25, 29.28, 30.52, 35.02, 39.34],
    'direction-not-level': [0.0, 2.63, 5.62, 13.11, 17.01, 19.26, 28.57, 30.19, 34.33, 39.26, 43.32, 45.33],
    'seasons-change': [0.0, 2.05, 8.54, 11.46, 19.36, 21.92, 24.53, 27.45, 32.07, 37.59],
    'ten-umbrellas': [0.0, 2.46, 6.66, 9.65, 13.09, 15.86, 18.02, 21.27, 25.05, 27.74, 30.02, 34.08, 36.43, 39.29, 42.26],
    'dash-for-cash': [0.0, 2.16, 9.26, 16.03, 23.65, 26.1, 30.54, 34.32, 38.96, 44.53, 55.41],
    'tree-collapses': [0.0, 2.16, 6.38, 10.59, 12.41, 22.84, 26.13, 28.2, 31.34, 38.13, 40.6, 44.04, 46.14],
    'walk-the-book': [0.0, 2.09, 5.74, 8.9, 10.38, 14.67, 17.77, 20.65, 23.02, 27.27, 30.88, 33.74, 35.26, 39.16, 42.54, 46.63, 48.49, 52.98],
    'thin-book': [0.0, 1.39, 5.38, 8.9, 12.06, 23.5, 30.22, 38.16, 45.27, 50.05, 57.11, 60.42, 62.47, 68.9, 71.33, 81.43, 85.53, 89.52, 93.04],
    'futures-meet-spot': [0.0, 2.52, 6.73, 9.99, 14.88, 22.73, 27.79, 29.57],
    'the-roll': [0.0, 4.16, 5.89, 11.89, 15.5, 17.93, 25.69, 26.82, 30.32, 34.04, 36.13, 41.04, 44.5, 49.54, 52.35, 55.86, 60.32, 68.45],
    'glued-chart': [0.0, 2.75, 6.36, 13.15, 16.67, 19.75, 25.06, 27.56, 32.81, 39.28, 41.54, 46.03],
    'climb-back': [0.0, 2.69, 4.4, 7.6, 10.83, 15.2, 18.04, 22.72, 26.82, 32.09, 36.47, 38.05, 41.0, 44.65],
    'bet-size': [0.0, 2.29, 6.49, 12.38, 14.05, 17.57, 22.61, 26.67, 31.81, 34.8, 38.56, 42.76],
    'forty-traders': [0.0, 1.48, 7.45, 11.59, 13.77, 18.34, 21.52, 23.49, 31.55, 34.37]
  });
})();
