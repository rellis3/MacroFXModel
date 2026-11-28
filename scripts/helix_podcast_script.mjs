// scripts/helix_podcast_script.mjs: the H.E.L.I.X. podcast's DRY RUN script builder (jarvis_broadcast/podcast_build.py --dry-run calls it).
// Builds a REAL fact pack from the live PUBLIC site (the same public routes the server's script route reads), speaks it with the TEMPLATE dialogue (never a model call:
// this file imports no model code), runs the fact gate, and optionally voices the first N lines with the free Edge neural voices (the same edgeSpeak the server uses).
//
//   node scripts/helix_podcast_script.mjs --kind daily|weekly|flash [--base URL] [--out script.json] [--voice-lines 3 --clips DIR]
//        [--release-ms MS --release-ccy USD --release-name "Non-farm payrolls" --release-key KEY]
// Writes the same JSON shape as POST /api/helix/podcast/script ({ ok, segments, chapters, factPack, gate, model }) plus clips: [{ index, file }].
import fs from 'node:fs';
import path from 'node:path';
import { gatherInputs, traderReadFrom } from '../js/jarvis/helixPodcastData.js';
import { buildFactPack, scriptFor, wordCount, KINDS } from '../js/jarvis/helixPodcastCore.js';
import { podcastVoices } from '../js/jarvis/helixPodcast.js';
import { cleanForSpeech } from '../js/jarvis/voiceCore.js';
import { DESK_EVIDENCE } from '../js/deskEvidence.js';

const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i > 0 && process.argv[i + 1] != null ? process.argv[i + 1] : d; };
const kind = arg('kind', 'daily'), base = String(arg('base', 'https://macrofxmodel-production.up.railway.app')).replace(/\/$/, '');
if (!KINDS[kind]) { console.error('kind must be daily, weekly or flash'); process.exit(2); }
const release = kind === 'flash' ? { key: arg('release-key'), ccy: arg('release-ccy'), ms: Number(arg('release-ms', Date.now() - 45 * 60e3)), name: arg('release-name', 'the release') } : null;

const getJson = async p => { const r = await fetch(base + p, { headers: { accept: 'application/json', 'user-agent': 'helix-podcast-dry-run/1.0' }, signal: AbortSignal.timeout(45_000) }); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.json(); };
const nowMs = Date.now();
const { raw, errors } = await gatherInputs(getJson, { concurrency: 3 });
const tr = traderReadFrom(raw, nowMs);
// the scorecard is owner-only (R2): the dry run has none, so the "How did Helix do" chapter is left out, as the server does with no scored days
const pack = buildFactPack({ kind, nowMs, raw, tr, scorecard: null, evidence: DESK_EVIDENCE, release });
pack.feedErrors = errors;
const out = await scriptFor(pack, { useModel: false });
out.ok = true; out.words = wordCount(out.segments); out.clips = [];

const n = Math.max(0, Math.min(12, Number(arg('voice-lines', 0)) || 0)), dir = arg('clips');
if (n && dir) {
  fs.mkdirSync(dir, { recursive: true });
  const v = podcastVoices(process.env);
  const { edgeSpeak } = await import('../js/jarvis/jarvisVoice.js');
  for (let i = 0; i < Math.min(n, out.segments.length); i++) {
    const s = out.segments[i];
    try {
      const buf = await edgeSpeak(cleanForSpeech(s.text), v[s.speaker].edge, v.rate);
      const file = path.join(dir, `line_${String(i).padStart(3, '0')}.mp3`); fs.writeFileSync(file, buf); out.clips.push({ index: i, file, voice: v[s.speaker].edge });
    } catch (e) { out.clips.push({ index: i, file: null, error: String(e?.message ?? e).slice(0, 160) }); break; }
  }
}
const json = JSON.stringify(out, null, 1);
const file = arg('out'); if (file) fs.writeFileSync(file, json); else process.stdout.write(json);
console.error(`[helix-podcast dry] ${kind}: ${out.segments.length} lines, ${out.words} words, gate ${out.gate.ok ? 'ok' : `FAILED (${out.gate.violations.length})`}, ${pack.facts.length} facts, feed errors ${errors.length}, clips ${out.clips.filter(c => c.file).length}`);
