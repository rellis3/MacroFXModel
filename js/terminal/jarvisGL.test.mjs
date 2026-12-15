// js/terminal/jarvisGL.test.mjs: the pure parts of the hologram engine. Today: PAN.
//
// Why this exists. An orbit has one pivot, so no amount of turning or zooming brings the far end of a wide picture into
// the frame. The owner hit it on THE MULTIVERSE and then across the rest of Helix (2026-12-14): "they are all locked to
// spin around a point, but that means you can't move to see the full chart". The first fix went into H.orbit and reached
// only 10 of the 24 hologram views — the other 14 place their camera themselves. It now runs after every view's update,
// so these tests pin the two things that make it universal: it only ever TRANSLATES, and it does so along the camera's
// own axes, whatever the view pointed it at.
// Run: node js/terminal/jarvisGL.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPan, orbitPos, hudOrbit, glRetry } from './jarvisGL.js';

/** The few bits of a THREE.PerspectiveCamera that applyPan touches. `rows` are the world-matrix basis vectors. */
function fakeCam([x, y, z], right = [1, 0, 0], up = [0, 1, 0], fov = 40) {
  const el = new Array(16).fill(0);
  el[0] = right[0]; el[1] = right[1]; el[2] = right[2];
  el[4] = up[0]; el[5] = up[1]; el[6] = up[2];
  return {
    fov, matrixWorld: { elements: el }, updateMatrixWorld() { this.updated = (this.updated ?? 0) + 1; },
    position: { x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; }, length() { return Math.hypot(this.x, this.y, this.z); } },
  };
}
const at = c => [c.position.x, c.position.y, c.position.z];

test('no pan, no movement', () => {
  for (const pan of [null, undefined, { x: 0, y: 0 }]) {
    const c = fakeCam([0, 0, 10]); applyPan(c, pan, 720);
    assert.deepEqual(at(c), [0, 0, 10]);
  }
  const c = fakeCam([0, 0, 10]); applyPan(null, { x: 5, y: 5 }, 720);   // no camera: no throw
  assert.deepEqual(at(c), [0, 0, 10]);
});

test('one pixel of drag moves the picture one pixel, at the scene\'s own distance', () => {
  const d = 10, H = 720, c = fakeCam([0, 0, d]);
  const visible = 2 * d * Math.tan(40 * Math.PI / 360);        // world units the frame spans at that distance
  applyPan(c, { x: H, y: 0 }, H);                              // drag a full frame-height sideways
  assert.ok(Math.abs(Math.abs(c.position.x) - visible) < 1e-9, 'a full frame of drag slides a full frame of picture');
  assert.ok(c.position.x < 0, 'dragging right slides the camera left, so the picture follows your finger');
  const c2 = fakeCam([0, 0, d]); applyPan(c2, { x: 0, y: H }, H);
  assert.ok(c2.position.y > 0 && Math.abs(c2.position.y - visible) < 1e-9, 'dragging down slides the camera up');
});

test('it pans along the CAMERA\'s axes, not the world\'s', () => {
  // a camera turned a quarter turn: its "right" points down -z in world terms
  const c = fakeCam([10, 0, 0], [0, 0, -1], [0, 1, 0]);
  applyPan(c, { x: 100, y: 0 }, 720);
  assert.ok(Math.abs(c.position.x - 10) < 1e-9, 'no movement along a world axis it is not facing');
  assert.ok(c.position.z > 0, 'it moved along its own right instead');
});

test('a pan never turns the camera, and the HUD applies it to a freshly placed one each frame', () => {
  // applyPan ADDS the offset. That is only safe because draw() calls it once per frame, straight after the view has put
  // its camera where it wants it, so the result is a pure function of (placed camera, total pan) and never drifts or
  // accelerates as you keep dragging. These two assertions are what that relies on.
  const place = () => fakeCam([0, 0, 10]);
  const a1 = place(); applyPan(a1, { x: 60, y: -20 }, 720);
  const a2 = place(); applyPan(a2, { x: 60, y: -20 }, 720);
  assert.deepEqual(at(a1), at(a2), 'same placed camera and same total pan give the same result every frame');
  const c = place(), before = [...c.matrixWorld.elements];
  applyPan(c, { x: 40, y: 40 }, 720);
  assert.deepEqual(c.matrixWorld.elements, before, 'the basis is untouched: a pan slides, it never turns');
});

test('the orbit helpers it sits beside still behave', () => {
  const p = orbitPos(0, 0, 10, [0, 0, 0]);
  assert.ok(Math.abs(Math.hypot(...p) - 10) < 1e-9, 'an orbit keeps its distance');
  assert.ok(hudOrbit({ zoom: 2 }, { dist: 20 }).dist === 10, 'zoom divides the distance');
  assert.ok(hudOrbit({ pitch: -10 }, { dist: 20, lo: 0.05 }).pitch >= 0.05, 'pitch is clamped, so the camera never flips');
});

test('after a graphics reset a failed view is built again every 10th draw, 30 times, then called failed', () => {
  const quiet = { pending: false, failed: false, tries: 30, wait: 0 };
  for (let i = 0; i < 50; i++) assert.equal(glRetry(quiet), false, 'no reset: an ordinary error is never retried');
  const s = { pending: true, failed: false, tries: 30, wait: 0 }; let n = 0, draws = 0;
  while (!s.failed && draws < 1000) { draws++; if (glRetry(s)) n++; }
  assert.equal(n, 30); assert.equal(draws, 310); assert.equal(s.failed, true); assert.equal(glRetry(s), false);
});
