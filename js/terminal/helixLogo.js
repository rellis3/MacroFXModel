// js/terminal/helixLogo.js: the H.E.L.I.X. mark (Holistic Economic Links & Intermarket Xplorer), a turning double helix drawn on a small 2D canvas (start-up screen and the broadcast's title card).
// Two glowing strands (the accent and gold), the rungs between them, and beads on each strand that brighten as they swing to the front: the
// "linked strands" of the macro chain. Colours come from the theme tokens (--jva, --gold) read off the host element, so it follows every theme.
// Reduced motion: one still frame. Returns stop(); it also stops by itself when the canvas leaves the page.
// As the broadcast's VOICE MARK it takes level(): a function giving the voice's loudness now (0..1). The strands then lie nearly flat in silence and open, brighten and turn
// faster with the voice, so the screen shows that Helix is speaking.

/** Points of the two strands at phase t: for each of n steps along the axis, the across-axis offset and depth (-1 back .. 1 front) of strand A; strand B is opposite. */
export function helixPoints(n, t, turns = 2.2) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1), a = u * turns * Math.PI * 2 + t;
    out.push({ u, y: Math.sin(a), z: Math.cos(a) });
  }
  return out;
}

export function helixLogo(canvas, { calm = false, turns = 2.2, speed = 0.9, level = null, pad = 10, rest = 0.14 } = {}) {
  const win = canvas.ownerDocument.defaultView, ctx = canvas.getContext('2d'); if (!ctx) return () => {};
  const css = getComputedStyle(canvas), tok = (n, d) => css.getPropertyValue(n).trim() || d;
  const cA = tok('--jva', 'deepskyblue'), cB = tok('--gold', 'goldenrod');
  let raf = 0, stopped = false, lv = level ? 0 : 1, ph = 0, prev = win.performance.now(); const t0 = prev;
  const frame = now => {
    if (stopped || !canvas.isConnected) return;
    const dpr = win.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (level) { let v = 0; try { v = +level() || 0; } catch (e) { v = 0; } v = Math.max(0, Math.min(1, v)); lv += (v - lv) * (v > lv ? 0.45 : 0.14); }      // opens quickly, settles slowly
    const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000)); prev = now; ph += dt * speed * (level ? 0.6 + 1.6 * lv : 1);
    const open = level ? rest + (1 - rest) * lv : 1, glow = level ? 0.3 + 0.7 * lv : 1;
    const t = calm ? 0.6 : level ? ph : ((now - t0) / 1000) * speed, P = helixPoints(64, t, turns), amp = H * 0.34 * open, mid = H / 2, X = u => pad + u * (W - 2 * pad);
    const fadeEnd = u => Math.min(1, u * 6, (1 - u) * 6);          // the strands taper in at both ends
    ctx.lineCap = 'round';
    for (let i = 0; i < P.length; i += 3) {                         // rungs, dim, brighter where the pair faces you
      const p = P[i], x = X(p.u), a = (0.08 + 0.25 * (1 - Math.abs(p.z))) * fadeEnd(p.u); if (a < 0.02) continue;
      ctx.globalAlpha = a; ctx.strokeStyle = cA; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, mid + p.y * amp); ctx.lineTo(x, mid - p.y * amp); ctx.stroke();
    }
    for (const [sgn, col] of [[1, cA], [-1, cB]]) {                // the two strands: back halves thin and dim, front halves bright with a glow
      for (let i = 1; i < P.length; i++) {
        const p0 = P[i - 1], p1 = P[i], z = sgn * (p0.z + p1.z) / 2, f = fadeEnd(p1.u);
        const d = (z + 1) / 2;                                       // 0 at the back .. 1 at the front: width, brightness and glow follow it
        ctx.globalAlpha = (0.22 + 0.75 * d) * f * (0.55 + 0.45 * glow); ctx.strokeStyle = col; ctx.lineWidth = 1 + 1.7 * d;
        ctx.shadowColor = col; ctx.shadowBlur = d > 0.55 ? 14 * d * glow : 0;
        ctx.beginPath(); ctx.moveTo(X(p0.u), mid + sgn * p0.y * amp); ctx.lineTo(X(p1.u), mid + sgn * p1.y * amp); ctx.stroke();
      }
      ctx.shadowBlur = 0;
      for (let i = 4; i < P.length - 3; i += 6) {                    // beads: the nodes of the chain
        const p = P[i], z = sgn * p.z; if (z < 0.2) continue;
        ctx.globalAlpha = z * fadeEnd(p.u) * glow; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14 * glow;
        ctx.beginPath(); ctx.arc(X(p.u), mid + sgn * p.y * amp, 1.6 + 1.6 * z, 0, Math.PI * 2); ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    if (!calm) raf = win.requestAnimationFrame(frame);
  };
  raf = win.requestAnimationFrame(frame);
  return () => { stopped = true; win.cancelAnimationFrame(raf); };
}

/** The weave's pulse memory: the voice level of the last `n` ticks, newest first. A pulse made at the centre is read further out as it ages, so it travels to the edges. Pure (tested). */
export function pulseTrain(n = 120) {
  const h = new Float32Array(n);
  return { push(v) { h.copyWithin(1, 0, n - 1); h[0] = Math.max(0, Math.min(1, +v || 0)); }, at: d => h[Math.max(0, Math.min(n - 1, Math.round(Math.max(0, Math.min(1, d)) * (n - 1))))], peak: () => { let m = 0; for (let i = 0; i < n; i++) if (h[i] > m) m = h[i]; return m; } };
}
/**
 * THE VOICE WEAVE (owner, 2026-12-20: "a woven form, moving and pulsing with his voice"): a wide braid of strands across the screen. Each word's loudness starts a pulse at the
 * centre that travels out to both edges in about two seconds, so the braid opens where the voice has just been and lies flat, almost unseen, in silence. Strands pass over
 * and under each other (the front one brighter and thicker), in the accent, gold and a pale mix. level() gives the loudness now (0..1). Reduced motion: nothing is drawn.
 * Returns stop(); it also stops by itself when the canvas leaves the page.
 */
export function voiceWeave(canvas, { level, calm = false, strands = 5, waves = 9, speed = 2.4 } = {}) {
  const win = canvas.ownerDocument.defaultView, ctx = canvas.getContext('2d'); if (!ctx || calm || typeof level !== 'function') return () => {};
  const tok = (n, d) => getComputedStyle(canvas).getPropertyValue(n).trim() || d;
  let cols = [], raf = 0, stopped = false, prev = win.performance.now(), acc = 0, ph = 0, n = 0, lv = 0, blank = true; const train = pulseTrain(120);
  const frame = now => {
    if (stopped || !canvas.isConnected) return;
    const dpr = Math.min(2, win.devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    if (n++ % 45 === 0) { const a = tok('--jva', 'deepskyblue'), g = tok('--gold', 'goldenrod'); cols = [a, g, 'white', a, g]; }      // the accent follows the view on screen
    const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000)); prev = now; acc += dt;
    let v = 0; try { v = +level() || 0; } catch (e) { v = 0; } lv += (Math.max(0, Math.min(1, v)) - lv) * (v > lv ? 0.5 : 0.2);
    while (acc >= 1 / 60) { acc -= 1 / 60; train.push(lv); }
    ph += dt * speed * (0.5 + lv);
    const peak = train.peak();
    if (peak < 0.02) { if (!blank) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); blank = true; } raf = win.requestAnimationFrame(frame); return; }      // silence: nothing to draw
    blank = false; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
    const mid = H / 2, half = W / 2, step = Math.max(6, W / 220), k = waves * Math.PI * 2 / W;
    for (let s = 0; s < strands; s++) {
      const p0 = s * Math.PI * 2 / strands; ctx.strokeStyle = cols[s % cols.length];
      let x0 = 0, y0 = mid, a0 = 0;
      for (let x = 0; x <= W + 0.5; x += step) {
        const d = Math.abs(x - half) / half, a = train.at(d) * Math.pow(1 - d, 0.55), th = (x - half) * k * (x < half ? -1 : 1) - ph + p0, y = mid + Math.sin(th) * a * H * 0.44;
        if (x > 0) { const z = (Math.cos(th) + 1) / 2, amp = (a + a0) / 2; if (amp > 0.01) { ctx.globalAlpha = Math.min(1, (0.18 + 0.6 * z) * (0.25 + amp)); ctx.lineWidth = 0.8 + 2.2 * z * (0.4 + amp); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); } }
        x0 = x; y0 = y; a0 = a;
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    raf = win.requestAnimationFrame(frame);
  };
  raf = win.requestAnimationFrame(frame);
  return () => { stopped = true; win.cancelAnimationFrame(raf); };
}
