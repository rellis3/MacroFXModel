// js/terminal/riverView.js: the Desk Terminal's RIVER tab (preview, surface tab.river): the Multiverse cloud for one market, live, drawn by the shared renderer (riverDraw.js),
// the same picture as multiverse.html and Helix's RIVER view. Data: /api/multiverse/cloud (js/multiverseRoutes.js). Redraws every minute while the tab is open; idle when it is not.
// DESCRIPTION ONLY: the river is symmetric by design; it shows how far a market can still travel today, never which way.
import { drawRiver, riverPlain, riverWords, chosenWords, levelWords, drawBook, bookWords, drawScorecard, scorecardWords, fmtPrice } from './riverDraw.js';
import { pickBranch, explainBranch, branchWords } from './riverTree.js';
import { ownerLink } from './links.js';

import { NAME } from './commandCore.js';

const FALLBACK = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'GOLD', 'NQ', 'SPX500', 'DE30'];
// ONE NAME PER MARKET (2026-12-29). The server holds two libraries of past sessions for some markets, under two raw symbols: the forecaster's own bars (GOLD, NQ,
// DE30, SPX500: from 2016) and the server's own OANDA build (XAUUSD, NAS100, DE40, US500: from 2021, kept up to date). The list printed both symbols as if they
// were two markets. Each market is now listed once under the terminal's name; where two libraries exist a second box picks between them and says what each is.
// Nothing is removed, and the default is the library the tab opened on before (the terminal's own key).
export const LIB_OF = { DE40: 'DE30', NAS100: 'NQ', XAUUSD: 'GOLD', US500: 'SPX500', XAGUSD: 'SILVER', XPTUSD: 'PLATINUM' };
const nameOf = k => NAME[k] ?? (/^[A-Z]{6}$/.test(k) ? `${k.slice(0, 3)}/${k.slice(3)}` : k);
/** keys = the library symbols the server holds; libs = /api/multiverse/status .libraries. -> [{ key (terminal key), name, libs: [{ sym, text }] }] sorted by name, the terminal's own library first. */
export function riverMarkets(keys, libs = {}) {
  const by = {};
  for (const k of keys) (by[LIB_OF[k] ?? k] ??= []).push(k);
  const span = s => { const l = libs?.[s]; return l?.first && l?.last ? `${String(l.first).slice(0, 4)} to ${String(l.last).slice(0, 10)}, ${Number(l.n ?? 0).toLocaleString('en-GB')} sessions${/oanda/i.test(l.source ?? '') ? ', the server\'s OANDA bars' : ', the forecaster\'s own bars'}` : s; };
  return Object.entries(by).map(([key, syms]) => ({ key, name: nameOf(key), libs: syms.sort((a, b) => (a === key ? -1 : b === key ? 1 : a.localeCompare(b))).map(sym => ({ sym, text: span(sym) })) })).sort((a, b) => a.name.localeCompare(b.name));
}
const CSS = `.rv-bar label{font:600 11px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--tx2)}
.rv-bar select,.rv-bar input[type=text]{background:var(--bg2);color:var(--tx);border:1px solid var(--line2);border-radius:8px;padding:6px 10px;font:600 12px var(--mono);max-width:100%}
.rv-bar select:focus,.rv-bar input[type=text]:focus{outline:none;border-color:var(--blue)}
.rv-bar input[type=text]::placeholder{color:var(--tx3)}
.rv-bar .btn[aria-pressed="true"]{border-color:var(--pur);background:rgba(var(--purrgb),.22);color:var(--tx);box-shadow:0 0 0 1px var(--pur)}
.rv-bar .btn[aria-pressed="false"]{opacity:.75}
.rv-bar select:disabled,.rv-bar input:disabled{opacity:.4;cursor:not-allowed}
#rv-legs{font-size:12px;margin:4px 0 8px}#rv-legs summary{cursor:pointer}
#rv-legs div{display:grid;grid-template-columns:minmax(120px,1.2fr) repeat(6,minmax(86px,1fr));gap:4px 12px;padding:3px 0;border-top:1px solid var(--line2);font-family:var(--mono)}`;
/** The day a book finishes `need` scored sessions at one a weekday, from the last scored day. */
export function doneBy(last, left) {
  const t = Date.parse(`${last}T12:00:00Z`); if (!Number.isFinite(t) || !(left > 0)) return null;
  const d = new Date(t); for (let n = left; n > 0;) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6) n--; }
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function mountRiver({ doc = document, win = window, fetchJson = null } = {}) {
  const sec = doc.getElementById('river');
  if (!sec || sec.dataset.mounted) return null;
  sec.dataset.mounted = '1';
  const getJson = fetchJson ?? (async url => { try { const r = await win.fetch(url, { credentials: 'same-origin' }); return await r.json(); } catch { return { ok: false, error: 'The server did not answer.' }; } });
  const tc = n => win.themeColor?.(n) ?? win.getComputedStyle(doc.documentElement).getPropertyValue(`--${n}`).trim();
  sec.innerHTML = `<style>${CSS}</style><div class="rv-bar" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 10px">
<label for="rv-inst">Market</label><select id="rv-inst"></select><label for="rv-lib" id="rv-libl" hidden>Past sessions from</label><select id="rv-lib" hidden title="This market has two libraries of past sessions. The first is the one this tab has always opened on."></select>
<label for="rv-lv">Levels</label><input id="rv-lv" type="text" size="20" spellcheck="false" placeholder="e.g. 1.0850, 1.0900">
<button type="button" class="btn" data-rv="live" aria-pressed="true">Live</button><button type="button" class="btn" data-rv="28" aria-pressed="false">From 07:00</button><button type="button" class="btn" data-rv="book" aria-pressed="false" title="The trades the swing book opened on earlier days and still holds, on the same past sessions: the rest of today in R and each stop's odds. Not today's calls">Open trades</button><button type="button" class="btn" data-rv="score" aria-pressed="false" title="Is the multiverse honest? The five checks written down before any result, and the live record">Scorecard</button><button type="button" class="btn" data-rv="tree" aria-pressed="false" title="Draw the futures as a branching timeline: one trunk at now, forking where the futures stop agreeing. Trunk thickness = how many futures travel that way">Tree</button>
${ownerLink('multiverse.html', 'Full page', { cls: 'btn', target: '_blank', hide: true })}<span class="muted" id="rv-st" role="status" aria-live="polite"></span></div>
<p id="rv-say" class="lnk-say" style="font-size:16px;line-height:1.5;max-width:110ch;margin:4px 0 12px;color:var(--tx)" hidden></p>
<div style="position:relative;width:100%;height:min(58vh,560px)"><canvas id="rv-cv" style="width:100%;height:100%;display:block" aria-label="Probability river"></canvas></div>
<p class="muted" id="rv-why" style="max-width:120ch;display:none"></p>
<p id="rv-lvsay" style="max-width:110ch;color:var(--tx2)" hidden></p>
<details id="rv-more" class="tdy-n"><summary>The details: how this is worked out</summary><p class="muted" id="rv-words" style="max-width:120ch"></p>
<p class="muted" style="font-size:12px">The Multiverse cloud: past London sessions like today, weighted by volatility, calendar, weekday and the range used so far, laid from now to 22:00. Symmetric by design. The bands say where price stands at each time; the high and low lines on the Pair page say how far the day reaches at its furthest, so those sit wider. The Scorecard has two separate things: the checks run on past days, each with its result, and the live record, which is still being scored and has no verdict yet.</p></details>
<details id="rv-legs" hidden></details>`;
  const $ = s => sec.querySelector(s);
  // the tab's sentence and the typed levels' line; the scorecard and open-trades views say theirs in the same place
  const say = (t, lv = '') => { for (const [id, x] of [['#rv-say', t], ['#rv-lvsay', lv]]) { const e = $(id); e.textContent = x ?? ''; e.hidden = !x; } };
  let open = false, timer = null, mode = 'live', data = null, full = null, tree = false, pick = -1, markets = [], followed = null;
  // the library symbol the server is asked for: the second box's when this market has two, otherwise the market's own
  const libSym = () => { const m = markets.find(x => x.key === $('#rv-inst').value); return m ? (m.libs.length > 1 && $('#rv-lib').value ? $('#rv-lib').value : m.libs[0].sym) : $('#rv-inst').value; };
  const fillLib = () => { const m = markets.find(x => x.key === $('#rv-inst').value), two = (m?.libs.length ?? 0) > 1; $('#rv-lib').hidden = $('#rv-libl').hidden = !two; $('#rv-lib').innerHTML = two ? m.libs.map(l => `<option value="${esc(l.sym)}">${esc(l.text)}</option>`).join('') : ''; };

  const paint = () => {
    const cv = $('#rv-cv'), r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(2, win.devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    if (mode === 'score') { drawScorecard(ctx, { x: 0, y: 0, w: r.width, h: r.height }, data, { C: Object.fromEntries(Object.entries({ tx: tc('tx'), tx2: tc('tx3') || tc('tx2'), acc: tc('blue2') || tc('blue'), gold: tc('gold'), up: tc('up'), dn: tc('dn') }).filter(([, v]) => v)), font: r.width < 700 ? 10 : 11, compact: r.width < 700 }); return; }
    if (mode === 'book') { drawBook(ctx, { x: 0, y: 0, w: r.width, h: r.height }, data, { C: Object.fromEntries(Object.entries({ tx: tc('tx'), tx2: tc('tx3') || tc('tx2'), acc: tc('blue2') || tc('blue'), gold: tc('gold') }).filter(([, v]) => v)), font: r.width < 700 ? 10 : 11, compact: r.width < 700 }); return; }
    drawRiver(ctx, { x: 0, y: 0, w: r.width, h: r.height }, data, { C: Object.fromEntries(Object.entries({ tx: tc('tx'), tx2: tc('tx3') || tc('tx2'), acc: tc('blue2') || tc('blue'), gold: tc('gold'), up: tc('up'), dn: tc('dn') }).filter(([, v]) => v)),
      font: r.width < 700 ? 10 : 11, compact: r.width < 700, tree, pick, replay: full?.ok ? { d: full, p: 1 } : null });
    cv.style.cursor = tree && data?.paths?.length ? 'pointer' : 'default';
  };
  // WHY THIS ONE: a click on a bough is answered with the kernel's own numbers for the past sessions on it (riverTree.js).
  // The cloud carries each drawn path's six features and the kernel itself, so nothing here re-weights anything.
  const why = $('#rv-why');
  const sayWhy = () => {
    const t = data?._tree, b = pick >= 0 ? t?.branches?.[pick] : null;
    if (!b || !data?.todayK || !data?.kernel) { why.style.display = 'none'; why.textContent = ''; return; }
    const x = explainBranch(t, b, data.paths, data.todayK, data.kernel, data.chosen?.date ?? null, data.price);
    const hhmm = sl => { const m = (data.k + sl) * 15; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    why.textContent = x ? `WHY THIS ONE — ${branchWords(x, hhmm, v => fmtPrice(v, data.price))} (click it again, or anywhere else, to clear)` : '';
    why.style.display = x ? '' : 'none';
  };
  async function load() {
    if (!open) return;
    const inst = libSym(), lv = $('#rv-lv').value.split(/[,\s]+/).filter(Boolean).map(Number).filter(x => Number.isFinite(x) && x > 0).join(',');
    $('#rv-st').textContent = 'Reading…';
    // the open trades and the scorecard are the same for every market: the pickers go grey there and say so
    const whole = mode === 'score' || mode === 'book'; $('#rv-legs').hidden = true;
    for (const s of ['#rv-inst', '#rv-lib', '#rv-lv']) { $(s).disabled = whole; }
    $('#rv-inst').title = whole ? 'Not used in this view: it covers every market at once' : '';
    if (mode === 'score') {
      data = await getJson('/api/multiverse/scorecard'); full = null; $('#rv-st').textContent = '';
      const F = (data?.forward?.days ?? []).filter(d => Number.isFinite(d.skillRange)), left = (data?.need ?? 60) - F.length, by = F.length ? doneBy(F.at(-1).date, left) : null, wf = data?.walkforward;
      $('#rv-words').textContent = data?.ok ? `The same for every market. ${scorecardWords(data)}${wf?.start && wf?.end ? ` The history checks use sessions from ${wf.start} to ${wf.end}.` : ''}${F.length ? ` The live record's last scored day is ${F.at(-1).date}${by ? `; at one session a weekday it is complete around ${by}` : ''}.` : ''}` : (data?.error ?? ''); say(null, $('#rv-words').textContent); $('#rv-words').textContent = ''; paint(); return;
    }
    if (mode === 'book') {
      data = await getJson('/api/multiverse/book'); full = null; $('#rv-st').textContent = '';
      // one name per market: the server's library symbols (NAS100, DE40, XAUUSD) are written as the Pair and Chart pages write them
      if (data?.ok) data.legs = (data.legs ?? []).map(l => ({ ...l, inst: LIB_OF[l.inst] ?? l.inst }));
      $('#rv-words').textContent = data?.ok ? `The same for every market. ${bookWords(data)} "Effective" is the number of sessions the weighting leaves; each past session is used twice, once mirrored, so it can be higher than the count of sessions.` : (data?.error ?? '');
      if (data?.ok && data.legs.length) { const f = v => fmtPrice(v, v), R = v => (Number.isFinite(v) ? `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}R` : '–'); $('#rv-legs').hidden = false; $('#rv-legs').innerHTML = `<summary>All ${data.legs.length} trades: entry, stop, price now, size and result so far</summary><div class="muted"><span>trade</span><span>entry</span><span>stop</span><span>now</span><span title="The share of a full position the book holds in this trade">size</span><span title="The result so far as if the trade were held at full size">so far, at full size</span><span title="The same result times the size: what it adds to the book. The picture and the figures above use this one">in the book</span></div>${data.legs.map(l => `<div><span>${l.side > 0 ? 'long' : 'short'} ${esc(l.inst)}</span><span>${f(l.entry)}</span><span>${f(l.stop)}</span><span>${f(l.price)}</span><span>×${Number.isFinite(l.size) ? l.size : 1}</span><span>${R(l.openR / (l.size || 1))}</span><span>${R(l.openR)}</span></div>`).join('')}`; }
      say(null, $('#rv-words').textContent); $('#rv-words').textContent = ''; paint(); return;
    }
    pick = -1; $('#rv-why').style.display = 'none';
    data = await getJson(`/api/multiverse/cloud?inst=${encodeURIComponent(inst)}&levels=${lv}&paths=160${mode === 'live' ? '' : `&at=${mode}`}`);
    full = mode === 'live' ? null : await getJson(`/api/multiverse/cloud?inst=${encodeURIComponent(inst)}&paths=0`);
    // before 07:00 the server can only give the river as it is now: it is shown as the live one and the words say so (2026-12-30: it read "as the river stood at 07:00" at 02:15)
    const early = mode === '28' && data?.ok && data.k < 28 && !data.lastSession; if (early) full = null;
    const age = data?.ok && data.library?.last ? Math.floor((Date.now() - Date.parse(`${data.library.last}T12:00:00Z`)) / 864e5) : 0;
    $('#rv-st').textContent = data?.ok ? (data.library?.dev ? 'DEV LIBRARY: not for use' : age > 7 ? `Past sessions run to ${data.library.last} (${age} days ago); today's price is live.` : '') : '';
    if (data?.ok && data.close?.length === 5) $('#rv-lv').placeholder = `e.g. ${fmtPrice(data.close[0], data.price)}, ${fmtPrice(data.close[4], data.price)}`;
    $('#rv-words').textContent = data?.ok ? [early ? '07:00 has not come yet today, so this is the river as it is now.' : '', riverWords(data, mode === 'live' || early ? null : '07:00'), chosenWords(data)].filter(Boolean).join(' ') : (data?.error ?? '');
    say(data?.ok ? riverPlain(data, Date.now(), { at: mode === 'live' || early ? null : '07:00' }) : data?.error, data?.ok ? levelWords(data) : '');
    paint();
  }
  async function enter() {
    open = true;
    if (!$('#rv-inst').options.length) {
      const st = await getJson('/api/multiverse/status'), list = Object.keys(st?.libraries ?? {}).sort();
      const pick0 = win.deskPairMarket?.() ?? win.deskSelection?.get?.()?.inst, pick = LIB_OF[pick0] ?? pick0;
      markets = riverMarkets(list.length ? list : FALLBACK, st?.libraries ?? {});
      const keys = markets.map(m => m.key);
      $('#rv-inst').innerHTML = markets.map(m => `<option value="${esc(m.key)}">${esc(m.name)}</option>`).join('');
      $('#rv-inst').value = keys.includes(pick) ? pick : keys.includes('EURUSD') ? 'EURUSD' : keys[0];
      fillLib(); followed = pick0 ?? null;
    } else {
      // Pair moved to another market since this tab was last open: open on it, as the Chart does. A market picked here stays until then.
      const p0 = win.deskPairMarket?.() ?? null, p = LIB_OF[p0] ?? p0;
      if (p0 && p0 !== followed) { followed = p0; if (markets.some(m => m.key === p)) { $('#rv-inst').value = p; $('#rv-lv').value = ''; fillLib(); } }
    }
    await load();
    clearInterval(timer); timer = win.setInterval(load, 60_000);
  }
  function leave() { open = false; clearInterval(timer); timer = null; }
  for (const b of doc.querySelectorAll('#tabs [data-t]')) b.addEventListener('click', e => { if ((e.currentTarget ?? e.target).dataset.t === 'river') win.setTimeout(enter, 0); else leave(); });
  $('#rv-inst').addEventListener('change', () => { fillLib(); load(); }); $('#rv-lib').addEventListener('change', load); $('#rv-lv').addEventListener('change', load);
  for (const b of sec.querySelectorAll('[data-rv]')) b.addEventListener('click', () => {
    if (b.dataset.rv === 'tree') {
      // a view toggle, not a mode; the open trades and the scorecard have no tree, so there it goes to Live with the tree on
      const away = mode === 'book' || mode === 'score';
      tree = away ? true : !tree; pick = -1; sayWhy(); b.setAttribute('aria-pressed', String(tree));
      if (!away) { paint(); return; }
      sec.querySelector('[data-rv="live"]').click(); return;
    }
    mode = b.dataset.rv;
    for (const x of sec.querySelectorAll('[data-rv]')) if (x.dataset.rv !== 'tree') x.setAttribute('aria-pressed', String(x === b));
    load();
  });
  $('#rv-cv').addEventListener('click', e => {
    if (!tree || !data?._tree || !data?._map) return;
    const r = e.currentTarget.getBoundingClientRect();
    const b = pickBranch(data._tree, data._map, e.clientX - r.left, e.clientY - r.top, 16);
    const i = b ? data._tree.branches.indexOf(b) : -1;
    pick = i === pick ? -1 : i; sayWhy(); paint();
  });
  win.addEventListener('resize', () => { if (open) paint(); });
  win.deskRiver = { show: inst => { if (inst) { $('#rv-inst').value = LIB_OF[inst] ?? inst; fillLib(); if (LIB_OF[inst]) $('#rv-lib').value = inst; } return load(); } };
  if (!sec.hidden) enter();
  return true;
}
