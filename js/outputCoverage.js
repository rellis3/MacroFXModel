// js/outputCoverage.js: WHAT EACH PUBLISHED OUTPUT READS, against what the desk reads (owner 2026-12-18: "my worry now, we are only reviewing part data and
// making decisions"). Pure: the script (scripts/output_coverage.mjs) reads the source files and passes their text in; this module finds the data routes in
// each, sorts them into topics, and lists three kinds of gap:
//   1. BARE NUMBERS: an output reads a topic's raw gauges but not the read that carries their context (funding gauges without the plumbing read).
//   2. TOPICS THE DESK SEES THAT THE OUTPUT DOES NOT: informational; an output need not cover everything, but a missing topic is one it cannot weigh.
//   3. UNGUARDED WORDS: an output that writes about a topic covered by a "number never travels alone" rule (js/jarvis/helixStoryCore.js storyContext) without
//      taking its words from the checked morning story, and without a claims check of its own.
// It reads code, not live data: a route named in a file is counted as read. Description of the wiring only; it says nothing about whether any read is right.

/** Topics, matched on a route path (first match wins). `context` = the read that carries the topic's context; `rule` = the storyContext rule id that guards its words. */
export const TOPICS = [
  { id: 'funding', name: 'Money markets and funding', re: /funding-read|funding-board|liquidity-(board|pulse|gate)|net-liq|tga|rrp|sofr|repo|reserves/, context: /funding-read/, rule: 'funding' },
  { id: 'credit', name: 'Credit spreads', re: /credit|fci|bank-credit|chain-extra/, context: /credit-board/, rule: 'credit' },
  { id: 'currencies', name: 'Currencies and the dollar', re: /xccy|ccy-|carry|regime|strength|fx-|dxy|commodity-fx|fair-value|cot-ccy/, context: null, rule: 'currencies' },
  { id: 'positioning', name: 'Positioning (COT, options open interest)', re: /cot|oi-|\/oi\b|core\/oi|positioning|gex|gamma/, context: null, rule: 'positioning' },
  { id: 'rates', name: 'Rates and central banks', re: /rates|fed-path|cb-pricing|yields|term-premium|fomc|ecb|boe|boj|boc|rba|rbnz|snb|fredhistory|macro-series/, context: null, rule: null },
  { id: 'macro', name: 'Releases and the economy', re: /calendar|events|release|nowcast|macro|leading-indicators|fiscal|event-odds|scenarios/, context: null, rule: null },
  { id: 'vol', name: 'Volatility and ranges', re: /vol|cvol|qlike|terrain|range|stress/, context: null, rule: null },
  { id: 'prices', name: 'Prices and sessions', re: /ohlc|bars|chain-live|session|levels|day-card|day-bias|swing|movers|markets/, context: null, rule: null },
  { id: 'news', name: 'News and geopolitics', re: /news|gpr|polymarket|stories|odds/, context: null, rule: null },
];

/** Every data route named in a source text: '/api/x', `/api/x`, the desk pack's F('role', 'path'), and (with `known`) a bare quoted name that is a known route. Query strings dropped, sorted, unique. */
export function extractRoutes(src, { deskPack = false, known = null } = {}) {
  const out = new Set();
  const s = String(src ?? '');
  // pages that list their feeds by bare name ('credit-board', 'funding-read?spark=0') and fetch `/api/${x}`: a quoted name counts when it is a known route
  if (known) for (const m of s.matchAll(/['"]([a-z0-9][a-z0-9/_-]*)(?:\?[^'"]*)?['"]/g)) if (known.has(m[1])) out.add(m[1]);
  for (const m of s.matchAll(/['"`](\/api\/[a-z0-9/_.-]+)/gi)) out.add(m[1].replace(/^\/api\//, '').replace(/\/+$/, ''));
  if (deskPack) for (const m of s.matchAll(/\bF\(\s*'[a-z_]+'\s*,\s*'([^'?]+)/g)) out.add(m[1]);
  return [...out].filter(Boolean).sort();
}

/** Known route names (no /api/ prefix) from the core catalogue (js/core/catalogue.js) and the wrapped engines (js/core/engines.js) source texts. */
export function knownRoutes(...texts) {
  const out = new Set();
  for (const t of texts) for (const m of String(t ?? '').matchAll(/['"]\/api\/([a-z0-9/_.-]+)['"]/gi)) out.add(m[1].replace(/\/+$/, ''));
  return out;
}

/** The part of a text between two markers (inclusive of the start, up to the end marker), or '' when the start is missing. */
export function region(src, start, end) {
  const s = String(src ?? ''), i = s.indexOf(start);
  if (i < 0) return '';
  const j = end ? s.indexOf(end, i + start.length) : -1;
  return s.slice(i, j < 0 ? undefined : j + end.length);
}

/** Topic of one route, or null. */
export const topicOf = route => TOPICS.find(t => t.re.test(route))?.id ?? null;

/** Routes grouped by topic: { topicId: [routes] }; routes with no topic under 'other'. */
export function byTopic(routes) {
  const o = {};
  for (const r of routes) (o[topicOf(r) ?? 'other'] ??= []).push(r);
  return o;
}

/**
 * The coverage table. outputs: [{ id, name, routes: [...], usesStory: bool, claimsChecked: bool, writes: [topicIds it writes words about] }]; desk: routes the desk run reads.
 * Returns { desk: {topic: [routes]}, rows: [{ id, name, topics: {topic: [routes]}, missing: [topicIds the desk has and this output does not], bare: [...], unguarded: [...] }] }.
 */
export function coverage(outputs, deskRoutes) {
  const desk = byTopic(deskRoutes);
  const rows = outputs.map(o => {
    const topics = byTopic(o.routes);
    const missing = TOPICS.map(t => t.id).filter(t => desk[t]?.length && !topics[t]?.length);
    const bare = TOPICS.filter(t => t.context && topics[t.id]?.length && !topics[t.id].some(r => t.context.test(r)))
      .map(t => ({ topic: t.id, reads: topics[t.id], needs: String(t.context).replace(/^\/|\/$/g, '') }));
    // checks: 'live' = its own context rules and claims check stop a bad text; 'shadow' = they run and record only (counted as still unguarded, listed apart)
    const open = TOPICS.filter(t => t.rule && (o.writes ?? []).includes(t.id) && !o.usesStory && !o.claimsChecked && o.checks !== 'live').map(t => t.id);
    const unguarded = o.checks === 'shadow' ? [] : open, shadowOnly = o.checks === 'shadow' ? open : [];
    return { id: o.id, name: o.name, usesStory: !!o.usesStory, claimsChecked: !!o.claimsChecked, checks: o.checks ?? null, routes: o.routes.length, topics, missing, bare, unguarded, shadowOnly, note: o.note ?? null };
  });
  return { desk, rows };
}

/** The report as markdown. */
export function reportMd(cov, { builtAt = new Date().toISOString() } = {}) {
  const L = [];
  L.push('# Output coverage: what each published output reads, against the desk', '');
  L.push(`Built ${builtAt} by scripts/output_coverage.mjs from the source code (js/outputCoverage.js). A route named in a file counts as read; this describes the wiring, not whether any number is right.`, '');
  L.push('## Topics by output', '');
  L.push(`| Output | ${TOPICS.map(t => t.id).join(' | ')} | uses the story | claims check | own checks |`);
  L.push(`|---|${TOPICS.map(() => '---').join('|')}|---|---|---|`);
  L.push(`| **Desk run** | ${TOPICS.map(t => cov.desk[t.id]?.length ?? 0).join(' | ')} | – | – | – |`);
  for (const r of cov.rows) L.push(`| ${r.name} | ${TOPICS.map(t => r.topics[t.id]?.length ?? 0).join(' | ')} | ${r.usesStory ? 'yes' : 'no'} | ${r.claimsChecked ? 'yes' : 'no'} | ${r.checks ?? '–'} |`);
  L.push('', 'Numbers are how many data routes of that topic the output reads.', '');
  L.push('## Gaps', '');
  let n = 0;
  for (const r of cov.rows) {
    const g = [];
    for (const b of r.bare) g.push(`- **Bare numbers (${b.topic})**: reads ${b.reads.join(', ')} but not ${b.needs}, the read that carries their context.`);
    for (const u of r.unguarded) g.push(`- **Unguarded words (${u})**: writes about ${u} without the morning story's context rule or a claims check of its own.`);
    if (r.shadowOnly.length) g.push(`- Checks in shadow only (${r.shadowOnly.join(', ')}): the context rules, claims check and listener run and record, but do not stop an episode yet.`);
    if (r.missing.length) g.push(`- Topics the desk reads that this output does not: ${r.missing.join(', ')}.`);
    if (!g.length) continue;
    n += r.bare.length + r.unguarded.length;
    L.push(`### ${r.name}`, '', ...g, '');
  }
  if (!n) L.push('No bare-number or unguarded-words gaps.', '');
  L.push('## Read by output', '');
  for (const r of cov.rows) L.push(`- **${r.name}** (${r.routes} routes)${r.note ? `: ${r.note}` : ''}`);
  return L.join('\n') + '\n';
}
