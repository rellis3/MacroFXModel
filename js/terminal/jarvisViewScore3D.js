// js/terminal/jarvisViewScore3D.js: Helix's THE SCORECARD hologram (view id 'mvscore', WebGL via js/terminal/jarvisGL.js). The Multiverse engine's
// pre-registered checks (forge/MULTIVERSE_ENGINE_PREREG.md) as one object on the projector table, for the reports.
//
// ENCODING
//   inner ring      Q4: one glass column per market, height = how much better than a plain clock the cloud forecasts the range still to come
//                   (green above the floor, red sunk below it). A green glass disc floats at +1% (the bar the prereg set); a gold shell round the
//                   floor is A2's noise floor (two near-identical clocks differ by this much).
//   outer ring      Q1: one orb per market at the height of a detector's AUC at telling the synthetic days from the real ones (0.40 floor .. 0.80);
//                   a red glass ring at 0.60: orbs under it fool the detector (good), orbs over it are caught. Gold orb = volatility clustering lost.
//   the crown       Q3: ten columns in a small circle, one per decile of where the close landed in the cloud; a white ring at the flat height:
//                   an honest cloud is a flat crown, tall tails mean the band is too narrow.
//   chips           all six checks (Q1, Q2, A2, Q3, Q4, Q5) with their state, from riverDraw.js scorecardGates (the terminal's Scorecard uses the same).
// DATA  /api/multiverse/scorecard (js/multiverseRoutes.js); a 10-minute cache.
// DESCRIPTION ONLY: it reports how the tests came out; it makes no market call and Helix says nothing about it until Q3/Q4 are scored on real data.
import { registerJarvisModule } from './jarvisModules.js';
import { glView } from './jarvisGL.js';
import { scorecardGates, scorecardWords } from './riverDraw.js';

const ID = 'mvscore', TTL = 600_000, R_IN = 3.2, R_OUT = 5.3, HB = 2.4, HO = 4;
const S = { d: null, at: 0, busy: null, builtFor: null, t0: 0, spin: null };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NAMES = { q1: 'Q1 REALISM', q2: 'Q2 ORACLE', a2: 'A2 NOISE FLOOR', q3: 'Q3 COVERAGE', q4: 'Q4 SKILL', q5: 'Q5 LIVE RECORD' };

async function load(api, force = false) {
  if (S.busy) return S.busy;
  if (S.d && !force && Date.now() - S.at < TTL) return S.d;
  S.busy = (async () => {
    try { S.d = (await api.jf('/api/multiverse/scorecard')) ?? { ok: false, error: 'The server did not answer.' }; } catch { S.d = { ok: false, error: 'The scorecard is not available right now.' }; }
    S.at = Date.now(); S.busy = null; return S.d;
  })();
  return S.busy;
}

/** The scene's numbers, pure (tested): columns, orbs, crown, the +1% and noise heights. */
export function scoreGeometry(s) {
  const wf = s?.walkforward, per = Object.entries(wf?.per_inst ?? {}).map(([k, v]) => [k, v?.crps_range]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => b[1] - a[1]);
  const lim = Math.max(0.03, ...per.map(([, v]) => Math.abs(v)));
  const hOf = v => clamp(v / lim, -1, 1) * HB;
  const cols = per.map(([k, v], i) => ({ k, v, a: i / Math.max(1, per.length) * Math.PI * 2, h: hOf(v) }));
  const orbs = Object.entries(s?.realism?.insts ?? {}).sort((a, b) => a[0] < b[0] ? -1 : 1)
    .map(([k, v], i, all) => ({ k, auc: v.auc, inside: !!v.acf_inside, a: i / Math.max(1, all.length) * Math.PI * 2 + 0.2, h: (clamp(v.auc, 0.4, 0.8) - 0.4) / 0.4 * HO }));
  const pit = wf?.pit_hist ?? [], tot = pit.reduce((a, v) => a + v, 0) || 1;
  const crown = pit.map((v, i) => ({ i, f: v / tot, h: v / tot / 0.1 * 1.1 }));
  const md = s?.mde?.pooled?.crps_range;
  return { cols, orbs, crown, lim, bar: hOf(0.01), noise: md ? [hOf(md.ci[0]), hOf(md.ci[1])] : null, ceil: (0.6 - 0.4) / 0.4 * HO };
}

function setup(L, H, api) {
  const { THREE } = L, kit = H.kit, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
  scene.add(kit.dust(1400, 40, api.colours?.()?.tx2 || 'white'));
  let grp = null, geo = null, C0 = null, risers = [];
  load(api);
  const dispose = () => { if (!grp) return; scene.remove(grp); kit.forget(grp); grp = null; risers = []; };
  const ring = (r, y, color, op, n = 128) => { const segs = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; segs.push([Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r]); } return kit.segments(segs, color, op); };
  const flatDisc = (r0, r1, y, color, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };

  function build(g) {
    dispose(); C0 = g.C; S.builtFor = S.d; S.t0 = g.t;
    const C = g.C; grp = new THREE.Group(); scene.add(grp);
    grp.add(kit.table(6.4, C.blue, 0, 7, 36));
    geo = scoreGeometry(S.d?.ok ? S.d : null);
    // Q4: the inner ring of columns, the +1% disc, the noise shell
    for (const c of geo.cols) {
      const h = Math.max(0.03, Math.abs(c.h)), m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, h, 20, 1, true), kit.holo(c.v > 0 ? C.up || 'seagreen' : C.dn || 'indianred', { rim: 1.4, base: 0.12 }));
      m.position.set(Math.cos(c.a) * R_IN, 0, Math.sin(c.a) * R_IN); m.userData = { h, up: c.v > 0 }; grp.add(m); risers.push(m);
      const cap = kit.flare(c.v > 0 ? C.up || 'seagreen' : C.dn || 'indianred', 0.5, 0.9); cap.userData = { col: m }; m.userData.cap = cap; grp.add(cap);
    }
    if (geo.cols.length) {
      grp.add(flatDisc(R_IN - 0.5, R_IN + 0.5, geo.bar, C.up || 'seagreen', 0.1)); grp.add(ring(R_IN + 0.5, geo.bar, C.up || 'seagreen', 0.5)); grp.add(ring(R_IN - 0.5, geo.bar, C.up || 'seagreen', 0.3));
    }
    if (geo.noise) {
      const [a, b] = geo.noise, sh = new THREE.Mesh(new THREE.CylinderGeometry(R_IN + 0.6, R_IN + 0.6, Math.max(0.02, b - a), 96, 1, true), kit.holo(C.gold, { rim: 0.8, base: 0.05, scan: 0.4, opacity: 0.6 }));
      sh.position.y = (a + b) / 2; grp.add(sh);
    }
    // Q1: the outer ring of orbs under the red 0.60 ring
    if (geo.orbs.length) {
      grp.add(flatDisc(R_OUT - 0.35, R_OUT + 0.35, geo.ceil, C.dn || 'indianred', 0.12)); grp.add(ring(R_OUT + 0.35, geo.ceil, C.dn || 'indianred', 0.6));
      const stems = [];
      for (const o of geo.orbs) {
        const x = Math.cos(o.a) * R_OUT, z = Math.sin(o.a) * R_OUT, col = !o.inside ? C.gold : o.h > geo.ceil ? (C.dn || 'indianred') : C.blue2 || C.blue;
        const f = kit.flare(col, 0.55, 1); f.position.set(x, o.h, z); f.userData = { orb: o.h }; grp.add(f); risers.push(f);
        stems.push([x, 0, z, x, o.h, z]);
      }
      grp.add(kit.segments(stems, C.tx2 || C.tx, 0.18));
    }
    // Q3: the crown in the middle
    if (geo.crown.length) {
      geo.crown.forEach(c => {
        const a = c.i / geo.crown.length * Math.PI * 2, honest = Math.abs(c.f - 0.1) <= 0.02;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, Math.max(0.02, c.h), 0.42), kit.holo(honest ? C.blue2 || C.blue : C.gold, { rim: 1.2, base: 0.14 }));
        m.position.set(Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2); m.rotation.y = -a; m.userData = { h: Math.max(0.02, c.h) }; grp.add(m); risers.push(m);
      });
      grp.add(ring(1.5, 1.1, C.tx, 0.7)); grp.add(ring(0.9, 1.1, C.tx, 0.4));
    }
    const core = kit.flare(C.blue2 || C.blue, 2.2, 0.18); core.position.y = 0.1; grp.add(core);
  }

  return {
    scene, camera, bloom: { strength: 0.7, radius: 0.45, threshold: 0.25 }, trail: 0,
    update(t, dt, api2, g) {
      if (!S.busy && Date.now() - S.at > TTL) load(api);
      if (S.builtFor !== S.d || C0?.blue !== g.C.blue || !grp) build(g);
      const r = H.calm ? 1 : clamp((t - S.t0) / 2.2, 0, 1), e = 1 - (1 - r) ** 3;
      for (const m of risers) {
        if (m.userData.orb != null) { m.position.y = m.userData.orb * e; continue; }
        const h = m.userData.h * e, y = m.userData.up === false ? -h / 2 : h / 2;
        m.scale.y = Math.max(0.01, e); m.position.y = y;
        if (m.userData.cap) m.userData.cap.position.set(m.position.x, m.userData.up === false ? -h : h, m.position.z);
      }
      const aspect = g.W / Math.max(1, g.H), st = api.st, glide = H.calm ? 0 : t * 0.05;
      H.orbit(camera, { ...st, yaw: (st.yaw ?? 0.35) + glide }, { dist: aspect < 1 ? 22 : 15.5, elev: 0.55, target: [0, 1.1, 0] });
    },
    overlay(ctx, g) {
      const d = S.d, C = g.C, F = g.compact ? 10 : 12; ctx.save(); ctx.textBaseline = 'middle';
      const x0 = g.compact ? 16 : 40, y0 = g.compact ? 70 : 96;
      ctx.font = `600 ${F + 3}px ui-monospace,monospace`; ctx.fillStyle = C.tx; ctx.textAlign = 'left';
      ctx.fillText('THE SCORECARD · is the multiverse honest?', x0, y0);
      ctx.font = `${F}px ui-monospace,monospace`; ctx.fillStyle = C.tx2;
      ctx.fillText(d?.ok ? 'inner ring: better than a clock (green disc = +1% needed, gold = noise) · outer orbs: under the red ring fool the detector · crown: flat = honest' : (d?.error ?? 'Reading the scorecard...'), x0, y0 + F * 1.6);
      if (d?.ok) {
        const G = scorecardGates(d), col = { PASS: C.up || 'seagreen', FAIL: C.dn || 'indianred', WAIT: C.tx2, DEV: C.gold, LIVE: C.blue2 || C.blue };
        const word = { PASS: 'PASS', FAIL: 'FAIL', WAIT: 'WAITING', DEV: 'DEV ONLY', LIVE: 'RECORDED' };
        let y = y0 + F * 4;
        for (const [k, v] of Object.entries(G)) {
          ctx.fillStyle = col[v.state]; ctx.fillRect(x0, y - F * 0.5, 3, F); ctx.font = `700 ${F}px ui-monospace,monospace`; ctx.fillText(`${NAMES[k]}  ${word[v.state]}`, x0 + 10, y);
          if (!g.compact) { ctx.font = `${F - 1}px ui-monospace,monospace`; ctx.fillStyle = C.tx2; ctx.fillText(v.line.length > 70 ? `${v.line.slice(0, 68)}…` : v.line, x0 + 10, y + F * 1.2); }
          y += g.compact ? F * 1.6 : F * 3;
        }
        if (geo && !g.compact) {
          ctx.textAlign = 'center'; ctx.font = `${F - 2}px ui-monospace,monospace`;
          for (const c of geo.cols) { const p = H.toScreen([Math.cos(c.a) * R_IN, c.h + (c.h >= 0 ? 0.35 : -0.35), Math.sin(c.a) * R_IN], camera); if (p.vis) { ctx.fillStyle = C.tx; ctx.fillText(c.k, p.x, p.y); } }
          const p = H.toScreen([R_OUT + 0.6, geo.ceil + 0.2, 0], camera); if (p.vis && geo.orbs.length) { ctx.fillStyle = C.dn || 'indianred'; ctx.fillText('AUC 0.60', p.x, p.y); }
        }
      }
      ctx.restore();
    },
    dispose() { dispose(); },
  };
}

registerJarvisModule({
  id: ID, label: 'THE SCORECARD',
  views: [glView({
    id: ID, label: 'THE SCORECARD', env: { accent: 'blue2', chrome: 'clean', scan: false }, setup,
    onEnter: api => { S.spin = api.st.spin; Object.assign(api.st, { yaw: 0.35, pitch: -0.45, zoom: 1, spin: false }); S.builtFor = null; load(api, true); },
    onLeave: api => { if (S.spin != null) api.st.spin = S.spin; S.spin = null; },
  })],
  async render(pane, api) {
    const d = await load(api, true); if (!pane.isConnected) return;
    pane.innerHTML = `<h3>THE SCORECARD</h3><p>Is the Multiverse honest? Five checks written down before any result (forge/MULTIVERSE_ENGINE_PREREG.md): do its made-up days look like real markets, does its lie detector catch a leaky study, is its 90% band right 90% of the time, does it beat a plain clock, and the live record scored every evening.</p><p class="muted">${api.esc(d?.ok ? scorecardWords(d) : d?.error ?? '')}</p>`;
  },
});
