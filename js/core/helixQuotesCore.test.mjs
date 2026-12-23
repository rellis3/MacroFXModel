// js/core/helixQuotesCore.test.mjs: HELIX AND THE NEWSLETTERS QUOTE THE CORE (owner, 2026-12-23: "finish the single analysis across desk and helix").
// Run: node js/core/helixQuotesCore.test.mjs
//
// THE RULE: a Helix or newsletter module never reads a raw or second route for a quantity the core holds. This test is what keeps the work of December 2026 finished: it lists,
// per quantity, the routes and fields that are NOT the core's answer, and fails when one of the modules below names one, unless that exact use is on the allow-list with its
// reason. An allowed use is chart history or a quantity the core does not serve; the figures SAID beside such a chart still come from the core. A row no longer used fails too,
// so the list only shrinks. The fix for a failure is to read the core route in the message, not to add a row.
// Comments are ignored. What it cannot see: a figure worked out from allowed inputs, or a prompt that is not given the facts; js/jarvis/helixConsistency.js checks the words.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** quantity -> the core's answer, and what must not be read for it. */
export const NOT_CORE = {
  'risk word': { core: '/api/core/risk-state (helixConsistency riskFact)', routes: ['/api/market-live', '/api/bias-engine', '/api/bias-engine-v2', '/api/risk-state'] },
  'credit': { core: '/api/credit-board through helixStoryCore creditFact', routes: ['/api/credit-stress', '/api/credit-quality'], words: [/\bBAMLH0A0HYM2\b/] },
  'day range': { core: '/api/core/vol-forecast hl_p50 (rangeFacts)', routes: ['/api/vol-forecast'], words: [/\bhl_median\b/, /\bladder_flat\b/] },
  'range used': { core: '/api/core/range-used', routes: ['/api/vol-forecast/session', '/api/live-layer', '/api/vol-clock'] },
  'yields, gaps and the curve': { core: '/api/core/rates-read (ratesFacts, yieldsLine)', routes: ['/api/rates-board', '/api/g10-rates', '/api/chapters', '/api/intl-yields', '/api/yield-curve', '/api/global-yields', '/api/rate-diff', '/api/weekmap', '/api/macro-changes', '/api/replay/curve'] },
  'policy rates': { core: '/api/core/rates-read', routes: ['/api/policy-rates', '/api/world-rates'] },
  'what is priced': { core: '/api/core/cb-pricing or rates-read', routes: ['/api/cb-expectations', '/api/fed-path', '/api/cb-path/boe', '/api/rate-futures'] },
  'currency strength': { core: '/api/core/ccy-strength (strengthFact)', routes: ['/api/ccy-strength', '/api/fx-performance', '/api/replay/strength'] },
  'option positions': { core: '/api/core/oi', routes: ['/api/oi-store', '/api/oi-levels', '/api/oi-today'] },
  'the call': { core: '/api/core/bias-call (never published)', routes: ['/api/swing-bias', '/api/desk-bias-process'] },
};

/** file -> { route or word: why it may stay }. Chart history, a named second source, or a quantity the core does not serve. */
export const ALLOWED = {
  'js/jarvis/helixStoryCore.js': { BAMLH0A0HYM2: 'creditFact itself: the one reader of the US high-yield row of the core credit board' },
  'js/jarvis/helixPodcastData.js': { '/api/intl-yields': 'the macro chain\'s German, UK and Japanese 10-year moves (a change over the chain\'s own window); the core holds those yields monthly only' },
  'js/helixBundle.js': { '/api/vol-forecast': 'the morning bundle keeps a trimmed copy for the terminal and the day record; the programmes read ranges from the core', hl_median: 'the same trimmed copy; no word is said from it',
    '/api/vol-forecast/session': 'the same bundle: the session copy for the terminal; range used is said from the core', '/api/macro-changes': 'the same bundle: the headline takes the VIX and the dollar from it, its yields are replaced by the core\'s and its credit row dropped' },
  'js/helixRoutes.js': { '/api/g10-rates': 'this file SERVES that route: the other countries\' daily 10-year yields and the gap history, which the core does not hold',
    '/api/weekmap': 'the week\'s VIX and dollar moves, and the record of an older week; yields, the slope and credit of the week just done are the core\'s (weekRatesFromCore)' },
  'js/newsletterTermV2.js': { '/api/vol-forecast': 'the up and down rungs (p50, p75, p90 each side) and the reach table of the session forecast, on the line the site is on; the median day range itself is the core\'s',
    hl_median: 'a field name only: the core\'s median is passed to the strip under the name it reads', '/api/vol-clock': 'its range used IS the core\'s (js/volClockCore.js), served with the hour and the p75 and p90 marks the dial draws',
    '/api/replay/curve': 'chart history: the curve\'s shape a week, a month and three months ago; the slope said beside it is the core\'s' },
  'js/newsletterTermV2More.js': { hl_median: 'a field name only: the strip is given the core\'s median under it (js/newsletterTermV2.js)' },
  'js/terminal/broadcastCore.js': { hl_median: 'named only to refuse a row still on that older band (rangeSrc)' },
  'js/terminal/broadcastPanels.js': { '/api/market-live': 'the live tape\'s legs, said as "today so far" in typical moves, never as a risk word', '/api/rates-board': 'chart history: the curve a week and a month ago and the two slopes the core does not hold; every figure said is the core\'s' },
  'js/terminal/jarvisModBroadcast.js': { '/api/g10-rates': 'the Letter\'s yields page: the other countries\' daily 10-year and the gap sparks; the 2-year, its change, the gap and the US row are the core\'s (ratesBlock)',
    '/api/macro-changes': 'the headline\'s VIX and dollar moves; its US yields are replaced by the core\'s and its credit row dropped (coreChanges)' },
  'js/terminal/jarvisViewGamma.js': { '/api/oi-store': 'chart: open interest strike by strike, which the core does not serve; its flip and walls are the same capture the core copies' },
  'js/terminal/jarvisViewGammaPillar.js': { '/api/oi-store': 'chart: open interest strike by strike, which the core does not serve; its flip and walls are the same capture the core copies' },
  'js/terminal/jarvisViewVolSurface.js': { '/api/oi-store': 'chart: implied volatility by strike and expiry, which the core does not serve' },
  'js/terminal/jarvisViewMoneyGlobe.js': { '/api/world-rates': 'chart: policy rates of about forty countries; the core holds the eight desk currencies, and the programme\'s words are checked against them (correctPlan)' },
  'js/terminal/jarvisViewYields.js': { '/api/chapters': 'chart history: the Treasury landscape, 120 sessions by eight tenors; the slope, the 10-year and their changes said are the core\'s (coreStats)', '/api/intl-yields': 'chart history: the Bund and gilt ribbons on the landscape, never narrated' },
  'js/terminal/jarvisYieldsCore.js': { '/api/chapters': 'a source label on the fact check when the core figures are absent; the scene is not narrated then' },
};

const list = dir => fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.js')).map(f => `${dir}/${f}`);
// the scenes the programmes play: every view that registers one, plus the pure files that write their words
const scenes = list('js/terminal').filter(f => /\/(?:jarvisYields|gammaHolo|broadcast|helixScore|weekProgramme|jarvisModBroadcast|fxHolo|ratePaths|dayAheadCore)/.test(f) || (/\/jarvisView[A-Z]/.test(f) && /\bregisterShowScene\(/.test(fs.readFileSync(path.join(root, f), 'utf8'))));
export const FILES = [...list('js/jarvis').filter(f => /\/(?:helix|releaseSnap|jarvisMorning)/.test(f)), ...list('js').filter(f => /\/(?:newsletter|deskNewsletter|evening(?:Facts|Day|Timeline)|helixRoutes|helixBundle|helixData)/.test(f)), ...scenes];

const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\/])\/\/[^\n]*/g, '$1');
const names = (code, route) => new RegExp(`${route.replace(/[/-]/g, '\\$&')}(?![\\w/-])`).test(code);

const problems = [], used = new Set();
for (const f of FILES) {
  const code = strip(fs.readFileSync(path.join(root, f), 'utf8'));
  for (const [quantity, q] of Object.entries(NOT_CORE)) {
    for (const x of [...(q.routes ?? []).filter(r => names(code, r)), ...(q.words ?? []).filter(w => w.test(code)).map(w => w.source.replace(/\\b/g, ''))]) {
      if (ALLOWED[f]?.[x]) { used.add(`${f} ${x}`); continue; }
      problems.push(`${f} reads ${x} for ${quantity}: read ${q.core} instead (or, for chart history only, add it to ALLOWED in this file with the reason)`);
    }
  }
}
for (const [f, rows] of Object.entries(ALLOWED)) for (const [x, why] of Object.entries(rows)) {
  if (!used.has(`${f} ${x}`)) problems.push(`${f} no longer reads ${x}: take its row off ALLOWED (the list only shrinks)`);
  if (String(why).length < 25) problems.push(`${f} ${x}: give the reason it may stay`);
}
if (process.env.LIST) { console.log(problems.join('\n')); process.exit(0); }
assert.deepEqual(problems, [], `Helix or a newsletter reads a second source for something the core holds:\n  - ${problems.join('\n  - ')}`);
console.log(`helix quotes the core: ok (${FILES.length} modules, ${Object.keys(NOT_CORE).length} quantities, ${Object.values(ALLOWED).reduce((a, r) => a + Object.keys(r).length, 0)} allowed uses, each with its reason)`);
