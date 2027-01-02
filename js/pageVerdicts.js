// js/pageVerdicts.js: the line at the top of a page whose idea was tested and failed, or that something newer replaced.
//
// WHY (2026-12-23): about sixty pages sit in the menu's Null and Retired lists, but opened from a link or a search they looked like live tools. The MENU is the
// one record of a page's standing (js/commandHub.js, its Null and Retired menus and the bracket in each label), so this reads it from there and nothing is
// listed twice: move a page in the menu and its line follows. server.js adds the line as the page is served; the files are untouched. Pure.
/** Pages taken off the site (owner's yes, 2026-12-23) and where their old address goes. The files are in the git history. */
export const GONE = { 'vol-forecast-v2.html': 'vol-forecast-v3.html', 'indexv2.html': 'desk-terminal.html', 'hedge-signals.html': 'desk-terminal.html', 'hedge-signals-v2.html': 'desk-terminal.html',
  'hedge-backtest.html': 'desk-terminal.html', 'nq-qmr-backtest.html': 'desk-terminal.html', 'qmr-tearsheet.html': 'desk-terminal.html', 'desk-reference/swing-bias-chain.html': 'swing-explained.html',
  'vol-forecast.html': 'vol-forecast-v3.html', 'desk.html': 'desk-terminal.html', 'terminal.html': 'desk-terminal.html', 'oi-dashboard.html': 'oi-dashboard-v2.html' };
/** Where the bare address goes (owner's yes, 2026-12-23): the desk terminal; an old Telegram link's ?pair=EURUSD opens that market. The old front page is /index.html. */
export function homeOf(pair) { const p = String(pair ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(); return `/desk-terminal.html${p && p.length <= 12 ? `#pair=${p}` : ''}`; }
const esc = s => String(s).replace(/&(?!amp;|lt;|gt;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const WORD = { null: 'no edge found', falsified: 'the idea was shown to be wrong', underpowered: 'too little data to say either way', dropped: 'dropped' };

/** Map: page file -> { standing: 'null'|'retired', note, successor: { name, href|null } | null }, from the text of js/commandHub.js. */
export function pageStandings(hubSrc) {
  const items = []; let menu = '';
  for (const l of String(hubSrc).split('\n')) {
    const d = /id="chubDD(\w+)"/.exec(l); if (d) menu = d[1];
    const m = /class="chub-item"[^>]*data-href="([^"#?]+\.html)"[^>]*><span class="ci-txt">([^<]*)</.exec(l); if (m) items.push({ menu, file: m[1], label: m[2].trim() });
  }
  const plain = s => s.replace(/\([^)]*\)/g, '').replace(/[^\p{L}\p{N}&/. ]/gu, '').trim().toLowerCase();
  const out = new Map();
  for (const it of items) {
    if (it.menu !== 'null' && it.menu !== 'retired') continue;
    const note = /\(([^)]*)\)\s*$/.exec(it.label)?.[1] ?? '', raw = /→\s*([^:;)]+)/.exec(note)?.[1]?.trim() ?? null;
    const to = raw && /^v\d/i.test(raw) ? `${it.label.replace(/\([^)]*\)/g, '').replace(/[^\p{L}\p{N}&/. -]/gu, '').replace(/\bv\d+\b/i, '').trim()} ${raw}` : raw;   // "Vol Forecast v1 (→ v2)"
    const hit = to ? items.find(x => x.file !== it.file && plain(x.label) === plain(to)) ?? items.find(x => x.file !== it.file && plain(x.label).startsWith(plain(to))) : null, live = hit && hit.menu !== 'null' && hit.menu !== 'retired';
    out.set(it.file, { standing: it.menu, note, successor: to ? { name: to, href: live ? hit.file : null, failed: hit?.menu === 'null' } : null });
  }
  return out;
}
/** The sentence for one page, as HTML. */
export function standingLine(s) {
  if (s.standing === 'null') {
    const k = Object.keys(WORD).filter(w => new RegExp(`\\b${w}\\b`, 'i').test(s.note)), said = k.map(w => WORD[w]).join('; ') || 'it did not pass';
    if (k.length === 1 && k[0] === 'underpowered') return '<b>Tested, no answer:</b> there was too little data to say either way. Kept as a record. Nothing on this page is a live signal.';
    return `<b>Tested, and it did not pass:</b> ${esc(said)}. Kept as a record. Nothing on this page is a live signal.`;
  }
  if (s.successor?.failed) return `<b>Retired page:</b> it was replaced by ${esc(s.successor.name)}, which was then tested and did not pass. Nothing on this page is a live signal.`;
  const to = s.successor, link = to ? (to.href ? `<a href="/${esc(to.href)}" style="color:#93c5fd">${esc(to.name)}</a>` : esc(to.name)) : null;
  return `<b>Retired page:</b> ${link ? `use ${link} instead` : 'it is no longer kept up to date'}. Its numbers may be old and may differ from the desk.`;
}
/** The page with its line straight after <body>; unchanged when it has no body tag. */
export const withStanding = (html, s) => String(html).replace(/<body\b[^>]*>/i, m => `${m}<div data-page-standing="${s.standing}" role="note" style="box-sizing:border-box;width:100%;flex:none;grid-column:1/-1;padding:9px 16px;background:#2a2113;border-bottom:1px solid #6b4f1d;color:#f3e3c3;font:13px/1.45 system-ui,sans-serif">${standingLine(s)}</div>`);
/** The answer to an address that is no page. */
export const notFoundPage = p => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found</title></head><body style="margin:0;background:#0b0f17;color:#e2e8f0;font:16px/1.5 system-ui,sans-serif"><main style="max-width:560px;margin:16vh auto;padding:0 20px"><h1 style="font-size:24px">There is no page at this address</h1><p style="color:#94a3b8;overflow-wrap:anywhere">${esc(String(p).slice(0, 200))}</p><p><a href="/desk-terminal.html" style="color:#93c5fd">Desk terminal</a> &nbsp; <a href="/today.html" style="color:#93c5fd">Today</a></p></main></body></html>`;
