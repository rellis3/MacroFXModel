// js/terminal/chainPlain.js: THE CHAIN IN PLAIN WORDS. Which markets are moving the way they usually do together, which are not, and why the link exists.
// Owner, 2026-12-30: "to the point, teaching me how to trade macro and how systems work together or against each other"; 31 Dec: "do Chain, Options, Calendar and River next".
// The verdicts are js/macroChain.js's own (holding, broken, quiet), the same ones the diagram draws; this file only says them. Nothing is judged here, nothing is forecast.
// Pure: no DOM, no fetch. Tested in chainPlain.test.mjs.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/** key -> [plain name, plural?, flipped?]. Flipped: the chip rises when the thing named falls (USD/JPY up is the yen down). */
export const PLAIN = {
  oil: ['oil'], bei: ['expected inflation'], us2y: ['US two-year yields', 1], tp10: ['the extra yield for lending long', 0], us30y: ['US thirty-year yields', 1], us10y: ['US ten-year yields', 1], real: ['US yields after inflation', 1], dxy: ['the dollar'],
  gold: ['gold'], copper: ['copper'], audusd: ['the Australian dollar'], usdcad: ['the Canadian dollar', 0, 1], usdjpy: ['the yen', 0, 1], vix: ['fear in shares'], hy: ['the cost of borrowing for weaker companies'], nq: ['the Nasdaq'], spx: ['the S&P 500'],
  funding: ['the cost of overnight cash'], smh: ['chip shares', 1], xle: ['energy shares', 1], xlre: ['property shares', 1], move: ['fear in bonds'], ccc: ['the cost of borrowing for the weakest companies'], emdollar: ['emerging-market currencies', 1, 1], emoas: ['the cost of borrowing for emerging-market companies'],
  crack: ['refiners\u2019 margins', 1], giltgap: ['UK yields against US ones', 1], bundgap: ['German yields against US ones', 1], jgbgap: ['Japanese yields against US ones', 1], gbpusd: ['the pound'], eurusd: ['the euro'], btc: ['bitcoin'],
};
/** Why each link usually exists, in one line. */
export const HOW = {
  'oil-bei': 'Dearer oil feeds into prices, so it usually lifts expected inflation.', 'bei-us10y': 'Lenders want a higher yield when they expect more inflation.', 'us10y-real': 'Most moves in yields are a change in the true cost of money, not in inflation.',
  'us2y-us30y': 'When expected central-bank rates move, longer yields usually follow.', 'us2y-dxy': 'Higher expected US rates pay more for holding dollars.', 'tp10-us10y': 'When lenders ask for more to lend long, long yields rise.', 'real-dxy': 'Higher US yields after inflation draw money into dollars.',
  'real-gold': 'Gold pays no interest, so it looks worse when yields after inflation rise.', 'real-nq': 'Higher yields make future profits worth less, and growth shares rely on them most.', 'real-spx': 'Higher yields make borrowing dearer and future profits worth less.', 'dxy-gold': 'Gold is priced in dollars, so a stronger dollar makes it dearer for everyone else.',
  'dxy-audusd': 'A stronger dollar usually weighs on currencies tied to metals and energy.', 'dxy-usdjpy': 'A broad rise in the dollar usually shows against the yen too.', 'oil-usdcad': 'Canada sells oil, so dearer oil usually helps its dollar.', 'copper-audusd': 'Australia sells metals, and both do better when world growth looks good.',
  'vix-hy': 'When investors are nervous they charge weaker companies more.', 'hy-nq': 'When borrowing gets dearer for companies, shares usually suffer.', 'hy-spx': 'When borrowing gets dearer for companies, shares usually suffer.', 'crack-bei': 'Wider refining margins mean dearer fuel, which adds to inflation.',
  'giltgap-gbpusd': 'In theory higher UK yields draw money to the pound; in practice this link is weak.', 'bundgap-eurusd': 'Higher German yields draw money towards the euro.', 'jgbgap-usdjpy': 'Higher Japanese yields bring Japanese money home, which helps the yen.', 'dxy-btc': 'Bitcoin often does better when the dollar is weak, though this is a loose link.',
  'smh-nq': 'A few chip and AI companies make up much of the Nasdaq.', 'oil-xle': 'Energy companies earn more when oil is dearer.', 'us10y-xlre': 'Property companies borrow heavily, so higher yields hurt them.', 'move-vix': 'When bonds are expected to swing, shares usually are too.', 'hy-ccc': 'The weakest borrowers usually feel it first and hardest.',
  'ccc-nq': 'When the weakest borrowers struggle, risky shares usually do too.', 'dxy-emdollar': 'Many emerging-market debts are in dollars, so a strong dollar hurts their currencies.', 'emdollar-copper': 'Emerging markets buy much of the world\u2019s copper.', 'emoas-hy': 'Nervous lenders pull back from all risky borrowers together.',
};
/** The links a currency reader needs first; the rest keep the board's own order. */
const FIRST = ['us2y-dxy', 'real-dxy', 'real-gold', 'dxy-gold', 'oil-usdcad', 'copper-audusd', 'dxy-usdjpy', 'jgbgap-usdjpy', 'bundgap-eurusd', 'dxy-audusd', 'real-spx', 'real-nq', 'us10y-real', 'oil-bei', 'bei-us10y', 'vix-hy', 'hy-spx'];
const rank = l => { const i = FIRST.indexOf(l.id); return i < 0 ? 99 : i; };
export const OVER = { live: 'since the last New York close (22:00 London)', 1: 'over the last day', 5: 'over the last week', 20: 'over the past month' };

const side = e => { const p = PLAIN[e?.key]; if (!p || !(e.dir === 'up' || e.dir === 'down')) return null; const up = (e.dir === 'up') !== !!p[2]; return { name: p[0], many: !!p[1], up }; };
const did = x => `${x.name} ${x.many ? 'have' : 'has'} ${x.up ? 'risen' : 'fallen'}`;
const dayMon = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** One link in a sentence, or null when either end has no plain name or no move. */
const PAIR = /^(audusd|usdcad|usdjpy|gbpusd|eurusd)$/;
export function linkSay(l, { cad = null, tariff = false, war = false, apart = [], win = null } = {}) {
  // a currency here is its rate against the US dollar, not its strength against all eight ("barely moved" on Today, "has fallen" here, 31 Dec 2026)
  const vs = e => (PAIR.test(e?.key) && l.a?.key !== 'dxy' ? ' against the US dollar' : '');
  const off = l.verdict === 'holding' && apart.includes(l.id) ? (/gap-/.test(l.id) ? ' But that gap also moves when only US yields do, so it is not given as the reason for the currency\u2019s move today.' : ' Today the two did not move closely together, so this is not given as the proven reason for the currency\u2019s move.') : '';
  const a = side(l.a), b = side(l.b); if (!a || !b || !['holding', 'broken'].includes(l.verdict)) return null;
  return { id: l.id, ok: l.verdict === 'holding', text: `${cap(did(a))} ${l.verdict === 'holding' ? (a.up === b.up ? 'and' : 'while') : 'yet'} ${did(b)}${vs(l.b)}${/^\d{4}-\d\d-\d\d/.test(l.alignedTo ?? '') ? ` (to ${dayMon(l.alignedTo.slice(0, 10))})` : ''}.`, how: l.id === 'copper-audusd' && tariff && l.a.dir === 'up' ? 'Australia sells metals, so dearer copper usually helps its dollar. Today copper is up on a US import tax, not because the world wants more of it, so this is a weaker reason than usual.' : (l.id === 'real-gold' || l.id === 'dxy-gold') && war && l.verdict === 'broken' && l.b.dir === 'up' ? `${HOW[l.id]} Gold also gains when fighting makes people nervous, and that may be the stronger pull today.` : `${HOW[l.id] ?? ''}${off}${l.id === 'oil-usdcad' && cad?.up && l.verdict === 'broken' && l.a.dir === 'up' ? ' The US has announced higher tariffs on Canadian goods, which usually hurts it; we cannot tell how much that weighed.' : ''}${l.id === 'dxy-btc' && win === 'live' ? ' Counted from 22:00 London last night; the price strip at the top counts from midnight, so the two can differ.' : ''}` };
}
/** The two markets furthest from their usual link today (/api/chain-stats divergences, two or more times the usual gap), in plain words. d = the row, shock = day-drivers' copper day. */
export function apartSay(stats, drivers = null) {
  const d = (stats?.divergences ?? []).filter(x => x.win === 1 && Math.abs(x.z) >= 2).sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0]; if (!d?.line) return '';
  const s = drivers?.ok ? (drivers.data?.shocks?.COPPER ?? []).find(x => x.date === d.toDate) : null, body = String(d.line).replace(/: [\d.]+σ away from the usual link\.?$/, '').replace(/ in 1 day \(.*?\)/, ` on ${dayMon(d.toDate)}`);
  return `Furthest apart: ${body[0].toLowerCase()}${body.slice(1)}. That gap is ${Math.abs(d.z).toFixed(1)} times the usual one.${/^copper/.test(d.id) && s?.cause?.short ? ' The move was a US import tax, so it is a story about US prices, not world demand.' : ''}`;
}
/** A month or a week of copper that one tax day made: what the link would say without it. null when the window holds no such day. */
export function shockNote(drivers, win) {
  const c = drivers?.ok ? drivers.data?.moves?.COPPER : null, m = +win === 20 ? c?.d20 : null, s = drivers?.data?.shocks?.COPPER?.[0]; if (!m?.hit?.length || !m.rests || !s) return null;
  const f = v => `${v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(1)}%`; return `One day made copper\u2019s month: ${f(m.all)} with ${dayMon(s.date)}, ${f(m.without)} without it (${s.cause?.short ?? 'one headline'}). Read its links here with that in mind.`;
}
/** The tab's answer: { lead, together, against, quiet } from evaluated links. usual = usualBreaks()'s { lo, hi } or null. */
export function chainStory(links, win, usual = null, news = null) {
  const J = (links ?? []).filter(l => !l.background && !(news?.shut && win === 'live' && /btc/.test(l.id))), S = J.map(l => ({ l, s: linkSay(l, { ...news, win }) })).filter(x => x.s).sort((x, y) => rank(x.l) - rank(y.l)).map(x => x.s), ok = S.filter(s => s.ok), no = S.filter(s => !s.ok), n = S.length, w = OVER[win] ?? `over ${win} sessions`;
  const nb = no.length, dark = !n && J.length > 0 && J.every(l => /^(notlive|unmeasured|assumed)$/.test(l.verdict)), lead = dark ? `The prices for this window have not come in yet, so no link can be judged. ${win === 'live' ? 'Press 1D for the last closes.' : 'Try another window.'}` : !n ? `Quiet: markets have not moved enough ${w} to say what is working with what.`
    : !nb ? `Markets are fitting together ${w}: all ${n} links that can be judged are working the usual way.`
      : `${nb <= n / 4 ? 'Mostly fitting together' : nb < n / 2 ? 'Mixed' : 'Not fitting together'} ${w}: ${ok.length} of the ${n} links that can be judged are working the usual way and ${nb} ${nb === 1 ? 'is' : 'are'} not.${usual ? ` That many not working is ${nb > usual.hi ? 'more than usual' : nb < usual.lo ? 'fewer than usual' : 'normal'}.` : ''}`;
  // several links that all start from US yields are one move seen several times (31 Dec 2026: six of nine were)
  const YK = /^(us2y|us5y|us10y|us30y|real|tips|us10yReal)$/i, ys = J.filter(l => l.verdict === 'holding' && linkSay(l, news ?? {}) && (YK.test(l.a?.key) || YK.test(l.b?.key))), dirs = new Set(ys.map(l => (YK.test(l.a?.key) ? l.a.dir : l.b.dir))), one = ys.length >= 3 && ys.length >= ok.length / 2 && dirs.size === 1 ? ` Count those with care: ${ys.length} of the ${ok.length} are one thing seen several ways, US yields ${[...dirs][0] === 'up' ? 'rising' : 'falling'}.` : '';
  return { lead: lead + one, together: ok, against: no, n };
}
const row = s => `<div class="cpl-i"><button type="button" class="cpl-b" data-act="link" data-id="${esc(s.id)}" title="Shows this link on the diagram, with its figures">${esc(s.text)}</button>${s.how ? `<span>${esc(s.how)}</span>` : ''}</div>`;
const col = (k, xs, none, id) => { const top = xs.slice(0, 4), rest = xs.slice(4); return `<div class="cpl-c ${id}"><span class="lnk-k">${k}</span>${top.length ? top.map(row).join('') : `<p class="muted">${none}</p>`}${rest.length ? `<details class="tdy-n" data-keep="cpl-${id}"><summary>${rest.length} more</summary>${rest.map(row).join('')}</details>` : ''}</div>`; };
export function storyHtml(s, notes = []) {
  return `<p class="lnk-say">${esc(s.lead)}</p>${notes.filter(Boolean).map(t => `<p class="cpl-n">${esc(t)}</p>`).join('')}${s.n ? `<div class="cpl">${col('Working together', s.together, 'No link is working the usual way in this window.', 'same')}${col('Against each other', s.against, 'No link is running the wrong way round.', 'other')}</div>` : ''}`;
}
export const CSS = `.cpl-n{margin:0 0 10px;padding-left:12px;border-left:3px solid var(--gold);font-size:14.5px;line-height:1.5;color:var(--tx2)}.lnk-say{margin:10px 0 8px;font-size:16px;line-height:1.5;color:var(--tx)}.cpl .lnk-k{font:600 11px/1.4 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--tx3)}.cpl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:4px 0 14px}.cpl-c{border:1px solid var(--line);border-radius:10px;background:var(--bg2);padding:10px 14px}.cpl-c.same{border-color:rgba(var(--goldrgb),.45)}.cpl-c.other{border-color:rgba(var(--pur2rgb),.55)}
.cpl-i{padding:8px 0;border-top:1px solid var(--line)}.lnk-k+.cpl-i{border-top:0}.cpl-b{display:block;cursor:pointer;border:0;background:none;padding:0;text-align:left;color:var(--tx);font:600 14.5px/1.45 var(--sans)}.cpl-b:hover{color:var(--pur2)}.cpl-b:focus-visible{outline:2px solid var(--pur2);outline-offset:2px}.cpl-i span{display:block;margin-top:2px;font-size:13px;line-height:1.5;color:var(--tx2)}@media(max-width:700px){.cpl{grid-template-columns:minmax(0,1fr)}}`;
