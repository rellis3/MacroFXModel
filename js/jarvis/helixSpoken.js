// js/jarvis/helixSpoken.js: POST /api/helix/spoken (owner only: the recorder's signed-in browser): { part, date, items: [{ kind, title, text }] } -> { ok, lines: [{ id, say }], refused, stats }.
// One model call turns a briefing's script into speech (js/jarvis/helixSpokenCore.js has the brief and the checks). Lines the checks refuse get ONE more call; a failed call is never retried (the paid-API rule): it answers { ok: false } and the
// programme is read as written. The same script asked for again is answered from memory, so a recording that restarts is not paid for twice. The last edit of each part is kept in KV for reading back.
import { createHash } from 'node:crypto';
import { contradictions, factsPrompt, issueLine } from './helixConsistency.js';
import { SPOKEN_SYSTEM, spokenPack, spokenPrompt, repairPrompt, applySpoken } from './helixSpokenCore.js';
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
          // QUOTE THE CORE (2026-12-23): a spoken line that says something the core does not is not used (the line keeps its written words, which were checked); a rewording of the
          // credit sentence is fine when its figures are the core's. Judged against the written line: what that already says is not this edit's doing.
          let facts = null; try { facts = typeof deps.coreFacts === 'function' ? await deps.coreFacts() : null; } catch { facts = null; }
          const clash = (say, src) => { const k = t => contradictions([['line', t]], facts, { looseCredit: true, skip: ['cause'] }), had = new Set(k(src).map(x => x.kind)), x = facts ? k(say).find(y => !had.has(y.kind)) : null; return x ? `contradicts the core: ${issueLine(x)}`.slice(0, 240) : null; };
          const guard = a => { const bad = a.lines.map(l => ({ id: l.id, say: l.say, why: clash(l.say, items[l.id]?.text ?? '') })).filter(x => x.why); return bad.length ? { ...a, lines: a.lines.filter(l => !bad.some(b => b.id === l.id)), refused: [...a.refused, ...bad] } : a; };
          const t0 = Date.now(), r = await deps.callModel({ task: 'helix-spoken', system: SPOKEN_SYSTEM, prompt: `${spokenPrompt(pack, { part, date: day })}${facts ? `\n\nThe site's own words and figures, for reference (say a figure only if it is in that line's own text):\n${factsPrompt(facts, { published: true })}` : ''}`, maxTokens: 16000, label: `helix-spoken:${day}-${part}` });
          const parse = x => (deps.parseModelJson ? deps.parseModelJson(x?.text ?? '') : JSON.parse(String(x?.text ?? '').replace(/^[^{]*/, '').replace(/[^}]*$/, '')));
          const out = parse(r); let a = guard(applySpoken(out, items)), repaired = 0;
          if (a.refused.length && a.lines.length) {      // the second and last call: only the refused lines, with the reasons; if it fails, those lines stay as written
            try {
              const r2 = parse(await deps.callModel({ task: 'helix-spoken', system: SPOKEN_SYSTEM, prompt: repairPrompt(a, pack), maxTokens: 8000, label: `helix-spoken-repair:${day}-${part}` })), was = a.refused.length;
              const fixed = new Set(a.refused.map(x => x.id)); a = guard(applySpoken({ lines: [...a.lines, ...(Array.isArray(r2?.lines) ? r2.lines : []).filter(x => fixed.has(Number(x?.id)))] }, items)); repaired = Math.max(0, was - a.refused.length);
            } catch (e) { console.warn('[helix-spoken] repair:', e.message); }
          }
          const rec = { ok: a.lines.length > 0, ...a, repaired, model: r?.model ?? null, ms: Date.now() - t0 };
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
