// js/learnClasses.js: what a learner (the shared education login) gets of the narrated classes. Pure: no fetch, no env, no fs. Tests: js/learnClasses.test.mjs.
//
// Four sets of lessons, told apart by the start of the slug, and kept apart everywhere (owner 2026-12-26):
//   theory         the Theory Lab itself. Learners can have these.
//   action         the owner's own "From Analysis to Action" lessons. Owner only, always.
//   cog            the COG hub classes (cog/lessons/). Owner only, always: they teach from a paid course licensed to the owner.
//   institutional  the Institutional Methods set. Owner only unless the server opens the set (HIDE_INSTITUTIONAL_METHODS=0).
//
// The theory classes were written for the owner: most have a "What our tests found" part, and some lines name the desk's own tools or results. The written
// lessons hide the same material between DESK markers. learnerClass() cuts those parts out of the script, learnerTiming() out of the timings, and `skip` tells
// the player (theory-lab/assets/class.js) which stretches of the recording to jump. The recording itself is one file and is not cut.

export const classSet = slug => /^action-/.test(slug) ? 'action' : /^cog-/.test(slug) ? 'cog' : /^institutional-/.test(slug) ? 'institutional' : 'theory';
export const learnerMay = (slug, { institutional = false } = {}) => { const s = classSet(slug); return s === 'theory' || (s === 'institutional' && institutional); };

/** What a learner is asking for under /theory-lab/class/: { kind, slug }, or null for anything that is not one of the four plain kinds of file. */
export function classFile(p) {
  const m = /^\/theory-lab\/class\/(?:(audio)\/)?([a-z0-9]+(?:-[a-z0-9]+)*)(\.timing\.json|\.json|\.m4a)$/.exec(p);
  if (!m || (m[1] === 'audio') !== (m[3] === '.m4a')) return null;
  if (m[2] === 'index' && m[3] === '.json') return { kind: 'index' };
  return m[2] === 'manifest' ? null : { kind: m[1] ?? (m[3] === '.json' ? 'script' : 'timing'), slug: m[2] };
}

const TITLE = /\bour (?:own )?(?:tests?|desk|repo|reports|data)\b|\bthis (?:desk|repo|project)\b|\bdesk tests?\b|\bhere: |\bhere$|\bnot tested here\b|\bon this site\b/i;
const LINE = new RegExp([
  String.raw`\b(?:this|our|our own) (?:desk|project|site)\b`, String.raw`\b(?:this|our) repo\b(?! (?:rate|trade|market|loan))`, String.raw`\bthe repo (?:has|doesn't|does not|code)\b`,
  String.raw`\bour (?:own )?(?:tests?|data|stud(?:y|ies)|evidence|ledger|stats|reports|house rule|own machine)\b`, String.raw`\bevidence (?:ledger|book)\b`, String.raw`\bdesk('s)? (?:own )?(?:tests?|ledger|verdicts?|evidence|forecast)\b`,
  String.raw`\bthe desk (?:tested|found|did|has (?:since|tested|no)|wrote)\b`, String.raw`\bon the (?:site|desk),`, String.raw`\bwe tested\b`, String.raw`\bbuilt or tested here\b`, String.raw`\btested here\b`,
  String.raw`\bthe desk's (?:own count|count|carry-basket|answer|research)\b`, String.raw`\bthe desk (?:measured|was bitten|keeps a lockbox)\b`, String.raw`\bdesk result\b`, String.raw`\bfrom the desk: `, String.raw`\bour own (?:position sizer|range forecasts|simulation did)\b`,
  String.raw`\b(?:Hedge Signals|Expected Moves|Market View|Correlation Lab|OI Lab|Volatility Intelligence|Rates and Policy|Global liquidity) (?:page|board|card|v2|shows)`,
].join('|'), 'i');
const names = t => LINE.test(JSON.stringify(t).replace(/\\n/g, ' '));

// Parts that are only about the desk in substance, not in their title or first line.
const OUT = new Set(['implied-vol-smile-skew|Why all the lines meet', 'four-markets-four-questions|What held up: range, inside one market']);
const MIXED = /^(?:Why|How|Not the final)\b/;   // general parts that carry a desk line or two: only those lines go

/** Which steps stay, as a list of booleans in play order. A part about the desk's results goes whole: by its title, or because it opens on them. */
export function keepSteps(cls) {
  return cls.scenes.flatMap(s => {
    const out = OUT.has(cls.slug + '|' + s.title) || (!MIXED.test(s.title) && (TITLE.test(s.title) || names(s.steps[0])));
    const keep = s.steps.map(t => !out && !names(t));
    s.steps.forEach((t, i) => { if (t.ask && i + 1 < keep.length && !(keep[i] && keep[i + 1])) keep[i] = keep[i + 1] = false; });   // a question and its answer go together
    return keep;
  });
}
const cleanTitle = t => t.replace(/,? and (?:on )?(?:our|this) desk$/i, '');

// "..., and what our tests found." comes off a description; the rest of it stays.
export function cleanBlurb(b) {
  const out = String(b ?? '').replace(/,? and (?:what|why|the one|how)\b[^.]*\bour\b[^.]*(?=\.|$)/gi, '');
  return out === b ? out : out.replace(/^([^.]*, )(?=[^,.]*(?:\.|$))/, '$1and ');   // the list lost its last entry
}

// A cut line still leaves its mark on the board: what it cleared, faded or moved, its arrows, and anything a later line points at. Its own new writing goes.
const MAKES = ['box', 'chip', 'icon', 'note', 'line', 'eq', 'chart', 'series', 'gap', 'dot', 'bars'];
const carried = (step, later) => (step.do ?? []).filter(o => { const k = MAKES.find(x => typeof o[x] === 'string'); return !names(o) && (!k || later.includes(JSON.stringify(o[k]))); });

export function learnerClass(cls) {
  const keep = keepSteps(cls); let i = 0;
  const scenes = cls.scenes.map(s => {
    const ks = keep.slice(i, i += s.steps.length), steps = []; let owed = [];
    s.steps.forEach((t, j) => {
      if (!ks[j]) { owed.push(...carried(t, JSON.stringify(s.steps.filter((_, q) => q > j && ks[q]).map(x => x.do ?? [])))); return; }
      steps.push(owed.length ? { ...t, do: [...owed, ...(t.do ?? [])] } : t); owed = [];
    });
    return { ...s, title: cleanTitle(s.title), steps };
  }).filter(s => s.steps.length);
  const { sources, ...rest } = cls;   // the sources name the desk's own ledger entries
  return { ...rest, blurb: cleanBlurb(cls.blurb), scenes };
}

// The player only uses a recording whose hash matches the script: the same sum as class.js fnv(sayText()).
const fnv = text => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); };
export const scriptHash = c => fnv(c.scenes.map(s => s.steps.map(t => (t.speak || t.say) + (t.ask ? '\n?' + t.ask.q + '|' + (t.ask.wait == null ? 6 : t.ask.wait) : '')).join('\n')).join('\n\n'));

/** Timings for the cut script, with `skip`: [[from, to], ...] in seconds of the recording. null when the timings are not for this script. */
export function learnerTiming(cls, tm) {
  if (!tm || tm.hash !== scriptHash(cls)) return null;
  const keep = keepSteps(cls), skip = []; if (keep.length !== tm.steps.length) return null;
  for (let i = 0; i < keep.length; i++) {
    if (keep[i]) continue;
    let j = i; while (j < keep.length && !keep[j]) j++;
    const p = tm.steps[i - 1], from = Math.max(p ? p.end : 0, p?.ask ? p.ask.at + p.ask.wait : 0, tm.steps[i].start - 0.35);   // a breath early: never the first syllable
    skip.push([+from.toFixed(3), j < keep.length ? tm.steps[j].start : tm.duration]); i = j;
  }
  return { ...tm, hash: scriptHash(learnerClass(cls)), steps: tm.steps.filter((_, i) => keep[i]), skip };
}

export const minutesOf = tm => Math.max(1, Math.round((tm.duration - tm.skip.reduce((a, [f, t]) => a + t - f, 0)) / 60));

/** The class list for a learner. `minutes(slug)` gives the cut length when it is known. */
export const learnerIndex = (ix, opts, minutes = () => null) => ({ ...ix, classes: (ix?.classes ?? []).filter(c => learnerMay(c.slug, opts)).map(c => ({ ...c, minutes: minutes(c.slug) ?? c.minutes, blurb: cleanBlurb(c.blurb) })) });
