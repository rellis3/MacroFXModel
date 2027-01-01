// js/terminal/fastDates.js: ONE DATE FORMATTER A FORMAT. Date's toLocaleString family builds a new Intl formatter on every call that names options, at about a twentieth of a millisecond
// each. The terminal calls them from hundreds of places, some once a headline or once a calendar row, and on 1 Jan 2027 that was most of a 3.4 second freeze while Today loaded. This
// keeps each formatter after its first use, so every caller is quick without being touched. The text is the browser's own, letter for letter: fastDates.test.mjs holds the two side by
// side. Anything unusual (no locale, a list of locales, dateStyle or timeStyle, an invalid date) goes to the original untouched.
const DATE = ['weekday', 'year', 'month', 'day'], TIME = ['dayPeriod', 'hour', 'minute', 'second', 'fractionalSecondDigits'];
const KEYS = [...DATE, ...TIME, 'era', 'timeZone', 'timeZoneName', 'hour12', 'hourCycle', 'calendar', 'numberingSystem', 'localeMatcher', 'formatMatcher'], KNOWN = new Set(KEYS);
const YMD = { year: 'numeric', month: 'numeric', day: 'numeric' }, HMS = { hour: 'numeric', minute: 'numeric', second: 'numeric' };
const has = (o, ks) => ks.some(k => o[k] !== undefined);
/** What each method adds when the caller named no field of its own kind (ECMA-402). */
const FILL = {
  toLocaleDateString: o => (has(o, DATE) ? o : { ...o, ...YMD }),
  toLocaleTimeString: o => (has(o, TIME) ? o : { ...o, ...HMS }),
  toLocaleString: o => (has(o, DATE) || has(o, TIME) ? o : { ...o, ...YMD, ...HMS }),
};
export function installFastDates(proto = Date.prototype) {
  if (proto.__fastDates) return false;
  for (const [name, fill] of Object.entries(FILL)) {
    const native = proto[name], held = new Map();
    Object.defineProperty(proto, name, { configurable: true, writable: true, enumerable: false, value: function (locale, opts) {
      if (typeof locale !== 'string' || (opts !== undefined && (opts === null || typeof opts !== 'object')) || Number.isNaN(this.getTime())) return native.apply(this, arguments);
      const o = opts ?? {}; for (const k in o) if (!KNOWN.has(k)) return native.apply(this, arguments);
      let key = locale; for (const k of KEYS) key += `|${o[k] ?? ''}`;
      let f = held.get(key); if (!f) { f = new Intl.DateTimeFormat(locale, fill({ ...o })); held.set(key, f); }
      return f.format(this);
    } });
  }
  Object.defineProperty(proto, '__fastDates', { value: true, configurable: true }); return true;
}
if (typeof document !== 'undefined') installFastDates();
