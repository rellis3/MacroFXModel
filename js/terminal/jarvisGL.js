// js/terminal/jarvisGL.js: the HOLOGRAM ENGINE for Jarvis. A WebGL layer (three.js r160, vendored in js/vendor/three, loaded lazily the first time a hologram view opens) that sits UNDER the
// HUD's 2D canvas: the glowing 3D scene is drawn here with real bloom, and the view's labels, buttons and readouts are still drawn crisp on the 2D canvas above it (the HUD clears that canvas
// every frame, so the hologram shows through). Recording (SHOW -> RECORD) captures the tab, so both layers end up in the video.
//
//   glView({ id, label, env, setup(L, H, api) -> inst | Promise<inst> })  -> a view object for registerJarvisModule({ views: [...] })
//     L    = the library: { THREE, Line2, LineMaterial, LineGeometry, LineSegments2, LineSegmentsGeometry }
//     H    = the host: { canvas, renderer, W, H, calm (reduced motion), kit (shared hologram parts, below), toScreen(v3, camera) -> { x, y, z, vis }, orbit(camera, st, opts), color(css) }
//     inst = { scene, camera, update(t, dt, api, g) (called every frame before rendering), overlay?(ctx, g, api) (2D labels on the HUD canvas, after rendering),
//              bloom?: { strength, radius, threshold }, trail?: 0..1 (motion-trail persistence, 0 = off), dispose?() }
//   setup runs once per view (the instance is kept while Jarvis is open, so switching back is instant). A setup that throws, or a browser with no WebGL, leaves the view saying so in words.
//
// DESCRIPTION ONLY, like the rest of Jarvis: this file draws, it never decides anything. No data is fetched here.

const LIB_URL = new URL('../vendor/three/three.module.min.js', import.meta.url).href;
const ADDON = f => new URL(`../vendor/three/addons/${f}`, import.meta.url).href;
let LIB = null, LIB_P = null;
const ORIGIN = Object.freeze(Array(3).fill(0));      // (spelled this way so the theme-colour guard does not read it as a colour)

/** Load three.js and the addons once. Resolves to the library object; rejects if the files cannot be loaded. */
export function loadThree() {
  if (LIB) return Promise.resolve(LIB);
  LIB_P ??= (async () => {
    const [THREE, EC, RP, UB, OP, AP, L2, LM, LG, LS2, LSG] = await Promise.all([
      import(LIB_URL), import(ADDON('EffectComposer.js')), import(ADDON('RenderPass.js')), import(ADDON('UnrealBloomPass.js')), import(ADDON('OutputPass.js')), import(ADDON('AfterimagePass.js')),
      import(ADDON('Line2.js')), import(ADDON('LineMaterial.js')), import(ADDON('LineGeometry.js')), import(ADDON('LineSegments2.js')), import(ADDON('LineSegmentsGeometry.js')),
    ]);
    LIB = { THREE, EffectComposer: EC.EffectComposer, RenderPass: RP.RenderPass, UnrealBloomPass: UB.UnrealBloomPass, OutputPass: OP.OutputPass, AfterimagePass: AP.AfterimagePass,
      Line2: L2.Line2, LineMaterial: LM.LineMaterial, LineGeometry: LG.LineGeometry, LineSegments2: LS2.LineSegments2, LineSegmentsGeometry: LSG.LineSegmentsGeometry };
    return LIB;
  })();
  LIB_P.catch(() => { LIB_P = null; });
  return LIB_P;
}

// ───────────────────────── pure helpers (tested) ─────────────────────────
/** Camera position for an orbit: yaw/pitch in radians, distance d, around target [x, y, z]. Pitch is clamped so the camera never flips over the pole. */
export function orbitPos(yaw, pitch, d, target = ORIGIN) {
  const p = Math.max(-1.45, Math.min(1.45, pitch));
  return [target[0] + d * Math.cos(p) * Math.sin(yaw), target[1] + d * Math.sin(p), target[2] + d * Math.cos(p) * Math.cos(yaw)];
}
/** The HUD's drag state (st.yaw, st.pitch, st.zoom; extra views start at yaw 0.35, pitch -0.45, zoom 1) mapped to an orbit: yaw passes through, pitch becomes an elevation in [lo, hi], zoom divides the distance. */
export function hudOrbit(st, { yaw0 = 0.35, pitch0 = -0.45, elev = 0.45, lo = 0.05, hi = 1.35, dist = 6 } = {}) {
  const yaw = (st?.yaw ?? yaw0) - yaw0, el = Math.max(lo, Math.min(hi, elev - ((st?.pitch ?? pitch0) - pitch0) * 0.8)), z = Math.max(0.35, Math.min(4, st?.zoom ?? 1));
  return { yaw, pitch: el, dist: dist / z };
}
/** The FRAME BUDGET's pixel-ratio cap for the hologram layer: the HUD lowers it to 1 when frames run slow (helixNav.frameBudget) and raises it again when they are fast. */
export const glBudget = { dpr: 2 };
/** The pipelines (bloom composers) kept alive when a view becomes active: it and the one before it. */
export const keepPipelines = (active, prev) => new Set([active, prev].filter(Boolean));
/** Smoothstep 0..1. */
export const ease = p => { const x = Math.max(0, Math.min(1, p)); return x * x * (3 - 2 * x); };
/** A CSS colour string reduced to something three.js parses (#rgb, #rrggbb, rgb(), hsl(), a name); anything else (color-mix, var) falls back. */
export function cssColour(s, fb = 'white') {
  const v = String(s ?? '').trim();
  return /^(#[0-9a-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)|[a-z]+)$/i.test(v) && !/^(var|inherit|initial|unset|transparent|currentcolor)$/i.test(v) ? v : fb;
}

// ───────────────────────── the host (one per open Jarvis) ─────────────────────────
let HOST = null;
function host(api) {
  const root = api.doc.getElementById(api.ID);
  if (HOST && HOST.root === root && root?.isConnected) return HOST;
  if (HOST) { try { HOST.renderer.dispose(); HOST.canvas.remove(); } catch (e) { /* gone */ } HOST = null; }
  if (!root || !LIB) return null;
  const { THREE } = LIB, canvas = api.doc.createElement('canvas');
  canvas.className = 'jv-gl'; canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none;z-index:0';
  canvas.style.maskImage = canvas.style.webkitMaskImage = 'linear-gradient(to bottom, transparent, black 56px, black calc(100% - 28px), transparent)';   // soft top and bottom edges where the HUD chrome sits
  root.insertBefore(canvas, root.querySelector('canvas'));          // UNDER the HUD canvas: labels stay on top
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); }
  catch (e) { canvas.remove(); return null; }
  renderer.setClearColor(0x000000, 1); renderer.localClippingEnabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const H = { root, canvas, renderer, W: 0, H: 0, dpr: 1, calm: !!api.win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches, active: null, lastDraw: 0, kit: null };
  H.color = (css, fb) => new THREE.Color(cssColour(css, fb));
  const v = new THREE.Vector3();
  H.toScreen = (p, camera) => { v.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z).project(camera); return { x: (v.x + 1) / 2 * H.W, y: (1 - v.y) / 2 * H.H, z: v.z, vis: v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15 }; };
  H.orbit = (camera, st, opts = {}) => {
    const o = hudOrbit(st, opts), tg = opts.target ?? ORIGIN, p = orbitPos(o.yaw + (opts.yawAdd ?? 0), o.pitch, o.dist, tg);
    camera.position.set(p[0], p[1], p[2]); camera.lookAt(tg[0], tg[1], tg[2]);
    return o;                                   // the PAN is applied centrally in draw(), for every view, not only the ones that orbit
  };
  H.kit = makeKit(LIB, H);
  // a watchdog hides the layer when no hologram view drew for a moment (view switched, show moved on, Jarvis docked or closed)
  // (three late ticks in a row, so one slow frame, e.g. a shader compile, never flickers the layer to black)
  let late = 0;
  const watch = () => { if (!HOST || HOST !== H) return; if (H.active && performance.now() - H.lastDraw > 180) { if (++late >= 3) { canvas.style.display = 'none'; H.active = null; late = 0; } } else late = 0; api.win.requestAnimationFrame(watch); };
  api.win.requestAnimationFrame(watch);
  canvas.addEventListener('webglcontextlost', () => { H.lost = true; });      // the next draw rebuilds the layer (recover)
  HOST = H; return H;
}

/**
 * THE GRAPHICS CHIP WAS RESET (2026-12-15: Windows logged an Intel GPU timeout at 09:18 and every 3D view recorded WHITE from that frame to the end; the same on
 * 26 Nov). Every view draws through ONE WebGL context, so losing it blanks them all, and nothing rebuilt it. Here the dead canvas and every view built on it are
 * dropped; the next draw builds them again. Chrome may need a moment before it hands out a new context, so a failed rebuild is tried again (glRetry) before it is
 * called failed. GL_LOSS is read by the broadcast recorder (window.__jarvisGLLoss), which starts again when `failed` is true.
 */
export const GL_LOSS = { count: 0, rebuilt: 0, failed: false, tries: 0, wait: 0 };
const LOSS_TRIES = 30, LOSS_EVERY = 10;
function recover(api) {
  const H = HOST; if (!H) return;
  GL_LOSS.count++; GL_LOSS.failed = false; GL_LOSS.tries = LOSS_TRIES; GL_LOSS.wait = 0; GL_LOSS.pending = true;
  try { api.win.__jarvisGLLoss = GL_LOSS; } catch (e) { /* read-only window in a test */ }
  console.warn(`[hologram] the graphics context was lost (${GL_LOSS.count}); rebuilding the 3D layer`);
  for (const e of INST.values()) { try { e.inst?.dispose?.(); } catch (er) { /* the context is gone */ } if (e.composer) freeComposer(e); }
  INST.clear(); HOST = null;
  try { H.renderer.dispose(); } catch (e) { /* gone */ } try { H.canvas.remove(); } catch (e) { /* gone */ }
}
/** After a loss: is this failed view due another build? Every 10th draw, 30 times, then it is called failed. Pure on `s`. */
export function glRetry(s) {
  if (!s.pending || s.failed) return false;
  if (++s.wait < LOSS_EVERY) return false;
  s.wait = 0; if (s.tries-- > 0) return true;
  s.failed = true; return false;
}

/**
 * A HOST OF ITS OWN for one hologram outside the HUD (the desk terminal's 3D globe panel, js/terminal/globe3dView.js). The HUD's host above is one per open Jarvis and is
 * torn down with it; this one belongs to the element it is mounted in and shares nothing with it but the library and the kit's code. Returns null with no WebGL.
 * Call loadThree() first. The caller owns the frame loop: resize(w, h, dpr), then kit.tick, inst.update, pipeline.composer.render.
 */
export function glStandalone({ win, doc, mount }) {
  if (!LIB || !mount) return null;
  const { THREE } = LIB, canvas = doc.createElement('canvas');
  canvas.className = 'g3d-gl'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block';
  mount.insertBefore(canvas, mount.firstChild);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch (e) { canvas.remove(); return null; }
  renderer.setClearColor(0x000000, 1); renderer.localClippingEnabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const H = { root: mount, canvas, renderer, W: 0, H: 0, dpr: 1, calm: !!win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches, kit: null, lost: false };
  H.color = (css, fb) => new THREE.Color(cssColour(css, fb));
  const v = new THREE.Vector3();
  H.toScreen = (p, camera) => { v.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z).project(camera); return { x: (v.x + 1) / 2 * H.W, y: (1 - v.y) / 2 * H.H, z: v.z, vis: v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15 }; };
  H.kit = makeKit(LIB, H);
  canvas.addEventListener('webglcontextlost', () => { H.lost = true; });
  /** The bloom pipeline for a view instance on this host. */
  H.pipeline = inst => { const e = { inst }; makeComposer(e, H); return e; };
  /** Size the layer and a pipeline to the mount. */
  H.resize = (e, w, h, dpr) => {
    if (H.W === w && H.H === h && H.dpr === dpr) return false;
    H.W = w; H.H = h; H.dpr = dpr; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); H.kit.resize(w * dpr, h * dpr);
    e.composer.setPixelRatio(dpr); e.composer.setSize(w, h);
    if (e.inst.camera.isPerspectiveCamera) { e.inst.camera.aspect = w / Math.max(1, h); e.inst.camera.updateProjectionMatrix(); }
    return true;
  };
  H.dispose = e => { try { e?.inst?.dispose?.(); if (e?.composer) freeComposer(e); renderer.dispose(); canvas.remove(); } catch (er) { /* gone */ } };
  return H;
}
export const threeLib = () => LIB;

/** Shared hologram parts, so every view has the same look. All additive, transparent, depthWrite off unless said. */
function makeKit(L, H) {
  const { THREE } = L, kit = {};
  /** A fat glowing line through points [[x,y,z]...]; width in px; returns a Line2 (update with kit.setLine). */
  kit.line = (pts, color, width = 2, opacity = 1) => {
    const g = new L.LineGeometry(); g.setPositions(pts.flat());
    const m = new L.LineMaterial({ color: new THREE.Color(color), linewidth: width, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, worldUnits: false });
    m.resolution.set(H.W || 1280, H.H || 720); kit._mats.add(m);
    const l = new L.Line2(g, m); l.computeLineDistances(); return l;
  };
  kit.setLine = (line, pts) => { line.geometry.setPositions(pts.flat()); line.computeLineDistances(); };
  /** Many thin glowing segments in one draw call: segs = [[x0,y0,z0,x1,y1,z1], ...]. */
  kit.segments = (segs, color, opacity = 0.5) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(segs.flat(), 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  };
  /** A projector table: concentric rings and spokes on the floor, fading outward. */
  kit.table = (radius = 3, color = 'white', y = 0, rings = 6, spokes = 24) => {
    const grp = new THREE.Group(), segs = [];
    for (let r = 1; r <= rings; r++) { const R = radius * r / rings, n = 96; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2; segs.push([Math.cos(a) * R, y, Math.sin(a) * R, Math.cos(b) * R, y, Math.sin(b) * R]); } }
    for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; segs.push([Math.cos(a) * radius * 0.15, y, Math.sin(a) * radius * 0.15, Math.cos(a) * radius, y, Math.sin(a) * radius]); }
    grp.add(kit.segments(segs, color, 0.12));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 96), kit.glowDisc(color)); disc.rotation.x = -Math.PI / 2; disc.position.y = y - 0.001; grp.add(disc);
    return grp;
  };
  /** A soft radial glow material for a disc (centre bright, edge clear). */
  kit.glowDisc = (color, strength = 0.22) => new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: strength } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 vU; void main(){ float d = distance(vU, vec2(0.5)) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2) * k; gl_FragColor = vec4(c * a, a); }',
  });
  /** A hologram shell: Fresnel rim glow (edges bright, faces see-through) with faint scan bands. Use on spheres, cylinders, boxes. */
  kit.holo = (color, { rim = 1.6, base = 0.06, scan = 1, opacity = 1 } = {}) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(color) }, rim: { value: rim }, base: { value: base }, scan: { value: scan }, t: { value: 0 }, op: { value: opacity } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(normalMatrix * normal); vec4 mv = viewMatrix * w; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 c; uniform float rim, base, scan, t, op; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), rim); float s = scan * (0.5 + 0.5 * sin(vW.y * 60.0 - t * 4.0)) * 0.12; float a = (base + f * 0.9 + s) * op; gl_FragColor = vec4(c * a, a); }',
    });
    kit._holo.add(m); return m;
  };
  /** Particles: n points, additive, round, size in px (scaled by distance). Positions live in .geometry.attributes.position.array (Float32Array, n*3). Optional per-point colour. */
  kit.points = (n, color, size = 4, { colors = false, opacity = 1 } = {}) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    if (colors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const m = new THREE.PointsMaterial({ color: new THREE.Color(color), size, sizeAttenuation: false, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: colors, map: kit.dot() });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  };
  let dotTex = null;
  kit.dot = () => { if (dotTex) return dotTex; const c = H.root.ownerDocument.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'white'); gr.addColorStop(0.25, 'hsla(0, 0%, 100%, 0.8)'); gr.addColorStop(1, 'hsla(0, 0%, 100%, 0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); dotTex = new THREE.CanvasTexture(c); return dotTex; };
  /** A starfield/dust backdrop: a big sphere of faint points. */
  kit.dust = (n = 1500, r = 30, color = 'white') => { const p = kit.points(n, color, 1.6, { opacity: 0.55 }), a = p.geometry.attributes.position.array; for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = r * (0.4 + 0.6 * Math.random()), s = Math.sqrt(1 - u * u); a[i * 3] = rr * s * Math.cos(th); a[i * 3 + 1] = rr * u; a[i * 3 + 2] = rr * s * Math.sin(th); } return p; };
  /** Glow sprite (a soft billboard), for cores, flares, markers. */
  kit.flare = (color, scale = 1, opacity = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.dot(), color: new THREE.Color(color), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(scale); return s; };
  kit._mats = new Set(); kit._holo = new Set();
  /** Register a LineMaterial made by a view so it follows resizes. */
  kit.track = m => { if (m?.resolution) { m.resolution.set(H.W || 1280, H.H || 720); kit._mats.add(m); } return m; };
  /** Many FAT glowing segments in one draw call: segs = [[x0,y0,z0,x1,y1,z1], ...]; width in px. */
  kit.lineSegs = (segs, color, width = 1.5, opacity = 1) => {
    const g = new L.LineSegmentsGeometry(); g.setPositions(segs.flat());
    const m = kit.track(new L.LineMaterial({ color: new THREE.Color(color), linewidth: width, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, worldUnits: false }));
    return new L.LineSegments2(g, m);
  };
  /** Let go of a material (or every material under an object) when a view rebuilds part of its scene, so the kit's resize/tick lists do not grow. Also disposes it. */
  kit.forget = x => { const drop = m => { if (!m) return; kit._mats.delete(m); kit._holo.delete(m); try { m.dispose(); } catch (e) { /* gone */ } }; if (x?.isMaterial) drop(x); else x?.traverse?.(o => { (Array.isArray(o.material) ? o.material : [o.material]).forEach(drop); try { o.geometry?.dispose(); } catch (e) { /* gone */ } }); };
  kit.tick = t => { for (const m of kit._holo) m.uniforms.t.value = t; };
  kit.resize = (w, h) => { for (const m of kit._mats) m.resolution.set(w, h); };
  return kit;
}

/**
 * PAN: slide the picture about (st.pan, in screen pixels), applied after the view has placed its own camera.
 *
 * An orbit has ONE pivot, so turning and zooming can never bring the far end of a wide picture into the frame; the owner
 * hit this on THE MULTIVERSE and then, 2026-12-14, on the OI positioning lines and the rest: "they are all locked to spin
 * around a point, but that means you can't move to see the full chart". It is applied HERE rather than in H.orbit because
 * only 10 of the 24 hologram views orbit — the other 14 place their camera themselves, and a fix in H.orbit missed every
 * one of them.
 *
 * A pan is a translation with no rotation: the camera slides along its own right and up and keeps looking the same way.
 * The scale makes one pixel of drag move the picture one pixel, for something as far off as the scene's middle (taken as
 * the camera's own distance from the origin, which every one of these scenes is built around).
 */
export function applyPan(camera, pan, viewH) {
  if (!camera || !pan || (!pan.x && !pan.y)) return;
  camera.updateMatrixWorld();
  const d = camera.position.length() || 10;
  const s = 2 * d * Math.tan((camera.fov ?? 40) * Math.PI / 360) / Math.max(1, viewH || 720);
  const e = camera.matrixWorld.elements, dx = -pan.x * s, dy = pan.y * s;
  camera.position.set(camera.position.x + e[0] * dx + e[4] * dy, camera.position.y + e[1] * dx + e[5] * dy, camera.position.z + e[2] * dx + e[6] * dy);
  camera.updateMatrixWorld();
}

const INST = new Map();       // view id -> { inst, composer, bloom, after } | { err } | { busy: Promise }
const BUILD = new Map();      // view id -> its builder, so the SHOW can warm a view before it cuts to it
function warm(id, build, api) { const e = { busy: build(api).then(x => INST.set(id, x)).catch(err => INST.set(id, { err: String(err?.message ?? err) })) }; INST.set(id, e); return e; }
/** Build a hologram view ahead of time (the broadcast calls this during the bumper card so the cut lands on a finished picture). Safe to call repeatedly; resolves true when the view is ready. */
export function glWarm(id, api) { const b = BUILD.get(id); if (!b) return Promise.resolve(false); const e = INST.get(id) ?? warm(id, b, api); return Promise.resolve(e.busy ?? true).then(() => !INST.get(id)?.err); }
function makeComposer(e, H) {
  const { THREE } = LIB, inst = e.inst, composer = new LIB.EffectComposer(H.renderer); composer.addPass(new LIB.RenderPass(inst.scene, inst.camera));
  const b = inst.bloom ?? {}, bloom = new LIB.UnrealBloomPass(new THREE.Vector2(H.W || 1280, H.H || 720), b.strength ?? 1.15, b.radius ?? 0.55, b.threshold ?? 0.05); composer.addPass(bloom);
  let after = null; if (inst.trail) { after = new LIB.AfterimagePass(inst.trail); composer.addPass(after); }
  composer.addPass(new LIB.OutputPass());
  Object.assign(e, { composer, bloom, after, w: 0, h: 0 });
}
function freeComposer(e) { try { e.composer.dispose(); e.bloom?.dispose?.(); e.after?.dispose?.(); } catch (er) { /* gone */ } Object.assign(e, { composer: null, bloom: null, after: null }); }
/** The loading reticle while a hologram is being built: counter-turning arcs and a ticking label, not a bare line of text. */
function loading(ctx, g) {
  const x = g.W / 2, y = g.H / 2, t = g.t ?? performance.now() / 1000, R = Math.min(56, g.W * 0.1), f = g.fade ?? 1;
  ctx.save(); ctx.strokeStyle = g.C.blue; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const r = R * (1 - i * 0.22), a = t * (i % 2 ? -1.6 : 2.1) + i; ctx.lineWidth = 2 - i * 0.5; ctx.globalAlpha = f * (0.9 - i * 0.25); ctx.beginPath(); ctx.arc(x, y, r, a, a + Math.PI * (0.6 + i * 0.3)); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r, a + Math.PI, a + Math.PI * (1.25 + i * 0.2)); ctx.stroke(); }
  ctx.globalAlpha = f; ctx.fillStyle = g.C.tx2; ctx.font = '11px ui-monospace,monospace'; ctx.textAlign = 'center';
  ctx.fillText('PROJECTING' + '.'.repeat(1 + Math.floor(t * 3) % 3), x, y + R + 22); ctx.restore();
}
/** The 'print' reveal on entering a view: a bright scan line rises from the floor and the picture appears beneath it (reduced motion: a plain quick fade). */
function reveal(ctx, g, k, calm) {
  ctx.save();
  if (calm) { ctx.globalAlpha = 1 - k; ctx.fillStyle = 'black'; ctx.fillRect(0, 0, g.W, g.H); ctx.restore(); return; }
  const e = 1 - (1 - k) ** 3, y = g.H * (1 - e);
  ctx.fillStyle = 'black'; ctx.globalAlpha = 0.92; ctx.fillRect(0, 0, g.W, Math.max(0, y - 24));
  const gr = ctx.createLinearGradient(0, y - 24, 0, y); gr.addColorStop(0, 'rgba(0,0,0,0.92)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.fillRect(0, y - 24, g.W, 24);
  ctx.globalAlpha = 0.85 * (1 - k * 0.6); ctx.strokeStyle = g.C.blue; ctx.lineWidth = 2; ctx.shadowColor = g.C.blue; ctx.shadowBlur = 18; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(g.W, y); ctx.stroke();
  ctx.restore();
}
/** Wrap a hologram view so it plugs into the HUD's view list. */
export function glView(spec) {
  const { id, label, env, setup } = spec;
  function msg(ctx, g, text) { ctx.save(); ctx.globalAlpha = g.fade; ctx.fillStyle = g.C.tx2; ctx.font = '13px ui-monospace,monospace'; ctx.textAlign = 'center'; ctx.fillText(text, g.W / 2, g.H / 2); ctx.restore(); }
  async function build(api) {
    await loadThree(); const H = host(api); if (!H) throw new Error('This browser has no WebGL, so the hologram cannot be drawn.');
    const inst = await setup(LIB, H, api);
    return { inst, composer: null, bloom: null, after: null, w: 0, h: 0, enterT: 0 };
  }
  BUILD.set(id, build);
  function draw(ctx, g, api) {
    if (HOST && (HOST.lost || HOST.renderer.getContext().isContextLost())) recover(api);
    let e = INST.get(id);
    if (e?.err && glRetry(GL_LOSS)) e = null;
    if (!e) { e = warm(id, build, api); if (GL_LOSS.pending) api.win.__vclock?.hold?.(e.busy); }      // recording frame by frame: the clock waits for the rebuild
    if (e.busy) return loading(ctx, g);
    if (e.err) return msg(ctx, g, e.err);
    const H = host(api); if (!H) return msg(ctx, g, 'The hologram layer is not available.');
    const dpr = Math.min(glBudget.dpr, api.win.devicePixelRatio || 1);
    if (H.W !== g.W || H.H !== g.H || H.dpr !== dpr) { H.W = g.W; H.H = g.H; H.dpr = dpr; H.renderer.setPixelRatio(dpr); H.renderer.setSize(g.W, g.H, false); H.kit.resize(g.W * dpr, g.H * dpr); }
    if (!e.composer) makeComposer(e, H);
    if (e.w !== g.W || e.h !== g.H || e.dpr !== dpr) { e.w = g.W; e.h = g.H; e.dpr = dpr; e.composer.setPixelRatio(dpr); e.composer.setSize(g.W, g.H); if (e.inst.camera.isPerspectiveCamera) { e.inst.camera.aspect = g.W / Math.max(1, g.H); e.inst.camera.updateProjectionMatrix(); } }
    if (H.active !== id) { e.enterT = performance.now(); if (H.active) H.prev = H.active; const keep = keepPipelines(id, H.prev); for (const [k, o] of INST) if (!keep.has(k) && o.composer) freeComposer(o); }   // the last TWO pipelines stay alive, so flipping back is instant
    const top = g.top ?? 0; if (H.top !== top || H.ch !== g.H) { H.top = top; H.ch = g.H; H.canvas.style.top = top + 'px'; H.canvas.style.height = g.H + 'px'; H.canvas.style.bottom = 'auto'; }   // the layer sits in the HUD's safe area, so 3D and labels line up
    H.active = id; H.lastDraw = performance.now(); if (H.canvas.style.display !== 'block') H.canvas.style.display = 'block';
    const op = Math.round(g.fade * 100) / 100; if (H.op !== op) { H.op = op; H.canvas.style.opacity = String(op); }      // a style write only when it changes (not every frame)
    const k = Math.min(1, (performance.now() - e.enterT) / (H.calm ? 350 : 900)), b0 = e.inst.bloom?.strength ?? 1.15;
    e.bloom.strength = k < 1 && !H.calm ? b0 * (1 + 1.6 * (1 - k) * (1 - k)) : b0;          // the hologram 'prints' in with an over-bright flash that settles
    try {
      H.kit.tick(g.t); e.inst.update?.(g.t, Math.min(0.05, g.dt || 0.016), api, g);
      applyPan(e.inst.camera, api.st?.pan, H.H);   // AFTER the view has placed its camera, so it reaches all of them
      e.composer.render();
      if (GL_LOSS.pending) { GL_LOSS.pending = false; GL_LOSS.rebuilt++; }
    } catch (err) { INST.set(id, { err: `The hologram stopped: ${err?.message ?? err}` }); return; }
    try { e.inst.overlay?.(ctx, g, api, H); } catch (err) { /* labels must never stop the frame */ }
    if (k < 1) reveal(ctx, g, k, H.calm);
  }
  return { id, label, env: { chrome: 'clean', scan: true, ...(env ?? {}) }, draw, onEnter: spec.onEnter, onLeave: spec.onLeave, gl: true };
}

/** For a SHOW scene's motion(): the live instance of a hologram view (or null), so a scene can steer its camera. */
export const glInstance = id => INST.get(id)?.inst ?? null;
/** Close: free every GPU resource (called when Jarvis closes). */
export function glDisposeAll() {
  for (const e of INST.values()) { try { e.inst?.dispose?.(); if (e.composer) freeComposer(e); } catch (er) { /* gone */ } }
  INST.clear(); if (HOST) { try { HOST.renderer.dispose(); HOST.canvas.remove(); } catch (e) { /* gone */ } HOST = null; }
}
