// node js/core/stateWords.test.mjs: a state word is assigned in ONE place (plans/STATE_ENGINES_SPEC.md section 7).
//
// Why: "risk-off" is worked out seven ways across the repo (js/core/riskState.js lists them), which is how two pages came to disagree. Each state
// engine owns its words. A file that writes one of an engine's words as a string is either that engine, or one of the older readers listed here.
// The list may only SHRINK: a reader that moves onto the engine comes off it, and a NEW file that writes the word fails this test. The fix is to
// read /api/core/state-<engine> (in the server: its store function) instead of deciding the word again.
// Not scanned: tests, research output, lessons and archives (they quote words, they do not decide a live state).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKIP = /^(analysis|archive|scratchpad|theory-lab|cog|education|node_modules|forge|plans|docs|tests?|backtest-data|MD files)\//;

const ENGINES = {
  'state-risk': {
    pattern: /['"`]risk-(?:on|off)['"`]/,
    owner: ['js/core/stateRisk.js', 'js/core/riskState.js'],   // riskState.js is the definition the engine wraps
    // readers that still decide or print the word themselves, as of 2026-12-21 (spec section 6 moves them; delete a row when its file moves)
    legacy: ['desk-terminal.html', 'js/crossAssetCore.js', 'js/emGauges.js', 'js/endOfDayBrief.js', 'js/fx-daily-tone.js', 'js/globalReadCore.js', 'js/globalReadInputs.js',
      'js/marketLive.js', 'js/newsletterDesk.js', 'js/newsletterTables.js', 'js/newsletterTermV2Prose.js', 'js/stateEngine.js', 'js/statePlaybook.js', 'js/surfaceLabCore.js', 'js/surfaceLabRoutes.js',
      'js/terminal/broadcastPanels.js', 'js/terminal/cardTidy.js', 'js/terminal/liveLayer.js', 'js/terminal/terminalTabs.js', 'state.html', 'today.html'],
  },
};

const files = execFileSync('git', ['ls-files', '*.js', '*.mjs', '*.html'], { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 }).split(/\r?\n/)
  .filter(f => f && !SKIP.test(f) && !/\.test\.(mjs|js)$/.test(f));
const problems = [];
for (const [engine, g] of Object.entries(ENGINES)) {
  const allowed = new Set([...g.owner, ...g.legacy]);
  const using = files.filter(f => { try { return g.pattern.test(fs.readFileSync(path.join(root, f), 'utf8')); } catch { return false; } });
  for (const f of using) if (!allowed.has(f)) problems.push(`${f} writes a ${engine} state word itself: read /api/core/${engine} instead (or, if it only prints the engine's answer, build the label from the engine's \`state\` field)`);
  for (const f of g.legacy) if (!using.includes(f)) problems.push(`${f} no longer writes a ${engine} word: take it off the legacy list in js/core/stateWords.test.mjs (the list only shrinks)`);
}
assert.deepEqual(problems, [], `state words out of step:\n  - ${problems.join('\n  - ')}`);
console.log(`state words: ok (${Object.keys(ENGINES).length} engine, ${ENGINES['state-risk'].legacy.length} older readers still to move)`);
