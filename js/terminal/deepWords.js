// js/terminal/deepWords.js: small text and figure helpers for the Deep dive cards (terminalTabs.js). Pure: no fetch, no DOM. Tested in terminal.test.mjs.
/** "the 20–22 UTC hour" -> the same hours on the London clock the rest of the page uses (one text mixed the two clocks, site review 2026-12-29). */
export function londonHours(text, now = Date.now()) {
  const off = Math.round((Date.parse(new Date(now).toLocaleString('en-US', { timeZone: 'Europe/London' }) + ' UTC') - now) / 36e5), p = x => String((x + off + 24) % 24).padStart(2, '0');
  return String(text ?? '').replace(/(\d{1,2})\s*[–-]\s*(\d{1,2}) UTC hours?/g, (m, a, b) => `${p(+a)}:00 to ${p(+b)}:00 London hours`);
}
/** The 10-year gap for a pair, base minus quote, off the board every other 10-year gap on the site reads (/api/global-yields): bp, and the older of the two legs' dates. */
export function gap10For(rows, a, b) {
  const leg = c => (c === 'USD' ? { bp: 0, date: null } : (r => (Number.isFinite(r?.gap10ToUs) ? { bp: r.gap10ToUs, date: r.gap10AsOf ?? null } : null))((rows ?? []).find(r => r.ccy === c)));
  const A = leg(a), B = leg(b), miss = [[a, A], [b, B]].filter(([, x]) => !x).map(([c]) => c);
  if (miss.length) return { ok: false, miss };
  return { ok: true, bp: Math.round((A.bp - B.bp) * 10) / 10, date: [A.date, B.date].filter(Boolean).sort()[0] ?? null };
}

/** A research title or summary as stored -> readable: entities decoded, our own idea ids taken out. */
export const resText = s => String(s ?? '').replace(/&nbsp;?/gi, ' ').replace(/&amp;/gi, '&').replace(/&(?:#39|apos|rsquo);/gi, "'").replace(/\s*\((?:building on|from|see)\s+(?:flow|idea|pod)-[\w-]+\)/gi, '').replace(/,?\s*building on (?:flow|idea|pod)-[\w-]+/gi, '').replace(/\s{2,}/g, ' ').trim();
