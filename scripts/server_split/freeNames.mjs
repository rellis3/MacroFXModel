// scripts/server_split/freeNames.mjs: which outside names a slice of server.js uses (plans/SERVER_SPLIT_PLAN.md).
// Token based and over-inclusive on purpose: passing or importing a name the slice does not need is harmless, missing
// one is not. `unknown` lists names used but neither declared in the slice, imported by server.js nor declared at its
// top level: most are object keys; each must be read by hand before a move.
export function analyse(serverText, from, to) {
const src = serverText.split('\n');
const slice = src.slice(from - 1, to).join('\n');
// strip comments, strings, template text (keep ${} expressions)
function strip(s) {
  let o = '', i = 0; const st = [];
  while (i < s.length) {
    const c = s[i], n = s[i + 1];
    if (st.length && st[st.length - 1] === '`') {
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { st.pop(); o += ' '; i++; continue; }
      if (c === '$' && n === '{') { st.push('{'); o += ' '; i += 2; continue; }
      i++; continue;
    }
    if (c === '/' && n === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i = s.indexOf('*/', i + 2) + 2; continue; }
    if (c === '"' || c === "'") { const q = c; i++; while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; i++; } i++; o += ' "" '; continue; }
    if (c === '`') { st.push('`'); o += ' '; i++; continue; }
    if (c === '/' ) { // regex literal heuristic
      const prev = o.replace(/\s+$/, '').slice(-1);
      if (!prev || '(,=:[!&|?{};+-*%<>~^'.includes(prev) || /\breturn$/.test(o.trimEnd())) {
        i++; let cls = false; while (i < s.length) { if (s[i] === '\\') { i += 2; continue; } if (s[i] === '[') cls = true; else if (s[i] === ']') cls = false; else if (s[i] === '/' && !cls) break; else if (s[i] === '\n') break; i++; }
        i++; while (/[a-z]/.test(s[i])) i++; o += ' RX '; continue;
      }
    }
    if (st.length && c === '{') st.push('{');
    if (st.length && c === '}') { st.pop(); if (st[st.length - 1] === '`') { o += ' '; i++; continue; } }
    o += c; i++;
  }
  return o;
}
// `...name` (spread and rest) is a use of name, not a property access: blank the dots before any scan (2027-01-01:
// `[...ASIA_INSTRUMENTS]` read as a property and the name was never brought along)
const unspread = t => t.replace(/\.\.\./g, ' , ');
const code = unspread(strip(slice));
const KW = new Set('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield async await of null true false undefined NaN Infinity get set static RX'.split(' '));
const GLOBALS = new Set('Math Date JSON Promise console process Buffer setTimeout clearTimeout setInterval clearInterval setImmediate Number String Array Object Boolean Symbol Map Set WeakMap WeakSet Error TypeError RangeError isNaN isFinite parseInt parseFloat encodeURIComponent decodeURIComponent URL URLSearchParams fetch AbortController AbortSignal globalThis Intl RegExp BigInt Float64Array Float32Array Int32Array Uint8Array Uint32Array Int8Array Int16Array Uint16Array ArrayBuffer DataView TextEncoder TextDecoder structuredClone queueMicrotask Reflect Proxy performance crypto atob btoa Blob Response Request Headers FormData arguments eval'.split(' '));
// tokens not after '.' or '?.'
const used = new Set();
for (const m of code.matchAll(/(\.\s*|\?\.\s*)?\b([A-Za-z_$][\w$]*)\b(\s*:)?/g)) { if (m[1]) continue; used.add(m[2]); }
// declared anywhere in slice (over-approx): words after const/let/var/function/class, destructuring, params
const decl = new Set();
for (const m of code.matchAll(/\b(?:const|let|var)\s+([^=;]+?)(?==|;|\bof\b|\bin\b)/g)) for (const w of m[1].matchAll(/[A-Za-z_$][\w$]*/g)) decl.add(w[0]);
for (const m of code.matchAll(/\b(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) decl.add(m[1]);
// destructuring patterns (const { a = 1, b: c, d } = …, nested too): every word in the balanced pattern counts as declared.
// Over-inclusive, and safe: `decl` only narrows `unknown`; server.js names are still found through needImport/needDep.
for (const m of code.matchAll(/\b(?:const|let|var)\s*([{[])/g)) {
  let d = 0, k = m.index + m[0].length - 1;
  for (; k < code.length; k++) { const c = code[k]; if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && --d === 0) break; }
  for (const w of code.slice(m.index + m[0].length, k).matchAll(/[A-Za-z_$][\w$]*/g)) decl.add(w[0]);
}
// destructured parameters: ({ a, b = 2 }) => …, function f({ a }) …
for (const m of code.matchAll(/\(\s*\{([^()]*)\}\s*\)\s*=>|function\s*[\w$]*\s*\(\s*\{([^()]*)\}/g)) for (const w of (m[1] ?? m[2]).matchAll(/[A-Za-z_$][\w$]*/g)) decl.add(w[0]);
for (const m of code.matchAll(/\bfunction\*?\s*[\w$]*\s*\(([^)]*)\)/g)) for (const w of m[1].matchAll(/[A-Za-z_$][\w$]*/g)) decl.add(w[0]);
for (const m of code.matchAll(/\(([^()]*)\)\s*=>/g)) for (const w of m[1].matchAll(/[A-Za-z_$][\w$]*/g)) decl.add(w[0]);
for (const m of code.matchAll(/\b([A-Za-z_$][\w$]*)\s*=>/g)) decl.add(m[1]);
for (const m of code.matchAll(/\bcatch\s*\(\s*([A-Za-z_$][\w$]*)/g)) decl.add(m[1]);
// multi-declarator continuation lines: ", name =" inside const lists (over-approx)
for (const m of code.matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=(?!=|>)/g)) decl.add(m[1]);
// slice top-level declarations (column 0)
const topDecl = new Set();
for (const l of slice.split('\n')) { const m = /^(?:async\s+)?(?:function\*?\s+([\w$]+)|(?:const|let|var|class)\s+([\w$]+))/.exec(l); if (m) topDecl.add(m[1] || m[2]); }
// server.js module-scope names: imports + column-0 declarations (outside the slice)
const full = unspread(src.join('\n'));
const imports = new Map(); // name -> {spec, kind, orig}
// [^;'"]: an import with no `from` (import './x.js';) must not run on into the next statement (2027-01-01: it hid
// ASIA_INSTRUMENTS and every other name imported on the lines after a side-effect import)
for (const m of full.matchAll(/^import\s+([^;'"]*?)\s+from\s+['"]([^'"]+)['"]/gm)) {
  const clause = m[1], spec = m[2];
  const def = /^([A-Za-z_$][\w$]*)\s*(,|$)/.exec(clause); if (def) imports.set(def[1], { spec, kind: 'default' });
  const ns = /\*\s+as\s+([\w$]+)/.exec(clause); if (ns) imports.set(ns[1], { spec, kind: 'ns' });
  const br = /\{([\s\S]*?)\}/.exec(clause); if (br) for (const p of br[1].split(',')) { const t = p.trim(); if (!t) continue; const [orig, as] = t.split(/\s+as\s+/); imports.set((as || orig).trim(), { spec, kind: 'named', orig: orig.trim() }); }
}
const topServer = new Map(); // name -> line
src.forEach((l, i) => {
  if (i >= from - 1 && i < to) return;
  const m = /^(?:export\s+)?(?:async\s+)?(?:function\*?\s+([\w$]+)|(?:const|let|var|class)\s+([\w$]+))/.exec(l);
  if (m) topServer.set(m[1] || m[2], { line: i + 1, kind: /^(?:export\s+)?(async\s+)?function/.test(l) ? 'function' : l.split(/\s+/)[0] });
  const d = /^(?:const|let|var)\s*\{([^}]*)\}?/.exec(l); if (d) for (const n of d[1].split(',')) { const x = n.split(':').pop().trim().split('=')[0].trim(); if (/^[\w$]+$/.test(x)) topServer.set(x, { line: i + 1, kind: 'destructure' }); }
  const mul = /^(?:let|var)\s+(.+);\s*$/.exec(l); if (mul && mul[1].includes(',')) for (const part of mul[1].split(',')) { const x = part.trim().split(/[\s=]/)[0]; if (/^[\w$]+$/.test(x)) topServer.set(x, { line: i + 1, kind: 'let' }); }
});
const needImport = [], needDep = [], unknown = [];
for (const n of used) {
  if (KW.has(n) || GLOBALS.has(n) || topDecl.has(n)) continue;
  if (imports.has(n)) { needImport.push(n); continue; }
  if (topServer.has(n)) { needDep.push(n); continue; }
  if (!decl.has(n)) unknown.push(n);
}
// names in `unknown` that appear somewhere other than as an object key (`name:`): these need a person to read them
const unknownReal = unknown.filter(n => new RegExp(`(^|[^.\\w$])${n.replace(/\$/g, '\\$')}\\b(?!\\s*:)`).test(code));
const rep = { unknownReal, needImport: needImport.sort().map(n => ({ n, ...imports.get(n) })), needDep: needDep.sort().map(n => ({ n, ...topServer.get(n) })), unknown: unknown.sort() };
// assignments to deps inside the slice
rep.assignedInSlice = needDep.filter(n => new RegExp(`(^|[^.\\w$])${n.replace(/\$/g,'\\$')}\\s*(=(?!=|>)|\\+=|-=|\\+\\+|--)`).test(code));
// deps declared with let/var and reassigned anywhere in server.js
rep.reassignedInServer = needDep.filter(n => { const k = topServer.get(n).kind; if (k !== 'let' && k !== 'var') return false; const rx = new RegExp(`(^|[^.\\w$])${n.replace(/\$/g,'\\$')}\\s*(=(?!=|>)|\\+=|-=|\\+\\+|--)`, 'gm'); return (full.match(rx) || []).length > 1; });
rep.declaredAfter = needDep.filter(n => topServer.get(n).line > from && topServer.get(n).kind !== 'function');
return rep;
}
export const unspread = t => t.replace(/\.\.\./g, ' , ');
