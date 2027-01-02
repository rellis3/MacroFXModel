/* Theory Lab — moving scenes for the class player (assets/class.js).
 *
 * A class scene may carry "motion": "<name>". The player then shows that moving picture in place of the scene's
 * whiteboard, for as long as the recorded narration is used; the whiteboard ops stay in the script as the fallback
 * (browser voice, or a narration re-worded so it no longer matches).
 *
 * Every picture is a pure function of the narration clock: draw(t) paints the scene at second t, so pausing, seeking and
 * speed stay in step with the voice and nothing runs on its own timer. A scene is written against the sentence starts of
 * the recording it was made for (`cues`); a later recording of the same sentences is mapped onto them.
 *
 *   TLMotion.make(name, stageElement, sentenceStarts, stepEnds) -> { draw(t), zoom(u) | undefined, zoomEnds, ... } or null
 *   TLMotion.add(name, { zoomTitle, zoomEnds, zoomAt, build(stage) })   the scenes themselves: assets/motion-scenes.js
 *
 * Inline SVG, no libraries. Use it where the movement is the idea; a still drawing is better as whiteboard ops.
 */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', SCENES = {};
  const mk = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = u => u * u * (3 - 2 * u);
  const ramp = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1));
  // keyframes [time, value]; log = interpolate on a log scale (a zoom that feels steady)
  function key(ks, t, log, lin) {
    if (t <= ks[0][0]) return ks[0][1];
    for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) {
      let u = (t - ks[i-1][0]) / (ks[i][0] - ks[i-1][0]); if (!lin) u = ease(u);
      const a = ks[i-1][1], b = ks[i][1];
      return log ? a * Math.pow(b / a, u) : a + (b - a) * u;
    }
    return ks[ks.length-1][1];
  }

  // ── the kit the other scenes are drawn with (assets/motion-scenes.js). Nothing here keeps time: every moving thing is
  //    a function of t, run from draw(t). `on` / `off` fade a thing in and out at those seconds. ──
  const C = { chalk: '#e8eaf2', mute: '#a9b0c6', dim: '#39405a', blue: '#60a5fa', green: '#34d399', red: '#f87171', amber: '#fbbf24', purple: '#a78bfa', bg: '#11141c' };
  const tone = t => C[t] || t || C.chalk;
  // a route is a list of points; along(route, u) is the point a fraction u of its length from the start
  function along(r, u) {
    let L = 0; const d = [];
    for (let i = 1; i < r.length; i++) { const l = Math.hypot(r[i][0] - r[i-1][0], r[i][1] - r[i-1][1]); d.push(l); L += l; }
    let s = clamp(u, 0, 1) * L;
    for (let i = 0; i < d.length; i++) {
      if (s <= d[i] || i === d.length - 1) { const q = d[i] ? s / d[i] : 0; return [r[i][0] + (r[i+1][0] - r[i][0]) * q, r[i][1] + (r[i+1][1] - r[i][1]) * q]; }
      s -= d[i];
    }
    return r[0];
  }
  // a bent route from a to b: bend is how far the middle is pushed sideways
  function arc(a, b, bend) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, c = [(a[0] + b[0]) / 2 - dy / l * bend * 2, (a[1] + b[1]) / 2 + dx / l * bend * 2], o = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24, v = 1 - u; o.push([v*v*a[0] + 2*v*u*c[0] + u*u*b[0], v*v*a[1] + 2*v*u*c[1] + u*u*b[1]]); }
    return o;
  }
  const pathOf = pts => pts.length ? 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') : '';
  function kit(stage, title, label) {
    const svg = mk('svg', { viewBox: '0 0 800 450', role: 'img', 'aria-label': label || title }, stage), ups = [];
    const fade = (n, o) => {
      if (o.on !== undefined || o.off !== undefined || o.op) ups.push(t => {
        const v = (o.on === undefined ? 1 : ramp(t, o.on, o.on + .5)) * (o.off === undefined ? 1 : 1 - ramp(t, o.off, o.off + .4)) * (o.op ? o.op(t) : 1);
        n.setAttribute('opacity', v.toFixed(3)); n.style.display = v < .004 ? 'none' : '';
      });
      return n;
    };
    const k = {
      svg, m: null, C,
      every(f) { ups.push(f); },
      // o.at(t) gives [x, y, rotation, scale]
      group(o = {}) {
        const g = mk('g', {}, o.in || svg);
        if (o.at) ups.push(t => { const p = o.at(t); g.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})` + (p[2] === undefined ? '' : ` rotate(${p[2].toFixed(1)})`) + (p[3] === undefined ? '' : ` scale(${p[3].toFixed(3)})`)); });
        return fade(g, o);
      },
      text(x, y, s, o = {}) {
        const size = o.size || 20, halo = o.halo === false ? '' : `;paint-order:stroke;stroke:${C.bg};stroke-width:5px;stroke-linejoin:round`;
        const n = mk('text', { x, y, 'font-size': size, 'font-weight': 700, 'text-anchor': o.anchor || 'middle', 'dominant-baseline': 'middle', style: `fill:${tone(o.tone)}${halo}` }, o.in || svg);
        let last;
        const put = v => {
          if (v === last) return; last = v; n.textContent = '';
          const L = String(v).split('\n');
          L.forEach((ln, i) => { const sp = mk('tspan', { x, dy: i ? size * 1.15 : -(L.length - 1) * size * .575 }, n); sp.textContent = ln; });
        };
        if (typeof s === 'function') ups.push(t => put(s(t))); else put(s);
        return fade(n, o);
      },
      // a rounded box with centred text; o.lit = [seconds] makes its edge glow for a moment
      box(x, y, w, h, s, o = {}) {
        const g = k.group({ in: o.in, at: o.at, on: o.on, off: o.off, op: o.op });
        const r = mk('rect', { x, y, width: w, height: h, rx: 10, fill: o.fill || '#171b26', stroke: tone(o.tone), 'stroke-width': 2.6 }, g);
        k.text(x + w / 2, y + h / 2 + 1, s, { size: o.size || 20, tone: o.ink || o.tone, in: g, halo: false });
        if (o.lit) ups.push(t => r.setAttribute('stroke-width', 2.6 + 5 * Math.max(0, ...o.lit.map(a => Math.sin(Math.PI * clamp((t - a) / 1.4, 0, 1))))));
        return g;
      },
      // a line: d is a path string, a list of points, or a function of t giving either; o.draw = [from, to] draws it on
      line(d, o = {}) {
        const n = mk('path', { fill: o.fill || 'none', stroke: tone(o.tone), 'stroke-width': o.width || 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, o.in || svg);
        const put = v => n.setAttribute('d', typeof v === 'string' ? v : pathOf(v));
        if (typeof d === 'function') ups.push(t => put(d(t))); else put(d);
        if (o.dash) n.setAttribute('stroke-dasharray', o.dash);
        if (o.draw) {
          n.setAttribute('pathLength', 1); n.setAttribute('stroke-dasharray', '1 1');
          ups.push(t => { const u = ramp(t, o.draw[0], o.draw[1]); n.setAttribute('stroke-dashoffset', (1 - u).toFixed(4)); n.style.visibility = u ? '' : 'hidden'; });
        }
        return fade(n, o);
      },
      // a route drawn as a faint pipe with an arrowhead at its end
      pipe(r, o = {}) {
        const g = k.group(o), e = r[r.length - 1], p = along(r, .97), a = Math.atan2(e[1] - p[1], e[0] - p[0]), h = q => [e[0] - 13 * Math.cos(a + q), e[1] - 13 * Math.sin(a + q)];
        mk('path', { d: pathOf(r) + pathOf([h(.5), e, h(-.5)]), fill: 'none', stroke: tone(o.tone || 'dim'), 'stroke-width': o.width || 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
        return g;
      },
      // a coin or a bond certificate, centred on (0,0)
      token(kind, sym, g, size = 1) {
        const q = mk('g', { transform: `scale(${size})` }, g);
        if (kind === 'bond') { mk('rect', { x: -21, y: -14, width: 42, height: 28, rx: 4, fill: '#12263f', stroke: C.blue, 'stroke-width': 2.4 }, q); k.text(0, 1, sym || 'bond', { size: 15, tone: 'blue', in: q, halo: false }); }
        else { mk('circle', { r: 13, fill: '#0f2b22', stroke: C[kind] || C.green, 'stroke-width': 2.6 }, q); k.text(0, 1, sym || '$', { size: 17, tone: C[kind] ? kind : 'green', in: q, halo: false }); }
        return q;
      },
      // tokens travelling a route between two times, one after another
      flow(route, from, to, o = {}) {
        const n = o.n || 4, trip = o.trip || Math.min(1.5, to - from), gap = n > 1 ? (to - from - trip) / (n - 1) : 0;
        for (let i = 0; i < n; i++) {
          const g = mk('g', {}, o.in || svg); k.token(o.kind, o.sym, g, o.size);
          ups.push(t => {
            const u = (t - from - i * gap) / trip, on = u > 0 && u < 1; g.style.display = on ? '' : 'none'; if (!on) return;
            const p = along(route, ease(u)); g.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`); g.setAttribute('opacity', Math.min(1, u * 8, (1 - u) * 8).toFixed(2));
          });
        }
      },
      // a column whose height is a value: dashed line at its starting value (o.ref), the change shaded amber
      col(x, w, base, scale, v, o = {}) {
        const g = k.group(o), c = tone(o.tone), r = mk('rect', { x, width: w, rx: 4, fill: c, 'fill-opacity': .32, stroke: c, 'stroke-width': 2.4 }, g);
        const slab = mk('rect', { x, width: w, fill: C.amber, 'fill-opacity': .55 }, g), has = o.ref !== undefined;
        const gh = has && mk('path', { d: `M${x - 10},${base - o.ref * scale}h${w + 20}`, stroke: C.chalk, 'stroke-width': 2, 'stroke-dasharray': '5 5' }, g);
        const fmt = o.fmt || (q => '$' + q.toFixed(1) + 'tn'), top = k.text(0, 0, t => fmt(v(t)), { size: o.size || 24, tone: o.tone, in: g });
        if (o.label) k.text(x + w / 2, base + 20 + (o.label.includes('\n') ? 10 : 0), o.label, { size: 19, tone: o.tone, in: g });
        ups.push(t => {
          const q = Math.max(0, v(t)), h = q * scale; r.setAttribute('y', base - h); r.setAttribute('height', h);
          top.setAttribute('transform', `translate(${x + w / 2} ${base - Math.max(h, (o.ref || 0) * scale) - 20})`);
          const a = has ? Math.abs(q - o.ref) * scale : 0; slab.setAttribute('height', a); slab.setAttribute('y', base - Math.max(q, o.ref || 0) * scale);
          if (gh) gh.style.display = a > .5 || o.ghost ? '' : 'none';
        });
        return g;
      },
      // a stick figure, feet at (x, y)
      man(x, y, o = {}) {
        const g = k.group({ in: o.in, at: o.at || (() => [x, y, 0, o.scale || 1]), on: o.on, off: o.off, op: o.op });
        mk('path', { d: 'M0,-42V-20M0,-20L9,0M0,-20L-9,0M0,-35L-12,-24M0,-35L' + (o.reach || '12,-24'), fill: 'none', stroke: tone(o.tone), 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
        mk('circle', { cy: -50, r: 8, fill: C.bg, stroke: tone(o.tone), 'stroke-width': 4 }, g); return g;
      },
      // a plotting frame: returns its two scales
      plot(x, y, w, h, xd, yd, o = {}) {
        const X = v => x + (v - xd[0]) / (xd[1] - xd[0]) * w, Y = v => y + h - (v - yd[0]) / (yd[1] - yd[0]) * h, g = k.group(o);
        mk('path', { d: `M${x},${y}V${y + h}H${x + w}`, fill: 'none', stroke: C.mute, 'stroke-width': 2 }, g);
        (o.xt || []).forEach(q => k.text(X(q[0]), y + h + 18, q[1], { size: 18, tone: 'mute', in: g }));
        (o.yt || []).forEach(q => k.text(x - 8, Y(q[0]), q[1], { size: 18, tone: 'mute', anchor: 'end', in: g }));
        return { X, Y, g, at: p => [X(p[0]), Y(p[1])] };
      },
      // o.slide: the second whose picture the reader's own slider works on; k.m is then the slider's value (0 to 1)
      done(o = {}) {
        const run = t => { for (const f of ups) f(t); };
        return { draw(t) { k.m = null; run(t); }, zoom: o.slide === undefined ? undefined : u => { k.m = u; run(o.slide); } };
      }
    };
    if (title) k.text(400, 32, title, { size: 27, tone: 'amber' });
    return k;
  }


  // the owner and the dog: signal and noise, and how the zoom decides which one you see
  SCENES['owner-and-dog'] = {
    cues: [0, 2.99, 7.366, 9.63, 12.918, 18.084, 20.924, 23.615, 27.522, 29.808, 32.221],
    stills: [6.5, 12.6, 17.3, 26.7, 36.5],     // with reduced motion: these pictures only
    zoomEnds: ['2 seconds', 'the whole walk'],
    build(stage) {
      // ── the walk: 600 seconds. The owner climbs steadily; the dog stays within a 5 m lead of them. ──
      const SLOPE = 0.5, END = 600;
      const owner = s => SLOPE * s;
      const off = s => (2.9 * Math.sin(s * 2.05 + .4) + 1.3 * Math.sin(s * 0.83 + 2) + .8 * Math.sin(s * 3.7)) * clamp(s / 2, 0, 1);
      const dog = s => owner(s) + off(s);

      // ── what the camera does, in narration seconds ──
      const SPAN = [[0,50],[12.9,50],[14.6,2],[18.2,2],[23.4,660],[32.3,660],[34.6,2]];
      const WALK = [[0,0],[12.9,42],[14.6,43.6],[17.4,45.3],[18.2,45.4]];          // linear
      const WALK2 = [[18.2,45.4],[23.4,420],[32.3,431],[34.6,432.2],[37.7,433.8]];

      const W = 800, H = 450, PX = 40, PY = 58, PW = 720, PH = 292;
      const svg = mk('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'An owner walks steadily towards a gate while a dog on a lead runs either side. Zoomed in to two seconds only the dog can be seen moving; zoomed out, the steady path appears.' }, stage);
      const defs = mk('defs', {}, svg); mk('rect', { x: PX, y: PY, width: PW, height: PH, rx: 10 }, mk('clipPath', { id: 'tlm-park' }, defs));
      mk('rect', { x: PX, y: PY, width: PW, height: PH, rx: 10, fill: '#10201b', stroke: '#2b4a3f', 'stroke-width': 2 }, svg);
      const park = mk('g', { 'clip-path': 'url(#tlm-park)' }, svg);
      const text = (x, y, s, size, col, anchor, p) => { const t = mk('text', { x, y, 'font-size': size, 'font-weight': 700, 'text-anchor': anchor || 'start', style: `fill:${col}` }, p || svg); t.textContent = s; return t; };
      const line = (col, w, extra) => mk('path', Object.assign({ fill: 'none', stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, extra), park);

      const tufts = line('#2f5a4a', 2), ahead = line('#34d399', 2, { 'stroke-dasharray': '3 9', opacity: .55 });
      const dogLine = line('#f87171', 3), ownLine = line('#34d399', 5), lead = line('#e8eaf2', 1.8);
      const gate = mk('g', {}, park);
      mk('path', { d: 'M-22,0 V-40 M22,0 V-40 M-22,-32 H22 M-22,-20 H22 M-22,-8 H22 M-22,-8 L22,-32', fill: 'none', stroke: '#fbbf24', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, gate);
      text(0, 20, 'gate', 18, '#fbbf24', 'middle', gate);
      const leaf = mk('path', { d: 'M0,-9 Q9,-4 0,9 Q-9,-4 0,-9 M0,-7 V12', fill: '#fbbf24', stroke: '#b45309', 'stroke-width': 1.5 }, park);

      // figures: feet at (0,0)
      const man = mk('g', { stroke: '#34d399', 'stroke-width': 4.5, 'stroke-linecap': 'round', fill: 'none' }, park);
      mk('circle', { cx: 0, cy: -50, r: 8, fill: '#10201b' }, man); mk('path', { d: 'M0,-42 V-20 M0,-36 L12,-26' }, man);
      const legs = mk('path', {}, man);
      const pup = mk('g', { stroke: '#f87171', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, park);
      mk('path', { d: 'M-13,-13 H9 L15,-22 L24,-19 L17,-15 L9,-11 H-13 Z M15,-22 L12,-27', fill: '#f87171' }, pup);
      const paws = mk('path', {}, pup), tail = mk('path', {}, pup);

      text(PX, 38, 'the owner and the dog', 26, '#fbbf24');
      const win = text(PX + PW, 38, '', 21, '#e8eaf2', 'end');
      const sign = text(PX + PW - 14, PY + 30, 'far gate →', 20, '#fbbf24', 'end');
      const ask = text(PX + 20, PY + 40, 'which way are they going?', 24, '#e8eaf2');

      // share bar: how much of the movement inside the window belongs to each
      const share = mk('g', {}, svg);
      const lo = text(PX, 378, '', 21, '#34d399', 'start', share), ld = text(PX + PW, 378, '', 21, '#f87171', 'end', share);
      mk('rect', { x: PX, y: 390, width: PW, height: 24, rx: 6, fill: '#f87171' }, share);
      const own = mk('rect', { x: PX, y: 390, height: 24, rx: 6, fill: '#34d399' }, share);
      text(PX + PW / 2, 437, 'share of the movement you can see', 16, '#a9b0c6', 'middle', share);

      // the whole walk, with the tiny window marked
      const map = mk('g', {}, svg), MX = PX + 14, MY = PY + 12, MW = 176, MH = 96;
      mk('rect', { x: MX, y: MY, width: MW, height: MH, rx: 8, fill: '#0b0d13', stroke: '#a9b0c6', 'stroke-width': 1.5 }, map);
      mk('path', { d: `M${MX+12},${MY+MH-12} L${MX+MW-14},${MY+34}`, stroke: '#34d399', 'stroke-width': 4, 'stroke-linecap': 'round' }, map);
      text(MX + 10, MY + 22, 'the whole walk', 16, '#e8eaf2', 'start', map);
      const here = mk('circle', { r: 7, fill: 'none', stroke: '#fbbf24', 'stroke-width': 3 }, map);

      const pathOf = pts => pts.length ? 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') : '';
      const show = (n, o) => n.setAttribute('opacity', o.toFixed(3));
      function label(s) { return s < 2.5 ? '2 seconds' : s < 95 ? Math.round(s) + ' seconds' : s < 560 ? Math.round(s / 60) + ' minutes' : 'the whole walk'; }

      function draw(t, manual) {
        const span = manual ? manual : key(SPAN, t, true);
        const p = manual ? 431 : t <= 18.2 ? key(WALK, t, false, true) : key(WALK2, t, false, t > 32.3);
        const x0 = Math.max(-.06 * span, p - .8 * span), mid = owner(x0 + span / 2), ys = .6 * span + 14;
        const X = s => PX + (s - x0) / span * PW, Y = v => PY + PH / 2 - (v - mid) / ys * PH;
        const pps = PW / span, k = key([[2,1.25],[50,1],[660,.55]], span), gap = 46 * k;
        const pd = Math.min(END, p + gap / pps), dogIn = manual ? 1 : ramp(t, 7.0, 7.9);

        // grass, fixed to the ground so the walk reads as movement
        let g = ''; const st = Math.pow(2, Math.round(Math.log2(span / 12)));
        for (let i = Math.floor(x0 / st); i <= (x0 + span) / st; i++) for (let j = 0; j < 4; j++) {
          const r = Math.abs(Math.sin(i * 91.7 + j * 37.3)) , q = Math.abs(Math.sin(i * 17.1 + j * 71.9));
          const x = X((i + r) * st), yb = PY + ((j + q) / 4) * PH; g += `M${x.toFixed(1)},${yb.toFixed(1)}l-3,-7m3,7l3,-7`;
        }
        tufts.setAttribute('d', g);

        const a = Math.max(0, x0);
        ownLine.setAttribute('d', `M${X(a)},${Y(owner(a))}L${X(p)},${Y(owner(p))}`);
        ahead.setAttribute('d', `M${X(p)},${Y(owner(p))}L${X(Math.min(END, x0+span))},${Y(owner(Math.min(END, x0+span)))}`);
        // dog's trail: true extremes per pixel column, so zooming out never invents or loses a wiggle
        const pts = [], cols = Math.max(2, Math.ceil((pd - a) * pps / 1.5)), ds = (pd - a) / cols, n = Math.max(1, Math.ceil(ds / .12));
        for (let c = 0; c <= cols; c++) {
          const s = a + c * ds;
          if (n === 1) { pts.push([X(s), Y(dog(s))]); continue; }
          let lo = 1e9, hi = -1e9; for (let m = 0; m < n; m++) { const v = dog(Math.min(pd, s + m * ds / n)); lo = Math.min(lo, v); hi = Math.max(hi, v); }
          pts.push(c % 2 ? [X(s), Y(lo)] : [X(s), Y(hi)], c % 2 ? [X(s), Y(hi)] : [X(s), Y(lo)]);
        }
        dogLine.setAttribute('d', pathOf(pts)); dogLine.setAttribute('stroke-width', span > 200 ? 1.6 : 3.2);
        show(dogLine, dogIn);

        const mx = X(p), my = Y(owner(p)), dx = X(pd), dy = Y(dog(pd)), sw = Math.sin(t * 7), run = Math.sin(t * 17);
        man.setAttribute('transform', `translate(${mx} ${my}) scale(${k})`);
        legs.setAttribute('d', `M0,-20 L${9*sw},0 M0,-20 L${-9*sw},0`);
        const dir = off(pd + .05) > off(pd - .05) ? -14 : 14;
        pup.setAttribute('transform', `translate(${dx} ${dy}) rotate(${dir}) scale(${k * 1.1})`);
        paws.setAttribute('d', `M-11,-11 L${-11+7*run},0 M7,-11 L${7-7*run},0`); tail.setAttribute('d', `M-13,-13 L-21,${-20+3*run}`);
        const hx = mx + 12 * k, hy = my - 26 * k, cx = dx + 12 * k, cy = dy - 17 * k;
        lead.setAttribute('d', `M${hx},${hy}Q${(hx+cx)/2},${Math.max(hy,cy)+16*k} ${cx},${cy}`);
        show(pup, dogIn); show(lead, dogIn);

        // the leaf, just out of reach
        const lf = manual ? 0 : ramp(t, 11.0, 11.3) * (1 - ramp(t, 12.7, 13.2));
        leaf.setAttribute('transform', `translate(${dx + 52 + 10*Math.sin(t*3)} ${dy - 24 + 9*Math.sin(t*5)}) rotate(${t*200%360})`); show(leaf, lf);

        gate.setAttribute('transform', `translate(${X(END)} ${Y(owner(END))}) scale(.8)`);
        show(sign, manual ? 0 : ramp(t, 3.8, 4.5) * (1 - ramp(t, 12.9, 13.6)));
        show(ask, manual ? 0 : ramp(t, 15.0, 15.6) * (1 - ramp(t, 18.1, 18.6)));
        win.textContent = 'you can see: ' + label(span);

        // owner's move against the dog's range, both measured inside the visible window
        const b = p; let lo2 = 1e9, hi2 = -1e9; const a2 = Math.max(0, b - span), m = Math.max(60, Math.ceil((b - a2) / .12));
        for (let i = 0; i <= m; i++) { const v = off(a2 + (b - a2) * i / m); lo2 = Math.min(lo2, v); hi2 = Math.max(hi2, v); }
        const o = SLOPE * (b - a2), d = hi2 - lo2, f = o / (o + d || 1), named = manual ? 1 : 0;
        own.setAttribute('width', Math.max(6, PW * f));
        lo.textContent = (named || t >= 18.1 ? 'owner = signal  ' : 'owner  ') + Math.round(100 * f) + '%';
        ld.textContent = (named || t >= 23.6 ? 'dog = noise  ' : 'dog  ') + (100 - Math.round(100 * f)) + '%';
        show(share, manual ? 1 : ramp(t, 13.4, 14.4));
        ld.setAttribute('font-size', manual ? 21 : 21 + 5 * Math.sin(Math.PI * clamp((t - 23.6) / 1.2, 0, 1)));
        lo.setAttribute('font-size', manual ? 21 : 21 + 5 * Math.sin(Math.PI * clamp((t - 18.1) / 1.2, 0, 1)));
        show(map, manual ? 1 - ramp(Math.log(span), Math.log(8), Math.log(30)) : ramp(t, 34.4, 35.0));
        const hu = p / END; here.setAttribute('cx', MX + 12 + hu * (MW - 26)); here.setAttribute('cy', MY + MH - 12 - hu * (MH - 46));
        return { span, f };
      }
      return { draw: t => draw(t), zoom: u => draw(0, 2 * Math.pow(330, u)) };
    }
  };

  const STILL = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.TLMotion = {
    C, kit, key, ramp, clamp, ease, arc, along, mk,
    add(name, def) { SCENES[name] = def; },
    cues(all) { for (const n in all) if (SCENES[n]) SCENES[n].cues = all[n]; },
    names: () => Object.keys(SCENES),
    // starts: when each sentence of the scene is spoken; ends: when each step ends (the still pictures for reduced motion)
    make(name, stage, starts, ends) {
      const S = SCENES[name]; if (!S || !S.cues || starts.length !== S.cues.length) return null;
      const s = S.build(stage), a = starts, c = S.cues, n = c.length - 1;
      const warp = t => { if (t <= a[0]) return t - a[0]; let i = 1; while (i <= n && t > a[i]) i++;
        return i > n ? c[n] + t - a[n] : c[i-1] + (t - a[i-1]) * (c[i] - c[i-1]) / (a[i] - a[i-1]); };
      const hold = S.stills || (ends || []).map(warp);
      return { draw(t) { const u = warp(t); s.draw(STILL && hold.length ? hold.find(x => x >= u) || hold[hold.length - 1] : u); },
        zoom: s.zoom, zoomEnds: S.zoomEnds, zoomTitle: S.zoomTitle || 'Zoom it yourself', zoomAt: S.zoomAt === undefined ? 1 : S.zoomAt };
    }
  };
})();
