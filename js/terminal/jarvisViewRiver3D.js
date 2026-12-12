// js/terminal/jarvisViewRiver3D.js: Helix's THE MULTIVERSE hologram (view id 'multiverse', WebGL via js/terminal/jarvisGL.js). The Multiverse cloud
// (plans/MULTIVERSE_ENGINE.md) as a glowing valley you can fly over.
//
// ENCODING
//   left to right    the London day, 00:00 to 22:00 (hour posts along the near edge).
//   across the floor price: the day so far comes in from the left as one bright line and stops at the NOW gate.
//   threads          past London sessions like today, laid on from now to 22:00 at today's volatility (the same 160 to 200 paths the 2D river draws),
//                    faint and additive on the floor, so where many agree they glow.
//   the ridge        height = how densely those sessions pass each price at each quarter-hour (riverDraw.js densityGrid): a tall narrow ridge = little room
//                    left; a low wide one = a day that can still travel. The 5% and 95% edges run along the floor as gold rails, priced at the far end.
// DATA  /api/multiverse/cloud (js/multiverseRoutes.js), the same answer as the River tab and multiverse.html; a 60-second cache.
// DESCRIPTION ONLY, symmetric by design: how far a market can still travel today, never which way. Helix does not speak these numbers until the cloud has
// passed its calibration test (prereg Q3), so there is no SHOW scene and no say() here.
import { registerJarvisModule } from './jarvisModules.js';
import { glView } from './jarvisGL.js';
import { densityGrid, priceRange, fmtPrice, riverWords, SLOTS } from './riverDraw.js';

const ID = 'multiverse', TTL = 60_000, LEN = 14, WID = 7, HU = 3.2, NZ = 72;
const KEYS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY', 'GOLD', 'NQ', 'SPX500', 'DE30'];
const S = { key: 'EURUSD', d: null, at: 0, busy: null, list: null, builtFor: null, t0: 0, spin: null };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), THREAD_A = n => Math.min(0.22, 4 / (n || 1) + 0.02);
const chosen = api => { const s = api.st?.sel, l = S.list ?? KEYS; return l.includes(s) ? s : S.key; };

async function load(api, key = null, force = false) {
  if (S.busy) return S.busy;
  const k = key ?? chosen(api); if (S.d && !force && k === S.key && Date.now() - S.at < TTL) return S.d;
  S.busy = (async () => {
    try {
      if (!S.list) { const st = await api.jf('/api/multiverse/status'); const l = Object.keys(st?.libraries ?? {}).sort(); S.list = l.length ? l : null; }
      S.d = (await api.jf(`/api/multiverse/cloud?inst=${encodeURIComponent(k)}&paths=200`)) ?? { ok: false, error: 'The server did not answer.' }; S.key = k;
    } catch { S.d = { ok: false, error: 'The Multiverse is not available right now.' }; }
    S.at = Date.now(); S.busy = null; return S.d;
  })();
  return S.busy;
}

function setup(L, H, api) {
  const { THREE } = L, kit = H.kit, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
  scene.add(kit.dust(1400, 40, api.colours?.()?.tx2 || 'white'));
  let grp = null, geo = null, C0 = null, surf = null, threads = null;
  load(api);
  const X = slot => -LEN / 2 + slot / SLOTS * LEN;
  const dispose = () => { if (!grp) return; scene.remove(grp); kit.forget(grp); grp.traverse(o => o.geometry?.dispose?.()); grp = null; surf = threads = null; };

  function build(g) {
    dispose(); const d = S.d; C0 = g.C; S.builtFor = d; S.t0 = g.t; if (!d?.ok) return;
    const [p0, p1] = priceRange(d), Z = p => -WID / 2 + (p - p0) / (p1 - p0) * WID, k = d.k;
    geo = { p0, p1, Z, k };
    grp = new THREE.Group(); scene.add(grp);
    const C = g.C;
    // the floor: hour posts and a frame
    const fl = [];
    for (let h = 0; h <= 22; h += 2) fl.push([X(h * 4), 0, -WID / 2, X(h * 4), 0, WID / 2]);
    fl.push([X(0), 0, -WID / 2, X(SLOTS), 0, -WID / 2], [X(0), 0, WID / 2, X(SLOTS), 0, WID / 2]);
    grp.add(kit.segments(fl, C.blue, 0.1));
    // the day so far
    const past = (d.past?.C ?? []).slice(0, k);
    if (past.length) {
      const pts = [[X(0), 0.04, Z(d.open)], ...past.map((p, i) => [X(i + 1), 0.04, Z(p)])];
      grp.add(kit.line(pts, C.tx, 6, 0.08)); grp.add(kit.line(pts, C.tx, 2, 0.8));
    }
    // the NOW gate
    const gate = [[X(k), 0, -WID / 2, X(k), 0, WID / 2], [X(k), 0, -WID / 2, X(k), HU * 1.05, -WID / 2], [X(k), 0, WID / 2, X(k), HU * 1.05, WID / 2], [X(k), HU * 1.05, -WID / 2, X(k), HU * 1.05, WID / 2]];
    grp.add(kit.lineSegs(gate, C.tx, 1.4, 0.55));
    const now = kit.flare(C.tx, 0.5, 0.9); now.position.set(X(k), 0.05, Z(d.price)); grp.add(now);
    // the threads: every past session on the floor
    const segs = [];
    for (const p of d.paths ?? []) {
      let prev = [X(k), 0.02, Z(d.price)];
      p.pts.forEach((v, i) => { const q = [X(k + i + 1), 0.02, Z(clamp(v, p0, p1))]; segs.push([...prev, ...q]); prev = q; });
    }
    if (segs.length) { threads = kit.lineSegs(segs, C.blue, 1, THREAD_A(d.paths.length)); grp.add(threads); }
    // the ridge: density over price at each future quarter-hour
    const dg = densityGrid(d, NZ, [p0, p1]);
    if (dg) {
      const nx = dg.rows.length + 1, pos = new Float32Array(nx * NZ * 3), col = new Float32Array(nx * NZ * 3), cA = new THREE.Color(C.blue), cB = new THREE.Color(C.tx), c = new THREE.Color();
      const ref = Math.max(...dg.rows[Math.min(dg.rows.length - 1, 3)]) || dg.peak || 1, hOf = v => Math.min(1.15, Math.pow(v / ref, 0.8)) * HU;   // scaled to the ridge an hour out, so the first quarter-hour's spike does not flatten the rest
      for (let i = 0; i < nx; i++) for (let j = 0; j < NZ; j++) {
        const v = i === 0 ? 0 : dg.rows[i - 1][j], h = hOf(v), o = (i * NZ + j) * 3;
        pos[o] = X(k + i); pos[o + 1] = h; pos[o + 2] = -WID / 2 + j / (NZ - 1) * WID;
        const f = clamp(h / HU, 0, 1); c.copy(cA).multiplyScalar(0.25 + 0.55 * f).lerp(cB, f ** 3 * 0.6); col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      }
      const idx = [];
      for (let i = 0; i < nx - 1; i++) for (let j = 0; j < NZ - 1; j++) { const a = i * NZ + j, b = a + NZ; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); sg.setIndex(idx); sg.computeVertexNormals();
      surf = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
      grp.add(surf);
      // contour ribs across the ridge every hour, and along it every few price cells: the hologram wireframe
      const ribs = [];
      for (let i = 0; i < nx; i += 4) for (let j = 0; j < NZ - 1; j++) { const a = (i * NZ + j) * 3, b = a + 3; ribs.push([pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2]]); }
      for (let j = 0; j < NZ; j += 6) for (let i = 0; i < nx - 1; i++) { const a = (i * NZ + j) * 3, b = a + NZ * 3; ribs.push([pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2]]); }
      grp.add(kit.lineSegs(ribs, C.blue, 1, 0.16));
      surf.userData.nx = nx;
    }
    // the 5% and 95% rails along the floor
    for (const qi of [0, 4]) {
      const pts = [[X(k), 0.03, Z(d.price)], ...(d.bands ?? []).map(b => [X(b.slot), 0.03, Z(b.q[qi])])];
      if (pts.length > 1) grp.add(kit.line(pts, C.gold, 2, 0.85));
    }
  }

  return {
    scene, camera, bloom: { strength: 0.55, radius: 0.4, threshold: 0.3 }, trail: 0,
    update(t, dt, api2, g) {
      const want = chosen(api); if (!S.busy && (want !== S.key || Date.now() - S.at > TTL)) load(api, want);
      if (S.builtFor !== S.d || C0?.blue !== g.C.blue) build(g);
      const st = api.st;
      if (st.sel === 'mv:prev' || st.sel === 'mv:next') { const l = S.list ?? KEYS, i = Math.max(0, l.indexOf(S.key)); st.sel = l[(i + (st.sel === 'mv:next' ? 1 : -1) + l.length) % l.length]; api.blip?.(780, 0.05); }
      // the ridge rises out of the NOW gate over 2.5 seconds
      const r = H.calm ? 1 : clamp((t - S.t0) / 2.5, 0, 1);
      if (surf) { surf.scale.y = 0.02 + 0.98 * r; surf.material.opacity = 0.22 * r; }
      if (threads) threads.material.opacity = THREAD_A(S.d?.paths?.length) * r;
      const aspect = g.W / Math.max(1, g.H), glide = H.calm ? 0 : Math.sin(t * 0.09) * 0.08;
      H.orbit(camera, { ...st, yaw: (st.yaw ?? 0.35) + glide }, { dist: (aspect < 1 ? 24 : 17), elev: 0.5, target: [geo ? X(geo.k) * 0.4 : 0, 0.6, 0] });
    },
    overlay(ctx, g) {
      const d = S.d, C = g.C, F = g.compact ? 10 : 12; ctx.save(); ctx.textBaseline = 'middle';
      ctx.font = `600 ${F + 3}px ui-monospace,monospace`; ctx.fillStyle = C.tx; ctx.textAlign = 'left';
      const x0 = g.compact ? 16 : 40, y0 = g.compact ? 70 : 96;
      if (!d?.ok) { ctx.fillText(d?.error ?? 'Reading the Multiverse...', x0, y0); ctx.restore(); return; }
      ctx.fillText(`THE MULTIVERSE · ${d.inst}${d.lastSession ? ` · replay of ${d.date}` : ''}`, x0, y0);
      ctx.font = `${F}px ui-monospace,monospace`; ctx.fillStyle = C.tx2;
      ctx.fillText(`${d.library?.used ?? '?'} past London sessions like today · ridge = where they bunch · gold = 5% and 95% · how far, never which way · being scored`, x0, y0 + F * 1.6);
      const words = riverWords(d, null); if (words && !g.compact) { ctx.fillStyle = C.tx; ctx.fillText(words.length > 150 ? words.slice(0, 147) + '…' : words, x0, g.H - 60); }
      if (!g.compact) { ctx.fillStyle = C.tx2; ctx.textAlign = 'right'; ctx.fillText('◂ PREV    NEXT ▸', g.W - x0, y0); g.hit('mv:prev', g.W - x0 - 100, y0); g.hit('mv:next', g.W - x0 - 20, y0); }
      if (geo) {
        ctx.textAlign = 'center'; ctx.fillStyle = C.tx2;
        for (let h = 0; h <= 22; h += g.compact ? 6 : 2) { const p = H.toScreen([X(h * 4), 0, WID / 2 + 0.5], camera); if (p.vis) ctx.fillText(`${String(h).padStart(2, '0')}:00`, p.x, p.y); }
        const n = H.toScreen([X(geo.k), HU * 1.12, -WID / 2], camera); if (n.vis) { ctx.fillStyle = C.tx; ctx.fillText('NOW', n.x, n.y); }
        const b = d.bands?.at(-1);
        if (b) for (const [q, lab] of [[b.q[0], '5%'], [b.q[4], '95%']]) { const p = H.toScreen([X(SLOTS) + 0.4, 0, geo.Z(q)], camera); if (p.vis) { ctx.fillStyle = C.gold; ctx.textAlign = 'left'; ctx.fillText(`${lab} ${fmtPrice(q, d.price)}`, p.x, p.y); } }
      }
      ctx.restore();
    },
    dispose() { dispose(); },
  };
}

registerJarvisModule({
  id: ID, label: 'THE MULTIVERSE',
  views: [glView({
    id: ID, label: 'THE MULTIVERSE', env: { accent: 'blue2', chrome: 'clean', scan: false }, setup,
    onEnter: api => { S.spin = api.st.spin; Object.assign(api.st, { yaw: 0.35, pitch: -0.45, zoom: 1, spin: false }); S.builtFor = null; load(api); },
    onLeave: api => { if (S.spin != null) api.st.spin = S.spin; S.spin = null; },
  })],
  async render(pane, api) {
    const d = await load(api, null, true); if (!pane.isConnected) return;
    pane.innerHTML = `<h3>THE MULTIVERSE</h3><p>The river in 3D. Left to right is the London day; across the floor is price. Every faint thread is a past London session like today, laid on from now; the glowing ridge rises where many of them pass, so a tall narrow ridge means little room left and a low wide one means the day can still travel. The gold rails are the 5% and 95% edges. Symmetric by design: how far, never which way. Being scored every evening; not yet shown to be calibrated.</p><p class="muted">${api.esc(d?.ok ? riverWords(d, null) : d?.error ?? '')}</p>`;
  },
});
