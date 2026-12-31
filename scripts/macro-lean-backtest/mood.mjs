// node scripts/macro-lean-backtest/mood.mjs <in.json> <out.json>: the engine's own risk score and direction word for each morning's inputs (forge/MACRO_LEAN_BACKTEST_PREREG.md)
import fs from 'node:fs';
import { riskScore } from '../../js/biasEngine.js';
import { directionOf } from '../../js/core/riskState.js';
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), out = {};
for (const r of rows) { const s = riskScore({ risk: r.risk }, r.issueMs, r.spx), d = directionOf(s); out[r.D] = { score: s.score, coverage: s.coverage, direction: d.direction, missing: s.missing.map(m => m.key) }; }
fs.writeFileSync(process.argv[3], JSON.stringify(out));
