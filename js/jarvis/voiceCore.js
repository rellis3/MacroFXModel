// js/jarvis/voiceCore.js: the pure half of Jarvis's VOICE (POST /api/jarvis/voice, js/jarvis/jarvisVoice.js). Which provider speaks, how the text is cleaned, the cache key and the daily cap.
//   eleven : ElevenLabs (paid, the most natural). Used only when ELEVENLABS_API_KEY is set on the server, capped at JARVIS_ELEVEN_DAILY_CHARS characters a London day (default 20 000).
//   edge   : Microsoft Edge's neural read-aloud voice (free, no key; en-GB-RyanNeural by default, the same service the Paper Library uses).
//   off    : JARVIS_VOICE=off; the browser's own voice is used instead (the client falls back by itself on any failure).
// No DOM, no fetch, no Node APIs: tested in voiceCore.test.mjs.

export const ELEVEN_DEFAULT_VOICE = 'onwK4e9ZLuTAKqWW03F9';      // ElevenLabs "Daniel": a deep British news-presenter voice
export const ELEVEN_MODEL = 'eleven_multilingual_v2';
export const EDGE_DEFAULT_VOICE = 'en-GB-RyanNeural';
export const MAX_CHARS = 1500;
export const DEFAULT_DAILY_CHARS = 20_000;

/** Which provider to use, from the server's environment. Order: an explicit JARVIS_VOICE, else ElevenLabs when a key exists, else Edge. */
export function pickProvider(env = {}) {
  const want = String(env.JARVIS_VOICE ?? '').trim().toLowerCase();
  if (want === 'off' || want === 'none') return { name: 'off' };
  const hasEleven = !!String(env.ELEVENLABS_API_KEY ?? '').trim();
  if ((want === 'eleven' || want === '' || want === 'auto') && hasEleven) {
    const cap = Number(env.JARVIS_ELEVEN_DAILY_CHARS);
    return { name: 'eleven', voice: String(env.JARVIS_ELEVEN_VOICE || ELEVEN_DEFAULT_VOICE), model: String(env.JARVIS_ELEVEN_MODEL || ELEVEN_MODEL), dailyChars: Number.isFinite(cap) && cap >= 0 ? cap : DEFAULT_DAILY_CHARS };
  }
  return { name: 'edge', voice: String(env.JARVIS_EDGE_VOICE || EDGE_DEFAULT_VOICE) };
}

// ── the ONE spoken-text normaliser (2026-11-27): every voice gets the same reading of desk shorthand ──
const CCY_SAY = { EUR: 'euro', GBP: 'sterling', USD: 'dollar', JPY: 'yen', AUD: 'Aussie', NZD: 'kiwi', CAD: 'Canada', CHF: 'Swiss' };
const PAIR_SAY = { AUDUSD: 'Aussie dollar', NZDUSD: 'kiwi dollar', USDCAD: 'dollar Canada', USDCHF: 'dollar Swiss' };
const PLURAL = { 1: 'ones', 2: 'twos', 3: 'threes', 5: 'fives', 7: 'sevens', 10: 'tens', 20: 'twenties', 30: 'thirties' };
const ORDQ = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth' };
const SCALE = { K: 'thousand', M: 'million', B: 'billion', BN: 'billion', TN: 'trillion', T: 'trillion' };
const MONEY = { '$': 'dollars', '€': 'euros', '£': 'pounds', '¥': 'yen' };
/**
 * Desk shorthand as words: currency pairs (EURUSD, EUR/USD -> "euro dollar"), basis points, the Unicode minus, curve spreads (2s10s -> "twos tens"), money and K/M/B/bn,
 * "vs", quarters (Q3 -> "third quarter"), 25-delta, multiples (2.4x / 2.4× -> "2.4 times"), %, m/m and y/y. Clock times and prices are left to the voice (it reads them well).
 * Applied on the server for every provider (cleanForSpeech), so the free text from the wire and skew scenes is read the same way as the templates.
 */
export function speakable(text) {
  return String(text ?? '')
    .replace(/[−–](?=\d)/g, 'minus ').replace(/−/g, '-').replace(/±/g, 'plus or minus ')
    .replace(/\b(EUR|GBP|USD|JPY|AUD|NZD|CAD|CHF)\/?(EUR|GBP|USD|JPY|AUD|NZD|CAD|CHF)\b/g, (m, a, b) => (a === b ? m : PAIR_SAY[a + b] ?? `${CCY_SAY[a]} ${CCY_SAY[b]}`))
    .replace(/\b(\d{1,2})s(\d{1,2})s\b/g, (m, a, b) => (PLURAL[a] && PLURAL[b] ? `${PLURAL[a]} ${PLURAL[b]}` : m))
    .replace(/([$€£¥])\s?(\d+(?:[.,]\d+)*)(?:\s?(bn|tn|[KMBT])\b)?/gi, (m, c, n, k) => `${n}${k ? ` ${SCALE[k.toUpperCase()]}` : ''} ${MONEY[c]}`)
    .replace(/\b(\d+(?:\.\d+)?)\s?(bn|tn|[KMB])\b/g, (m, n, k) => `${n} ${SCALE[k.toUpperCase()]}`)
    .replace(/\b(\d+(?:\.\d+)?)\s?bps?\b/gi, (m, n) => `${n} basis point${n === '1' ? '' : 's'}`)
    .replace(/\b(\d+(?:\.\d+)?)\s?[x×](?=\s|[,.;:!?)]|$)/g, '$1 times')
    .replace(/\b(\d+)-delta\b/gi, '$1 delta').replace(/\b(\d+)d(?=\s+(?:risk|reversal|skew|put|call|vol)\b)/gi, '$1 delta')
    .replace(/\bQ([1-4])\b/g, (m, q) => `${ORDQ[q]} quarter`)
    .replace(/\bvs\.?(?=\s)/gi, 'versus')
    .replace(/(\d)\s?%/g, '$1 percent').replace(/\bm\/m\b/gi, 'month on month').replace(/\by\/y\b/gi, 'year on year').replace(/\bq\/q\b/gi, 'quarter on quarter')
    .replace(/\s*&\s*/g, ' and ');
}

/** Text made safe and short for speech: markup and control characters gone, desk shorthand read out (speakable), whitespace folded, cut at a sentence end before MAX_CHARS. '' when nothing is left. */
export function cleanForSpeech(text, max = MAX_CHARS) {
  // the name is said HEE-lix, not HELL-ix (owner, 24 Nov 2026): every voice is handed the spelling that sounds right
  let t = speakable(String(text ?? '').replace(/\bH\.E\.L\.I\.X\.(?=\s|$)|\bH\.E\.L\.I\.X\b|\bHelix\b/gi, 'Heelix').replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ')).replace(/[*_`#>|~]/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  t = t.slice(0, max); const cut = Math.max(t.lastIndexOf('. '), t.lastIndexOf('! '), t.lastIndexOf('? '));
  return (cut > max * 0.5 ? t.slice(0, cut + 1) : t).trim();
}

/**
 * Somewhere to breathe: a stretch of more than 14 words with no punctuation (a number counts as three: it takes as long to say) gets a comma before the joining word nearest its middle (5+ words each side), again until none is left.
 * Speech only, the free voice only: subtitles and the screen keep the original text. "and" is used last, never after "between"/"both", and never before a number. (owner, 16 Dec 2026)
 */
const JOINS = /^(while|yet|whereas|but|because|although|though|which|where|when|after|before|as|with|unless|until|if)$/i;
export function breathMarks(text, maxWords = 14, side = 5) {
  const cut = w => {
    if (w.reduce((n, x) => n + (/\d/.test(x) ? 3 : 1), 0) <= maxWords) return [w.join(' ')];
    const best = ok => { let b = -1; for (let i = side; i <= w.length - side; i++) if (ok(i) && (b < 0 || Math.abs(i - w.length / 2) < Math.abs(b - w.length / 2))) b = i; return b; };
    let i = best(k => JOINS.test(w[k]) && !/^(such|as|even|just|only|and|or|but|well|far|soon|long|much|many)$/i.test(w[k - 1]) && !(/^as$/i.test(w[k]) && w.slice(k + 1, k + 4).some(x => /^as$/i.test(x))));
    if (i < 0) i = best(k => /^(and|or|so)$/i.test(w[k]) && !/\d/.test(w[k + 1]) && !w.slice(0, k).some(x => /^(between|both|either)$/i.test(x)));
    return i < 0 ? [w.join(' ')] : [...cut(w.slice(0, i)), ...cut(w.slice(i))];
  };
  return String(text ?? '').split(/(?<=[,.;:!?])\s+/).map(p => cut(p.split(/\s+/)).join(', ')).join(' ');
}

/** The speaking style, clamped: rate 0.5..2 (1 = normal) -> Edge's percent string. */
export const edgeRate = r => { const x = Math.max(0.5, Math.min(2, Number(r) || 1)); const p = Math.round((x - 1) * 100); return `${p >= 0 ? '+' : ''}${p}%`; };

/** ElevenLabs' speed range (voice_settings.speed): the broadcast's speed is baked in (pitch kept), instead of the client speeding the clip up (that pitched it up ~1.6 semitones). */
export const elevenSpeed = r => Math.max(0.7, Math.min(1.2, Number(r) || 1));
/** A pronunciation dictionary for ElevenLabs from JARVIS_ELEVEN_DICT ("<dictionary id>:<version id>"), or null. */
export function elevenDict(env = {}) {
  const m = /^([A-Za-z0-9]{8,64}):([A-Za-z0-9]{8,64})$/.exec(String(env.JARVIS_ELEVEN_DICT ?? '').trim());
  return m ? [{ pronunciation_dictionary_id: m[1], version_id: m[2] }] : null;
}
/** ElevenLabs request body. style 0..1 adds expression; stability lower = more varied delivery. opts: speed (0.7..1.2), prev / next (the lines either side, for a natural run), dict (locators). */
export function elevenBody(text, model = ELEVEN_MODEL, { speed = 1, prev = '', next = '', dict = null } = {}) {
  const b = { text, model_id: model, voice_settings: { stability: 0.42, similarity_boost: 0.82, style: 0.32, use_speaker_boost: true, speed: elevenSpeed(speed) } };
  if (prev) b.previous_text = String(prev).slice(0, 600);
  if (next) b.next_text = String(next).slice(0, 600);
  if (dict) b.pronunciation_dictionary_locators = dict;
  return b;
}

/** A cache key that does not depend on object order: provider|voice|rate|text. */
export const cacheKey = (provider, voice, rate, text) => `${provider}|${voice}|${Number(rate || 1).toFixed(2)}|${text}`;

/** The daily cap: may `n` more characters be spent? state = { date, used }. Returns { ok, state } with the day rolled over when the date changed. */
export function capCheck(state, date, n, limit) {
  const s = state?.date === date ? { ...state } : { date, used: 0 };
  if (!(limit > 0)) return { ok: false, state: s };
  return { ok: s.used + n <= limit, state: s };
}

/** A small LRU for audio buffers, bounded by entry count and total bytes. */
export class AudioCache {
  constructor({ maxItems = 300, maxBytes = 48 * 1024 * 1024 } = {}) { this.m = new Map(); this.bytes = 0; this.maxItems = maxItems; this.maxBytes = maxBytes; }
  get(k) { const v = this.m.get(k); if (!v) return null; this.m.delete(k); this.m.set(k, v); return v; }
  set(k, v) {
    const size = v?.buf?.length ?? 0; if (size > this.maxBytes) return;
    if (this.m.has(k)) { this.bytes -= this.m.get(k).buf.length; this.m.delete(k); }
    this.m.set(k, v); this.bytes += size;
    while (this.m.size > this.maxItems || this.bytes > this.maxBytes) { const [ok, ov] = this.m.entries().next().value; this.m.delete(ok); this.bytes -= ov.buf.length; }
  }
  get size() { return this.m.size; }
}
