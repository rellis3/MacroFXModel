// js/terminal/changeWords.js: the plain words of the Changed tab's list (js/terminal/whatChanged.js works the changes out; this only says them). Site review 31 Dec 2026: "US2000 new short ·
// score -0.01 → -0.44" and "textbook said ↑" are codes, and a reader met them on a page that explains markets. Nothing is worked out here. Pure; tested in changeWords.test.mjs.
import { NAME } from './commandCore.js';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1), side = d => (d > 0 ? 'up' : 'down');

/** The heading of one change. */
export function chgTitle(x) {
  const t = String(x?.title ?? ''), n = NAME[x?.key] ?? x?.key;
  if (x?.kind === 'card' && x.change === 'added') return `${n}: the desk's own lean now points ${side(x.dir)}`;
  if (x?.kind === 'card' && x.change === 'removed') return `${n}: the desk's own lean is back to none`;
  if (x?.kind === 'card' && x.change === 'flipped') return `${n}: the desk's own lean turned ${side(x.dir)}`;
  if (x?.kind === 'chain') {
    const over = /Counted over the last (\d+) trading days/.exec(x.detail ?? '')?.[1], [a, b] = t.split(':')[0].split(' → '), tail = over ? `, over ${over} trading days` : '';
    if (a && b) return x.change === 'broke' ? `${cap(a)} and ${b} stopped moving together the usual way${tail}` : `${cap(a)} and ${b} are moving together the usual way again${tail}`;
    return `${t}${tail}`;
  }
  return t;
}

/** The line under it. `day`: the date the newer side was taken (YYYY-MM-DD), for the year-end note on dollar funding. */
export function chgDetail(x, { day = null } = {}) {
  const d = String(x?.detail ?? '');
  if (x?.kind === 'card') {
    const m = /score ([+−-]?[\d.]+) → ([+−-]?[\d.]+)/.exec(d);
    return m ? `An untested lean, not a signal. Its score was ${m[1]} and is now ${m[2]}; a lean starts at 0.35${/small move/.test(d) ? ', so it only just crossed' : ''}.` : d;
  }
  if (x?.kind === 'chain') return d.replace(/ → ([^,→]*%\)?), textbook said ([↑↓])/, (_, b, w) => ` but ${b}, when the usual move is ${w === '↑' ? 'up' : 'down'}`).replace(/(\d%) → ([A-Z])/g, '$1, $2').replace(/ → /g, ': ');
  const p = x?.kind === 'stress' ? d.split(' → ') : [];
  if (p.length !== 2) return d;
  const q = /^\d{4}-(\d\d)-(\d\d)$/.exec(day ?? ''), edge = q && ((/^(03|06|09|12)$/.test(q[1]) && +q[2] >= 26) || (/^(01|04|07|10)$/.test(q[1]) && +q[2] <= 5));
  return `Before: ${p[0]}. Now: ${p[1].replace(', beyond -30bp (sets the colour)', ', past our first warning line of -30bp').replace(', beyond -60bp (sets the colour)', ', past our second warning line of -60bp')}.${edge && /funding/i.test(x.title ?? '') ? ' The last days of a quarter or a year bend these rates, and banks were borrowing more from the Fed, so read this with care.' : ''}`;
}
