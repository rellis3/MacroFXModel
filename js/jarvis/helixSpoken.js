// js/jarvis/helixSpoken.js: POST /api/helix/spoken (owner only: the recorder's signed-in browser): { part, date, items: [{ kind, title, text }] } -> { ok, lines: [{ id, say }], refused, stats }.
// ONE model call turns a briefing's script into speech (js/jarvis/helixSpokenCore.js has the brief and the checks). One try, no retry (the paid-API rule); a failure answers { ok: false } and the
// programme is read as written. The same script asked for again is answered from memory, so a recording that restarts is not paid for twice. The last edit of each part is kept in KV for reading back.
import { createHash } from 'node:crypto';
import { SPOKEN_SYSTEM, spokenPack, spokenPrompt, applySpoken } from './helixSpokenCore.js';
import { londonDate } from '../terminal/mediaCore.js';

const DAY_CAP = 8;
export async function mount(app, deps) {
  const { express, ownerOnly, kv } = deps, cache = new Map(), inflight = new Map(), calls = { day: null, n: 0 };
  app.post('/api/helix/spoken', ownerOnly, express.json({ limit: '200kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const part = req.body?.part === 'evening' ? 'evening' : 'morning', day = londonDate(Date.now());
      const items = (Array.isArray(req.body?.items) ? req.body.items : []).slice(0, 60).map(x => ({ kind: String(x?.kind ?? ''), title: String(x?.title ?? '').slice(0, 120), text: String(x?.text ?? '').slice(0, 3000) }));
      const pack = spokenPack(items); if (pack.length < 3) return res.status(400).json({ ok: false, error: 'no script' });
      if (typeof deps.callModel !== 'function') return res.json({ ok: false, error: 'no model on this server' });
      const id = createHash('sha1').update(JSON.stringify([part, pack])).digest('hex');
      if (cache.has(id)) return res.json({ ...cache.get(id), cached: true });
      if (!inflight.has(id)) {
        if (calls.day !== day) { calls.day = day; calls.n = 0; }
        if (calls.n >= DAY_CAP) return res.json({ ok: false, error: `today's budget (${DAY_CAP} calls) is used` });
        calls.n++;
        inflight.set(id, (async () => {
          const t0 = Date.now(), r = await deps.callModel({ task: 'helix-spoken', system: SPOKEN_SYSTEM, prompt: spokenPrompt(pack, { part, date: day }), maxTokens: 16000, label: `helix-spoken:${day}-${part}` });
          const out = deps.parseModelJson ? deps.parseModelJson(r?.text ?? '') : JSON.parse(String(r?.text ?? '').replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
          const a = applySpoken(out, items), rec = { ok: a.lines.length > 0, ...a, model: r?.model ?? null, ms: Date.now() - t0 };
          cache.set(id, rec); if (cache.size > 6) cache.delete(cache.keys().next().value);
          if (a.refused.length) console.warn(`[helix-spoken] ${a.refused.length} of ${pack.length} lines kept as written: ${a.refused.map(x => `${x.id} ${x.why}`).join(' | ').slice(0, 500)}`);
          kv?.put?.(`helix_spoken_${day}_${part}`, JSON.stringify({ at: new Date().toISOString(), ...rec }), { expirationTtl: 30 * 86400 })?.catch?.(() => {});
          return rec;
        })().finally(() => setTimeout(() => inflight.delete(id), 0)));
      }
      res.json(await inflight.get(id));
    } catch (e) { console.warn('[helix-spoken]', e.message); res.json({ ok: false, error: String(e.message).slice(0, 300) }); }
  });
}
