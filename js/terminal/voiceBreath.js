// js/terminal/voiceBreath.js: BREATHING SPACE for the server voice (owner, 16 Dec 2026: "very close and tight without breathing space in places where humans would pause for breath").
// Microsoft's voice leaves ~0.97 s at a full stop but only ~0.2 s at a comma, however long the phrase before it was. Here the short gaps are widened in the clip's own samples, longer after a
// longer phrase, as a person takes a bigger breath. Speech is never touched, stretched or cut: silence is added in the middle of a gap that is already silent. Pure (tested).

export const BREATH = { quiet: 0.004, minGap: 0.15, maxGap: 0.6, short: 0.36, long: 0.62, runShort: 1.2, runLong: 5 };

/** The silent gaps between spoken parts: [{ at, len, run }] in seconds (run = the speech since the last pause). Leading and trailing silence is left out. */
export function gapsOf(x, sr, o = BREATH) {
  const hop = Math.max(1, Math.round(sr / 100)), n = Math.floor(x.length / hop), out = []; let spoke = null, q = -1;
  for (let i = 0; i < n; i++) {
    let s = 0; for (let k = i * hop; k < (i + 1) * hop; k++) s += x[k] * x[k];
    const quiet = Math.sqrt(s / hop) < o.quiet;
    if (quiet) { if (q < 0) q = i; continue; }
    if (spoke == null) spoke = i;
    else if (q >= 0 && (i - q) * hop / sr >= o.minGap - 1e-9) { out.push({ at: q * hop / sr, len: (i - q) * hop / sr, run: (q - spoke) * hop / sr }); spoke = i; }
    q = -1;
  }
  return out;
}

/** How long a gap should be after a phrase of `run` seconds. */
export const breathFor = (run, o = BREATH) => o.short + (o.long - o.short) * Math.max(0, Math.min(1, (run - o.runShort) / (o.runLong - o.runShort)));

/** The clip with its comma gaps widened. A gap that is already long enough (a full stop) is left as it is. */
export function addBreaths(x, sr, o = BREATH) {
  const ins = gapsOf(x, sr, o).filter(g => g.len < o.maxGap).map(g => ({ i: Math.round((g.at + g.len / 2) * sr), n: Math.round(Math.max(0, breathFor(g.run, o) - g.len) * sr) })).filter(g => g.n > 0);
  if (!ins.length) return x;
  const y = new Float32Array(x.length + ins.reduce((a, g) => a + g.n, 0)); let from = 0, to = 0;
  for (const g of ins) { y.set(x.subarray(from, g.i), to); to += g.i - from + g.n; from = g.i; }
  y.set(x.subarray(from), to); return y;
}

/** Mono 16-bit WAV bytes. */
export function wavOf(x, sr) {
  const b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b), s = (p, t) => { for (let i = 0; i < t.length; i++) v.setUint8(p + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  s(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
  return b;
}

/** An Edge clip with breathing space, or the clip unchanged when this browser cannot decode it (a tight line beats a silent one). */
export async function breathe(blob, win) {
  try {
    const sr = 24000, ac = new win.OfflineAudioContext(1, 1, sr), buf = await ac.decodeAudioData(await blob.arrayBuffer()), x = buf.getChannelData(0), y = addBreaths(x, sr);
    return y === x ? blob : new win.Blob([wavOf(y, sr)], { type: 'audio/wav' });
  } catch (e) { return blob; }
}
