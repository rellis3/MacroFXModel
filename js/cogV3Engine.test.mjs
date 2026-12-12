// node js/cogV3Engine.test.mjs — net-liquidity series units (WALCL/WTREGEN $M, RRPONTSYD $B).
import { buildNetLiquiditySeries } from './cogV3Engine.js';

let fail = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!cond) fail++; };

// Late-2022 magnitudes: RRP ~ $2,200bn must move net liquidity by ~$2.2T, not ~$2bn.
const n = 3;
const r = buildNetLiquiditySeries({ walcl: [8_600_000, 8_600_000, 6_743_107], tga: [400_000, 400_000, 867_519], rrp: [2_200, 0, 0.281] }, n, { signMode: 'level' });
ok('net in $bn with RRP at full weight', Math.abs(r.net[0] - (8600 - 400 - 2200)) < 1e-9, String(r.net[0]));
ok('RRP swing of $2.2T moves net by $2.2T', Math.abs((r.net[1] - r.net[0]) - 2200) < 1e-9);
ok('2026-12-09 FRED prints give 5,875.307 $bn', Math.abs(r.net[2] - 5875.307) < 1e-9, String(r.net[2]));
ok('missing input gives null series', buildNetLiquiditySeries({ walcl: [1], tga: [1] }, 1).net === null);

console.log(fail ? `\n${fail} FAILED` : '\nall passed');
process.exit(fail ? 1 : 0);
