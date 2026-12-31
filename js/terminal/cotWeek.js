// js/terminal/cotWeek.js: what speculators did in the newest CFTC week, in one phrase: adding to the side they hold, or cutting it (issues B04-123 and C09-133, 2026-12-31).
// The figures are the core's own (/api/core/cot: net contracts and week.contracts), counted in the currency's OWN future: a net short in yen futures is a long USD/JPY, so
// the phrase names the future and never a direction for the pair. It describes the report; the position was tested here as a guide to direction and did not work.
const fin = v => typeof v === 'number' && Number.isFinite(v);
const n0 = v => Math.abs(Math.round(v)).toLocaleString('en-GB');
const FUTURE = { EUR: 'euro', GBP: 'pound', JPY: 'yen', CHF: 'franc', CAD: 'Canadian dollar', AUD: 'Aussie', NZD: 'kiwi', MXN: 'peso', USD: 'dollar index', GOLD: 'gold', NQ: 'Nasdaq', ES: 'S&P 500', YM: 'Dow', RTY: 'Russell 2000' };

/** m = one /api/core/cot market. -> { word: 'adding' | 'cutting' | 'switched' | 'unchanged', short, text } or null. */
export function cotWeek(m, key = m?.key) {
  const net = m?.net, d = m?.week?.contracts; if (!fin(net) || !fin(d)) return null;
  const was = net - d, side = net < 0 ? 'short' : 'long', fut = `${FUTURE[key] ?? key ?? 'this'} futures`;
  if (d === 0) return { word: 'unchanged', short: 'unchanged on the week', text: `no change in the ${fut} on the report before` };
  if (was * net < 0) return { word: 'switched', short: `switched to net ${side}`, text: `switched in the ${fut} from net ${was < 0 ? 'short' : 'long'} to net ${side} in the week` };
  const add = Math.abs(net) > Math.abs(was);
  return { word: add ? 'adding' : 'cutting', short: `${add ? 'adding' : 'cutting'}, ${n0(d)} contracts`,
    text: `${add ? 'adding to' : 'cutting'} a net ${side} in the ${fut}: ${n0(d)} contracts ${add ? 'more' : 'fewer'} than the report before` };
}

/** Fills every [data-cotweek="JPY"][data-rep="2026-12-28"] under root. A cell whose report is not the core's own stays empty: two reports are never mixed in one row. */
export async function fillCotWeek(root, get = typeof getJson === 'function' ? getJson : null) {   /* the page's own cached fetch: a const of the classic script, so not on globalThis */
  const cells = [...(root?.querySelectorAll?.('[data-cotweek]') ?? [])]; if (!cells.length || !get) return;
  const c = await get('/api/core/cot').catch(() => null);
  for (const e of cells) {
    const m = c?.data?.markets?.[e.dataset.cotweek], w = m && (!e.dataset.rep || e.dataset.rep === m.reportDate) ? cotWeek(m, e.dataset.cotweek) : null;
    e.textContent = w ? (e.dataset.long ? `${w.text[0].toUpperCase()}${w.text.slice(1)}.` : w.short) : ''; if (w && !e.dataset.long) e.title = `${w.text[0].toUpperCase()}${w.text.slice(1)}.`;
  }
}
globalThis.fillCotWeek = fillCotWeek;
