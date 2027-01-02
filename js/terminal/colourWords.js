// js/terminal/colourWords.js: THE WORDS FOR THE THEME'S OWN COLOURS, in one place.
// Owner, 1 Jan 2027: the colour-blind theme draws up in blue and down in orange, but the text under the pictures still said "green went up, red went down". Every sentence that names
// a direction colour goes through inTheme(), which swaps the words for the ones the chosen theme really draws. A theme says what its colours are called in js/terminal/themes.js
// (`names`); a theme that says nothing keeps green, red and blue. Pure apart from reading the page's theme. Tested in colourWords.test.mjs.
import { themeById } from './themes.js';
const BASE = Object.freeze({ green: 'green', red: 'red', blue: 'blue' });
/** What this theme's up colour (green), down colour (red) and information colour (blue) are called. */
export const colourNames = id => ({ ...BASE, ...(themeById(id)?.names ?? {}) });
/** The theme the page is showing; 'default' off a page (the server, a test, a script). */
export const themeNow = () => { try { return globalThis.document?.documentElement?.dataset?.theme || 'default'; } catch { return 'default'; } };
/** A sentence with its colour words put into the theme's own: "Green went up" reads "Blue went up" under the colour-blind theme. One pass, so a swapped word is never swapped again. */
export function inTheme(text, id = themeNow()) {
  const n = colourNames(id); if (text == null || Object.keys(BASE).every(k => n[k] === k)) return text;
  return String(text).replace(/\b(green|red|blue)\b/gi, m => { const w = n[m.toLowerCase()]; return m[0] === m[0].toUpperCase() ? w[0].toUpperCase() + w.slice(1) : w; });
}
if (typeof document !== 'undefined') globalThis.inTheme = inTheme;   // for the page's own inline text (desk-terminal.html)
