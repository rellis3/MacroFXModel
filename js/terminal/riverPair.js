// js/terminal/riverPair.js: THE DAY'S PATH ON THE PAIR PAGE (panel review, 2 Jan 2027, item 5 of the six). The River tab's own picture and words (riverDraw.js, /api/multiverse/cloud) for the market
// the page is on, under its range figures: how far days like this one went, and where this one is. While markets are shut it opens on how the last day ended. How far, never which way.
// The example day, the levels box and the scorecard stay on the River tab.
import { drawRiver, riverPlain, closePercentile } from './riverDraw.js';
import { LIB_OF } from './riverView.js';
const fin = v => typeof v === 'number' && Number.isFinite(v);
/** "higher than 9 in 100 days like it": the finish as a place among days like it, for a finished session only. */
export function placeSay(d) {
  const end = d?.ok && d.lastSession && d.done > d.k ? d.past?.C?.filter(fin).at(-1) : null, p = fin(end) ? closePercentile(d.close, end) : null; if (p == null) return '';
  const n = Math.max(1, Math.min(99, Math.round(p))); return `It finished higher than ${n} in 100 days like it${n <= 5 || n >= 95 ? ', so it was one of the unusual ones' : ''}.`;
}
export const wordsOf = (d, now = Date.now()) => [riverPlain(d, now), placeSay(d)].filter(Boolean).join(' ');
/** Draws into host for one market, redraws every minute while on screen. Returns { destroy }. A market with no past sessions held says so in one line. */
export function mountPairRiver(host, { inst, getJson, win = window, every = 60_000 } = {}) {
  const doc = host.ownerDocument; let dead = false, data = null, timer = null;
  host.innerHTML = '<p class="rvp-s" role="status">Reading the day\u2019s path\u2026</p><div class="rvp-c" hidden><canvas aria-label="The day\u2019s path inside the range of days like it"></canvas></div><p class="muted rvp-k" hidden>White line: the day itself. Shaded: where nine in ten past days like it were at each time; darker, half of them. London time.</p>';
  const say = host.querySelector('.rvp-s'), box = host.querySelector('.rvp-c'), cv = host.querySelector('canvas'), tc = n => win.themeColor?.(n) || win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim();
  const paint = () => {
    if (dead || !data?.ok || box.hidden) return; const r = cv.getBoundingClientRect(); if (!r.width) return; const dpr = Math.min(2, win.devicePixelRatio || 1), phone = r.width < 620;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
    drawRiver(g, { x: 0, y: 0, w: r.width, h: r.height }, data, { C: Object.fromEntries(Object.entries({ tx: tc('tx'), tx2: tc('tx2'), acc: tc('blue2') || tc('blue'), gold: tc('gold'), up: tc('up'), dn: tc('dn') }).filter(([, v]) => v)), font: 11, compact: true, gutter: 86, title: false, place: false, chosen: false, replay: null });
  };
  async function load() {
    if (dead || doc.hidden || (data && !host.offsetParent)) return; const d = await getJson(`/api/multiverse/cloud?inst=${encodeURIComponent(LIB_OF[inst] ?? inst)}&levels=&paths=60`); if (dead) return;
    if (!d?.ok) { if (!data) say.textContent = /no Multiverse library/i.test(d?.error ?? '') ? 'We hold no past sessions for this market, so its day cannot be set against days like it.' : 'The day\u2019s path did not load. It tries again every minute.'; return; }
    data = d; say.textContent = wordsOf(d); box.hidden = false; host.querySelector('.rvp-k').hidden = false; paint();
  }
  const onSize = () => paint(); win.addEventListener('resize', onSize); load(); timer = win.setInterval(load, every);
  return { load, destroy() { dead = true; win.clearInterval(timer); win.removeEventListener('resize', onSize); } };
}
export const CSS = `.rvp-s{margin:0 0 8px;font-size:14.5px;line-height:1.5}.rvp-c{position:relative;height:280px}.rvp-c canvas{width:100%;height:100%;display:block}.rvp-k{font-size:12px;margin:4px 0 0}@media (max-width:700px){.rvp-c{height:230px}}`;
if (typeof document !== 'undefined' && !document.getElementById('rvp-css')) { const s = document.createElement('style'); s.id = 'rvp-css'; s.textContent = CSS; document.head.append(s); }
