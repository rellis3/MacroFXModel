// js/terminal/svgFit.js: stops a stretched drawing from blowing its text up.
//
// Owner, 2026-12-21: "Some of the panels that have been built are absolutely huge." About fifty panels draw an SVG at a
// fixed design width (300 to 760) and show it at 100% of their box. In a half-width card that is about 1x. In a full-width
// panel, or a wide Workspace tile, the browser scales the whole drawing, text included, to twice its size or more.
//
// One rule for all of them, here, so a new panel is covered without remembering anything: a stretched drawing may grow
// only until its labels reach MAX_TEXT_PX on screen (about the page's own body text). Past that it keeps that size and
// sits at the left of its box. Nothing is redrawn and no number changes; this only sets a max-width on the <svg>.
//
// Left alone: a drawing with a fixed pixel width, one with preserveAspectRatio="none" (ribbons and strips that are meant
// to stretch; their text does not scale), one with no text, an icon, anything in the broadcast (jv-*) and anything
// marked data-fit="free".

export const MAX_TEXT_PX = 14.5;
const MIN_SCALE = 1.1, MAX_SCALE = 2, MIN_VIEW = 200;

const median = xs => { const s = xs.filter(x => x > 0).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

/**
 * The widest a drawing may be shown, in px, or null to leave it alone.
 * vbW: viewBox width · widthAttr: the svg's width attribute (null if none) · par: preserveAspectRatio ·
 * fonts: the design font sizes of its labels, px · inlineMax: an inline max-width already on it, px (null if none).
 */
export function fitCap({ vbW, widthAttr = null, par = null, fonts = [], inlineMax = null } = {}) {
  if (!(vbW >= MIN_VIEW)) return null;
  if (par === 'none') return null;
  if (widthAttr != null && widthAttr !== '' && !String(widthAttr).trim().endsWith('%')) return null;   // a fixed pixel width is not stretched
  const f = median(fonts); if (!f) return null;
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, MAX_TEXT_PX / f));
  const cap = Math.round(vbW * scale);
  return inlineMax != null && inlineMax <= cap ? null : cap;
}

const SKIP = '[class^="jv-"], [class*=" jv-"], [data-fit="free"]';

/** Reads one <svg> and caps it. -> the cap in px, or null. Marks it data-fit so it is read once. */
export function fitSvg(svg, win = globalThis) {
  svg.setAttribute('data-fit', '0');
  if (svg.closest?.(SKIP)) return null;
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  const texts = [...svg.querySelectorAll('text')].slice(0, 12);
  if (!texts.length) return null;
  const fonts = texts.map(t => parseFloat(t.getAttribute('font-size')) || parseFloat(win.getComputedStyle?.(t)?.fontSize) || 0);
  const im = parseFloat(svg.style?.maxWidth);
  const cap = fitCap({ vbW: vb[2], widthAttr: svg.getAttribute('width'), par: svg.getAttribute('preserveAspectRatio'), fonts, inlineMax: Number.isFinite(im) && String(svg.style.maxWidth).endsWith('px') ? im : null });
  if (cap == null) return null;
  svg.style.maxWidth = `${cap}px`; svg.setAttribute('data-fit', '1');
  return cap;
}

/** Watches the page: every drawing that appears (a panel redraws by replacing its markup) is read once. */
export function mountSvgFit({ doc = globalThis.document, win = globalThis } = {}) {
  if (!doc?.body || win.__svgFit) return win.__svgFit ?? null;
  const scan = () => { for (const s of doc.querySelectorAll('svg[viewBox]:not([data-fit])')) { try { fitSvg(s, win); } catch { /* one odd drawing must not stop the rest */ } } };
  // a throttle, not a debounce: the live page changes several times a second, and a timer that restarts on every change would never fire
  let q = 0; const later = () => { if (!q) q = win.setTimeout(() => { q = 0; scan(); }, 150); };
  let mo = null;
  try { mo = new win.MutationObserver(later); mo.observe(doc.body, { childList: true, subtree: true }); } catch { /* no observer: the first scan still runs */ }
  scan();
  return (win.__svgFit = { scan, destroy() { mo?.disconnect(); win.clearTimeout(q); delete win.__svgFit; } });
}

if (typeof document !== 'undefined' && !globalThis.__svgFitNoAutoStart) mountSvgFit();
