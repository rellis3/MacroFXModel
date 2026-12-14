// js/terminal/jarvisViewRiver3D.js: Helix's THE MULTIVERSE hologram (view id 'multiverse', WebGL via js/terminal/jarvisGL.js). The Multiverse cloud
// (plans/MULTIVERSE_ENGINE.md) as a glowing valley you can fly over.
//
// ENCODING
//   left to right    the London day, 00:00 to 22:00 (hour posts along the near edge).
//   across the floor price: the day so far comes in from the left as one bright line and stops at the NOW gate.
//   threads          past London sessions like today, laid on from now to 22:00 at today's volatility (the same 160 to 200 paths the 2D river draws),
//                    faint and additive on the floor, so where many agree they glow.
//   the line         phase 3: today's white line carries on from NOW over the ridge as ONE real past session, the most typical once the layers
//                    (macro outlook: 1-day bias, validated 5/20-day rules, each at its tested rate) have leaned the cloud; the runners-up stay faint.
//   the ridge        height = how densely those sessions pass each price at each quarter-hour (riverDraw.js densityGrid): a tall narrow ridge = little room
//                    left; a low wide one = a day that can still travel. The 5% and 95% edges run along the floor as gold rails, priced at the far end.
// DATA  /api/multiverse/cloud (js/multiverseRoutes.js), the same answer as the River tab and multiverse.html; a 60-second cache.
// DESCRIPTION ONLY, symmetric by design: how far a market can still travel today, never which way. Helix does not speak these numbers until the cloud has
// passed its calibration test (prereg Q3), so there is no SHOW scene and no say() here.
import { registerJarvisModule } from './jarvisModules.js';
import { glView } from './jarvisGL.js';
import { densityGrid, priceRange, priceTicks, fmtPrice, riverWords, chosenWords, SLOTS } from './riverDraw.js';
import { buildTree, explainBranch, branchWords } from './riverTree.js';

// THE AXES (owner, 2026-12-13: "instead of price moving up and down on the y axis it moves across the z axis... surely
// higher and lower is better?"). He is right: a trader reads price up and down, so this is the 2D river chart standing up,
// with the third axis used for the one thing a flat chart cannot show.
//   x  LEN   the London day, 00:00 to 22:00, left to right
//   y  HGT   PRICE, up and down
//   z  DU    how many futures pass that price at that time: the cloud's thickness, coming toward you
// RISE_T: slots the crowding takes to swell out of the NOW gate (every future leaves the gate at one price).
const ID = 'multiverse', TTL = 60_000, LEN = 14, HGT = 7.4, DU = 3.0, NZ = 72, RISE_T = 9;
const KEYS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY', 'GOLD', 'NQ', 'SPX500', 'DE30'];
const S = { key: 'EURUSD', d: null, at: 0, busy: null, list: null, builtFor: null, t0: 0, spin: null, posed: null, pick: -1, why: null, bg: 'black' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), THREAD_A = n => Math.min(0.22, 4 / (n || 1) + 0.02);
const chosen = api => { const s = api.st?.sel, l = S.list ?? KEYS; return l.includes(s) ? s : S.key; };

/** An axis label with a backing, so it is still readable where it falls over the lit cloud (it was being drawn and lost). */
function axisLab(ctx, g, text, x, y, align, colour) {
  const F = g.compact ? 10 : 12, w = ctx.measureText(text).width, ax = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  ctx.save(); ctx.globalAlpha = 0.72; ctx.fillStyle = S.bg;
  ctx.fillRect(ax - 3, y - F * 0.72, w + 6, F * 1.45);
  ctx.restore(); ctx.textAlign = align; ctx.fillStyle = colour; ctx.fillText(text, x, y);
}

/** Break a sentence into lines that fit `w` pixels at the context's current font. */
function wrap(ctx, text, w) {
  const out = []; let line = '';
  for (const word of String(text).split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (ctx.measureText(t).width > w && line) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line);
  return out;
}

/** A drawn, tappable button on the glass (a phone has no wheel and no hover, so the market and the camera are buttons). Returns the x the next one starts at. */
function btn(ctx, g, label, x, y, key, on = false) {
  const F = g.compact ? 10 : 12, pad = g.compact ? 7 : 9, h = g.compact ? 24 : 26;
  ctx.font = `${on ? 600 : 400} ${F}px ui-monospace,monospace`;
  const w = Math.max(h, ctx.measureText(label).width + pad * 2);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y - h / 2, w, h, 6); else ctx.rect(x, y - h / 2, w, h);
  ctx.globalAlpha = on ? 0.5 : 0.28; ctx.strokeStyle = g.C.blue; ctx.lineWidth = 1; ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = on ? g.C.tx : g.C.tx2; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y); ctx.textAlign = 'left';
  g.hit(key, x + w / 2, y);
  return x + w + 6;
}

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
  let grp = null, geo = null, C0 = null, surf = null, threads = null, chLine = null, runners = null;
  load(api);
  const X = slot => -LEN / 2 + slot / SLOTS * LEN;
  const dispose = () => { if (!grp) return; scene.remove(grp); kit.forget(grp); grp.traverse(o => o.geometry?.dispose?.()); grp = null; surf = threads = chLine = runners = null; };

  function build(g) {
    dispose(); const d = S.d; C0 = g.C; S.builtFor = d; S.t0 = g.t; S.pick = -1; S.why = null; if (!d?.ok) return;
    const [p0, p1] = priceRange(d), Y = p => -HGT / 2 + (p - p0) / (p1 - p0) * HGT, k = d.k;
    geo = { p0, p1, Y, k };
    grp = new THREE.Group(); scene.add(grp);
    const C = g.C;
    // the back plane: hour posts up the price axis, and a frame. It stands behind the cloud now, it is not a floor.
    const fl = [];
    for (let h = 0; h <= 22; h += 2) fl.push([X(h * 4), -HGT / 2, 0, X(h * 4), HGT / 2, 0]);
    fl.push([X(0), -HGT / 2, 0, X(SLOTS), -HGT / 2, 0], [X(0), HGT / 2, 0, X(SLOTS), HGT / 2, 0]);
    grp.add(kit.segments(fl, C.blue, 0.1));
    // the PRICE AXIS: round price levels run across the plane at their own height, so up really is up
    geo.ticks = priceTicks(p0, p1, 5);
    const pl = geo.ticks.map(v => [X(0), Y(v), 0, X(SLOTS), Y(v), 0]);
    if (pl.length) grp.add(kit.segments(pl, C.blue, 0.085));
    // the day so far
    const past = (d.past?.C ?? []).slice(0, k);
    if (past.length) {
      const pts = [[X(0), Y(d.open), 0.04], ...past.map((p, i) => [X(i + 1), Y(p), 0.04])];
      grp.add(kit.line(pts, C.tx, 6, 0.08)); grp.add(kit.line(pts, C.tx, 2, 0.8));
    }
    // the NOW gate: a vertical line through every price at this minute
    const gate = [[X(k), -HGT / 2, 0, X(k), HGT / 2, 0], [X(k), -HGT / 2, 0, X(k), -HGT / 2, DU * 0.3], [X(k), HGT / 2, 0, X(k), HGT / 2, DU * 0.3]];
    grp.add(kit.lineSegs(gate, C.tx, 1.1, 0.26));
    const now = kit.flare(C.tx, 0.5, 0.9); now.position.set(X(k), Y(d.price), 0.05); grp.add(now);
    // ONE MEANING FOR HEIGHT (owner, 2026-12-13: "what's the width and the terrain bits for too?"). It used to carry three
    // things at once — branch height = share of futures, branch thickness = the SAME share again, terrain height = how many
    // futures pass that price. Three channels, one fact, and height meaning two different things depending where you looked.
    // Now height is only ever HOW CROWDED THAT PRICE IS AT THAT TIME: the terrain is that surface, and the tree and the gold
    // line lie on it. Thickness is the one other channel and it carries the one other fact: how many futures take that branch.
    const dg = densityGrid(d, NZ, [p0, p1]);
    // Scaled to the ridge an hour out, and RAMPED over that first hour. Every path leaves the gate at one price, so the first
    // three quarter-hours all pin the ceiling: without the ramp the surface (and everything lying on it) shot to full height in
    // one 15-minute step and fell back, which read as a white spike through the picture. It now rises out of the gate.
    const ref = dg ? Math.max(...dg.rows[Math.min(dg.rows.length - 1, 3)]) || dg.peak || 1 : 1;
    const hOf = (v, i) => Math.min(1.15, (v / ref) ** 0.8) * DU * Math.min(1, i / RISE_T);
    /** How thick the cloud is at (future slot i, price p), in depth units: what the tree, the gold line and the terrain all stand on. */
    const crest = (i, p) => {
      if (!dg) return 0.05;
      const r = dg.rows[Math.min(dg.rows.length - 1, Math.max(0, i))], c = clamp((p - p0) / (p1 - p0) * (NZ - 1), 0, NZ - 1), j0 = Math.floor(c), f = c - j0;
      return hOf(r[j0] * (1 - f) + r[Math.min(NZ - 1, j0 + 1)] * f, i + 1);
    };
    const scale = Math.abs((d.bands?.at(-1)?.q?.[4] ?? p1) - (d.bands?.at(-1)?.q?.[0] ?? p0)) / 3.29 || (p1 - p0) / 6;
    const tree = buildTree(d.paths ?? [], { scale, splitSd: 0.5, minLeaf: 5, maxDepth: 8 });
    geo.tree = tree;
    const LIFT = 0.06;                                                // a hair above the surface, so a branch is not z-fighting the terrain it lies on
    const trunks = [], bpts = [];                                     // bpts: each branch's world points, kept so a tap can be matched to a branch and the pick drawn over it
    for (const b of tree.branches) {
      const pts = [];
      if (b.parent < 0) pts.push([X(k), Y(d.price), 0.05]);
      else if (Number.isFinite(b.yJoin)) { const v0 = clamp(b.yJoin, p0, p1); pts.push([X(k + 1 + b.s0), Y(v0), crest(b.s0, v0) + LIFT]); }
      for (let i = (pts.length && b.parent >= 0 ? b.s0 + 1 : b.s0); i <= b.s1; i++) {
        const v = b.y[i - b.s0];
        if (Number.isFinite(v)) { const vc = clamp(v, p0, p1); pts.push([X(k + 1 + i), Y(vc), crest(i, vc) + LIFT]); }
      }
      bpts.push(pts.length >= 2 ? pts : null);
      if (pts.length < 2) continue;
      const w = Math.max(0.8, Math.sqrt(b.share) * 9);
      const glow = kit.line(pts, C.blue, w * 2.6, 0.16), core = kit.line(pts, C.blue, w, 0.40 + 0.5 * Math.sqrt(b.share));
      glow.userData.a0 = 0.16; core.userData.a0 = 0.40 + 0.5 * Math.sqrt(b.share);
      glow.userData.b = core.userData.b = bpts.length - 1;            // which branch this line belongs to, so a pick can dim the rest
      trunks.push(glow, core);
    }
    geo.bpts = bpts;
    if (trunks.length) { threads = new THREE.Group(); for (const t of trunks) threads.add(t); grp.add(threads); }
    // THE TERRAIN: that same density surface, drawn. It is the ground the tree and the gold line lie on, not a second reading.
    if (dg) {
      const nx = dg.rows.length + 1, pos = new Float32Array(nx * NZ * 3), col = new Float32Array(nx * NZ * 3), cA = new THREE.Color(C.blue), cB = new THREE.Color(C.tx), c = new THREE.Color();
      for (let i = 0; i < nx; i++) for (let j = 0; j < NZ; j++) {
        const v = i === 0 ? 0 : dg.rows[i - 1][j], h = hOf(v, i), o = (i * NZ + j) * 3;
        pos[o] = X(k + i); pos[o + 1] = -HGT / 2 + j / (NZ - 1) * HGT; pos[o + 2] = h;
        const f = clamp(h / DU, 0, 1); c.copy(cA).multiplyScalar(0.25 + 0.55 * f).lerp(cB, f ** 3 * 0.6); col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      }
      const idx = [];
      for (let i = 0; i < nx - 1; i++) for (let j = 0; j < NZ - 1; j++) { const a = i * NZ + j, b = a + NZ; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); sg.setIndex(idx); sg.computeVertexNormals();
      surf = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false }));
      grp.add(surf);
      // contour ribs across the ridge every hour, and along it every few price cells: the hologram wireframe
      const ribs = [];
      for (let i = 0; i < nx; i += 4) for (let j = 0; j < NZ - 1; j++) { const a = (i * NZ + j) * 3, b = a + 3; ribs.push([pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2]]); }
      for (let j = 0; j < NZ; j += 6) for (let i = 0; i < nx - 1; i++) { const a = (i * NZ + j) * 3, b = a + NZ * 3; ribs.push([pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2]]); }
      grp.add(kit.lineSegs(ribs, C.blue, 1, 0.16));
      surf.userData.nx = nx;
    }
    // the chosen line (phase 3): the most typical real path once the layers have leaned the cloud, riding over the ridge in gold; runners-up faint on the floor
    if (d.chosen?.pts?.length) {
      // it lies on the same surface: its height is how many futures pass where it goes, so a typical path rides the ridge and an outlier runs low
      const pts = [[X(k), Y(d.price), 0.12], ...d.chosen.pts.map((p, i) => [X(k + i + 1), Y(clamp(p, p0, p1)), crest(i, clamp(p, p0, p1)) + LIFT * 2])];
      geo.chosenPts = pts;
      chLine = { glow: kit.line(pts, C.gold, 10, 0.2), core: kit.line(pts, C.gold, 2.6, 0.95), head: kit.flare(C.gold, 0.6, 0.9) };
      grp.add(chLine.glow, chLine.core, chLine.head);
      const rs = [];
      for (const r of d.chosen.runners ?? []) { let prev = [X(k), Y(d.price), 0.03]; r.pts.forEach((v, i) => { const q = [X(k + i + 1), Y(clamp(v, p0, p1)), 0.03]; rs.push([...prev, ...q]); prev = q; }); }
      if (rs.length) { runners = kit.lineSegs(rs, C.tx, 1, 0.05); grp.add(runners); }
    }
    // the 5% and 95% edges, on the back plane where the price axis is
    for (const qi of [0, 4]) {
      const pts = [[X(k), Y(d.price), 0.03], ...(d.bands ?? []).map(b => [X(b.slot), Y(b.q[qi]), 0.03])];
      if (pts.length > 1) grp.add(kit.line(pts, C.gold, 1.6, 0.42));            // dimmer than the chosen line, which is the same gold
    }
  }

  return {
    scene, camera, bloom: { strength: 0.55, radius: 0.4, threshold: 0.3 }, trail: 0,
    update(t, dt, api2, g) {
      const want = chosen(api); if (!S.busy && (want !== S.key || Date.now() - S.at > TTL)) load(api, want);
      if (S.builtFor !== S.d || C0?.blue !== g.C.blue) build(g);
      const st = api.st;
      if (st.sel === 'mv:prev' || st.sel === 'mv:next') { const l = S.list ?? KEYS, i = Math.max(0, l.indexOf(S.key)); st.sel = l[(i + (st.sel === 'mv:next' ? 1 : -1) + l.length) % l.length]; api.blip?.(780, 0.05); }
      // the camera buttons: a phone has no wheel, so zoom and the home pose are on the glass as well as under two fingers
      if (st.sel === 'mv:zin' || st.sel === 'mv:zout') { st.zoom = clamp((st.zoom ?? 1) * (st.sel === 'mv:zin' ? 1.25 : 0.8), 0.4, 3.5); st.sel = null; api.blip?.(700, 0.04); }
      if (st.sel === 'mv:home') { Object.assign(st, { yaw: 0.95, pitch: -0.45, zoom: 1, pan: { x: 0, y: 0 } }); st.sel = null; api.blip?.(620, 0.05); }
      // WHY THIS FUTURE: tapping a branch asks the engine's own numbers why those past sessions are in the picture
      const bm = /^mv:b(\d+)$/.exec(String(st.sel ?? ''));
      if (bm) {
        const i = +bm[1]; S.pick = S.pick === i ? -1 : i; st.sel = null; S.why = null; api.blip?.(S.pick < 0 ? 520 : 900, 0.05);
      } else if (st.sel === 'mv:unpick') { S.pick = -1; S.why = null; st.sel = null; api.blip?.(520, 0.05); }
      if (S.pick >= 0 && !S.why && geo?.tree && S.d?.todayK && S.d?.kernel)
        S.why = explainBranch(geo.tree, geo.tree.branches[S.pick], S.d.paths, S.d.todayK, S.d.kernel, S.d.chosen?.date ?? null, S.d.price);
      // the ridge rises out of the NOW gate over 2.5 seconds
      const r = H.calm ? 1 : clamp((t - S.t0) / 2.5, 0, 1);
      if (surf) { surf.scale.z = 0.02 + 0.98 * r; surf.material.opacity = 0.15 * r; }
      const cr = H.calm ? 1 : clamp((t - S.t0 - 2.7) / 2, 0, 1);              // every world first, then the one line draws through them
      // threads is a Group of per-branch lines (the tree), so fade each child by its own base opacity
      // a picked bough stays lit and the rest of the tree steps back, so the one being explained is unmistakable
      if (threads) {
        const f = r * (chLine ? 1 - 0.6 * cr : 1);
        for (const o of threads.children) if (o.material) { const on = S.pick < 0 || o.userData.b === S.pick; o.material.opacity = (o.userData.a0 ?? 0.2) * f * (on ? 1 : 0.14); }
      }
      if (surf) surf.material.opacity = 0.15 * r * (S.pick >= 0 ? 0.4 : 1);
      if (chLine && geo?.chosenPts) {
        const P = geo.chosenPts, n = Math.max(2, Math.round(P.length * cr)), part = P.slice(0, n);
        if (chLine.n !== n) {                                              // rebuilt as it grows: a fat line keeps the instance count it was first drawn with
          for (const kk of ['glow', 'core']) { grp.remove(chLine[kk]); kit.forget(chLine[kk]); }
          chLine.glow = kit.line(part, g.C.gold, 10, 0.2); chLine.core = kit.line(part, g.C.gold, 2.6, 0.95); grp.add(chLine.glow, chLine.core); chLine.n = n;
        }
        chLine.glow.visible = chLine.core.visible = chLine.head.visible = cr > 0; chLine.head.position.set(...part[part.length - 1]);
        if (runners) runners.material.opacity = 0.05 * cr;
      }
      // The chart STANDS UP now, so the camera looks at it nearly level and only leans off-axis enough to show the depth.
      // The distance is COMPUTED to fit the frame rather than guessed per shape: three hand-picked numbers kept clipping one
      // phone or wasting half of a desktop. A tall frame cannot hold all 22 hours at a readable size, so it frames the part
      // that is still to come and leaves the day so far to a sideways drag.
      const aspect = g.W / Math.max(1, g.H), glide = H.calm ? 0 : Math.sin(t * 0.09) * 0.05;
      const tall = aspect < 0.8, vt = Math.tan(20 * Math.PI / 180), ht = Math.max(0.08, vt * aspect);
      // sideways and up-down are fitted separately, with their own margins: turning the chart off-axis adds the cloud's
      // depth to its width, and the top and bottom need room for the NOW label and the clock
      const kNow = geo ? geo.k : 0, half = (tall ? (SLOTS - kNow) / SLOTS : 1) * LEN / 2 + 0.8;
      const dist = clamp(Math.max(half / ht * 1.15, (HGT / 2 + 0.8) / vt * 1.4), 10, 52);
      const tx = tall && geo ? X((kNow + SLOTS) / 2) : 0;
      H.orbit(camera, { ...st, yaw: (st.yaw ?? 0.95) + glide }, { dist, elev: 0.18, lo: -0.7, hi: 1.1, target: [tx, 0, DU * 0.35] });
    },
    overlay(ctx, g) {
      const d = S.d, C = g.C, F = g.compact ? 10 : 12; ctx.save(); ctx.textBaseline = 'middle';
      ctx.font = `600 ${F + 3}px ui-monospace,monospace`; ctx.fillStyle = C.tx; ctx.textAlign = 'left';
      const x0 = g.compact ? 14 : 40, y0 = g.compact ? 70 : 96;
      if (!d?.ok) { ctx.fillText(d?.error ?? 'Reading the Multiverse...', x0, y0); ctx.restore(); return; }
      ctx.fillText(`THE MULTIVERSE · ${d.inst}${d.lastSession ? ` · replay of ${d.date}` : ''}`, x0, y0);
      ctx.font = `${F}px ui-monospace,monospace`; ctx.fillStyle = C.tx2;
      // the two channels, named: the picture has exactly two, and until today it had three carrying one fact between them.
      // On a phone that does not fit on one line, so it is two rather than cut off at the edge.
      const sub = g.compact
        ? [`${d.library?.used ?? '?'} past sessions like today`, 'time across · price up and down', 'toward you = how crowded · how far, never which way']
        : [`${d.library?.used ?? '?'} past London sessions like today · time across, PRICE UP AND DOWN · how far it leans TOWARD YOU = how crowded that price is then · how far, never which way · being scored`];
      sub.forEach((t, i) => ctx.fillText(t, x0, y0 + F * (1.6 + i * 1.4)));
      if (d.chosen && !g.compact) { ctx.fillStyle = C.tx; ctx.fillText(`the gold line: the most typical past session once the layers lean it · ${(d.chosen.pUp * 100).toFixed(1)}% up (each layer at its tested rate) · ${d.chosen.date}${d.chosen.mirror ? ' mirrored' : ''}`, x0, y0 + F * 3); }
      // the controls, drawn on a PHONE as well as a desktop: the market was PREV/NEXT text hidden behind !compact, so a phone was stuck on one market
      const bar = y0 + F * (g.compact ? 6.8 : 5.2);
      let bx = btn(ctx, g, '◂', x0, bar, 'mv:prev');
      bx = btn(ctx, g, d.inst, bx, bar, 'mv:next', true);
      bx = btn(ctx, g, '▸', bx, bar, 'mv:next') + (g.compact ? 8 : 16);
      bx = btn(ctx, g, '−', bx, bar, 'mv:zout');
      bx = btn(ctx, g, '+', bx, bar, 'mv:zin');
      btn(ctx, g, '⟲', bx, bar, 'mv:home');
      ctx.font = `${F}px ui-monospace,monospace`;
      // THE NUMBERS, in words. A price axis across a floor that runs away from you is never going to be read on a phone,
      // and without it the picture says nothing you can act on (owner, 2026-12-13: "the price isn't included anywhere").
      const cq = d.close, ch = d.chosen?.pts?.at(-1), nx = y0 + F * (g.compact ? 9.6 : 7.8);
      ctx.fillStyle = C.tx; ctx.font = `600 ${F + 1}px ui-monospace,monospace`;
      ctx.fillText(`now ${fmtPrice(d.price, d.price)}`, x0, nx);
      ctx.font = `${F}px ui-monospace,monospace`; ctx.fillStyle = C.tx2;
      if (cq?.length === 5) {
        ctx.fillText(`9 in 10 of them close between`, x0, nx + F * 1.7);
        ctx.fillStyle = C.gold; ctx.fillText(`${fmtPrice(cq[0], d.price)}  and  ${fmtPrice(cq[4], d.price)}`, x0, nx + F * 3.1);
        ctx.fillStyle = C.tx2; ctx.fillText(`half of them between ${fmtPrice(cq[1], d.price)} and ${fmtPrice(cq[3], d.price)}`, x0, nx + F * 4.5);
      }
      if (Number.isFinite(ch)) ctx.fillText(`the most typical one ends ${fmtPrice(ch, d.price)}`, x0, nx + F * (cq?.length === 5 ? 5.9 : 1.7));
      // the KEY: four lines that say what each colour is, because nothing on the picture said
      const kx = x0, kRows = [[C.tx, 2.4, 'today so far'], [C.blue, 2.4, g.compact ? 'where it can still go · thicker = more of them' : 'where today can still go · THICKER = more futures take that branch'],
        [C.gold, 2.4, g.compact ? 'the most typical one' : 'the most typical one of them'], [C.gold, 1.6, g.compact ? '5% and 95% edges' : 'the 5% and 95% edges of the cloud']];
      const keyTop = g.H - (g.compact ? 92 : 112); let ky = keyTop;
      for (const [col, w, lab] of kRows) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.globalAlpha = 0.9;
        ctx.setLineDash(w < 2 ? [3, 3] : []); ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx + 18, ky); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 1; ctx.fillStyle = C.tx2; ctx.fillText(lab, kx + 26, ky); ky += F * 1.6;
      }
      const words = riverWords(d, null); if (words && !g.compact) { ctx.fillStyle = C.tx; ctx.fillText(words.length > 150 ? words.slice(0, 147) + '…' : words, x0, g.H - 34); }
      if (geo) {
        ctx.textAlign = 'center'; ctx.fillStyle = C.tx2;
        // the clock runs along the bottom edge and the prices up the side, where a chart puts them
        for (let h = 0; h <= 22; h += g.compact ? 6 : 2) { const p = H.toScreen([X(h * 4), -HGT / 2 - 0.42, 0], camera); if (p.vis) axisLab(ctx, g, `${String(h).padStart(2, '0')}:00`, p.x, p.y, 'center', C.tx2); }
        const n = H.toScreen([X(geo.k), HGT / 2 + 0.35, 0], camera); if (n.vis) axisLab(ctx, g, 'NOW', n.x, n.y, 'center', C.tx);
        // PRICE: named at whichever end of the day the frame is holding, nearest first, skipping any that would overprint
        // the nearer end of the day wins; if the label would fall off the side it is pulled back inside rather than dropped,
        // because a price axis with nothing on it is worse than one sitting a few pixels in from the edge
        const edge = (p, pad) => {
          const q = [[SLOTS + 0.3, 'left'], [-0.3, 'right']].map(([sl, al]) => ({ ...H.toScreen([X(sl), geo.Y(p), 0], camera), al }))
            .filter(z => z.z > -1 && z.z < 1 && z.y > 8 && z.y < g.H - 8).sort((a, b) => a.z - b.z)[0];   // in front of the camera and inside the frame top to bottom; sideways is handled by the clamp below
          if (!q) return null;
          const x = clamp(q.x, pad, g.W - pad);
          return { ...q, x, al: x > g.W - pad - 1 ? 'right' : x < pad + 1 ? 'left' : q.al };
        };
        const taken = [];
        const b = d.bands?.at(-1);
        for (const [q0, lab, col] of [[b?.q?.[0], '5% ', C.gold], [b?.q?.[4], '95% ', C.gold], ...(geo.ticks ?? []).map(v => [v, '', C.tx2])]) {
          if (!Number.isFinite(q0)) continue;
          const q = edge(q0, F * (lab ? 8 : 5));
          if (q && !taken.some(u => Math.abs(u.y - q.y) < F * 1.35)) { taken.push(q); axisLab(ctx, g, `${lab}${fmtPrice(q0, d.price)}`, q.x, q.y, q.al, col); }
        }
        // every branch is tappable: a hit every few slots, so a tap anywhere along a bough finds it
        const bs = geo.bpts ?? [];
        for (let bi = 0; bi < bs.length; bi++) {
          const wpts = bs[bi]; if (!wpts) continue;
          const step = Math.max(1, Math.round(wpts.length / 6));
          for (let i = Math.floor(step / 2); i < wpts.length; i += step) { const q = H.toScreen(wpts[i], camera); if (q.vis) g.hit(`mv:b${bi}`, q.x, q.y); }
        }
        // the picked bough, drawn over the hologram so there is no doubt which one was tapped
        if (S.pick >= 0 && bs[S.pick]) {
          const scr = bs[S.pick].map(w => H.toScreen(w, camera)).filter(q => q.vis);
          if (scr.length > 1) {
            ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
            for (const [lw, al] of [[14, 0.16], [6, 0.3], [2.5, 1]]) {
              ctx.beginPath(); scr.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
              ctx.strokeStyle = C.tx; ctx.lineWidth = lw; ctx.globalAlpha = al; ctx.stroke();
            }
            ctx.restore();
          }
        }
      }
      // THE ANSWER to "why this one": the engine's own kernel numbers for the days on the bough that was tapped.
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;
      if (S.why) {
        const hhmm = sl => { const m = (geo.k + sl) * 15; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
        const words = branchWords(S.why, hhmm, v => fmtPrice(v, d.price)) + (d.clock ? ' (clock control: the weights are flat, so these are what the kernel WOULD have said.)' : '');
        const pw = Math.min(g.compact ? g.W - x0 * 2 + 16 : 560, g.W - x0 * 2 + 16);
        ctx.font = `${F}px ui-monospace,monospace`;
        const lines = wrap(ctx, words, pw - 28), ph = lines.length * F * 1.55 + F * 4.4;
        const py = keyTop - ph - F * 1.4;                            // the panel sits clear above the key, whatever its height
        ctx.fillStyle = S.bg; ctx.globalAlpha = 0.86;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0 - 8, py - 8, pw, ph, 8); else ctx.rect(x0 - 8, py - 8, pw, ph);
        ctx.fill(); ctx.strokeStyle = C.blue; ctx.lineWidth = 1; ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = C.tx; ctx.font = `600 ${F}px ui-monospace,monospace`;
        ctx.fillText(`WHY THIS ONE · ${S.why.n} of ${d.paths?.length ?? '?'} futures`, x0 + 4, py + F);
        ctx.font = `${F}px ui-monospace,monospace`; ctx.fillStyle = C.tx2;
        lines.forEach((ln, i) => ctx.fillText(ln, x0 + 4, py + F * (2.4 + i * 1.55)));
        btn(ctx, g, 'CLOSE', x0 + 4, py + ph - F * 1.1, 'mv:unpick');
      } else if (geo?.bpts?.length) { ctx.fillStyle = C.tx2; ctx.font = `${F}px ui-monospace,monospace`; ctx.fillText('tap a branch to ask why those sessions are in it', x0, keyTop - F * 1.6); }
      ctx.restore();
    },
    dispose() { dispose(); },
  };
}

registerJarvisModule({
  id: ID, label: 'THE MULTIVERSE',
  views: [glView({
    id: ID, label: 'THE MULTIVERSE', env: { accent: 'blue2', chrome: 'clean', scan: false }, setup,
    onEnter: api => { S.spin = api.st.spin;
      // the explain panel sits on the page's own background, so it follows the theme
      try { S.bg = api.win.getComputedStyle(api.doc.documentElement).getPropertyValue('--bg1').trim() || 'black'; } catch (e) { S.bg = 'black'; }
      Object.assign(api.st, { yaw: 0.95, pitch: -0.45, zoom: 1, spin: false, pan: { x: 0, y: 0 } }); S.builtFor = null; load(api); },
    onLeave: api => { if (S.spin != null) api.st.spin = S.spin; S.spin = null; },
  })],
  async render(pane, api) {
    const d = await load(api, null, true); if (!pane.isConnected) return;
    pane.innerHTML = `<h3>THE MULTIVERSE</h3><p>The river in 3D. Left to right is the London day; across the floor is price. Every faint thread is a past London session like today, laid on from now; the glowing ridge rises where many of them pass, so a tall narrow ridge means little room left and a low wide one means the day can still travel. The gold rails are the 5% and 95% edges. Symmetric by design: how far, never which way. Being scored every evening; not yet shown to be calibrated.</p><p class="muted">${api.esc(d?.ok ? [riverWords(d, null), chosenWords(d)].filter(Boolean).join(' ') : d?.error ?? '')}</p>`;
  },
});
