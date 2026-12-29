/**
 * js/terminal/keepFolds.js: folds a reader opened stay open when a board draws itself again (2026-12-29: the Macro section and the live layer are rebuilt from new
 * numbers every minute or two, and each rebuild shut every "Research" fold and method note that had been opened).
 *
 *   keepFolds(host, draw)   runs draw(), then puts every fold inside host back to the state it was in. A fold is known by its board, its summary with the figures
 *                           taken out (a preview line changes with the numbers) and its turn among folds of that name, so it is found again in the new HTML.
 */
const nameOf = d => String(d.querySelector(':scope > summary')?.textContent ?? '').replace(/[\d.,%+\u2212-]+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 60);
export function foldStates(host) {
  const seen = new Map(), out = [];
  for (const d of host?.querySelectorAll?.('details') ?? []) {
    const base = `${d.closest('[data-surface]')?.dataset.surface ?? ''}|${d.dataset.fold ?? d.dataset.e ?? nameOf(d)}`, n = seen.get(base) ?? 0;
    seen.set(base, n + 1); out.push([`${base}|${n}`, d]);
  }
  return out;
}
export function keepFolds(host, draw) {
  const was = new Map(foldStates(host).map(([k, d]) => [k, d.open])), r = draw();
  if (was.size) for (const [k, d] of foldStates(host)) if (was.has(k) && d.open !== was.get(k)) d.open = was.get(k);
  return r;
}
