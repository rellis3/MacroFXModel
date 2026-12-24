// Called by build_seed.py: runs the frame's own feed (js/core/technical.js) over one market's full 1-minute history and prints its state for the seed.
import fs from 'node:fs'; import { newMarket, feedBars } from '../../js/core/technical.js';
const [,, file, out] = process.argv, b = fs.readFileSync(file), a = new Float64Array(b.buffer, b.byteOffset, b.length / 8), n = a.length / 4, m = newMarket(), swings = {};
const one = [{}]; for (let i = 0; i < n; i++) { one[0] = { t: a[i], h: a[n + i], l: a[2*n + i], c: a[3*n + i] }; feedBars(m, one); }
fs.writeFileSync(out, JSON.stringify(m));
