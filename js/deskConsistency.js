/**
 * Same inputs, two runs: does the desk say the same thing? (owner 2026-11-29, prereg A20 follow-up). The book's bias is the site's main
 * output; if two runs on one morning's pack disagree on a currency's side, the day-to-day churn (26 side changes in 9 mornings, 16-27 Nov)
 * is the model's own noise, not the data. Compares two Head books. Pure. Tested in js/deskConsistency.test.mjs.
 */
const R = { STRONG_LONG: 2, LONG: 1, FLAT: 0, SHORT: -1, STRONG_SHORT: -2 };
const side = v => Math.sign(Number(v) || 0);

export function compareBooks(a, b) {
  const ccy = [], cards = [];
  for (const [c, v] of Object.entries(a?.currencies ?? {})) {
    const x = v?.bias, y = b?.currencies?.[c]?.bias;
    if (x == null || y == null) continue;
    ccy.push({ name: c, a: x, b: y, sameSide: side(x) === side(y), same: x === y, opposite: side(x) * side(y) < 0 });
  }
  for (const [n, v] of Object.entries(a?.instruments ?? {})) {
    const x = v?.rating, y = b?.instruments?.[n]?.rating;
    if (!(x in R) || !(y in R)) continue;
    cards.push({ name: n, a: x, b: y, sameSide: side(R[x]) === side(R[y]), same: x === y, opposite: side(R[x]) * side(R[y]) < 0 });
  }
  const sum = rows => ({ n: rows.length, sameSide: rows.filter(r => r.sameSide).length, same: rows.filter(r => r.same).length, opposite: rows.filter(r => r.opposite).length });
  return { currencies: { ...sum(ccy), rows: ccy }, cards: { ...sum(cards), rows: cards.filter(r => !r.sameSide) } };
}

/** One line for the owner: "currencies: same side 6 of 8 (opposite 1); cards: same direction 40 of 51 (opposite 2)". */
export function consistencyText(cmp) {
  const c = cmp.currencies, k = cmp.cards;
  return `currencies: same side ${c.sameSide} of ${c.n} (exactly equal ${c.same}, opposite ${c.opposite}); cards: same direction ${k.sameSide} of ${k.n} (opposite ${k.opposite})`;
}
