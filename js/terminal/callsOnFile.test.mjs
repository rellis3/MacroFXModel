// node js/terminal/callsOnFile.test.mjs
import assert from 'node:assert/strict';
import { BOOK_TO_DESK, dueHtml, heldHtml, lineHtml, mount, openTradesByMarket } from './callsOnFile.js';
import { DESK_MAP } from '../core/biasCall.js';
const T = '2026-12-23', r = { who: 'A <b>', date: '2026-11-07', call: 'Gold up 15-20% next year if the Fed hikes once more then pauses', checkBy: '2027-12-31', late: false };
assert.equal(lineHtml([], T), ''); assert.equal(lineHtml(undefined, T), ''); const h = lineHtml([r, r], T); assert.match(h, /someone's call, on file/); assert.match(h, /A &lt;b&gt;, 7 Nov · check by 31 Dec 2027/); assert.match(h, /1 more in the ledger/); assert.ok(!/more in/.test(lineHtml([r], T))); assert.match(lineHtml([{ ...r, late: true }], T, { full: true }), /past its date, not marked yet.*open the ledger/);
assert.equal(dueHtml(0), ''); assert.match(dueHtml(1), /1 call is waiting/); assert.match(dueHtml(5), /5 calls are waiting/);
// slots fill; a refused ledger (another desk user) leaves them empty; no slot, no request
const slot = d => ({ dataset: d, innerHTML: '' }), world = els => ({ hidden: false, body: {}, querySelector: s => (els.length ? els[0] : null), querySelectorAll: s => els.filter(e => (s === '[data-cof]' ? 'cof' in e.dataset : 'cofDue' in e.dataset)) }), win = { setInterval() {} };
const calls = [{ id: 'x', status: 'open', date: '2026-11-07', speakerName: 'A', call: 'Gold higher', checkByDate: '2027-01-01' }]; let asked = 0;
const a = slot({ cof: 'GOLD' }), b = slot({ cof: 'NQ' }), d = slot({ cofDue: '' }), m = mount({ doc: world([a, b, d]), win, fetchJson: async u => { if (!/oracle/.test(u)) return { ok: true, open: [{ status: 'open', asset: 'XAUUSD', side: 'SHORT', entryDate: '2026-12-07', hold: 20 }] }; asked++; return { ok: true, asOf: T, calls, overdue: [1, 2] }; } }); await new Promise(q => setTimeout(q, 5)); assert.match(a.innerHTML, /Gold higher/); assert.match(a.innerHTML, /still open from earlier:<\/span> SHORT since 7 Dec/); assert.equal(b.innerHTML, ''); assert.match(d.innerHTML, /2 calls/); await m.poll(); assert.equal(asked, 1);
const e = slot({ cof: 'GOLD' }); mount({ doc: world([e]), win, fetchJson: async () => null }); await new Promise(q => setTimeout(q, 5)); assert.equal(e.innerHTML, ''); let n = 0; mount({ doc: world([]), win, fetchJson: async () => { n++; } }); assert.equal(n, 0);
// the two books named apart (2026-12-29): the swing book's names map onto the desk's exactly as the bias call maps them
for (const [m, k] of Object.entries(DESK_MAP)) if (k) assert.equal(BOOK_TO_DESK[k] ?? k, m); assert.deepEqual(openTradesByMarket([{ status: 'closed', asset: 'WTI', side: 'LONG' }]), {}); assert.equal(heldHtml(undefined, T), '');
console.log('calls on file: ok');
