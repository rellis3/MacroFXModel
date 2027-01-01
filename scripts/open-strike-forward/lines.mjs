// The morning strikes of every captured day, from the laptop's own snapshots: what open-strike-forward will score. Prints no outcome.
//   node scripts/open-strike-forward/lines.mjs            one line per day and market, and how many sessions count so far
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { morningStrikes, MORNING_ROOTS } from '../../js/optionMorning.js';
const HOME = path.join(process.env.LOCALAPPDATA, 'MacroFX/fop_intraday'), FIRST = '2027-01-04', have = {}, asJson = process.argv.includes('--json'), out = [];
for (const root of MORNING_ROOTS) for (const date of fs.readdirSync(path.join(HOME, root)).sort()) {
  const dir = path.join(HOME, root, date), snaps = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
    .map(j => ({ ...j, rows: typeof j.rows === 'string' ? JSON.parse(zlib.gunzipSync(Buffer.from(j.rows, 'base64')).toString()) : j.rows }));
  const m = morningStrikes(snaps, { root, date }); if (m && date >= FIRST) (have[date] ||= []).push(root);
  out.push({ root, date, m }); if (!asJson) console.log(date, root, m ? `${new Date(m.t).toISOString().slice(11, 16)}Z price ${m.px} put ${m.put?.K} (${m.put?.oi}) call ${m.call?.K} (${m.call?.oi}) puts/calls ${m.ratio?.toFixed(2)} strikes ${m.lo} to ${m.hi} iv ${m.iv}` : 'no reading before the open');
}
if (asJson) console.log(JSON.stringify(out)); else console.log(`sessions counted since ${FIRST}: ${Object.values(have).filter(x => x.includes('ES')).length} of 195 with an S&P reading`);
