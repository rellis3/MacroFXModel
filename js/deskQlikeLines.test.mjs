import test from 'node:test'; import assert from 'node:assert/strict';
import { groupData } from './deskRoles.js'; import { qlikeLines } from './deskPack.js';

const board = (session = '2026-12-31') => qlikeLines({ ok: true, session, levels: { EURUSD: { oh_p50: 0.2, oh_p75: 0.37, oh_p90: 0.55, ol_p50: 0.21, ol_p75: 0.37, ol_p90: 0.54, hl_p50: 0.48, hl_p75: 0.62 } } });
const pack = q => ({ skills: { vol_iv: { feeds: {
  'vol-forecast': { status: 'ok', data: { instruments: { EURUSD: { ladder: { oh: { p50: 0.3 }, ol: { p50: 0.3 } } }, NATGAS: { ladder: { oh: { p50: 2 }, ol: { p50: 2 } } } } } },
  'vol-forecast/session': { status: 'ok', data: { session_date: '2026-12-31', instruments: { EURUSD: { anchor_open: 1.06 }, NATGAS: { anchor_open: 3 } } } },
  'vol-forecast/persist-ladder/json': { status: 'ok', data: { instruments: { EURUSD: { oh: { p50: 0.24 }, ol: { p50: 0.25 } } } } }, ...(q ? { 'vol-forecast/ladder-v2/qlike-today': { status: 'ok', data: q } } : {}) } } } });

test('the cards carry the QLIKE lines where that board is this session\'s; elsewhere the older rule stands (prereg A28)', () => {
  const g = groupData(pack(board()), ['EURUSD', 'NATGAS']);
  assert.equal(g.EURUSD.levels.source, 'qlike'); assert.equal(g.EURUSD.levels.up.p50, 1.06212); assert.equal(g.EURUSD.dayRange.medianPct, 0.48); assert.equal(g.NATGAS.levels.source, 'plain');
  assert.equal(groupData(pack(board('2026-12-30')), ['EURUSD']).EURUSD.levels.source, 'chosen'); assert.equal(groupData(pack(null), ['EURUSD']).EURUSD.levels.source, 'chosen');
});
