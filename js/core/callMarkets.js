// js/core/callMarkets.js: which markets a call in the Oracle Ledger NAMES, so the call can sit beside that market (owner, 2026-12-23: feed the ledger into the
// asset cards and Helix Live rather than give it a tab). Plain word rules over the call's own text: a market has to be named. "Stocks", "the dollar" or "the
// Fed" name no single card, so those calls stay on the ledger page. A call shown this way is somebody's opinion, quoted; it never enters a bias or a score.
// Pure. Tested in callMarkets.test.mjs.
const FX = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'GBPJPY', 'AUDJPY', 'NZDJPY', 'CADJPY', 'CHFJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD', 'GBPAUD', 'GBPCAD', 'GBPCHF', 'GBPNZD', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDCAD', 'NZDCHF', 'CADCHF'];
const NAMED = [['GOLD', /\bgold\b|\bXAU\b/i], ['SILVER', /\bsilver\b|\bXAG\b/i], ['COPPER', /\bcopper\b/i], ['PLATINUM', /\bplatinum\b/i], ['BTCUSD', /\bBTC\b|\bbitcoin\b/i], ['SPX500', /\bS&P\b|\bSPX\b|\bSPY\b/i], ['NQ', /\bnasdaq\b|\bQQQ\b|\bNQ\b|\bNDX\b/i], ['US30', /\bDow\b/], ['US2000', /\bRussell\b/i], ['DE30', /\bDAX\b/i], ['UK100', /\bFTSE\b/i],
  ['WTI', /\bWTI\b|\bcrude\b|\boil\b/i], ['BRENT', /\bbrent\b/i], ['NATGAS', /\bnat(?:ural)? ?gas\b/i], ['USDJPY', /\byen\b|\b6J\b/i], ['EURUSD', /\bEUR (?:lower|higher)\b/], ['USDCAD', /\btariff news on CAD\b/]];
export function marketsIn(text) {
  const t = String(text ?? ''), out = new Set(), flat = t.toUpperCase(); for (const p of FX) if (new RegExp(`\\b${p.slice(0, 3)} ?/? ?${p.slice(3)}\\b`).test(flat)) out.add(p);
  for (const [k, rx] of NAMED) if (rx.test(t)) out.add(k); return [...out];
}
const DAY = 864e5, dayMs = iso => Date.parse(`${iso}T00:00:00Z`), KEEP = 183;
/** Open calls by market, with a check-by date first, then newest: { GOLD: [{ who, date, approx, call, checkBy, late }] }. An open call older than half a year with no date to check it by is left on the ledger page. */
export function openByMarket(calls, today) {
  const out = {}, T = dayMs(today);
  for (const c of calls ?? []) {
    if (c?.status !== 'open' || !c.call || !/^\d{4}-\d{2}-\d{2}$/.test(c.date ?? '')) continue; if (!c.checkByDate && T - dayMs(c.date) > KEEP * DAY) continue;
    for (const k of marketsIn(c.call)) (out[k] ??= []).push({ id: c.id, who: /unnamed/i.test(c.speakerName ?? '') ? 'Unnamed author' : c.speakerName ?? c.speaker ?? 'Not named', date: c.date, approx: !!c.dateApprox, call: c.call.replace(/\*\*|`/g, ''), checkBy: c.checkByDate ?? null, by: c.checkBy ?? null, late: !!c.checkByDate && c.checkByDate < today });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.late - b.late || !a.checkBy - !b.checkBy || b.date.localeCompare(a.date)); return out;
}
