// The Ask agent's evaluation set in DRY mode: every case through the real agent loop with a scripted model and fixture tools (js/deskAskEval.js runDry).
// No model call, no network. It checks the code around the model: the up-front lookups, the number check, the "Data used" line, the stale and failed-lookup
// warnings and the grading rules. Run: node scripts/ask_eval_dry.mjs   (exit 1 when any case scores under 1.00)
import { runAskAgent } from '../js/deskAskAgent.js';
import { runDry } from '../js/deskAskEval.js';

const { results, summary } = await runDry(runAskAgent);
for (const r of results) console.log(`${r.grade.score.toFixed(2)}  ${r.id.padEnd(20)} ${r.grade.passed}/${r.grade.total}  [${(r.steps ?? []).join(', ')}]${r.grade.failed.length ? `\n      FAILED: ${r.grade.failed.join(' | ')}` : ''}${(r.warnings ?? []).length ? `\n      ${r.warnings.join('\n      ')}` : ''}`);
console.log(`\n${results.length} cases, mean score ${summary.score}`);
if (results.some(r => r.grade.score < 1)) process.exit(1);
