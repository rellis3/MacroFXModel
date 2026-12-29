// js/terminal/svgFit.test.mjs: the one rule that stops stretched drawings blowing their text up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fitCap, fitSvg, MAX_TEXT_PX } from './svgFit.js';

test('a stretched drawing may grow only until its labels reach the page text size', () => {
  // the owner's screenshot: Strike against expiry drawn at 724 with 10.5px labels, shown in a 1,400px panel
  const cap = fitCap({ vbW: 724, widthAttr: '100%', fonts: [10, 10.5, 10.5, 10.5] });
  assert.equal(cap, Math.round(724 * MAX_TEXT_PX / 10.5));
  assert.ok(cap < 1100, 'well under the 1,400px it was stretched to');
  assert.equal(fitCap({ vbW: 720, fonts: [9.5] }), Math.round(720 * MAX_TEXT_PX / 9.5), 'no width attribute fills its box too');
  assert.equal(fitCap({ vbW: 300, widthAttr: '100%', fonts: [6] }), 600, 'never more than twice the design size');
  assert.equal(fitCap({ vbW: 500, widthAttr: '100%', fonts: [16] }), 550, 'big design labels still get a little room');
});

test('drawings that are not stretched, or are meant to stretch, are left alone', () => {
  assert.equal(fitCap({ vbW: 720, widthAttr: '720', fonts: [10] }), null, 'fixed pixel width');
  assert.equal(fitCap({ vbW: 1000, widthAttr: '100%', par: 'none', fonts: [10] }), null, 'ribbons and strips');
  assert.equal(fitCap({ vbW: 720, widthAttr: '100%', fonts: [] }), null, 'no text');
  assert.equal(fitCap({ vbW: 24, widthAttr: '100%', fonts: [10] }), null, 'icons');
  assert.equal(fitCap({ vbW: 300, widthAttr: '100%', fonts: [10], inlineMax: 340 }), null, 'already capped tighter by its own panel');
  assert.equal(fitCap({ vbW: 300, widthAttr: '100%', fonts: [10], inlineMax: 900 }), 435, 'a looser cap of its own is tightened');
});

test('fitSvg reads a drawing once, caps it, and skips the broadcast and opted-out drawings', () => {
  const mk = ({ attrs, fonts = [10.5], skip = false, max = '' }) => {
    const a = { ...attrs }, style = { maxWidth: max };
    return { style, getAttribute: k => a[k] ?? null, setAttribute: (k, v) => { a[k] = String(v); }, closest: () => (skip ? {} : null),
      querySelectorAll: () => fonts.map(f => ({ getAttribute: k => (k === 'font-size' ? String(f) : null) })), a };
  };
  const s = mk({ attrs: { viewBox: '0 0 724 500', width: '100%' } });
  assert.equal(fitSvg(s, {}), 1000); assert.equal(s.style.maxWidth, '1000px'); assert.equal(s.a['data-fit'], '1');
  const j = mk({ attrs: { viewBox: '0 0 724 500', width: '100%' }, skip: true });
  assert.equal(fitSvg(j, {}), null); assert.equal(j.style.maxWidth, ''); assert.equal(j.a['data-fit'], '0', 'marked so it is not read again');
  const css = mk({ attrs: { viewBox: '0 0 720 280' }, fonts: [0] });
  assert.equal(fitSvg(css, { getComputedStyle: () => ({ fontSize: '11px' }) }), Math.round(720 * MAX_TEXT_PX / 11), 'label size set in a stylesheet');
});

test('the terminal page starts it for every session', () => {
  const page = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
  assert.match(page, /svgFit\.js/);
});

// site review 2026-12-29: labels a narrow drawing left under 10 px are lifted back to it
test('a label that lands under 10 px on screen is lifted to 10 px, by at most 1.6 times its design size; a readable one is left', async () => {
  const { minFont, liftSvgText, MIN_TEXT_PX } = await import('./svgFit.js');
  assert.equal(MIN_TEXT_PX, 10);
  assert.equal(minFont({ font: 7.5, scale: 1 }), 10);
  assert.equal(minFont({ font: 7.5, scale: 0.9 }), 11.11);
  assert.equal(minFont({ font: 7.5, scale: 0.5 }), 12, 'never more than 1.6 times the design size');
  assert.equal(minFont({ font: 7.5, scale: 1.4 }), null);
  assert.equal(minFont({ font: 11, scale: 1 }), null);
  assert.equal(minFont({ font: 0, scale: 1 }), null);
  const attrs = (o = {}) => { const a = { ...o }; return { getAttribute: k => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = String(v); }, hasAttribute: k => k in a, removeAttribute: k => { delete a[k]; }, a }; };
  const t1 = { ...attrs({ 'font-size': '7.5' }), style: {} }, t2 = { ...attrs({ 'font-size': '12' }), style: {} };
  const svg = { ...attrs({ viewBox: '0 0 220 46' }), style: {}, closest: () => null, getBoundingClientRect: () => ({ width: 220, height: 46 }), querySelectorAll: () => [t1, t2] };
  assert.equal(liftSvgText(svg), 1);
  assert.equal(t1.a['font-size'], '10'); assert.equal(t1.a['data-fs0'], '7.5'); assert.equal(t2.a['font-size'], '12');
  assert.equal(svg.a['data-minfit'], '1');
  const hidden = { ...attrs({ viewBox: '0 0 220 46' }), style: {}, closest: () => null, getBoundingClientRect: () => ({ width: 0, height: 0 }), querySelectorAll: () => [] };
  assert.equal(liftSvgText(hidden), null, 'a drawing with no width yet is read again later'); assert.equal(hidden.a['data-minfit'], undefined);
});
