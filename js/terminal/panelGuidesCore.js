// js/terminal/panelGuidesCore.js: the PURE half of the PANEL GUIDES (js/terminal/panelGuides.js, widget.panelguides). No DOM, no fetch, no clock of its own.
//
// WHY (owner, 2026-12-21, after a site whose every number comes with its meaning and every tool with a "how to read it" link): a panel shows a number and leaves the
// "so what" to the reader, and 384 lessons sit unlinked from the panels they explain. Each guided panel gets ONE line under it, "So what: ...", and a link to the
// Theory Lab lesson that teaches how to read it. The guided panels are the ones on the Workspace's "Morning walk" screen (a test keeps the two lists the same).
//
// The line is either a fixed sentence (what this panel is FOR in a morning read) or, where the page already holds the data, a sentence built from it (how many stress
// flags are on; the next high-impact release and how long until it). A built sentence states only what is in the data plus a consequence the Evidence Book has banked
// (cited by id; the test fails if an id is not in the book or not passed). DESCRIPTION ONLY: no line is a call, a level or a trade.
const fin = v => v != null && v !== '' && Number.isFinite(+v);
const L = slug => `theory-lab/lessons/${slug}.html`;

/** The guided panels: { so (the fixed line), live? ('risk' | 'events': a built line replaces `so` when the data is there), lesson (page), lessonName, evidence? (ids the line leans on) }. */
export const GUIDES = {
  'panel.ov.movedwhy': { so: 'The moves here are sized against each market\'s own normal day, so a small percentage can still be the loudest thing on the page. A big move with no matched cause is the one to look into.',
    lesson: L('four-markets-four-questions'), lessonName: 'Four markets, four questions' },
  'panel.ov.riskstate': { so: 'A stress flag that is on means the coming days tend to run wider, so read every range on the page as a floor rather than a ceiling. It never says which way.', live: 'risk',
    lesson: L('vix-uncertainty-not-fear'), lessonName: 'VIX: uncertainty, not fear', evidence: ['vix-inversion', 'breadth-all-down', 'iv-over-rv-wider'] },
  'panel.macro.cbsummary': { so: 'What matters is the gap between what is priced and what happens, so a hold that was fully priced moves little and a hold that was not moves a lot.',
    lesson: L('central-bank-policy'), lessonName: 'Central bank policy' },
  'panel.ov.releases': { so: 'A high-impact release is when the day\'s range is made, so know its time before anything else; the hours into it tend to be quieter.', live: 'events',
    lesson: L('event-trading-playbook'), lessonName: 'Event days', evidence: ['pre-release-ranging', 'pre-release-ranging-share'] },
  'panel.macro.fomcstrip': { so: 'The statement and the press conference are two separate windows, so a first move at 14:00 New York can be added to or undone half an hour later.',
    lesson: L('central-bank-policy'), lessonName: 'Central bank policy' },
  'panel.ov.dayshape': { so: 'This is how far each market usually travels in a day like this one, so it sizes the day; it does not point it.',
    lesson: L('garch-volatility'), lessonName: 'Volatility clusters (GARCH)', evidence: ['forecast-pick', 'line-touch-reach'] },
  'panel.asset.volclock': { so: 'Range used is how much of the forecast median day (high-low) a market has travelled since 00:00 London, so a market near the top of the list has had the bigger day so far; by itself that says little about the rest of the day (tested: it adds almost nothing beyond the time of day); one whose options imply more than the forecast is being priced for a bigger day than its recent past.',
    lesson: L('variance-risk-premium'), lessonName: 'Implied against realised volatility', evidence: ['iv-forecast', 'first-hour-fraction'] },
  'panel.ov.priceread': { so: 'Where the morning read and the price of the last hours agree, the two tell one story; where they disagree, an opinion from the morning and the last hours of price point different ways, so that currency is the one to look into.',
    lesson: L('reading-macro-research'), lessonName: 'Reading macro research' },
  'panel.ov.ccystrength': { so: 'A pair is two currencies, so the cleanest picture of the day is the strongest against the weakest. Strength describes the last hours; nothing banked says it continues.',
    lesson: L('interest-rate-parity'), lessonName: 'Why currencies move with rates' },
  'panel.ov.book': { so: 'This is the desk\'s argument over this morning\'s data, so read it after you have your own picture and look for where the two differ. It is not a tested forecast.',
    lesson: L('reading-macro-research'), lessonName: 'Reading macro research' },
  'panel.ov.regime': { so: 'The regime is a label for the mood the data describes, so the useful line is "what would flip it": that is what to watch for today.',
    lesson: L('regime-switching-state-space'), lessonName: 'Market regimes' },
  'panel.ov.riskwarn': { so: 'Each way listed here is one the read could be wrong, so it is something to check before the read is relied on. With no call and nothing listed there is nothing to check.',
    lesson: L('stress-testing-scenario-analysis'), lessonName: 'Stress tests and scenarios' },
};
export const GUIDED = Object.keys(GUIDES);
export const EVIDENCE_IDS = [...new Set(GUIDED.flatMap(k => GUIDES[k].evidence ?? []))];

/** The stress-flag line from /api/risk-flags ({ flags: [{ key, label, on }] }; retired(key) says a flag is no longer read). null when there is nothing to count. */
export function soRisk(rf, retired = () => false) {
  const fl = (Array.isArray(rf?.flags) ? rf.flags : []).filter(f => f && !retired(f.key)), read = fl.filter(f => f.on === true || f.on === false), on = read.filter(f => f.on === true);
  if (!read.length) return null;
  if (!on.length) return `${read.length === 1 ? 'The one stress flag read is off' : `None of the ${read.length} stress flags read is on`}, so nothing here argues for a wider day than the range forecast already shows.`;
  const names = on.slice(0, 3).map(f => String(f.label ?? f.key)).join(', ');
  return `${on.length} of ${read.length} stress flags ${on.length === 1 ? 'is' : 'are'} on (${names}${on.length > 3 ? ', and more' : ''}), so expect the coming days to run wider than usual. The flags do not say which way.`;
}

const LDN_HM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const LDN_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' });
const wait = ms => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
/** The next-release line from the calendar rows ({ country, event, impact, ms }) at `now`. null when the calendar is empty. */
export function soEvents(events, now) {
  const rows = (Array.isArray(events) ? events : []).filter(e => e && fin(e.ms) && /^high$/i.test(String(e.impact ?? '')));
  if (!rows.length || !fin(now)) return null;
  const today = LDN_DAY.format(new Date(now)), ahead = rows.filter(e => +e.ms > now).sort((a, b) => a.ms - b.ms), next = ahead[0];
  if (!next) return 'No high-impact release is left on this week\'s calendar, so the range forecast stands without an event to widen it.';
  const name = `${String(next.country ?? '').toUpperCase()} ${String(next.event ?? 'release').trim()}`.trim(), hm = LDN_HM.format(new Date(+next.ms));
  if (LDN_DAY.format(new Date(+next.ms)) !== today) return `No high-impact release is left today; the next is ${name} at ${hm} London on ${LDN_DAY.format(new Date(+next.ms))}, so today's range forecast stands without an event to widen it.`;
  const same = ahead.filter(e => +e.ms === +next.ms).length;
  return `The next high-impact release is ${name}${same > 1 ? ` (with ${same - 1} more at the same time)` : ''} at ${hm} London, in ${wait(+next.ms - now)}, so the hours into it tend to be quieter${next.numberless || /minutes|speech|speaks|statement|press conference/i.test(name) ? '. It carries no number to beat or miss, so the release study has no size for it' : ' and about half of a release day\'s range comes after the print'}.`;
}

/** The line for a panel: its built sentence when the data gives one, else its fixed one. ctx = { riskFlags, retired, events, now }. null for a panel with no guide. */
export function soLine(id, ctx = {}) {
  const g = GUIDES[id]; if (!g) return null;
  let live = null;
  try { live = g.live === 'risk' ? soRisk(ctx.riskFlags, ctx.retired) : g.live === 'events' ? soEvents(ctx.events, ctx.now) : null; } catch { live = null; }
  return live ?? g.so;
}
