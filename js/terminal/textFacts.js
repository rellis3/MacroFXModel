// js/terminal/textFacts.js: sentences in the desk run's text that contradict the card's own figures are taken out before the text is drawn.
//
// WHY (site review 2026-12-28): the desk commentary is written each morning by a language model. On one card it said "Risk and credit at +0.105 is the largest layer"
// under a call line that read "largest: Rates and policy -0.189"; a desk note said "legs align for a long: USD strengthen, EUR weaken" on EUR/USD (that is a short),
// and "1.06974 just above the 1.06983 open" (it is below). The owner shares this text, and a sentence that contradicts the number beside it costs more than a
// missing sentence. So three things a sentence can get wrong are checked against facts the page already holds, and a sentence that fails is removed and counted.
//
// PURE: no DOM, no fetch. It never rewrites a sentence and never adds one. A sentence it cannot judge is left alone.
const fin = Number.isFinite, num = s => parseFloat(String(s).replace(/,/g, '').replace('\u2212', '-'));
const sentences = t => String(t ?? '').match(/[^.!?]+(?:\.(?=\d)[^.!?]*)*[.!?]*\s*/g) ?? [];

/** "A (just) above B" / "A below B" with two plain numbers of the same size: false when the numbers say the opposite. */
export function aboveBelowFault(s) {
  const re = /(\d[\d,]*\.?\d*)\s+(?:is\s+|sits\s+|was\s+)?(?:just\s+|slightly\s+|well\s+|only\s+)?(above|below)\s+(?:the\s+|its\s+|today's\s+)?(\d[\d,]*\.?\d*)/gi;
  for (let m; (m = re.exec(s));) {
    const a = num(m[1]), b = num(m[3]); if (!fin(a) || !fin(b) || a === b || !(b > 0) || a / b > 1.5 || a / b < 0.67) continue;   // two levels of one market, not "3% above 200"
    if ((/above/i.test(m[2]) && a < b) || (/below/i.test(m[2]) && a > b)) return `${m[1]} is ${a < b ? 'below' : 'above'} ${m[3]}, not ${m[2].toLowerCase()} it`;
  }
  return null;
}
/** "<Layer> at +0.105 is the largest layer" against the card's own layers ([{ name, contribution }]). */
export function largestLayerFault(s, layers) {
  const m = /([A-Z][A-Za-z]+(?: and [a-z]+| [a-z]+)*?) (?:at [+\u2212-]?\d*\.?\d+ )?is the largest layer/.exec(s); if (!m || !layers?.length) return null;
  const top = [...layers].filter(l => fin(l?.contribution)).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))[0]; if (!top) return null;
  return top.name.toLowerCase() === m[1].trim().toLowerCase() ? null : `the largest layer is ${top.name}, not ${m[1].trim()}`;
}
/** On a currency pair: "long" beside "the base weakens" or "the quote strengthens" (and the mirror for "short"). */
export function legsFault(s, inst) {
  const p = String(inst ?? '').toUpperCase(); if (!/^[A-Z]{6}$/.test(p)) return null;
  const b = p.slice(0, 3), q = p.slice(3), side = /\b(?:for|into|to go|a) (?:a )?long\b|\blong (?:setup|bias|side|view)\b/i.test(s) ? 1 : /\b(?:for|into|to go|a) (?:a )?short\b|\bshort (?:setup|bias|side|view)\b/i.test(s) ? -1 : 0;
  if (!side) return null;
  // the FIRST of the two verbs after the currency is the one said of it ("USD strengthen and EUR weaken": USD strengthens)
  const says = (c, w) => { const m = new RegExp(`\\b${c}\\b[^,;.]{0,24}?\\b(strengthen|weaken)`, 'i').exec(s); return !!m && m[1].toLowerCase() === w; };
  const up = says(b, 'strengthen') || says(q, 'weaken'), dn = says(b, 'weaken') || says(q, 'strengthen');
  if (up === dn) return null;                                   // says neither, or both: not judged
  return (side > 0 && dn) || (side < 0 && up) ? `${b} weaker or ${q} stronger is ${p.slice(0, 3)}/${p.slice(3)} ${dn ? 'down' : 'up'}, which is a ${dn ? 'short' : 'long'}, not a ${side > 0 ? 'long' : 'short'}` : null;
}
/** text -> { text (the sentences that stand), removed: [{ sentence, why }] }. facts = { inst, layers }. */
export function factCheck(text, { inst = null, layers = null } = {}) {
  const kept = [], removed = [];
  for (const s of sentences(text)) {
    const why = aboveBelowFault(s) ?? largestLayerFault(s, layers) ?? legsFault(s, inst);
    if (why) removed.push({ sentence: s.trim(), why }); else kept.push(s);
  }
  return { text: kept.join('').trim(), removed };
}
/** The small line under a text that lost a sentence (escaped by the caller's esc). */
export const removedNote = (removed, esc = t => t) => (removed?.length ? `<div class="muted" data-facts-removed="${removed.length}" style="font-size:11px" title="${esc(removed.map(r => `"${r.sentence}" (${r.why})`).join(' '))}">${removed.length === 1 ? 'One sentence was' : `${removed.length} sentences were`} left out: ${removed.length === 1 ? 'it' : 'they'} contradicted the card's own figures (hover to read ${removed.length === 1 ? 'it' : 'them'}).</div>` : '');
try { globalThis.deskFactCheck = factCheck; globalThis.deskFactsNote = removedNote; } catch { /* no global object */ }
