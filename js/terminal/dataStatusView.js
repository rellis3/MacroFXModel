/**
 * The Desk Terminal's Data status tab (owner only; site review 2026-12-27, "there is no stopped-feeds page"): one place that says which data has
 * stopped, which is late, and whose fault it is. It adds no check of its own. It reads the three the site already runs and sorts their rows by WHO has
 * to act:
 *   /api/macro-engines-board   a release that stopped printing in the calendar store (the cell says "feed stopped")
 *   /api/core/quality          the core's own checks: a publisher with nothing newer, a series with no source, a failing laptop job, a failing dataset
 *   /api/data-health           every feed against its own cadence: stale, lagging, hand-written, retired, not timed
 * The buckets, in the order to read them:
 *   ended      the series ended at its source: it needs a replacement, not a retry
 *   publisher  the publisher has printed nothing newer: nothing to fix here, the panels that read it carry an old date
 *   ours       our own pull or job is behind or failing: this is the list to act on
 *   late       a few sessions behind, usually a holiday
 *   other      the core's remaining warnings (a thin market, an odd value): a read to be careful with, not a stopped feed
 *   byhand, retired, untimed   folded: written by hand, switched off on purpose, or reporting no time
 *
 * Pure HTML-string builders (no fetch, no clock) plus one mount(). Tested in js/terminal/dataStatusView.test.mjs. Context, never a signal.
 */
import { plainAge } from '../marketCalendars.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = v => { if (v == null || v === '') return ''; if (Number.isFinite(v)) return new Date(v).toISOString().slice(0, 10); const s = String(v); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''; };
const FAMILY_WORDS = { labour: 'labour', cpi: 'inflation', ppi: 'producer prices', gdp: 'growth', pmi: 'PMI', retail: 'retail sales', trade: 'trade', confidence: 'confidence' };

export const BUCKETS = [
  { id: 'ended', label: 'Ended at the source', cls: 'dn', open: true, note: 'The series stopped printing. A retry will not bring it back: it needs a replacement series.' },
  { id: 'ours', label: 'Ours to fix', cls: 'dn', open: true, note: 'Our own pull or laptop job is behind or failing. This is the list to act on.' },
  { id: 'publisher', label: 'Waiting on the publisher', cls: 'gold', open: true, note: 'The publisher has printed nothing newer. Nothing to fix here; panels that read these carry the old date.' },
  { id: 'late', label: 'Late, usually a holiday', cls: 'gold', open: true, note: 'A few sessions behind its usual cadence. It normally catches up on its own.' },
  { id: 'other', label: 'Other warnings from the core', cls: '', open: false, note: 'Not a stopped feed: a thin market, an odd value, or a read that inherits a warning from one above.' },
  { id: 'byhand', label: 'Written by hand', cls: '', open: false, note: 'Updated only when someone presses its button or exports a file. Old by design.' },
  { id: 'retired', label: 'Retired on purpose', cls: '', open: false, note: 'Switched off by decision. Listed so that nothing looks lost.' },
  { id: 'untimed', label: 'Reports no time', cls: '', open: false, note: 'The store does not say when it was last written, so it cannot be graded.' },
];

/** The Bank of England's priced path comes from the same yield-curve archive as its gilt curve: when one is silent, so is the other. */
export const SAME_PUBLISHER = { 'cb-pricing: GBP': 'yield-2y: GBP' };

/** Which bucket a core quality issue belongs to. `ds` is the dataset or engine key. Returns null for a row another check already lists. */
export function bucketOfIssue(ds, issue) {
  const why = String(issue?.why ?? ''), id = String(issue?.id ?? '');
  if (ds === 'laptop-jobs') return 'ours';
  if (/has published nothing newer/i.test(why)) return id === 'fresh' || ds !== 'rates-read' ? 'publisher' : null;   // rates-read repeats yield-2y's row
  if (/common-date/.test(id)) return null;                                                                          // the same fact as the row above it
  if (/^no .*(series|source)|no market pricing source/i.test(why)) return 'ended';
  if (/bars end \d{4}-\d{2}-\d{2}|has no bar/i.test(why)) return 'ended';                                        // the price feed itself stopped (OANDA's bond CFDs, 4 Dec 2026): a rebuild cannot bring it back
  if (id === 'inherited') return null;                                                                              // points at a row already listed
  if (/check the job|cached-after-failure|returned an error|input failed|older copy/i.test(why) || id === 'built' || id === 'errors') return 'ours';
  if (/lagging|slow publisher|months behind|sessions behind/i.test(why)) return 'late';
  return 'other';
}

/**
 * PURE. health = /api/data-health, quality = /api/core/quality, board = /api/macro-engines-board. Returns { buckets: { id: rows[] }, counts, fresh, total, checkedAt }.
 * A row is { name, last, why, source }. A feed that did not answer is named in `missing` and its rows are simply absent.
 */
export function dataStatus({ health = null, quality = null, board = null } = {}) {
  const b = Object.fromEntries(BUCKETS.map(x => [x.id, []])), missing = [];
  const add = (id, row) => { if (id && b[id]) b[id].push(row); };

  if (board?.ok && board.cells) {
    for (const [ccy, fams] of Object.entries(board.cells)) for (const [fam, c] of Object.entries(fams ?? {})) {
      const word = FAMILY_WORDS[fam] ?? fam;
      if (c?.stopped) add('ended', { name: `${ccy} ${word}: ${c.event ?? 'release'}`, last: day(c.ms), source: 'release calendar',
        why: `No print in the calendar store since ${day(c.ms) || 'an unknown date'}.${c.engine?.score != null ? ` The ${word} score still reads ${c.engine.score} from an engine level dated ${day(c.engine.asOf) || '?'}.` : ' Nothing stands in for it.'}` });
      else if (c?.engine?.discontinued) add('ended', { name: `${ccy} ${word}`, last: day(c.engine.discontinued.since), source: 'macro engine', why: `Series ended${c.engine.discontinued.reason ? `: ${c.engine.discontinued.reason}` : ''}.` });
      else if (c?.stale) add('late', { name: `${ccy} ${word}: ${c.event ?? 'release'}`, last: day(c.ms), source: 'release calendar', why: `${c.ageDays} days since the last print, longer than a ${c.cadence ?? 'monthly'} release usually takes.` });
    }
  } else missing.push('the macro releases board');

  if (quality?.ok) {
    // one item (a dataset's key) is listed once, in its most serious bucket: the 2y yield whose publisher is silent is not also "late" and "ours"
    const RANK = ['ended', 'publisher', 'ours', 'late', 'other'];
    for (const g of ['datasets', 'engines']) for (const [k, v] of Object.entries(quality[g] ?? {})) {
      const top = {};
      for (const i of v?.issues ?? []) { const bk = bucketOfIssue(k, i), key = i.key ?? k; if (bk && (top[key] == null || RANK.indexOf(bk) < RANK.indexOf(top[key]))) top[key] = bk; }
      for (const i of v?.issues ?? []) {
      const label = i.key && i.key !== k ? `${k}: ${i.key}` : k, bk = bucketOfIssue(k, i);
      if (bk !== top[i.key ?? k]) continue;
      add(bk, { name: label, last: (/\((\d{4}-\d{2}-\d{2})\)|dated (\d{4}-\d{2}-\d{2})/.exec(i.why ?? '') ?? []).slice(1).find(Boolean) ?? '', why: i.why ?? '', source: g === 'engines' ? 'core engine check' : 'core dataset check', level: i.status });
    } }
  } else missing.push('the core quality check');

  let fresh = 0, total = 0;
  if (health?.rows) {
    total = health.rows.length;
    const where = { stale: 'ours', lagging: 'late', snapshot: 'byhand', retired: 'retired', unknown: 'untimed' };
    for (const r of health.rows) {
      if (r.state === 'fresh' || r.state === 'ok') { fresh++; continue; }
      const id = r.kind === 'retired' ? 'retired' : r.kind === 'manual' && r.state === 'unknown' ? 'byhand' : where[r.state] ?? 'other';
      add(id, { name: r.label ?? r.id, last: day(r.last), why: r.why ?? '', source: 'feed timing' });
    }
  } else missing.push('the feed timing check');

  // a reading taken from the same publisher file as one already known to be silent waits on that publisher too: it is not ours to fix
  for (const [mine, theirs] of Object.entries(SAME_PUBLISHER)) {
    const i = b.ours.findIndex(r => r.name === mine), p = b.publisher.find(r => r.name === theirs);
    if (i >= 0 && p) b.publisher.push({ ...b.ours.splice(i, 1)[0], last: p.last, why: `Read from the same publisher files as ${theirs}, which has published nothing since ${p.last || 'its last print'}.` });
  }
  for (const id of Object.keys(b)) b[id].sort((x, y) => (x.last || '9999').localeCompare(y.last || '9999') || x.name.localeCompare(y.name));
  return { buckets: b, counts: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.length])), fresh, total, missing, checkedAt: quality?.checkedAt ?? null };
}

// a row's age is said in the site's one unit, trading days since the print (js/marketCalendars.js plainAge): the feeds' own phrases counted three ways
const londonToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const rowHtml = r => `<div class="ds-row"><div class="ds-name">${esc(r.name)}</div><div class="ds-last">${r.last ? esc(r.last) : '<span class="muted">no date</span>'}</div><div class="ds-why" title="${esc(r.why)}">${esc(plainAge(r.why, r.last, londonToday()))}<span class="ds-src"> · ${esc(r.source)}</span></div></div>`;

/** The whole tab as HTML. `s` is dataStatus()'s result. */
export function dataStatusHtml(s) {
  const tile = (x, n) => `<a class="ds-tile ${x.cls}" href="#ds-${x.id}"><b>${n}</b><span>${esc(x.label)}</span></a>`;
  const lead = BUCKETS.filter(x => x.open);
  const head = `<div class="card glow"><div class="lbl">Data status</div>
<p class="ds-lede">What has stopped, what is late, and who has to act. It reads the checks the site already runs and adds none of its own.</p>
<div class="ds-tiles">${lead.map(x => tile(x, s.counts[x.id])).join('')}<div class="ds-tile up"><b>${s.fresh}</b><span>of ${s.total} timed feeds on time</span></div></div>
${s.missing.length ? `<p class="muted">Did not answer, so not shown below: ${esc(s.missing.join(', '))}.</p>` : ''}
${s.checkedAt ? `<p class="muted" style="font-size:11.5px">Core checked ${esc(String(s.checkedAt).slice(0, 16).replace('T', ' '))} UTC.</p>` : ''}</div>`;
  const sec = x => {
    const rows = s.buckets[x.id];
    const body = rows.length ? rows.map(rowHtml).join('') : '<p class="muted">Nothing here.</p>';
    return `<details class="card ds-sec" id="ds-${x.id}"${x.open && rows.length ? ' open' : ''}><summary><span class="chip ${x.cls}">${rows.length}</span> <b>${esc(x.label)}</b><span class="ds-note">${esc(x.note)}</span></summary>${body}</details>`;
  };
  return `<style>${CSS}</style>${head}${BUCKETS.map(sec).join('')}`;
}

const CSS = `.ds-lede{margin:6px 0 12px;color:var(--tx2);max-width:70ch}
.ds-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:8px}
.ds-tile{display:flex;flex-direction:column;gap:2px;padding:12px 14px;border:1px solid var(--line2);border-radius:12px;background:var(--bg2);text-decoration:none;color:var(--tx2)}
.ds-tile b{font:700 26px var(--mono);color:var(--tx)}.ds-tile span{font-size:12px}
.ds-tile.dn b{color:var(--dn)}.ds-tile.gold b{color:var(--gold)}.ds-tile.up b{color:var(--up)}
.ds-sec{margin-top:12px}.ds-sec summary{cursor:pointer;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.ds-note{color:var(--tx2);font:400 12.5px var(--sans);letter-spacing:0;text-transform:none;flex-basis:100%}
.ds-row{display:grid;grid-template-columns:minmax(180px,1.1fr) 92px minmax(0,2.4fr);gap:10px;padding:8px 2px;border-top:1px solid var(--line2);font-size:12.5px;align-items:start}
.ds-sec summary+.ds-row{margin-top:10px}
.ds-name{font-weight:600;overflow-wrap:anywhere}.ds-last{font-family:var(--mono);color:var(--tx2)}.ds-why{color:var(--tx2);overflow-wrap:anywhere}.ds-src{opacity:.65}
@media(max-width:640px){.ds-row{grid-template-columns:1fr}}`;

/**
 * ONE READ of the three checks for the whole page (2026-12-29: the header chip said "2 to fix" while this tab said "5 Ours to fix" a few minutes later. Each
 * had pulled the three checks itself, at its own moment, and the core check moves between pulls). Whoever reads, the chip on its five-minute clock or this
 * tab when it is opened, stores the result here and tells the other, so both always print the counts of the same read. Returns { status, quality, health, board, at, complete }.
 */
export async function readDataStatus({ getJson = u => fetch(u, { cache: 'no-store' }).then(r => r.json()).catch(() => ({ ok: false })), win = globalThis } = {}) {
  const [health, quality, board] = await Promise.all(['/api/data-health', '/api/core/quality', '/api/macro-engines-board'].map(getJson));
  const status = dataStatus({ health, quality, board });
  const rec = { status, quality, health, board, at: Date.now(), complete: status.missing.length === 0 };
  win.__dataStatusRead = rec;
  try { win.dispatchEvent?.(new win.CustomEvent('datastatus-read')); } catch { /* a test window without events */ }
  return rec;
}

const hhmm = ms => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms)); } catch { return ''; } };
const draw = (root, rec) => { root.innerHTML = dataStatusHtml(rec.status) + `<p class="muted" style="font-size:11.5px;margin:8px 2px">Counted ${hhmm(rec.at)} London. The header's Data chip prints the counts of this same read.</p>`; };

/** Read the three checks and draw. Re-reads when the tab is opened again after five minutes; a newer read by the header chip redraws it too. */
export async function mount(root, { getJson, win = globalThis } = {}) {
  if (!root) return;
  if (!root.dataset.listen) { root.dataset.listen = '1'; win.addEventListener?.('datastatus-read', () => { if (root.isConnected !== false && win.__dataStatusRead && root.dataset.at) draw(root, win.__dataStatusRead); }); }
  if (root.dataset.at && Date.now() - Number(root.dataset.at) < 5 * 60_000) return;
  root.dataset.at = String(Date.now());
  if (!root.innerHTML) root.innerHTML = '<div class="card"><p class="muted">Reading the health checks…</p></div>';
  draw(root, await readDataStatus(getJson ? { getJson, win } : { win }));
}
