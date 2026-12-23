// js/releaseAge.js: how old a statistics print is, counted in RELEASES it has missed, so a page can say "Jul 2026, behind" instead of leaving the reader
// to work it out from a date. One rule for the server (macro scorecard, econ-levels, fundamental-core) and the pages (terminal, the release pages).
//
// WHY (owner, 2026-12-23): "2026-07-01" on a page is a July survey five months late or the third quarter, the newest there is, and only a hover said which.
// The scorecard's staleness budget (js/macroScorecardEngine.js MAX_AGE_*) decides what is COUNTED (130 days monthly, 300 quarterly) and is not changed here;
// it looks at a dimension's newest date only, so a late part (wages inside labour) passes unseen. This file makes every age visible, part by part.
//
// THE RULE. A print covers a period (a month, or a quarter labelled by its first day: 2026-07-01 quarterly = Q3 2026). The next one is due one cadence
// later plus the usual publication lag. missed = how many later releases should have come out by now; behind = more than two of them.
// A date that is not the first of a month is a calendar RELEASE day (the CPI prints), which carries no lag of its own.
//
// Pure: no fetch, no clock (now is passed in), no imports, so a browser page can load it. Tested in js/releaseAge.test.mjs.

const DAY = 864e5;
/** cadence -> its length and the usual lag from the end of the period to publication, days. 'meeting' = central-bank decisions (eight a year). */
export const CADENCE = {
  daily: { days: 1, lag: 3 }, weekly: { days: 7, lag: 7 }, monthly: { days: 30.44, lag: 45 }, quarterly: { days: 91.31, lag: 75 }, meeting: { days: 45.6, lag: 0 },
};
export const BEHIND_AFTER = 2;   // more than this many missed releases = behind
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Jul 2026', 'Q3 2026', or for a release day '16 Dec 2026'. '' without a date. */
export function periodLabel(date, cadence = 'monthly') {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date ?? '')); if (!m) return '';
  if (cadence === 'quarterly' && m[3] === '01') return `Q${Math.floor((+m[2] - 1) / 3) + 1} ${m[1]}`;
  return m[3] === '01' ? `${MON[+m[2] - 1]} ${m[1]}` : `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}`;
}

/** { asOf, cadence, period, ageDays, missed, behind } for one print; null without a date. An unknown cadence is read as monthly. */
export function releaseAge(date, cadence, now = Date.now()) {
  const d = String(date ?? '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const cad = CADENCE[cadence] ? cadence : 'monthly', c = CADENCE[cad], start = Date.parse(`${d}T00:00:00Z`); if (!Number.isFinite(start)) return null;
  let due = start;   // when this print itself was due
  if (d.endsWith('-01') && (cad === 'monthly' || cad === 'quarterly')) {
    const e = new Date(start); e.setUTCMonth(e.getUTCMonth() + (cad === 'quarterly' ? 3 : 1)); due = e.getTime() + c.lag * DAY;
  } else if (cad === 'daily' || cad === 'weekly') due = start + c.lag * DAY;
  const missed = Math.max(0, Math.floor((now - due) / (c.days * DAY)));
  return { asOf: d, cadence: cad, period: periodLabel(d, cad), ageDays: Math.floor((now - start) / DAY), missed, behind: missed > BEHIND_AFTER };
}

/** The visible chip as HTML: "Jul 2026" or "Jul 2026, behind". Colours come from currentColor / a warm border, so it sits on any page theme. */
export function ageChipHtml(date, cadence, now = Date.now()) {
  const a = releaseAge(date, cadence, now); if (!a) return '';
  const tip = a.behind ? `The newest print held is for ${a.period}: ${a.missed} later releases should be out by now.` : `The newest print held is for ${a.period}.`;
  return `<span class="rel-age${a.behind ? ' behind' : ''}" title="${tip}" style="display:inline-block;white-space:nowrap;font-size:11px;line-height:1.5;padding:0 6px;border-radius:9px;border:1px solid ${a.behind ? '#d97706' : 'currentColor'};${a.behind ? 'color:#d97706;font-weight:600' : 'opacity:.75'}">${a.period}${a.behind ? ', behind' : ''}</span>`;
}
