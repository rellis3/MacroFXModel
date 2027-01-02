// js/terminal/optionTapeView.js: "Order flow, minute by minute" on the Options tab (owner 2026-12-31). The arithmetic and its limits are in optionTapeCore.js.
// One picture on one price axis: a heat map of where today's options trading has built (time across, strikes up) under the future's path, the strikes as they stand
// at the clock beside it, calls against puts, and buyers against sellers. A play button runs the day; live, it follows the last minute recorded. CONTEXT ONLY.
import * as C from './optionTapeCore.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const KEY = 'deskOptTape.v1', EVERY = 60e3, AXIS = 50, MINUTES = C.CLOSE - C.OPEN;
const dayName = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const both = ms => `${C.ldClock(ms)} London (${C.nyClock(ms)} New York)`;

export function attachTape({ host, win = window, store = null, getJson, now = () => Date.now() }) {
  const doc = host.ownerDocument, cfg = { mkt: 'ES', basis: 'traded', bars: 'size' };
  try { const c = JSON.parse(store?.getItem(KEY) || '{}'); if (C.MARKETS[c.mkt]) cfg.mkt = c.mkt; if (['traded', 'all'].includes(c.basis)) cfg.basis = c.basis; if (['size', 'flow'].includes(c.bars)) cfg.bars = c.bars; } catch { /* defaults */ }
  const save = () => { try { store?.setItem(KEY, JSON.stringify(cfg)); } catch { /* private window */ } };
  const today = () => C.nyDate(now()), raw = new Map(), mk = () => C.MARKETS[cfg.mkt], days = () => C.daysTo(today(), mk().first);   // raw: day -> minutes[], of the chosen market
  let on = false, dead = false, day = null, d = null, at = -1, follow = true, play = null, busy = false, err = '', width = 0, heat = false, G = null, searched = false;
  host.innerHTML = '<div class="tp-head"></div><div class="tp-am"></div><div class="tp-tiles od-tiles"></div><div class="tp-stage"><canvas class="tp-heat" aria-hidden="true"></canvas><div class="tp-over"></div></div><div class="tp-foot"></div>';
  const $ = s => host.querySelector(s), head = $('.tp-head'), amEl = $('.tp-am'), tiles = $('.tp-tiles'), stage = $('.tp-stage'), cv = $('.tp-heat'), over = $('.tp-over'), foot = $('.tp-foot');

  // the biggest strikes as read before the open (js/optionMorning.js): fixed once New York opens, so only a reading taken before then is asked for again
  const am = new Map(), amKey = x => `${cfg.mkt}|${x}`;
  async function morning(x) {
    const k = amKey(x), h = am.get(k); if (!x || dead || (h && !(x === today() && C.nyMin(h.at) < C.OPEN + 1 && now() - h.at > 9 * 60e3))) return;
    try { const j = await getJson(`/api/fop-intraday?sym=${cfg.mkt}&date=${x}&view=morning`); if (j?.ok) { am.set(k, { at: now(), m: j.morning ?? null }); if (!dead) paint(); } } catch { /* the day itself still shows */ }
  }
  const mornings = () => { const t = today(); for (const x of new Set([days().includes(t) ? t : null, day])) morning(x); };
  function amHtml() {
    const t = today(), pts = (x, px) => `${Math.abs(x.K - px).toFixed(0)} points ${x.K < px ? 'below' : 'above'}`;
    const line = x => {
      const h = am.get(amKey(x)); if (!h) return '';
      const m = h.m; if (!m) return x === t && C.nyMin(now()) < C.OPEN ? `<p><b>Before the open, ${esc(dayName(x))}:</b> no reading yet. They are taken every 15 minutes from 07:00 London.</p>` : '';
      const at1 = (cp, s) => (s ? `most ${cp === 'P' ? 'puts below' : 'calls above'} price at <b class="${cp === 'P' ? 'dn' : 'up'}">${C.strike(s.K)}</b> (${s.oi.toLocaleString('en-GB')} contracts held, ${pts(s, m.px)})` : '');
      const parts = x === day && d ? [['P', m.put, 'puts'], ['C', m.call, 'calls']].map(([cp, s, w]) => {
        const g = C.split(d, at, cp, s); if (!g) return s && !d.strikes.some(k => k.K === s.K) ? `${C.strike(s.K)} ${w}: price never came near enough to record.` : '';
        return `${C.strike(s.K)} ${w}: ${C.money(g.start)} then, up to ${C.money(g.now)} at ${C.ldClock(d.t[at])}. ${g.move >= 0 ? 'Price and time added' : 'Price and time took away'} ${C.money(Math.abs(g.move))}; trading since then up to ${C.money(g.traded)}.`;
      }).filter(Boolean) : [];
      return `<p><b>Before the open, ${esc(dayName(x))}:</b> ${[at1('P', m.put), at1('C', m.call)].filter(Boolean).join('; ')}.${m.ratio ? ` ${m.ratio >= 1 ? `Puts ${m.ratio.toFixed(1)}× calls` : `Calls ${(1 / m.ratio).toFixed(1)}× puts`}.` : ''} <span class="muted">Price ${C.ldClock(m.t - C.DELAY_MS)} London.</span></p>${parts.length ? `<p class="muted">${parts.join(' ')}</p>` : ''}`;
    };
    const s = [...new Set([days().includes(t) ? t : null, day])].filter(Boolean).map(line).join('');
    return s && `${s}<p class="muted">A map of where hedging sits, not a forecast: whether price goes to these strikes more than anywhere else as far away is being tested from 4 January 2027.</p>`;
  }

  async function load(want, { quiet = false } = {}) {
    if (busy || dead) return;
    busy = true; err = '';
    if (!quiet) { stop(); d = null; searched = false; paint(); }
    try {
      // the first open finds the newest day that has anything in it: before the open, at a weekend or on a holiday that is an earlier day
      for (const x of want ? [want] : days().slice(0, 6)) {
        const j = await getJson(`/api/fop-intraday?sym=${cfg.mkt}&date=${x}&view=minute`);
        if (!j?.ok) throw new Error(j?.error || 'no answer from the server');
        if (quiet && !j.minutes?.length) break;
        raw.delete(x); raw.set(x, j.minutes ?? []); if (raw.size > 5) raw.delete(raw.keys().next().value);
        day = x; if (want || C.buildTape(j.minutes, { mult: mk().mult })) break;
      }
      searched = true;
    } catch (e) { if (!quiet) err = e.message; }   // a failed refresh keeps what is shown; the age line says when it is old
    busy = false; if (!dead) { rebuild(!quiet); mornings(); }
  }
  function rebuild(jump = false) {
    const ms = d?.t[at]; d = day && !err ? C.buildTape(raw.get(day), { basis: cfg.basis, mult: mk().mult }) : null; heat = false;
    if (!d) at = -1;
    else if (jump || follow || ms == null) { at = d.n - 1; follow = true; }
    else { at = 0; d.t.forEach((t, i) => { if (t <= ms) at = i; }); }
    paint();
  }
  const stop = () => { if (play) win.clearInterval(play); play = null; };
  function start() {
    if (!d) return; if (at >= d.n - 1) at = 0; follow = false;
    play = win.setInterval(() => { if (!d || at >= d.n - 1) { stop(); follow = true; } else at++; paint(); }, 90); paint();
  }

  // ── geometry and drawing ──
  function geom() {
    const W = Math.max(300, width || stage.clientWidth || 760), ks = C.inView(d), narrow = W < 640, pathW = Math.round((W - AXIS) * (narrow ? 0.5 : 0.62));
    const near = ks.slice(1).reduce((a, k, i) => Math.min(a, k.K - ks[i].K), Infinity), st = Number.isFinite(near) ? near : 5;
    const lo = Math.min(ks[0]?.K ?? Infinity, ...d.px) - st, hi = Math.max(ks.at(-1)?.K ?? -Infinity, ...d.px) + st, H = Math.round(Math.max(330, Math.min(600, (hi - lo) / st * 13))), top = 20;
    const peak = d.t.map((_, i) => Math.max(1, ...ks.flatMap(k => [k.C.size[i] ?? 0, k.P.size[i] ?? 0])));   // each minute against its own largest strike: gamma swells into the close, and one scale for the day would hide the morning
    return { W, ks, narrow, pathW, H, top, peak, bx: pathW + AXIS, row: H / ((hi - lo) / st), Y: p => top + (hi - p) / (hi - lo) * H, X: ms => (C.nyMin(ms) - C.OPEN) / MINUTES * pathW };
  }
  function drawHeat() {   // the whole day once; the part after the clock is covered by the overlay, so playing costs nothing
    heat = true;
    const dpr = win.devicePixelRatio || 1, { pathW, H, top, X, Y, row, ks, peak } = G, x = cv.getContext?.('2d'); if (!x) return;
    cv.width = pathW * dpr; cv.height = (H + top) * dpr; cv.style.width = `${pathW}px`; cv.style.height = `${H + top}px`; x.scale(dpr, dpr);
    const css = win.getComputedStyle(doc.body), up = css.getPropertyValue('--uprgb').trim(), dn = css.getPropertyValue('--dnrgb').trim();
    const px = v => Math.round(v * dpr) / dpr;
    for (const k of ks) for (let i = 0; i < d.n; i++) {
      const c = k.C.size[i] ?? 0, p = k.P.size[i] ?? 0, v = Math.max(c, p); if (!(v > 0)) continue;
      x.fillStyle = `rgba(${c >= p ? up : dn},${(0.05 + 0.8 * (v / peak[i]) ** 1.2).toFixed(3)})`; const a = px(X(d.t[i])), b = px(X(Math.min(d.t[i + 1] ?? Infinity, d.t[i] + C.HOLE_MIN * 60e3)));   // to the next minute held, on whole pixels: no seams
      x.fillRect(a, Y(k.K) - row / 2, Math.max(1 / dpr, b - a), row - 1);
    }
  }
  const hours = (y, h, text) => [600, 660, 720, 780, 840, 900].filter((_, k) => !G.narrow || k % 2 === 0).map(m => {
    const x = ((m - C.OPEN) / MINUTES * G.pathW).toFixed(1), t = d.t[0] + (m - C.nyMin(d.t[0])) * 60e3;
    return `<line class="tp-grid" x1="${x}" x2="${x}" y1="${y}" y2="${y + h}"/>${text ? `<text x="${Math.max(16, +x)}" y="${y + h + 13}" text-anchor="middle">${C.ldClock(t)}</text>` : ''}`;
  }).join('');
  /** The line up to the clock; `gaps` breaks it where minutes were not recorded. */
  const pathOf = (ys, Y, gaps = true) => { let s = ''; for (let i = 0; i <= at; i++) s += `${i && !(gaps && d.t[i] - d.t[i - 1] > C.HOLE_MIN * 60e3) ? 'L' : 'M'}${G.X(d.t[i]).toFixed(1)} ${Y(ys[i]).toFixed(1)}`; return s; };

  function mainSvg() {
    const { W, ks, pathW, H, top, Y, X, row, peak, bx } = G, max = peak[at], mid = bx + (W - bx) / 2, half = (W - bx) / 2 - 3, px = d.px[at], nowX = X(d.t[at]), bh = Math.max(4, Math.min(12, row - 2));
    const tp = C.biggest(d, 'P', at), tc = C.biggest(d, 'C', at), gp = C.outgrowing(d, 'P', at), gc = C.outgrowing(d, 'C', at), fl = cfg.bars === 'flow';
    const fmax = Math.max(1, ...ks.flatMap(k => ['C', 'P'].flatMap(cp => [k[cp].buy[at], k[cp].sell[at]])));
    const bar = (x, w, cls, y, h) => `<rect class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${h.toFixed(1)}"/>`;
    let lastY = -99;
    const rows = ks.slice().reverse().map(k => {
      const y = Y(k.K), c = k.C.size[at], p = k.P.size[at], live = c != null || p != null, isP = tp?.K === k.K, isC = tc?.K === k.K, big = isP || isC;
      const lab = y - lastY >= 12 ? (lastY = y, `<text class="tp-k${big ? ' on' : ''}" x="${pathW + AXIS / 2}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle">${C.strike(k.K)}</text>`) : '';
      let b = '';
      if (fl) for (const [cp, yy] of [['C', y - bh / 2], ['P', y + 0.5]]) { const s = k[cp].sell[at] / fmax * half, q = k[cp].buy[at] / fmax * half, cls = cp === 'C' ? 'tp-up' : 'tp-dn'; b += bar(mid - s, s, `${cls} sold`, yy, bh / 2 - 0.5) + bar(mid, q, cls, yy, bh / 2 - 0.5); }
      else if (live) {
        const a = (c ?? 0) / max * half, q = (p ?? 0) / max * half;
        b = bar(mid - a, a, `tp-up${isC ? ' big' : ''}`, y - bh / 2, bh) + bar(mid, q, `tp-dn${isP ? ' big' : ''}`, y - bh / 2, bh);
        if (gp.some(g => g.K === k.K)) b += `<text class="tp-grow" x="${Math.min(mid + q + 4, W - 48).toFixed(1)}" y="${(y + 3.5).toFixed(1)}">growing</text>`;
        if (gc.some(g => g.K === k.K)) b += `<text class="tp-grow" x="${Math.max(mid - a - 4, bx + 48).toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">growing</text>`;
      }
      const tip = `Strike ${C.strike(k.K)}${live ? '' : ' (not recorded at this minute)'}\nCalls ${C.money(c ?? NaN)}, bought ${k.C.buy[at]}, sold ${k.C.sell[at]}\nPuts ${C.money(p ?? NaN)}, bought ${k.P.buy[at]}, sold ${k.P.sell[at]}`;
      return `<g><rect class="tp-hit" x="${pathW}" y="${(y - row / 2).toFixed(1)}" width="${W - pathW}" height="${row.toFixed(1)}"/>${b}${lab}<title>${esc(tip)}</title></g>`;
    }).join('');
    const lv = (x, cls, name) => (x ? `<line class="tp-lv ${cls}" x1="0" x2="${pathW}" y1="${Y(x.K).toFixed(1)}" y2="${Y(x.K).toFixed(1)}"/><text class="tp-lvt ${cls}" x="3" y="${(Y(x.K) - 4).toFixed(1)}">${name} ${C.strike(x.K)}</text>` : '');
    const same = tp && tc && tp.K === tc.K, gaps = C.holes(d).filter(g => g.i < at).map(g => `<rect class="tp-hole" x="${X(g.a).toFixed(1)}" y="${top}" width="${(X(g.b) - X(g.a)).toFixed(1)}" height="${H}"><title>Not recorded ${C.ldClock(g.a)} to ${C.ldClock(g.b)}</title></rect>`).join('');
    const m = am.get(amKey(day))?.m, amLine = (s, cls, w) => { if (!s) return ''; const y = Y(s.K); return y < top || y > top + H ? '' : `<line class="tp-aml ${cls}" x1="0" x2="${pathW}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text class="tp-lvt ${cls}" x="${pathW - 3}" y="${(y + 11).toFixed(1)}" text-anchor="end">${G.narrow ? "" : "before open: "}${w} ${C.strike(s.K)}</text>`; };
    return `<svg width="${W}" height="${H + top + 18}" role="img" aria-label="Where the day's ${esc(mk().name)} options trading has built, by strike and minute, with the price"><rect class="tp-cover" x="${(nowX + 1.5).toFixed(1)}" y="0" width="${Math.max(0, pathW - nowX).toFixed(1)}" height="${H + top}"/>${hours(top, H, true)}${gaps}
${same ? lv(tp, 'g', 'most of both') : lv(tc, 'c', 'most calls') + lv(tp, 'p', 'most puts')}${m ? amLine(m.put, 'p', 'puts') + amLine(m.call, 'c', 'calls') : ''}<path class="tp-pxb" d="${pathOf(d.px, Y)}"/><path class="tp-px" d="${pathOf(d.px, Y)}"/>
<text x="4" y="12">${esc(mk().name)} future</text><text x="${mid - 5}" y="12" text-anchor="end">${fl ? 'sold' : 'calls'}</text><text x="${mid + 5}" y="12">${fl ? 'bought' : 'puts'}</text><line class="tp-ax" x1="${mid}" x2="${mid}" y1="${top}" y2="${top + H}"/>${rows}
<line class="tp-now" x1="0" x2="${W}" y1="${Y(px).toFixed(1)}" y2="${Y(px).toFixed(1)}"/><circle class="tp-dot" cx="${nowX.toFixed(1)}" cy="${Y(px).toFixed(1)}" r="4"/></svg>`;
  }
  function balanceSvg() {
    const H = 92, { pathW, W } = G, v = d.calls.map((c, i) => (c > 0 && d.puts[i] > 0 ? Math.log2(c / d.puts[i]) : 0)), m = Math.max(1.3, ...v.map(Math.abs)), Y = q => H / 2 - q / m * (H / 2 - 4);
    const area = `${pathOf(v, Y, false)}L${G.X(d.t[at]).toFixed(1)} ${H / 2}L${G.X(d.t[0]).toFixed(1)} ${H / 2}Z`;
    return `<svg width="${W}" height="${H}" role="img" aria-label="Calls against puts through the day"><clipPath id="tp-clip-a"><rect width="${pathW}" height="${H / 2}"/></clipPath><clipPath id="tp-clip-b"><rect y="${H / 2}" width="${pathW}" height="${H / 2}"/></clipPath>${hours(0, H)}<path class="tp-up" clip-path="url(#tp-clip-a)" d="${area}"/><path class="tp-dn" clip-path="url(#tp-clip-b)" d="${area}"/><line class="tp-ax" x1="0" x2="${pathW}" y1="${H / 2}" y2="${H / 2}"/>${[1, -1].map(q => `<line class="tp-two" x1="0" x2="${pathW}" y1="${Y(q).toFixed(1)}" y2="${Y(q).toFixed(1)}"/><text x="${pathW + 6}" y="${(Y(q) + 3.5).toFixed(1)}">${q > 0 ? 'calls' : 'puts'} double</text>`).join('')}</svg>`;
  }
  function flowSvg() {
    const H = 92, { pathW, W } = G, c = d.buyC.map((b, i) => b - d.sellC[i]), p = d.buyP.map((b, i) => b - d.sellP[i]), m = Math.max(100, ...c.map(Math.abs), ...p.map(Math.abs)), Y = q => H / 2 - q / m * (H / 2 - 8);
    const yc = Y(c[at]); let yp = Y(p[at]); if (Math.abs(yp - yc) < 12) yp = yc + (yp >= yc ? 12 : -12);
    return `<svg width="${W}" height="${H}" role="img" aria-label="Contracts bought less contracts sold through the day">${hours(0, H)}<line class="tp-ax" x1="0" x2="${pathW}" y1="${H / 2}" y2="${H / 2}"/><path class="tp-lc" d="${pathOf(c, Y)}"/><path class="tp-lp" d="${pathOf(p, Y)}"/><text class="tp-tc" x="${pathW + 6}" y="${(yc + 3.5).toFixed(1)}">calls ${C.count(c[at])}</text><text class="tp-tp" x="${pathW + 6}" y="${(yp + 3.5).toFixed(1)}">puts ${C.count(p[at])}</text></svg>`;
  }
  const seg = (id, label, opts) => `<span class="tp-seg" data-tp="${id}" role="group" aria-label="${label}">${opts.map(([v, l, t]) => `<button type="button" data-v="${v}" aria-pressed="${cfg[id] === v}" title="${esc(t)}">${l}</button>`).join('')}</span>`;
  const tile = (s, v, n, cls = '') => `<div class="od-tile"><div class="s">${s}</div><div class="v ${cls}">${v}</div><div class="muted" style="font-size:11.5px">${n}</div></div>`;

  function drawHead() {
    const k = `${cfg.mkt}|${day}|${!!d}|${cfg.bars}|${cfg.basis}`, old = head.querySelector('input');
    if (d && old && head.dataset.k === k) {   // a slider being dragged is updated in place: replacing it would drop the drag
      old.max = d.n - 1; old.value = at; old.setAttribute('aria-valuetext', both(d.t[at])); $('.tp-clock').textContent = C.ldClock(d.t[at]); $('.tp-ny').textContent = `${C.nyClock(d.t[at])} New York`;
      $('[data-tp-play]').textContent = play ? 'Pause' : '▶ Play the day'; $('[data-tp-end]').hidden = follow; return;
    }
    const all = days(), i = all.indexOf(day), prev = i >= 0 ? all[i + 1] : null, next = i > 0 ? all[i - 1] : null;
    const go = (x, lab, sign) => `<button type="button" class="btn" ${x ? `data-tp-day="${x}"` : 'disabled'} aria-label="${lab}">${sign}</button>`;
    head.dataset.k = k;
    head.innerHTML = `${seg('mkt', 'Market', Object.entries(C.MARKETS).map(([id, m]) => [id, esc(m.name), `${m.name} options expiring that day`]))}${go(prev, 'Earlier day', '‹')}<b>${day ? esc(dayName(day)) : '–'}</b>${go(next, 'Later day', '›')}`
      + (d ? `<button type="button" class="btn" data-tp-play>${play ? 'Pause' : '▶ Play the day'}</button><input type="range" min="0" max="${d.n - 1}" value="${at}" aria-label="Time of day" aria-valuetext="${both(d.t[at])}"><b class="tp-clock">${C.ldClock(d.t[at])}</b><span class="muted tp-ny">${C.nyClock(d.t[at])} New York</span><button type="button" class="btn" data-tp-end${follow ? ' hidden' : ''}>Latest</button>` : '')
      + `<span class="tp-r">${seg('bars', 'What the strikes show', [['size', 'Size', 'Size of the hedging at each strike: calls left, puts right'], ['flow', 'Buyers and sellers', 'Contracts bought and sold at each strike so far: calls on the upper bar, puts on the lower']])}${seg('basis', 'What is counted', [['traded', 'Traded today', "Today's trades only"], ['all', 'Add what was held', "Today's trades plus the contracts already open this morning"]])}</span>`;
  }
  function paint() {
    if (dead) return;
    drawHead(); amEl.innerHTML = amHtml();
    if (!d) {
      cv.style.display = 'none'; tiles.innerHTML = ''; foot.innerHTML = '';
      over.innerHTML = err ? `<p class="muted">The recording did not load: ${esc(err)}. <button type="button" class="btn" data-tp-retry>Try again</button></p>`
        : searched && !days().length ? `<p class="muted">The ${esc(mk().name)} starts recording on ${esc(dayName(mk().first))}, from 14:30 London.</p>` : searched ? `<p class="muted">Nothing was recorded on ${esc(day ? dayName(day) : 'this day')}. It records 14:30 to 21:00 London on US trading days, while the laptop and IB Gateway are on.</p>` : '<p class="muted">Loading the recording…</p>';
      return;
    }
    if (!heat) { G = geom(); cv.style.display = ''; drawHeat(); }
    const L = C.lead(d, at), tp = C.biggest(d, 'P', at), tc = C.biggest(d, 'C', at), f = C.flow(d, at), far = x => { const v = x.K - d.px[at]; return `${Math.abs(v).toFixed(0)} points ${v >= 0 ? 'above' : 'below'} price`; };
    const grow = cp => { const g = C.outgrowing(d, cp, at); return g.length ? ` · growing faster: ${g.map(x => C.strike(x.K)).join(', ')}` : ''; };
    tiles.innerHTML = tile('CALLS AGAINST PUTS', L ? `${L.who} ${L.times.toFixed(1)}×` : '–', `${C.money(d.calls[at])} calls, ${C.money(d.puts[at])} puts${L?.since ? ` · double since ${C.ldClock(L.since)}` : ''}`, L ? (L.who === 'puts' ? 'dn' : 'up') : '')
      + tile('MOST PUTS AT', tp ? C.strike(tp.K) : '–', tp ? `${C.money(tp.size)}, ${far(tp)}${grow('P')}` : '') + tile('MOST CALLS AT', tc ? C.strike(tc.K) : '–', tc ? `${C.money(tc.size)}, ${far(tc)}${grow('C')}` : '')
      + tile('BOUGHT LESS SOLD', `${C.count(f.calls)} calls`, `${C.count(f.puts)} puts${f.known == null ? '' : ` · side known for ${Math.round(f.known * 100)}% of contracts`}`);
    over.innerHTML = `${mainSvg()}<div class="tp-lab">Calls against puts, by size</div>${balanceSvg()}<div class="tp-lab">Contracts bought less contracts sold, so far that day</div>${flowSvg()}`;
    const c = C.nyMin(now()), open = day === today() && c >= C.OPEN && c < C.CLOSE + 10, age = Math.round((now() - d.t.at(-1)) / 60e3), gaps = C.holes(d);
    const warn = [open && age > 25 ? `The last minute recorded is ${age} minutes old, so this is not the current picture.` : '', C.nyMin(d.t[0]) - C.OPEN > 5 ? `Recording started at ${both(d.t[0])}.` : '',
      gaps.length ? `Not recorded: ${gaps.map(g => `${C.ldClock(g.a)} to ${C.ldClock(g.b)}`).join(', ')}.` : ''].filter(Boolean);
    const how = foot.querySelector('details')?.open ? ' open' : '';
    foot.innerHTML = `${warn.map(w => `<p class="tp-warn">${esc(w)}</p>`).join('')}<p class="muted">Green is calls, red is puts; the brightest strike is the biggest one at that minute. "Growing" marks a strike beyond the biggest one that has grown faster than it over the last 30 minutes. ${open ? 'This runs about 10 minutes behind the market. ' : ''}<b>It shows where trading built, not where price goes next:</b> over 124 days ${cfg.mkt === 'ES' ? '' : 'of the S&amp;P 500 (the Nasdaq is untested) '}a growing strike was reached 42% of the time, against 41% for any price as far away.</p>
<details class="tp-how"${how}><summary>How to read it, and its limits</summary><p class="muted">Options on the ${esc(mk().name)} future that expire the same day, the ${mk().strikes} strikes nearest the price${cfg.mkt === 'NQ' ? ' on the 25-point grid' : ''}; one contract is one option, and each trade can be for many; prices are the future's, not the cash index's. Size is the dollar hedging a 1% move would force if every contract counted were an open position, so it is the most it could be. It grows when people trade a strike and also when price simply comes near it. Bought and sold are estimates, from whether the last trade was at the asking or the bidding price. A strike is only recorded while it is near the price, so the totals step when the recorded strikes move with it. Buying puts and buying calls lean opposite ways, so more buying is not more optimism.</p></details>`;
  }

  host.addEventListener('click', e => {
    const b = e.target.closest?.('button'); if (!b) return;
    const grp = b.parentElement?.dataset.tp;
    if (b.dataset.tpDay) { if (!busy) { day = b.dataset.tpDay; load(day); } }
    else if ('tpPlay' in b.dataset) { if (play) { stop(); paint(); } else start(); }
    else if ('tpEnd' in b.dataset) { stop(); follow = true; at = d.n - 1; paint(); }
    else if ('tpRetry' in b.dataset) load(day);
    else if (grp && !(grp === 'mkt' && busy)) { cfg[grp] = b.dataset.v; save(); if (grp === 'mkt') { raw.clear(); day = null; follow = true; load(null); } else if (grp === 'basis') rebuild(); else paint(); }
  });
  host.addEventListener('input', e => { if (e.target.type !== 'range' || !d) return; if (play) stop(); at = +e.target.value; follow = at === d.n - 1; paint(); });
  const recolour = () => { heat = false; if (on && d) paint(); };
  win.addEventListener?.('themechange', recolour);
  const ro = win.ResizeObserver ? new win.ResizeObserver(() => { const w = Math.floor(stage.clientWidth); if (w > 0 && Math.abs(w - width) > 2) { width = w; heat = false; if (d) paint(); } }) : null;
  ro?.observe(stage);
  const seen = () => on && !doc.hidden && host.offsetParent !== null;   // another tab of the terminal, or another window: nothing is fetched
  const timer = win.setInterval(() => { const c = C.nyMin(now()); if (seen() && follow && !play && day === today() && c >= C.OPEN && c < C.CLOSE + 30) load(day, { quiet: true }); else if (seen() && searched && !busy && c < C.OPEN) mornings(); }, EVERY);
  return {
    /** Called whenever the section opens or closes: nothing is fetched until it is first seen. */
    show(v) {
      const was = on; on = !!v;
      if (!on) { stop(); return; }
      if (busy) return;
      if (!searched || (follow && !play && day !== today() && !was)) load(null); else if (!was && follow) load(day, { quiet: true });
    },
    destroy() { dead = true; stop(); win.clearInterval(timer); ro?.disconnect(); win.removeEventListener?.('themechange', recolour); host.innerHTML = ''; },
  };
}
