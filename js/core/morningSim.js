// js/core/morningSim.js: CORE BRAIN, layer 6 (a view). Surface: THE MORNING, LIVE — the desk as a room you sit in.
//
// WHY THIS FILE EXISTS. Three builds of "The Morning, Replayed" rendered a stored desk run as a DOCUMENT: prose first,
// then data panels, then panels with highlights. The owner read all three the same way (2026-12-16: "its like reading a
// book each morning, was thinking it would be like a simulation and i would see charts opening and highlighting, notes
// being taken of key things found usefuly in 3d"). The fault was never the content — the numbers were real and traced —
// it was that a page paced by the reader's scroll is a document however it is styled. A simulation is paced by a CLOCK,
// has a PLACE, and leaves a RECORD behind it as it goes.
//
// So this file does not describe the morning. It writes a SHOT LIST: for each thing the desk looked at, which monitor it
// came up on, what is drawn on that monitor, where the highlight lands, what sentence goes under it, what gets written on
// the notes wall, and how long the camera stays. morning-sim.html mounts that shot list in a 3D room (three.js r160,
// vendored; the same engine the Jarvis holograms use) and plays it.
//
// WHAT IS REAL AND WHAT IS STAGED. Honesty matters more here than anywhere, because a simulation LOOKS like a recording.
//   REAL    every number, every panel, every claim, every feed id, the run's own start and finish stamps, which figures
//           were located in the feed they were cited from and which were not. All of it out of desk_run_<date> and
//           desk_pack_<date> through js/core/deskView.js. Nothing is generated and nothing is paraphrased.
//   STAGED  the room. Which monitor a feed comes up on, the order the camera visits them, how long it dwells, where the
//           notes stack. No desk recorded a screen layout or a cursor path, so these are this file's choices. `STAGING`
//           says so in the payload and the page prints it.
// A sim that let those two blur would be worse than the document it replaces.
//
// CITATIONS ARE NOT ALL FEEDS. An analyst's `evidence` field is free text and holds three different kinds of thing: a
// pack feed ("global-read"), an Evidence Book entry id ("surprise-size-pooled-fx"), and a series or field name inside a
// feed ("BAMLH0A3HYC", "rrp"). The replay page showed all three as a feed that was missing from the pack, which reads as
// a hole in the data when two of the three are nothing of the kind. `citationKind` tells them apart, so a monitor that
// stays dark says WHY it is dark.
//
// Pure: no fetch, no clock, no KV (pass the run, the pack-backed beats and the evidence ids). Tested in js/core/morningSim.test.mjs.

export const DATASET = 'morning-sim', VERSION = 'core-ms-2';

export const STAGING = 'Every number, panel, claim and feed id here is out of the stored run and its stored data pack. '
  + 'The ROOM is not: no desk recorded a screen layout, a camera path or how long anyone looked at anything, so which '
  + 'monitor a feed comes up on, the order they are visited and the dwell times are this page\'s staging, chosen to be '
  + 'readable. The clock is the run\'s own start and finish stamps, interpolated across the beats.';

/** The wall: six monitors, three across and two down, plus the notes board to their right. Slots are positions, not feeds — a feed is assigned one. */
export const MONITORS = [
  { slot: 0, col: 0, row: 0 }, { slot: 1, col: 1, row: 0 }, { slot: 2, col: 2, row: 0 },
  { slot: 3, col: 0, row: 1 }, { slot: 4, col: 1, row: 1 }, { slot: 5, col: 2, row: 1 },
];
export const N_MONITORS = MONITORS.length;

const DWELL_MIN = 3.0, DWELL_MAX = 11.0, DWELL_PER_ROW = 0.42, DWELL_BASE = 2.6, DWELL_PER_WORD = 0.055;
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const arr = x => (Array.isArray(x) ? x : []);
const str = x => (typeof x === 'string' && x.trim() ? x.trim() : null);

/**
 * A citation cleaned up. The field is hand-written, so it arrives with stray brackets ("BAMLH0A3HYC)", "byRegime)"),
 * trailing punctuation and doubled spaces. Only the wrapping is removed; the token itself is never rewritten.
 */
export function cleanCite(s) {
  let v = String(s ?? '').trim().replace(/\s+/g, ' ');
  for (let i = 0; i < 4 && v; i++) {
    const before = v;
    v = v.replace(/^[([{<]+/, '').replace(/[)\]}>]+$/, '').replace(/[.,;:]+$/, '').trim();
    if (v === before) break;
  }
  return v;
}

/**
 * What kind of thing was cited.
 *   feed      the pack holds it (possibly under a shorter id, with a row inside it)
 *   evidence  an Evidence Book entry id — a RESULT being leaned on, not data being read
 *   series    looks like a data-provider series code (FRED, ICE BofA): a series inside some feed, named directly
 *   field     a field name inside a feed the point also cited ("rrp", "swaplines", "byRegime")
 *   unknown   none of the above
 * `feedIds` are the pack ids available to this analyst; `evidenceIds` the Evidence Book's own ids.
 */
export function citationKind(cited, { feedIds = [], evidenceIds = [] } = {}) {
  const c = cleanCite(cited);
  if (!c) return { kind: 'unknown', id: null, why: 'nothing was named' };
  const ids = Array.isArray(feedIds) ? feedIds : Object.keys(feedIds ?? {});
  if (ids.includes(c)) return { kind: 'feed', id: c, within: null, why: null };
  const pre = ids.filter(id => c.startsWith(id + ' ') || c.startsWith(id + '/') || c.startsWith(id + ':')).sort((a, b) => b.length - a.length)[0];
  if (pre) return { kind: 'feed', id: pre, within: c.slice(pre.length).trim() || null, why: null };
  const head = c.split(/\s+/)[0];
  if (ids.includes(head)) return { kind: 'feed', id: head, within: c.split(/\s+/).slice(1).join(' ') || null, why: null };
  const ev = new Set(Array.isArray(evidenceIds) ? evidenceIds : []);
  if (ev.has(c)) return { kind: 'evidence', id: c, why: 'an Evidence Book entry: a banked result being leaned on, not a feed being read' };
  if (ev.has(head)) return { kind: 'evidence', id: head, why: 'an Evidence Book entry: a banked result being leaned on, not a feed being read' };
  if (/^[A-Z][A-Z0-9]{5,}$/.test(c)) return { kind: 'series', id: c, why: 'a data-provider series code, read inside one of the other feeds rather than fetched on its own' };
  if (/^[a-z][A-Za-z0-9]*$/.test(c) && c.length <= 24) return { kind: 'field', id: c, why: 'a field inside one of the other feeds this point cited, not a feed of its own' };
  return { kind: 'unknown', id: c, why: 'not a pack feed, an Evidence Book id, or a series code' };
}

/** How many rows a panel puts on a screen — what the dwell is paid for. */
export function panelRows(p) {
  if (!isObj(p)) return 0;
  if (p.kind === 'bars') return arr(p.items).length;
  if (p.kind === 'rows') return arr(p.items).length;
  if (p.kind === 'kv') return arr(p.items).length;
  if (p.kind === 'quotes') return arr(p.items).length * 2;      // a sentence takes about two rows of reading
  if (p.kind === 'series') return Math.min(6, Math.ceil(arr(p.points).length / 20));
  return 0;
}

/** Seconds the camera holds a shot: reading time for what is on the screen and in the caption, clamped. */
export function dwellOf({ panels = [], words = 0 } = {}) {
  const rows = arr(panels).reduce((s, p) => s + panelRows(p), 0);
  const v = DWELL_BASE + rows * DWELL_PER_ROW + Math.max(0, words) * DWELL_PER_WORD;
  return +Math.max(DWELL_MIN, Math.min(DWELL_MAX, v)).toFixed(2);
}

/**
 * Which monitor a feed comes up on. A feed keeps its slot for as long as it is on the wall, so coming back to
 * `desk-watch` lights the same screen again — that is how a person works. When every slot is taken the one not
 * looked at longest is reused, and the shot records `replaces` so the page can power that screen down first.
 */
export function assignMonitors(reads, n = N_MONITORS) {
  const of = new Map(), last = new Map();
  let t = 0;
  return arr(reads).map(r => {
    const key = r.feedId ?? r.cited;
    t += 1;
    if (of.has(key)) { last.set(key, t); return { ...r, slot: of.get(key), fresh: false, replaces: null }; }
    if (of.size < n) { const slot = of.size; of.set(key, slot); last.set(key, t); return { ...r, slot, fresh: true, replaces: null }; }
    let victim = null, oldest = Infinity;
    for (const [k, s] of of) { const u = last.get(k) ?? 0; if (u < oldest) { oldest = u; victim = k; } }
    const slot = of.get(victim); of.delete(victim); last.delete(victim);
    of.set(key, slot); last.set(key, t);
    return { ...r, slot, fresh: true, replaces: victim };
  });
}

/** The run's own clock across the shots: `from` at the first, `to` at the last, as an ISO stamp and a London HH:MM:SS label. */
export function clockAt(i, of, { from, to } = {}) {
  const a = Date.parse(from ?? ''), b = Date.parse(to ?? '');
  if (!Number.isFinite(a)) return { ms: null, iso: null, label: null };
  const span = Number.isFinite(b) && b > a ? b - a : 0;
  const ms = a + (of > 1 ? span * (i / (of - 1)) : 0);
  return { ms, iso: new Date(ms).toISOString(), label: londonClock(ms) };
}

/** HH:MM:SS on the London wall clock (the desk's own clock; the run stamps are UTC). */
export function londonClock(ms) {
  if (!Number.isFinite(ms)) return null;
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    .formatToParts(new Date(ms)).reduce((o, x) => (o[x.type] = x.value, o), {});
  return `${p.hour}:${p.minute}:${p.second}`;
}

/**
 * The sentence that goes on the notes wall. Not a summary: the analyst's own finding, cut at its first clause so it
 * fits a card, with the figure that was actually located in the data kept at the front where there is one.
 */
export function noteOf({ found, marks = [], feedId } = {}) {
  const text = String(found ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const cut = text.length <= 150 ? text : (() => {
    const stop = [', ', '; ', ' — ', ' – '].map(s => text.indexOf(s, 60)).filter(i => i > 0 && i < 150).sort((a, b) => a - b)[0];
    return stop ? text.slice(0, stop) : text.slice(0, 147).replace(/\s\S*$/, '') + '…';
  })();
  const m = arr(marks).filter(x => x && x.value !== undefined && x.value !== null).slice(0, 1)[0];
  return { text: cut, figure: m ? String(m.value) : null, where: m?.path ?? null, from: feedId ?? null };
}

/** Where the highlight lands on a screen: the panel, the item inside it and the value, for every located figure the panel carries. */
export function marksOf(panels) {
  const out = [];
  arr(panels).forEach((p, pi) => {
    if (p?.kind === 'bars' || p?.kind === 'kv') {
      arr(p.items).forEach((it, ii) => { if (it?.hot) out.push({ panel: pi, kind: p.kind, row: ii, key: it.key, value: it.value, path: it.path ?? p.path ?? null }); });
    } else if (p?.kind === 'rows') {
      arr(p.items).forEach((it, ii) => arr(it.cells).forEach((c, ci) => { if (c?.hot) out.push({ panel: pi, kind: 'rows', row: ii, col: ci, value: c.v, path: p.path ?? null }); }));
    } else if (p?.kind === 'series' && p.hot) {
      out.push({ panel: pi, kind: 'series', row: null, key: p.title, value: null, path: p.path ?? null });
    } else if (p?.kind === 'quotes') {
      arr(p.items).forEach((it, ii) => out.push({ panel: pi, kind: 'quotes', row: ii, key: it.path, value: it.token, path: it.path ?? null, asText: true }));
    }
  });
  // ONE MARK PER FIGURE. The same value is often traced into several panels of the same pruned tree (`57` landed in
  // three sibling objects on 2026-12-15), and counting those as three highlights overstates what the screen shows.
  const seen = new Set();
  return out.filter(m => { const k = `${m.value}|${m.path}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

// ── WHAT EACH NOTE LEANS ON (owner, 2026-12-20: "overwhelmed by data and don't know what is good or bad") ─────────────
// A note on the wall is an analyst's finding. Some findings cite an Evidence Book entry: a relationship this desk has
// TESTED. Most cite only a feed: a number that was read, with no test behind what it is taken to mean. The grade says
// which, in the Evidence Book's own verdict words, so the wall shows what to give weight to. It grades what the note
// LEANS ON, never the note: a finding that cites a passed result is not itself a passed result.
export const GRADES = {
  validated: { word: 'TESTED · PASSED', means: 'leans on a banked result that passed its registered test' },
  context: { word: 'BASE RATE', means: 'leans on a banked base rate or description, not a prediction' },
  underpowered: { word: 'TESTED · COULD NOT TELL', means: 'leans on a test that could not tell either way' },
  null: { word: 'TESTED · NOTHING FOUND', means: 'names a relationship that was tested here and found nothing' },
  reading: { word: 'A READING · NOT TESTED', means: 'a number that was read; nothing banked says what it leads to' },
};
const GRADE_ORDER = ['validated', 'context', 'underpowered', 'null'];
export const GRADE_NOTE = 'The grade is about what a note leans on, not the note itself. TESTED · PASSED means it cites a result in '
  + 'the Evidence Book that passed its registered test; most of those say how far a market tends to move, not which way. '
  + 'A READING is a real number with no banked test behind what it is taken to mean.';

/**
 * The grade of one note. `cited` = the Evidence Book ids the beat cited; `evidence` = { id: { verdict, use } }.
 * `kind` is the strongest thing cited (passed, then base rate, then could-not-tell, then nothing-found), or 'reading' when
 * no banked result was cited; `entries` lists every cited result with its verdict and its own "use" line.
 */
export function gradeOf(cited, evidence = {}) {
  const seen = new Set(), entries = [];
  for (const id of arr(cited)) { const e = isObj(evidence) ? evidence[id] : null; if (!e || seen.has(id) || !GRADES[e.verdict] || e.verdict === 'reading') continue; seen.add(id); entries.push({ id, verdict: e.verdict, use: str(e.use) }); }
  entries.sort((a, b) => GRADE_ORDER.indexOf(a.verdict) - GRADE_ORDER.indexOf(b.verdict));
  const kind = entries[0]?.verdict ?? 'reading';
  return { kind, word: GRADES[kind].word, means: GRADES[kind].means, entries };
}

/**
 * The shot list for one act.
 *
 * `analysts` is, in the order they are visited, `{ id, name, about, headline, confidence, gaps, beats }` where `beats`
 * is what GET /api/core/morning-replay/beats returns for that analyst — each beat already carrying its claim, its
 * caption and, per cited feed, the pruned panels and which figures were located. Nothing here re-reads the pack.
 */
export function shotList({ act, analysts = [], run = {}, evidenceIds = [], evidence = {}, monitors = N_MONITORS } = {}) {
  const reads = [];
  for (const a of arr(analysts)) {
    const feedIds = [...new Set(arr(a.beats).flatMap(b => arr(b.feeds).map(f => f.resolved).filter(Boolean)))];
    reads.push({ type: 'analyst', who: a.id, whoName: a.name ?? a.id, about: a.about ?? null,
      headline: str(a.headline), confidence: a.confidence ?? null, gaps: arr(a.gaps), beats: arr(a.beats).length,
      quoted: a.quoted ?? null, located: a.located ?? null, feedId: null, cited: null });
    arr(a.beats).forEach(b => {
      const cites = arr(b.feeds).map(f => ({ f, c: citationKind(f.feed, { feedIds, evidenceIds }) }))
        .map(x => ({ ...x, live: !x.f.missing && x.c.kind === 'feed' }));
      const live = cites.filter(x => x.live), dark = cites.filter(x => !x.live);
      // WHAT IS NOT A FEED DOES NOT GET A BLANK SCREEN OF ITS OWN. An Evidence Book id or a series code cited beside a
      // feed belongs NEXT TO the reading, not instead of it — seventeen of the world act's fifty-six reads were dark
      // cards, a third of the runtime spent on screens that say "this is not a feed". A beat with nothing live keeps
      // one card, because "this point rests entirely on banked results" is itself worth seeing.
      const aside = dark.map(x => ({ cited: cleanCite(x.f.feed), kind: x.c.kind, why: x.c.why }));
      const shown = live.length ? live : dark.slice(0, 1);
      shown.forEach((x, fi) => {
        const isLive = x.live;
        const panels = isLive ? arr(x.f.panels) : [];
        const marks = marksOf(panels);
        reads.push({
          type: 'read', who: a.id, whoName: a.name ?? a.id,
          beat: b.n, of: b.of, lead: fi === 0, feedsInBeat: shown.length,
          cited: cleanCite(x.f.feed), feedId: isLive ? (x.f.resolved ?? x.c.id) : null, within: x.f.within ?? x.c.within ?? null,
          state: isLive ? 'ok' : x.c.kind, why: isLive ? null : (x.c.why ?? 'this feed is not in the pack for this analyst'),
          panels, panelsOf: x.f.panelsOf ?? panels.length, showing: x.f.showing ?? null,
          looking: b.caption?.looking ?? null, found: fi === 0 ? (b.caption?.found ?? null) : null,
          claim: fi === 0 ? (b.claim ?? null) : null, impact: fi === 0 ? (b.impact ?? null) : null,
          alsoCited: fi === 0 && live.length ? aside : [],
          evCited: fi === 0 ? cites.filter(c => c.c.kind === 'evidence').map(c => c.c.id) : [],
          marks, quoted: b.quoted ?? 0, located: b.located ?? 0, unlocated: arr(b.unlocated),
        });
      });
    });
    reads.push({ type: 'verdict', who: a.id, whoName: a.name ?? a.id, headline: str(a.headline), confidence: a.confidence ?? null, gaps: arr(a.gaps), feedId: null, cited: null });
  }

  const placed = assignMonitors(reads.filter(r => r.type === 'read' && r.state === 'ok'), monitors);
  const byIdx = new Map(); let k = 0;
  reads.forEach((r, i) => { if (r.type === 'read' && r.state === 'ok') byIdx.set(i, placed[k++]); });

  const of = reads.length;
  const shots = reads.map((r, i) => {
    const p = byIdx.get(i) ?? null;
    const words = String(r.found ?? r.headline ?? r.about ?? '').split(/\s+/).filter(Boolean).length;
    const dwell = r.type === 'read'
      ? (r.state === 'ok' ? dwellOf({ panels: r.panels, words }) : 3.4)
      : r.type === 'analyst' ? 5.0 : dwellOf({ panels: [], words });
    const note0 = r.type === 'read' && r.lead ? noteOf({ found: r.found, marks: r.marks, feedId: r.feedId }) : null;
    const note = note0 ? { ...note0, grade: gradeOf(r.evCited, evidence) } : null;
    return {
      n: i + 1, of, act, kind: r.type,
      framing: r.type === 'read' && p ? { target: 'monitor', slot: p.slot } : { target: 'wall', slot: null },
      slot: p?.slot ?? null, fresh: p?.fresh ?? false, replaces: p?.replaces ?? null,
      clock: clockAt(i, of, { from: run.startedAt, to: run.finishedAt }),
      dwell, note, ...r,
    };
  });

  const focus = { notes: 0, validated: 0, context: 0, underpowered: 0, null: 0, reading: 0 };
  for (const s of shots) if (s.note) { focus.notes++; focus[s.note.grade.kind]++; }

  return {
    act, shots, monitors, focus, gradeNote: GRADE_NOTE,
    reads: shots.filter(s => s.kind === 'read').length,
    dark: shots.filter(s => s.kind === 'read' && s.state !== 'ok').length,
    runtime: +shots.reduce((s, x) => s + x.dwell, 0).toFixed(1),
    staging: STAGING,
  };
}

export const QUALITY_NOTE = 'A view over a stored run and its stored pack. It computes no market number of its own.';
