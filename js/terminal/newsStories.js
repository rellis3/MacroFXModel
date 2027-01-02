/**
 * The wire grouped by STORY (site review 2026-12-29: 75 headlines on the News tab, most of them the same story, none grouped; the same again on Today > The wire).
 *
 * A story is a run of headlines that name the same thing: a place, a company, a person, an event. It is found from the titles alone, by rule, with no model call:
 *   1. every title is cut into words; the wire's everyday vocabulary (dollar, stocks, Fed, rises, today...) is set aside, as are numbers and short words;
 *   2. a word is a NAME when it is written with a capital nearly every time it is not the first word of its title (Reuters and the FX wires write in sentence case,
 *      so "strikes" fails and "Cuba" passes), and it appears in at least `minCount` headlines;
 *   3. each headline joins the most-used name it carries; headlines of one name more than `hours` apart from the rest are a separate run;
 *   4. a run of `minCount` or more is one story. Everything else stays a single headline. Nothing is dropped: every headline is in exactly one entry.
 *
 *   groupStories(items, opts)  [{ story: true, key, label, count, firstMs, lastMs, latest, items } | { story: false, latest, items: [h] }], newest first
 *
 * With `topics` (the News tab), what is left after the names is gathered by subject (the Fed minutes, the Fed, other central banks, oil, gold, shares): on 1 Jan 2027, 45 of 76 loose headlines
 * were about one document. A subject needs `minCount` headlines too, and each headline is still in exactly one entry.
 *
 * Pure: no DOM, no fetch. Tested in js/terminal/newsStories.test.mjs.
 */

// the wire's everyday words: never a story on their own
const STOP = new Set(('about above after again against ahead amid among analysis analyst analysts around asia asian back bank banks bears bearish before below bets between bitcoin bond bonds breaking bulls bullish '
  + 'business calls central chart charts china chinese close closes company could crude crypto currency daily data deal december dollar down dow drops durable early earnings economy economic edges ends equities equity '
  + 'euro europe european ether ethereum expected explainer exclusive extends falls fall fell fed federal financial first focus forecast forex friday from fresh fund funds futures gains global gold growth heads here '
  + 'higher highs hike hikes hits holds index inflation into investor investors january jobs just keep know last latest live london lower lows major market markets monday money more most nasdaq near news next november '
  + 'october oil open opens outlook over pound points policy premarket president price prices rally rate rates reserve report reuters rise rises rose risk russell says said sees sell selloff september set share shares '
  + 'should silver since slides slips some stock stocks still street sterling sunday take than that their there these they this thursday today trade trader traders trading treasury treasuries tuesday update under until '
  + 'wall watch wednesday week weekly what when where which while will with would wrap year years yen yield yields york your trump biden powell lagarde america american americans united states state british britain '
  + 'japan japanese canada canadian australia australian zealand swiss switzerland germany german france french italy white house world could shows amid after gets make makes may might new why how who top best '
  + 'bell open opening franc loonie aussie kiwi saturday february march april june july august stoxx nikkei ftse dax spx btc eth usd eur gbp jpy aud nzd cad chf wti brent fomc ecb boe boj rba rbnz snb boc pboc').split(/\s+/));

const tokens = title => String(title ?? '').replace(/[’']s\b/g, '').split(/[^A-Za-zÀ-ÿ0-9]+/).filter(Boolean);
const norm = w => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const cap = w => /^[A-ZÀ-Ý]/.test(w);

/**
 * @param items  headlines: { title, ms, ... } in any order
 * @param hours  a headline more than this far from every other headline of the same name starts its own run (default 36)
 * @param minCount  the fewest headlines that make a story (default 3)
 * @param capShare  how often a word must carry a capital, when it is not the first word, to count as a name (default 0.9)
 */
export const TOPICS = [['fed-minutes', 'The Fed\u2019s minutes', /\b(fed|fomc|federal reserve)\b.*\bminutes\b|\bminutes\b.*\b(fed|fomc)\b|\bfomc minutes\b|\bahead of minutes\b/i], ['fed', 'The Fed and US rates', /\bfed\b|\bfomc\b|federal reserve|treasury yields?|us yields?/i],
  ['cb', 'Other central banks', /\b(ecb|boe|boj|boc|rba|rbnz|snb|pboc)\b|bank of (england|japan|canada)|central bank/i], ['oil', 'Oil', /\b(oil|crude|brent|wti|opec)\b/i], ['gold', 'Gold and metals', /\b(gold|silver|copper|platinum)\b/i], ['shares', 'Shares', /\b(stocks?|shares|equities|wall street|nasdaq|dow|s&p|ftse|dax|nikkei|stoxx)\b/i]];
export function groupStories(items, { hours = 36, minCount = 3, capShare = 0.9, topics = false } = {}) {
  const list = [...(items ?? [])].filter(h => h && h.title).sort((a, b) => (b.ms ?? 0) - (a.ms ?? 0));
  // 1. words per headline, and how each word is written across the wire
  const seen = new Map();   // word -> { df, capN, n (not-first occurrences), forms: Map }
  const perItem = list.map(h => {
    const ws = tokens(h.title), set = new Set();
    ws.forEach((w, i) => {
      const k = norm(w); if (k.length < 4 || /^\d/.test(k) || STOP.has(k)) return;
      const s = seen.get(k) ?? { df: 0, capN: 0, n: 0, forms: new Map() };
      if (!set.has(k)) { s.df++; set.add(k); }
      if (i > 0) { s.n++; if (cap(w)) s.capN++; }
      s.forms.set(w, (s.forms.get(w) ?? 0) + 1);
      seen.set(k, s);
    });
    return set;
  });
  // "Cuban" and "strikes" read as "Cuba" and "strike" when the shorter word is on the wire too
  const base = k => { for (const cut of [1, 2]) { const b = k.slice(0, -cut); if (b.length >= 4 && seen.has(b) && (k.endsWith('s') || k.endsWith('n') || k.endsWith('es'))) return b; } return k; };
  const merged = new Map();
  for (const [k, s] of seen) { const b = base(k), m = merged.get(b) ?? { capN: 0, n: 0, forms: new Map(), members: new Set() }; m.capN += s.capN; m.n += s.n; for (const [f, c] of s.forms) m.forms.set(f, (m.forms.get(f) ?? 0) + c); m.members.add(k); merged.set(b, m); }
  const wordsOf = perItem.map(set => new Set([...set].map(base)));
  const df = new Map(); for (const set of wordsOf) for (const k of set) df.set(k, (df.get(k) ?? 0) + 1);
  // 2. names: capitalised nearly every time, in enough headlines
  const names = [...merged.entries()].filter(([k, m]) => (df.get(k) ?? 0) >= minCount && m.n >= 2 && m.capN / m.n >= capShare).map(([k]) => k)
    .sort((a, b) => df.get(b) - df.get(a) || a.localeCompare(b));
  // 3. each headline joins its most-used name; a name's headlines are cut into runs by the time gap
  const taken = new Array(list.length).fill(null), out = [];
  for (const name of names) {
    const idx = []; wordsOf.forEach((set, i) => { if (taken[i] == null && set.has(name)) idx.push(i); });
    let run = [];
    const flush = () => {
      if (run.length >= minCount) {
        const hs = run.map(i => list[i]);
        // the label: the name as the wire writes it most, and the word that most often travels with it
        const form = [...merged.get(name).forms.entries()].filter(([f]) => cap(f) && norm(f) === name).sort((a, b) => b[1] - a[1])[0]?.[0] ?? [...merged.get(name).forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
        const co = new Map(); for (const i of run) for (const k of wordsOf[i]) if (k !== name) co.set(k, (co.get(k) ?? 0) + 1);
        const mateKey = [...co.entries()].filter(([, c]) => c >= Math.max(2, run.length * 0.3)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
        // a name with nothing travelling with it ("India": a chess title, a bank, a currency) is a country in the news, not a story: its headlines stay on their own
        if (!mateKey) { run = []; return; }
        const mm = merged.get(mateKey), mateName = mm.n >= 2 && mm.capN / mm.n >= capShare;
        const mate = mateName ? ([...mm.forms.entries()].filter(([f]) => cap(f) && norm(f) === mateKey).sort((a, b) => b[1] - a[1])[0]?.[0] ?? mateKey) : mateKey;
        for (const i of run) taken[i] = name;
        out.push({ story: true, key: `${name}:${hs.at(-1).ms ?? 0}`, name: form, mate, label: `${form} · ${mate}`, count: hs.length, firstMs: hs.at(-1).ms ?? null, lastMs: hs[0].ms ?? null, latest: hs[0], items: hs });
      }
      run = [];
    };
    for (const i of idx) {   // newest first
      if (run.length && (list[run.at(-1)].ms ?? 0) - (list[i].ms ?? 0) > hours * 3600e3) flush();
      run.push(i);
    }
    flush();
  }
  if (topics) for (const [id, label, re] of TOPICS) {
    const idx = list.map((h, i) => i).filter(i => taken[i] == null && re.test(list[i].title)); if (idx.length < minCount) continue;
    for (const i of idx) taken[i] = id; const hs = idx.map(i => list[i]);
    out.push({ story: true, topic: true, key: `topic:${id}`, name: id, mate: null, label, count: hs.length, firstMs: hs.at(-1).ms ?? null, lastMs: hs[0].ms ?? null, latest: hs[0], items: hs });
  }
  list.forEach((h, i) => { if (taken[i] == null) out.push({ story: false, latest: h, items: [h], lastMs: h.ms ?? null }); });
  return out.sort((a, b) => (b.lastMs ?? 0) - (a.lastMs ?? 0));
}

/** The count line: how many headlines, and that a story's are grouped. */
export function storyCountText(entries) {
  const st = entries.filter(e => e.story), n = entries.reduce((a, e) => a + e.items.length, 0);
  if (!st.length) return `${n} headline${n === 1 ? '' : 's'}`;
  return `${n} headlines, those on one story grouped together`;
}
