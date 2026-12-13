/**
 * Phase 4, layer 5: the desk's memory (plans/DESK_ANALYST_PIPELINE.md §9k).
 *
 * After the day is scored (js/deskScore.js), a reviewer (desk/roles/reflection.md) reads the morning book next to
 * each card's score and writes what went right, what went wrong and at most five lessons. The next mornings' evidence
 * clerk reads the last few reflections through the Desk Pack feed desk-memory. This is how TradingAgents' reflection
 * step works; here every lesson is labelled a one-day anecdote, and nothing in it is evidence until a prereg tests it.
 *
 * Pure: builds the reviewer's sections and the memory text. Tested in js/deskReflect.test.mjs.
 */
import { cardDir } from './deskScore.js';

const r2 = x => (Number.isFinite(x) ? +x.toFixed(2) : null);

/** The sections the reviewer reads: the score, every live card with its result, and the morning's rulings. */
export function reflectionSections(run, score) {
  const b = run?.head?.book ?? {}, d = run?.debate ?? {};
  const cards = Object.entries(score?.cards ?? {}).map(([n, s]) => {
    const c = b.instruments?.[n] ?? {};
    return s.missing ? `${n}: ${c.rating} size ${c.size ?? '-'} · not scored (${s.missing})`
      : `${n}: ${c.rating} (${c.conviction ?? '-'}) size ${s.size ?? '-'} · R ${r2(s.R)} u · ${s.race > 0 ? 'lean-side p50 first' : s.race < 0 ? 'opposite p50 first' : 'neither p50 line reached first'} · why: ${String(c.why ?? '').slice(0, 220)}`;
  });
  const sum = [
    `Day score (size-weighted, 08:00-21:00 London, in u): ${score?.S ?? 'n/a'}. Unweighted: ${score?.unweighted ?? 'n/a'}.`,
    `Shuffled-book placebo for scale: mean ${score?.placebo?.mean ?? 'n/a'}, 95th percentile ${score?.placebo?.p95 ?? 'n/a'}.`,
    `Single-prompt control, unweighted: ${score?.control?.unweighted ?? 'n/a'}. Long-everything drift: ${score?.drift ?? 'n/a'}.`,
    `STRONG cards mean R ${score?.strong?.mean ?? 'n/a'} (n ${score?.strong?.n ?? 0}); other live cards ${score?.plain?.mean ?? 'n/a'} (n ${score?.plain?.n ?? 0}).`,
    `Race: ${score?.race?.leanFirst ?? 0} of ${score?.race?.resolved ?? 0} resolved cards touched the lean-side p50 first.`,
    score?.eligible ? 'This day counts in the pre-registered test.' : `This day does not count in the test (${score?.why ?? 'not eligible'}).`,
  ].join('\n');
  return [
    ['The score', sum],
    ['Every live card, with its result', cards.join('\n') || '(no live cards)'],
    ["The morning's global ruling", d.global?.view ? { tone: d.global.view.tone, conviction: d.global.view.conviction, summary: d.global.view.summary } : b.global ?? null],
    ["The morning's currency ruling", d.currency?.view ? Object.fromEntries(Object.entries(d.currency.view.currencies ?? {}).map(([k, v]) => [k, { bias: v.bias, why: v.why }])) : b.currencies ?? null],
    ...(score?.updates?.slots && Object.keys(score.updates.slots).length ? [['The session updates and whether they helped (move from the update to 21:00, size-weighted, new view minus old)',
      Object.fromEntries(Object.entries(score.updates.slots).map(([k, v]) => [k, { helped: v.helped, hurt: v.hurt, netDelta: v.netDelta, changes: v.changes.map(c => `${c.instrument} ${c.from} -> ${c.to}${c.delta != null ? `: ${c.delta > 0 ? '+' : ''}${c.delta} u` : ` (${c.missing})`}`) }]))]] : []),
    ["The risk desk's warnings and the Head's risks", { risks: b.risks ?? [], gaps: b.gaps ?? [], warnings: Object.values(d.risk ?? {}).flatMap(v => v?.view?.warnings ?? []).slice(0, 8) }],
  ];
}

/** Which cards moved the day most, either way, for the page (largest |size x R|). */
export function movers(run, score, k = 3) {
  const rows = Object.entries(score?.cards ?? {}).filter(([, s]) => !s.missing && s.size > 0).map(([n, s]) => ({ inst: n, rating: run?.head?.book?.instruments?.[n]?.rating, R: s.R, w: s.size * s.R }));
  rows.sort((a, b) => b.w - a.w);
  return { best: rows.slice(0, k), worst: rows.slice(-k).reverse().filter(r => r.w < 0) };
}

/**
 * The memory the next mornings read: the last few days' score and lessons, newest first, each labelled. Kept short:
 * the clerk gets it inside its slice budget.
 */
export function memoryFeed(days, { keep = 5 } = {}) {
  const rows = [...days].filter(x => x?.date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, keep);
  return {
    label: 'one-day anecdotes from the desk\'s own end-of-day reviews; not evidence, not tested',
    asOf: rows[0]?.savedAt ?? null,
    days: rows.map(x => ({ date: x.date, dayScore: x.score?.S ?? null, placeboP95: x.score?.placebo?.p95 ?? null, counts: !!x.score?.eligible,
      headline: x.reflection?.headline ?? null, lessons: (x.reflection?.lessons ?? []).map(l => `${l.scope}${l.about ? ` (${l.about})` : ''}: ${l.lesson}`), watch: x.reflection?.watch ?? [] })),
  };
}


// ── the memory bridge (2026-12-13): reflections that recur become theory desk candidates ────────────────────────────
// A reflection lesson is a one-day anecdote. The same lesson written on several days is still not evidence, but it is
// the cheapest research question the desk has (it came from its own scored record), so the theory desk reads the
// repeated ones and can propose a prereg. Grouping is by (scope, about) when the reviewer named a subject, else by word
// overlap between the lesson sentences.
const T_STOP = new Set('the a an of to in on and or for with by is are be at as from vs does do it its this that than when after before into over per same day days session was were not no had has have card cards size'.split(' '));
const tWords = s => new Set(String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !T_STOP.has(w)));
const tOverlap = (a, b) => { if (!a.size || !b.size) return 0; let k = 0; for (const w of a) if (b.has(w)) k++; return k / Math.min(a.size, b.size); };
/**
 * Lessons that recurred across days. `days` is the desk-memory shape: [{ date, reflection: { lessons: [{ lesson, scope, about }] } }].
 * -> [{ key, scope, about, count, dates, latest, lessons }] sorted by count then recency, only themes seen on `min` days or more.
 */
export function lessonThemes(days, { min = 2, keep = 8, overlap = 0.5 } = {}) {
  const themes = [];
  const rows = [...(days ?? [])].filter(d => d?.date && Array.isArray(d.reflection?.lessons)).sort((a, b) => a.date.localeCompare(b.date));
  for (const d of rows) for (const l of d.reflection.lessons) {
    const text = String(l?.lesson ?? '').trim(); if (!text) continue;
    const scope = String(l?.scope ?? 'process'), about = String(l?.about ?? '').trim().toLowerCase(), w = tWords(text);
    let t = about ? themes.find(x => x.scope === scope && x.about === about) : null;
    if (!t) t = themes.find(x => x.scope === scope && (!about || !x.about) && tOverlap(w, x.w) >= overlap);
    if (!t) { t = { key: `${scope}:${about || [...w].slice(0, 3).join('-')}`, scope, about, w, dates: new Set(), lessons: [] }; themes.push(t); }
    if (about && !t.about) t.about = about;
    for (const x of w) t.w.add(x);
    t.dates.add(d.date); if (!t.lessons.includes(text)) t.lessons.push(text);
  }
  return themes.filter(t => t.dates.size >= min).map(t => ({ key: t.key, scope: t.scope, about: t.about, count: t.dates.size, dates: [...t.dates].sort(), latest: [...t.dates].sort().at(-1), lessons: t.lessons.slice(-3) }))
    .sort((a, b) => b.count - a.count || b.latest.localeCompare(a.latest)).slice(0, keep);
}
/** The themes as prompt text for the theory desk, with the label a model must keep. */
export function lessonThemesText(themes, { days = 0 } = {}) {
  if (!themes?.length) return days ? `(no lesson recurred across the last ${days} scored days)` : '(no reflections yet)';
  return [`One-day anecdotes from the desk's own end-of-day reviews that recurred on two or more days${days ? ` (last ${days} scored days)` : ''}. Not evidence, not tested: a repeated one is a candidate question. Propose it only with a benchmark and a placebo, and say which dates it came from.`,
    ...themes.map(t => `- [${t.scope}${t.about ? ` · ${t.about}` : ''}] seen on ${t.count} days (${t.dates.slice(0, 6).join(', ')}${t.dates.length > 6 ? ', …' : ''}): ${t.lessons.at(-1)}`)].join('\n');
}

export { cardDir };
