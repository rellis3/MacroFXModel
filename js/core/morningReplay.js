// js/core/morningReplay.js: CORE BRAIN, layer 5 (narrative: explaining work the desk has already done). Surface: THE MORNING, REPLAYED.
//
// WHY THIS FILE EXISTS (owner, 2026-12-16: "a sims style teach me ... as a trader would sit and go through it, not what we believe but an
// actual process"). The desk already runs that process every morning and SAVES THE WHOLE THING: `desk_run_<date>` keeps each of the eleven
// analysts' typed reports and what they were given, both sides of every debate with their openings AND their rebuttals, the red team's
// numbered challenges, the Head's answer to each one, and the book. It is kept for good, one key a day (js/deskSnapshot.js). What was missing
// was not the recording. It was the playback.
//
// SO NOTHING HERE IS INVENTED. Every scene is a quotation from a stored run. This file adds exactly two things of its own:
//   1. ORDER. The eleven analysts run in parallel and are stored alphabetically, so some order has to be chosen to walk them in. The one used
//      is the desk's own documented top-down order -- global market -> currency -> asset (plans/DESK_ANALYST_PIPELINE.md §2, the owner's
//      method) -- with the evidence clerk first, because its job is to say what has already been settled before anyone argues from folklore.
//      `ORDER_NOTE` carries that admission to the page: it is a presentation choice, not something the run recorded.
//   2. A LINE PER SCENE saying what this step is FOR. Those are written from the pipeline spec and the bias-process spec, and they describe
//      the step, never the market.
//
// THE HONEST BADGE. Each analyst scene carries that analyst's own record from js/analystScorecard.js: hit rate, how its stated confidence
// lines up with its results, and its CONVICTION SLOPE -- whether its high-conviction calls actually come off more often than its shrugs. On
// 2026-12-15 several slopes were negative and the scorecard's own `status` for most analysts read "no clear edge". That is the most useful
// thing on the page and it is shown on every scene, because a walkthrough that flows smoothly to a trade would otherwise teach the process as
// if the process were proven. It is not: plans/DESK_BIAS_PROCESS_SPEC.md records that every direction test came back near the base rate, and
// confidence comes from consistency, stated reasons and a forward record instead.
//
// NO HINDSIGHT. A scene may only quote the run. The outcome of the day is a separate, final act, and `scenes` never carries it.
//
// Pure: no fetch, no clock (now is passed in). Tested in js/core/morningReplay.test.mjs.

export const DATASET = 'morning-replay', VERSION = 'core-mr-1';

export const ORDER_NOTE = 'The eleven analysts run in parallel and are stored alphabetically. They are walked here in the desk\'s own documented '
  + 'top-down order — global market, then currency, then asset — with the evidence clerk first. That order is this page\'s choice, not something the run recorded.';

export const NOT_PROVEN = 'This is the desk\'s process, not a proven edge. Every direction test behind it came back near the base rate '
  + '(plans/DESK_BIAS_PROCESS_SPEC.md); the confidence comes from running the same steps every day, writing the reason down, and keeping a forward record.';

/** The walk order, and what each analyst is for. `about` describes the STEP; it never describes a market. */
export const ANALYSTS = [
  { id: 'evidence_memory', act: 'know', name: 'The evidence clerk', about: 'Before anyone argues, say what has already been tested. It hands every later voice only the Evidence Book entries that bear on its claims, so nobody reasons from a banked null.' },
  { id: 'global_market', act: 'world', name: 'Global market', about: 'What is the world doing — risk tone, regime, the cross-asset tape, what is unusual today.' },
  { id: 'credit_funding', act: 'world', name: 'Credit & funding', about: 'Is the plumbing working: credit spreads, bank funding, cross-currency basis, net liquidity. Stress shows here before it shows in price.' },
  { id: 'events_news', act: 'world', name: 'Events & news', about: 'What is on the calendar today and what landed overnight. A view written before checking the diary is a view with a hole in it.' },
  { id: 'rates_cb', act: 'ccy', name: 'Rates & central banks', about: 'What each bank is expected to do and what is already priced. The first currency question is always the policy path.' },
  { id: 'yields_curve', act: 'ccy', name: 'Yields & the curve', about: 'The level and shape behind those expectations: real yields, breakevens, the slope, the spread between one country and another.' },
  { id: 'macro_economy', act: 'ccy', name: 'The economy', about: 'What the data has actually said: prints against consensus, surprise indices, the trend in each economy.' },
  { id: 'cot_positioning', act: 'ccy', name: 'Positioning', about: 'Who is already in the trade. Read contrarian: a crowded side is a warning on the same side, not a reason for it.' },
  { id: 'vol_iv', act: 'asset', name: 'Volatility & implied vol', about: 'How far today can travel: the forecast range, implied against realised, where the day sits in its own distribution. Width, never direction.' },
  { id: 'options_oi', act: 'asset', name: 'Options & open interest', about: 'Where the size sits: strikes, walls, expiries, what dealers are likely holding around them.' },
  { id: 'levels_structure', act: 'asset', name: 'Levels & structure', about: 'Last, and only last, the chart: the session references, the confirmed swings, the lines the day will be measured against.' },
];
export const ANALYST_BY_ID = Object.fromEntries(ANALYSTS.map(a => [a.id, a]));

/** The acts, in the order a person works through them. */
export const ACTS = [
  { id: 'desk', title: 'You sit down', lede: 'Before a single price: is the desk actually working this morning, and what is it blind on?' },
  { id: 'know', title: 'What we already know', lede: 'The settled results, handed out first so nobody argues from folklore.' },
  { id: 'world', title: 'The world', lede: 'Top-down starts at the top: risk, plumbing, the diary. No market view yet.' },
  { id: 'world-debate', title: 'The argument about the world', lede: 'Two analysts take opposite sides on the same data, read each other, then a manager has to commit.' },
  { id: 'ccy', title: 'The currencies', lede: 'Given that world: policy, yields, data, positioning — one currency at a time.' },
  { id: 'ccy-debate', title: 'The argument about the currencies', lede: 'Stronger against weaker, per currency, then a ruling.' },
  { id: 'asset', title: 'The assets', lede: 'Only now the instruments: how far they can move, where the size is, and finally the chart.' },
  { id: 'asset-desks', title: 'The asset desks', lede: 'Each group turns the currency view into instrument views.' },
  { id: 'risk', title: 'The risk desk', lede: 'Three voices on the same book: aggressive, conservative, neutral.' },
  { id: 'redteam', title: 'The red team', lede: 'Someone whose only job is to attack the book before it is published.' },
  { id: 'book', title: 'The Head answers, and writes the book', lede: 'Every challenge answered on the record, then the cards.' },
  { id: 'afternoon', title: 'The afternoon', lede: 'The morning call does not survive the day untouched. At each fixed hour, and after each tier-1 print, every market is read again against the same six layers.' },
  { id: 'close', title: 'The close', lede: 'What the day did to the book, against what a shuffle of the same cards would have done.' },
];
export const ACT_BY_ID = Object.fromEntries(ACTS.map(a => [a.id, a]));

const arr = x => (Array.isArray(x) ? x : []);
const str = x => (typeof x === 'string' && x.trim() ? x.trim() : null);
const r2 = x => (typeof x === 'number' && Number.isFinite(x) ? +x.toFixed(2) : null);

// ── the honest badge ─────────────────────────────────────────────────────────
/**
 * One analyst's record, from the scorecard the desk already keeps. `slope` is hit(high conviction) - hit(low): negative means its confident
 * calls come off LESS often than its hedged ones, which is worth more than any single morning's reasoning.
 */
export function recordOf(scorecard, id) {
  const a = scorecard?.analysts?.[id];
  if (!a) return null;
  const b = a.buckets ?? {};
  return {
    days: a.days ?? null, calls: a.calls ?? null, decided: a.decided ?? null,
    hitRate: r2(a.hitRate), status: str(a.status),
    slope: r2(a.calibration?.slope), brierSkill: r2(a.calibration?.brierSkill),
    buckets: ['low', 'medium', 'high'].filter(k => b[k]?.n).map(k => ({ k, n: b[k].n, rate: r2(b[k].rate), stated: r2(b[k].stated) })),
    reads: str(a.status) === 'no clear edge'
      ? 'No clear edge on this record.'
      : a.hitRate != null ? `${Math.round(a.hitRate * 100)}% of its decided calls came off.` : 'Not enough decided calls yet.',
  };
}

// ── scenes ───────────────────────────────────────────────────────────────────
const scene = (o) => ({ kind: 'note', who: null, headline: null, body: [], evidence: [], ...o });

/** Act 0. What a person checks before reading anything: did the feeds land, and what is missing today. */
export function deskScene(run) {
  const h = run?.packHealth ?? {}, q = run?.dataQuality ?? {};
  const blind = arr(q.byAnalyst).filter(x => x && x.share != null && x.share < 0.8)
    .map(x => `${ANALYST_BY_ID[x.skill]?.name ?? x.skill}: ${x.usable} of ${x.total} feeds usable`);
  const body = [
    `${h.ok ?? '?'} of ${h.total ?? '?'} feeds landed clean; ${h.stale ?? 0} came back stale.`,
    q.usableShare != null ? `${Math.round(q.usableShare * 100)}% of what the analysts asked for was usable.` : null,
    q.decision ? `The run's own gate said: ${q.decision}${arr(q.reasons).length ? ` (${arr(q.reasons).join('; ')})` : ''}.` : null,
    arr(q.unknownAgeCritical).length ? `Age unknown on: ${arr(q.unknownAgeCritical).join(', ')}.` : null,
  ].filter(Boolean);
  return scene({
    kind: 'desk', act: 'desk', who: 'desk', whoLabel: 'The desk',
    headline: 'Switch the machine on and see what is broken.',
    about: 'A missing feed is never read as "nothing happened". It is carried forward as a gap with its reason, so a view built on a hole says so.',
    body, blind,
  });
}

/** An analyst's scene: what it was handed, what it wrote, what it could not see, and its own record. */
export function analystScene(run, id, scorecard) {
  const a = run?.analysts?.[id];
  const meta = ANALYST_BY_ID[id];
  if (!a || !meta) return null;
  const rep = a.report ?? {};
  return scene({
    kind: 'analyst', act: meta.act, who: id, whoLabel: meta.name, layer: a.layer ?? null,
    about: meta.about,
    ok: a.ok !== false,
    headline: str(rep.headline) ?? (a.ok === false ? 'This analyst failed this morning; its area was treated as unseen.' : null),
    confidence: str(rep.confidence),
    read: { feeds: a.input?.feeds ?? null, usable: a.input?.usable ?? null, evidence: arr(a.input?.evidence).length },
    points: arr(rep.points).map(p => ({ claim: str(p.claim), evidence: str(p.evidence), impact: p.impact && typeof p.impact === 'object' ? p.impact : null })),
    gaps: arr(rep.gaps).map(String),
    record: recordOf(scorecard, id),
  });
}

/** One side of a debate, as it opened and then as it answered. Both are stored, so both are shown: the change between them is the lesson. */
export function caseScenes(block, side, label, act) {
  const openings = block?.openings ?? {};
  const final = block?.[side]?.view ?? null;
  const open = openings?.[side] ?? null;
  const out = [];
  if (open) {
    out.push(scene({ kind: 'case', act, who: side, whoLabel: `${label} — opening`,
      about: 'Written without seeing the other side. This is the strongest honest case for this position on today\'s data.',
      headline: str(open.headline), cases: casesOf(open) }));
  }
  if (final) {
    out.push(scene({ kind: 'rebuttal', act, who: side, whoLabel: `${label} — rebuttal`,
      about: 'Now having read the other opening. What it concedes matters as much as what it attacks.',
      headline: str(final.rebuttal) ?? str(final.headline), cases: open ? [] : casesOf(final) }));
  }
  return out;
}
function casesOf(v) {
  const c = v?.cases;
  if (!c || typeof c !== 'object') return [];
  return Object.entries(c).map(([key, o]) => ({ key, argument: str(o?.argument), evidence: arr(o?.evidence).map(String) }));
}

/** The manager's ruling. A judge must commit: neutral only when the evidence really is balanced (pipeline spec rule 6). */
export function rulingScene(block, act, label) {
  const v = block?.view;
  if (!v) return scene({ kind: 'ruling', act, who: 'manager', whoLabel: label, ok: false,
    about: 'This ruling failed this morning, so the layer below it was read directly.', headline: null, body: [] });
  const bits = [];
  if (str(v.tone)) bits.push(`Tone: ${v.tone}`);
  if (str(v.conviction)) bits.push(`Conviction: ${v.conviction}`);
  // the currency ruling stores a table rather than a sentence, so its one-liner is read off the table it stored, never written for it
  const ccys = v.currencies && typeof v.currencies === 'object'
    ? Object.entries(v.currencies).map(([k, o]) => ({ ccy: k, bias: typeof o?.bias === 'number' ? o.bias : null, conviction: str(o?.conviction), why: str(o?.why), flip: str(o?.flip) }))
      .sort((a, b) => (b.bias ?? 0) - (a.bias ?? 0))
    : null;
  const fromTable = ccys?.length
    ? ccys.map(c => `${c.ccy} ${c.bias > 0 ? '+' : ''}${c.bias ?? '–'}`).join('  ')
    : null;
  return scene({ kind: 'ruling', act, who: 'manager', whoLabel: label,
    about: 'The manager weighs both cases and has to pick a side, sized by how clearly it wins.',
    headline: str(v.summary) ?? str(v.headline) ?? fromTable, tags: bits, currencies: ccys,
    ranking: arr(v.ranking).map(String),
    calls: v.calls && typeof v.calls === 'object' ? v.calls : null });
}

// ── the afternoon: the morning call, rechecked ──────────────────────────────
// The desk re-reads every market at fixed hours and after each tier-1 print (js/deskBiasProcess.js, the recheck
// schedule). A recheck is stored BESIDE the morning issue and never edits it, so the whole day is a record of what
// the desk thought at each hour and why it changed its mind -- or why it did not.
const STATUS_WORD = {
  ISSUED: 'issued', STAND_ASIDE: 'stood aside', ACTIVE: 'went active', CONFIRMED: 'confirmed', HOLD: 'held',
  FLIPPED: 'flipped', CLOSED: 'closed', INVALIDATED: 'invalidated',
};

/** One market's state at a slot, and the state it came from. */
export function marketAt(timeline, slotId) {
  const rows = arr(timeline);
  const i = rows.findIndex(r => r?.slot === slotId);
  if (i < 0) return null;
  return { cur: rows[i], prev: i > 0 ? rows[i - 1] : null };
}

/**
 * The afternoon, slot by slot. Each scene is one moment: what every market was read as, which of them changed, and
 * the reason the desk gave for each change. Counts are computed from the stored rows, never asserted.
 */
export function afternoonScenes(rechecks) {
  if (!rechecks || rechecks.empty || !isPlainObj(rechecks.markets)) return [];
  const markets = Object.entries(rechecks.markets);
  const slots = arr(rechecks.schedule).filter(s => s?.id).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const out = [];

  const first = markets[0]?.[1]?.timeline?.[0];
  if (first) {
    const issued = markets.map(([m, v]) => ({ market: m, ...(v?.timeline?.[0] ?? {}) })).filter(r => r.slot === 'morning');
    out.push(scene({ kind: 'recheck', act: 'afternoon', who: 'morning-call', whoLabel: 'The call the day is measured against',
      about: 'A separate, deterministic read from the desk run: six fixed layers per market, a rule-made call, and an AI analyst that may accept it or override it in writing. This is the thing the afternoon rechecks.',
      headline: `${issued.length} markets issued at ${String(first.at ?? '').slice(11, 16)} London.`,
      rows: issued.map(r => ({ market: r.market, status: r.status ?? null, dir: r.dir ?? null, conviction: r.conviction ?? null, by: r.by ?? null, reason: str(r.reason) })),
      changed: [] }));
  }

  for (const s of slots) {
    const rows = [];
    for (const [m, v] of markets) {
      const got = marketAt(v?.timeline, s.id);
      if (!got) continue;
      const { cur, prev } = got;
      const moved = !!prev && (prev.status !== cur.status || prev.dir !== cur.dir || prev.conviction !== cur.conviction);
      rows.push({ market: m, status: cur.status ?? null, dir: cur.dir ?? null, conviction: cur.conviction ?? null,
        by: cur.by ?? null, reason: str(cur.reason), moved,
        from: prev ? { status: prev.status ?? null, dir: prev.dir ?? null, conviction: prev.conviction ?? null } : null,
        reaction: cur.reaction ?? null });
    }
    if (!rows.length) continue;
    const changed = rows.filter(r => r.moved);
    const tally = {};
    for (const r of rows) tally[r.status ?? '—'] = (tally[r.status ?? '—'] ?? 0) + 1;
    const words = Object.entries(tally).map(([k, n]) => `${n} ${STATUS_WORD[k] ?? String(k).toLowerCase()}`).join(', ');
    out.push(scene({ kind: 'recheck', act: 'afternoon', who: s.id, whoLabel: slotLabel(s),
      about: s.kind === 'post-event'
        ? 'A tier-1 print has landed. Every market whose currencies it touches is read again, with the measured reaction in front of the analyst: a move that does not contradict the call is not a reason to change it.'
        : s.kind === 'review' ? 'The last read of the day, before the close.'
        : 'A fixed hour. Nothing has necessarily happened; the layers are read again anyway, because a process that only looks when something happens is not a process.',
      time: String(s.at ?? '').slice(11, 16), kind2: s.kind ?? null, state: s.state ?? null,
      headline: `${rows.length} markets read again: ${words}.` + (changed.length ? ` ${changed.length} changed.` : ' Nothing changed.'),
      rows, changed }));
  }
  return out;
}
function slotLabel(s) {
  const t = String(s.at ?? '').slice(11, 16);
  const base = s.id === 'london-open' ? 'London open' : s.id === 'ny-open' ? 'New York open' : s.id === 'review' ? 'End-of-day review'
    : /^post-event/.test(s.id) ? 'After the print' : s.id;
  return `${t} · ${base}`;
}

// ── the close ───────────────────────────────────────────────────────────────
/**
 * What the day did to the book, with the benchmark beside it. `S` is the size-weighted score in u (each market's own
 * forecast distance), and the placebo is the same cards with their directions shuffled: the number that says whether
 * the day beat luck. The reflection is the desk's own, written that evening.
 */
export function closeScenes(score) {
  if (!score || !score.score) return [];
  const s = score.score, r = score.reflection ?? null;
  const pb = s.placebo ?? null;
  const beat = isNum(s.S) && isNum(pb?.mean) ? s.S - pb.mean : null;
  const rows = [
    { key: 'Size-weighted', value: fix(s.S), note: 'the book as it was actually sized' },
    { key: 'Unweighted', value: fix(s.unweighted), note: 'every card counted the same' },
    ...(isNum(pb?.mean) ? [{ key: 'Placebo mean', value: fix(pb.mean), note: 'the same cards with their directions shuffled' }] : []),
    ...(isNum(pb?.p95) ? [{ key: 'Placebo 95th', value: fix(pb.p95), note: 'a good day for luck' }] : []),
    ...(isNum(s.drift) ? [{ key: 'Drift side', value: fix(s.drift), note: 'the tested drift, for the same day' }] : []),
    { key: 'Cards scored', value: `${s.scored ?? '—'} of ${s.live ?? '—'}`, note: 'live cards with a resolvable outcome' },
  ];
  const out = [scene({ kind: 'close', act: 'close', who: 'score', whoLabel: 'What the day did',
    about: 'One day is one draw. The placebo is on the same row so the number is never read alone, and a single day beating it is not evidence of anything.',
    headline: r?.headline ?? (isNum(s.S) ? `The book finished at ${fix(s.S)} u size-weighted.` : 'The day was scored.'),
    rows, beat: beat == null ? null : +beat.toFixed(4) })];
  if (r) {
    out.push(scene({ kind: 'close', act: 'close', who: 'reflection', whoLabel: 'What the desk made of it',
      about: 'Written that evening, on the day\'s own numbers. It is a reflection, not a result: nothing here has been tested.',
      headline: null,
      lists: [
        { title: 'What worked', items: arr(r.worked).map(noteOf) },
        { title: 'What failed', items: arr(r.failed).map(noteOf) },
        { title: 'Lessons it drew', items: arr(r.lessons).map(noteOf) },
        { title: 'What it will watch', items: arr(r.watch).map(noteOf) },
      ].filter(l => l.items.length) }));
  }
  return out;
}
/** A reflection line is sometimes a sentence and sometimes a row ({ lesson, scope, about, evidence }). Both become one shape. */
export function noteOf(x) {
  if (typeof x === 'string') return { text: x, tag: null, evidence: null };
  if (!x || typeof x !== 'object') return { text: String(x ?? ''), tag: null, evidence: null };
  const text = str(x.lesson) ?? str(x.text) ?? str(x.note) ?? str(x.headline) ?? '';
  const tag = [str(x.scope), str(x.about)].filter(Boolean).join(' · ') || null;
  return { text, tag, evidence: str(x.evidence) };
}
const isNum = x => typeof x === 'number' && Number.isFinite(x);
const isPlainObj = x => x && typeof x === 'object' && !Array.isArray(x);
const fix = x => (isNum(x) ? (x > 0 ? '+' : '') + x.toFixed(3) : '—');

// ── the whole morning ────────────────────────────────────────────────────────
/**
 * The run, as an ordered list of scenes. `commits` marks the two places a watcher should call it before the reveal: the global tone, and the
 * Head's rating on one market. Those indices point at the scene that answers them, so the page can gate it.
 */
export function buildReplay({ run, scorecard = null, rechecks = null, score = null, now = Date.now() } = {}) {
  if (!run || !run.date) throw new Error('no stored run');
  const scenes = [];
  const push = s => { if (s) { s.i = scenes.length; scenes.push(s); } };

  push(deskScene(run));
  for (const a of ANALYSTS.filter(x => x.act === 'know')) push(analystScene(run, a.id, scorecard));
  for (const a of ANALYSTS.filter(x => x.act === 'world')) push(analystScene(run, a.id, scorecard));

  const g = run.debate?.global;
  const gi = scenes.length;
  for (const s of caseScenes(g?.debate, 'risk_on', 'The risk-on case', 'world-debate')) push(s);
  for (const s of caseScenes(g?.debate, 'risk_off', 'The risk-off case', 'world-debate')) push(s);
  const gRuling = scenes.length;
  push(rulingScene(g, 'world-debate', 'The global ruling'));

  for (const a of ANALYSTS.filter(x => x.act === 'ccy')) push(analystScene(run, a.id, scorecard));
  const c = run.debate?.currency;
  for (const s of caseScenes(c?.debate, 'ccy_strengthen', 'The stronger case', 'ccy-debate')) push(s);
  for (const s of caseScenes(c?.debate, 'ccy_weaken', 'The weaker case', 'ccy-debate')) push(s);
  push(rulingScene(c, 'ccy-debate', 'The currency ruling'));

  for (const a of ANALYSTS.filter(x => x.act === 'asset')) push(analystScene(run, a.id, scorecard));

  for (const [group, blk] of Object.entries(run.debate?.assets ?? {})) {
    const v = blk?.view;
    push(scene({ kind: 'assetdesk', act: 'asset-desks', who: group, whoLabel: `${group.replace(/_/g, ' ')} desk`,
      about: 'Turns the currency view into instrument views. A pair is its two currencies; an index or a metal is the global view plus the dollar and rates.',
      ok: !!v, headline: str(v?.summary) ?? str(v?.headline) ?? (v ? null : 'This desk failed this morning.'),
      instruments: v?.instruments && typeof v.instruments === 'object'
        ? Object.entries(v.instruments).map(([k, o]) => ({ key: k, rating: str(o?.rating), conviction: str(o?.conviction), why: str(o?.why) })) : [] }));
  }

  for (const [who, blk] of Object.entries(run.debate?.risk ?? {})) {
    const v = blk?.view;
    push(scene({ kind: 'risk', act: 'risk', who, whoLabel: who.replace(/_/g, ' '),
      about: 'Three standing voices on the same book. They size and veto; they never create a position.',
      ok: !!v, headline: str(v?.headline),
      warnings: arr(v?.warnings).map(String),
      adjustments: arr(v?.adjustments).map(o => ({ target: str(o?.target), size: o?.size ?? null, veto: !!o?.veto, reason: str(o?.reason) })) }));
  }

  const rt = run.debate?.redTeam?.view;
  if (rt) {
    push(scene({ kind: 'redteam', act: 'redteam', who: 'red_team', whoLabel: 'The red team',
      about: 'Its only job is to attack the draft book. Every challenge has to be answered by name before the book is published.',
      headline: str(rt.headline),
      challenges: arr(rt.challenges).map(ch => ({ id: ch?.id ?? null, target: str(ch?.target), kind: str(ch?.kind), severity: str(ch?.severity), challenge: str(ch?.challenge), ask: str(ch?.ask) })) }));
  }

  const book = run.head?.book;
  if (book) {
    const answers = arr(book.redTeamAnswers).map(a => ({ id: a?.id ?? null, answer: str(a?.answer), changed: !!a?.changed }));
    if (answers.length) {
      push(scene({ kind: 'answer', act: 'book', who: 'head_of_desk', whoLabel: 'The Head answers the red team',
        about: 'A challenge may be answered and the card left alone — but the answer is on the record either way, and `changed` says whether it moved anything.',
        headline: `${answers.filter(a => a.changed).length} of ${answers.length} challenges changed a card.`, answers }));
    }
    const cards = Object.entries(book.instruments ?? {}).map(([key, o]) => ({
      key, rating: str(o?.rating), conviction: str(o?.conviction), why: str(o?.why), size: o?.size ?? null,
      invalidation: str(o?.invalidation), plan: o?.plan && typeof o.plan === 'object' ? o.plan : null }));
    push(scene({ kind: 'book', act: 'book', who: 'head_of_desk', whoLabel: 'The book',
      about: 'One card per market, each with the reason it exists and the level that would say it is wrong. The rule the desk keeps: the engines give permission, the analysts give context — a card may be sized down by an argument, never conjured by one.',
      headline: str(book.headline), cards,
      currencies: book.currencies && typeof book.currencies === 'object' ? book.currencies : null,
      exposure: book.exposure ?? null, risks: arr(book.risks).map(String), gaps: arr(book.gaps).map(String) }));
  }

  for (const s of afternoonScenes(rechecks)) push(s);
  for (const s of closeScenes(score)) push(s);

  const acts = ACTS.filter(a => scenes.some(s => s.act === a.id));
  return {
    date: run.date, version: VERSION, runVersion: run.version ?? null, asOf: new Date(now).toISOString(),
    startedAt: run.startedAt ?? null, finishedAt: run.finishedAt ?? null, packBuiltAt: run.packBuiltAt ?? null,
    mode: run.mode ?? null, trigger: run.trigger ?? null, rolesHash: run.rolesHash ?? null,
    minutes: run.startedAt && run.finishedAt ? Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 60000) : null,
    scenes, acts,
    commits: [
      { id: 'tone', at: gRuling, after: gi, question: 'Before the ruling: was this a risk-on or a risk-off morning?', options: ['risk_on', 'risk_off', 'mixed'] },
    ],
    cast: ANALYSTS.map(a => ({ id: a.id, name: a.name, act: a.act, record: recordOf(scorecard, a.id) })),
    scorecard: scorecard ? { days: scorecard.days ?? null, from: scorecard.from ?? null, to: scorecard.to ?? null, label: str(scorecard.label) } : null,
    orderNote: ORDER_NOTE, notProven: NOT_PROVEN,
    failed: arr(run.failed).map(String),
  };
}
