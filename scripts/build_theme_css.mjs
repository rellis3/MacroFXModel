// Writes js/terminal/themes.css from js/terminal/themes.js (the single source of the Desk Terminal's colour themes),
// and the Theory Lab's copies theory-lab/assets/terminal-themes.css and terminal-themes.js (the theme list for the Lab's
// picker); the Lab's login zone cannot load /js/. Also the Research Library's copies in js/library/ (its login reaches only that folder).
//   node scripts/build_theme_css.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { themesCssText, labThemesCssText, LAB_THEMES_CSS_PATH, labThemesJsText, LAB_THEMES_JS_PATH, libThemesCssText, LIB_THEMES_CSS_PATH, libThemesJsText, LIB_THEMES_JS_PATH } from '../js/terminal/themes.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'js', 'terminal', 'themes.css');
fs.writeFileSync(out, themesCssText());
console.log('wrote', out);
const lab = path.join(root, LAB_THEMES_CSS_PATH);
fs.writeFileSync(lab, labThemesCssText());
console.log('wrote', lab);
const labJs = path.join(root, LAB_THEMES_JS_PATH);
fs.writeFileSync(labJs, labThemesJsText());
console.log('wrote', labJs);
for (const [p, txt] of [[LIB_THEMES_CSS_PATH, libThemesCssText()], [LIB_THEMES_JS_PATH, libThemesJsText()]]) {
  fs.writeFileSync(path.join(root, p), txt);
  console.log('wrote', path.join(root, p));
}
