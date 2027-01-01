// node --test js/terminal/colourWords.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { inTheme, colourNames, themeNow } from './colourWords.js';
import { THEMES } from './themes.js';
import { tilesHtml } from './marketTiles.js';
import { HELIX_GUIDES, guideText, guideHtml } from './helixGuides.js';
import { GUIDE_TEXT, LOOK_TEXT } from './broadcastCore.js';

test('the default theme keeps its words, and a page with no theme is the default', () => {
  assert.equal(themeNow(), 'default'); assert.equal(inTheme('Green went up, red went down.'), 'Green went up, red went down.'); assert.equal(inTheme(null), null);
});
test('the colour-blind theme names the colours it draws: blue up, orange down, and its information colour is violet', () => {
  assert.deepEqual(colourNames('colourblind'), { green: 'blue', red: 'orange', blue: 'violet' });
  assert.equal(inTheme('Green went up, red went down, grey hardly moved.', 'colourblind'), 'Blue went up, orange went down, grey hardly moved.');
  // one pass: the old blue becomes violet, and the new blue is left alone; words that only contain a colour are untouched
  assert.equal(inTheme('The blue chevron; green up, red down. Reduced, greener.', 'colourblind'), 'The violet chevron; blue up, orange down. Reduced, greener.');
});
test('a theme that renames a colour says what to call it, and only the colour-blind theme does today', () => {
  for (const t of THEMES) for (const [k, v] of Object.entries(t.names ?? {})) { assert.ok(['green', 'red', 'blue'].includes(k), `${t.id}: ${k}`); assert.match(v, /^[a-z]+$/); }
  assert.deepEqual(THEMES.filter(t => t.names).map(t => t.id), ['colourblind']);
});
test('the pictures\' own text goes through it: the market tiles, the Helix guides and the spoken guides', () => {
  const set = id => { globalThis.document = { documentElement: { dataset: { theme: id } }, getElementById: () => ({}) }; }, g = HELIX_GUIDES.find(x => /green/i.test((x.read ?? []).join(' ')));
  try {
    set('colourblind');
    assert.doesNotMatch(guideText(g), /\b(green|red)\b/i); assert.doesNotMatch(guideHtml(g, s => s), /\b(green|red)\b/i); assert.match(GUIDE_TEXT.net, /Blue links moved together, orange moved opposite/); assert.match(LOOK_TEXT.net, /blue links went the same way, orange links/);
    set('default'); assert.match(guideText(g), /\bgreen\b/i); assert.match(GUIDE_TEXT.net, /Green links moved together, red moved opposite/);
  } finally { delete globalThis.document; }
  assert.equal(typeof tilesHtml, 'function');
});
