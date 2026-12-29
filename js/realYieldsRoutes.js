// js/realYieldsRoutes.js: GET /api/real-yields, the real-yield layer beside the nominal curve (logic js/realYields.js, pure and tested).
// Inputs: the /api/chapters series already held in memory (FRED DFII5, DFII10, T5YIE, T10YIE, DGS5, DGS10; the same prints the curve
// boards use) and two R2 archive series (archive/series/g10_yields/AU_10Y and AU_10Y_REAL, js/macroCapture.js). One cached build per
// hour, one build in flight. Read only; no new external host.
import { buildRealYields } from './realYields.js';

const TTL = 3600e3, KEEP_POINTS = 400;

export function mountRealYields(app, { chapters, topUp = null, r2GetJSON = null, r2Ok = () => false, now = () => Date.now(), log = console }) {
  let val = null, at = 0, p = null;
  const au = async id => {
    if (!r2GetJSON || !r2Ok()) return null;
    try { const j = await r2GetJSON(`archive/series/g10_yields/${id}.json`); return Array.isArray(j?.points) ? j.points.slice(-KEEP_POINTS) : null; } catch (e) { return null; }
  };
  const build = async () => {
    const S = (await chapters().catch(e => { log.warn?.('[real-yields] chapters', e.message); return null; })) ?? {};
    // FRED carries the Treasury's yields a day late; topUp (server.js _vixNewest) adds the Treasury's own newer prints, as every other US yield on the site has them
    // (2026-12-29: one TIPS 10-year, 2.87%, was dated 24 Dec here and 28 Dec on the Fed card). A failure leaves FRED's rows.
    const up = async (id, rows) => { if (!topUp || !Array.isArray(rows)) return rows; try { return (await topUp(id, rows)) ?? rows; } catch { return rows; } };
    const [r5, r10, n5, n10] = await Promise.all([up('DFII5', S.real5), up('DFII10', S.real10), up('DGS5', S.y5), up('DGS10', S.y10)]);
    const [real10, nom10] = await Promise.all([au('AU_10Y_REAL'), au('AU_10Y')]);
    return { ...buildRealYields({ us: { real5: r5, real10: r10, bei5: S.bei5, bei10: S.bei10, nom5: n5, nom10: n10 }, au: { real10, nom10 } }, { now: now() }), builtAt: new Date(now()).toISOString() };
  };
  const get = async () => {
    if (val && now() - at < TTL) return val;
    if (p) return p;
    p = build().then(v => { if (v.ok || !val) { val = v; at = now(); } return val; }).finally(() => { p = null; });
    return p;
  };
  app.get('/api/real-yields', async (_req, res) => {
    try { const j = await get(); res.set('Cache-Control', 'public, max-age=600'); res.json(j); } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  return { get };
}
