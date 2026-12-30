// js/terminal/morningWalk.js: the MORNING WALK (widget.morningwalk, preview): a slim bar at the foot of the terminal that takes you through the morning in a trader's
// order. Eight questions, each answered by a panel the terminal ALREADY has: Next opens that panel's tab and section, brings the panel into view with a gold outline,
// and the bar says what to look for there, what the panel cannot tell you, and the Evidence Book grade of what stands behind it. The last step is your own three lines
// (what you expect, why, what would prove you wrong), kept in this browser and shown back the next morning. A "Morning" button in the top bar and the MORNING command open it.
//
// It adds no panel, moves none and computes no market number: the steps, their order and the grading are morningWalkCore.js (pure, tested). The Evidence Book
// (js/deskEvidence.js, about 1.3 MB) is loaded only when the walk is first opened. A panel that is switched off for this login, or hidden with the Panels button, is
// said to be so rather than skipped silently. DESCRIPTION ONLY.
import { gradedSteps, evidenceMap, STEPS, LINES_KEY, LINE_PROMPTS, LINE_MAX, sanitizeLines, withLines, lastBefore, londonDay } from './morningWalkCore.js';
import { GRADES } from '../core/morningSim.js';

const on = id => (globalThis.deskSurfaceOn ? globalThis.deskSurfaceOn(id) === true : false);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = 'deskMorningWalk:v1';
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const lsPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window: the walk still works for the visit */ } };
const GRADE_VAR = { validated: 'var(--up)', context: 'var(--pur)', underpowered: 'var(--tx2)', null: 'var(--dn)', reading: 'var(--tx2)' };

const CSS = `
#mwBtn{border-color:var(--gold);color:var(--gold)}
#mwBar{position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:60;width:min(900px,calc(100vw - 24px));background:var(--bg1);border:1px solid var(--gold);border-radius:14px;padding:11px 14px 12px;box-shadow:0 10px 36px rgba(0,0,0,.5);font-size:13px;line-height:1.45}
#mwBar[hidden]{display:none}
/* 2026-12-29: the bar (about 170px tall, 14px off the bottom) sat over the last panel of the page. While it is open the page keeps that much room at its foot,
   on top of the time bar's own room when both are open, so the last panel scrolls clear. */
body:has(#mwBar:not([hidden])){padding-bottom:214px}
html.asof-dock-open body:has(#mwBar:not([hidden])){padding-bottom:calc(var(--asof-dock-h,96px) + 214px)}
html.asof-dock-open #mwBar{bottom:calc(var(--asof-dock-h,96px) + 14px)}
#mwBar .mw-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#mwBar .mw-n{font:600 10.5px var(--mono);letter-spacing:.16em;color:var(--gold);white-space:nowrap}
#mwBar .mw-q{font-weight:600;font-size:15px;color:var(--tx);flex:1;min-width:200px}
#mwBar .mw-g{font:600 10px var(--mono);letter-spacing:.1em;padding:3px 8px;border-radius:6px;border:1px solid var(--gc);color:var(--gc);white-space:nowrap}
#mwBar .mw-g.dim{opacity:.6}
#mwBar .mw-nav{display:flex;gap:6px;margin-left:auto}
#mwBar .mw-nav button{padding:5px 11px}
#mwBar .mw-pips{display:flex;gap:4px;margin:8px 0 7px}
#mwBar .mw-pips i{flex:1;height:3px;border-radius:2px;background:var(--line);cursor:pointer}
#mwBar .mw-pips i.done{background:color-mix(in srgb,var(--gold) 45%,transparent)}#mwBar .mw-pips i.on{background:var(--gold)}
#mwBar .mw-l{color:var(--tx)}#mwBar .mw-l b,#mwBar .mw-x b{font:600 10px var(--mono);letter-spacing:.14em;color:var(--tx2);margin-right:8px;text-transform:uppercase}
#mwBar .mw-x{color:var(--tx2);margin-top:3px}
#mwBar .mw-w{color:var(--tx2);font-size:12px;margin-top:2px}
#mwBar .mw-miss{color:var(--gold);font-size:12px;margin-top:4px}
#mwBar details{margin-top:6px;font-size:12px;color:var(--tx2)}#mwBar summary{cursor:pointer;font:500 11px var(--mono);letter-spacing:.06em}
#mwBar .mw-e{margin-top:5px;padding-left:9px;border-left:2px solid var(--gc)}#mwBar .mw-e code{font:500 11px var(--mono);color:var(--tx)}#mwBar .mw-e em{font-style:normal;font:600 9.5px var(--mono);letter-spacing:.1em;color:var(--gc);margin-left:7px}
#mwBar .mw-lines{display:grid;gap:7px;margin-top:8px}#mwBar .mw-lines label{display:grid;grid-template-columns:190px 1fr;gap:10px;align-items:center;font:500 11px var(--mono);letter-spacing:.06em;color:var(--tx2)}
#mwBar .mw-lines input{background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 10px;color:var(--tx);font:400 13px inherit;width:100%}
#mwBar .mw-last{margin-top:9px;padding:8px 10px;border-radius:8px;background:var(--bg);border:1px solid var(--line);font-size:12px;color:var(--tx2)}#mwBar .mw-last b{color:var(--gold);font:600 10px var(--mono);letter-spacing:.12em;display:block;margin-bottom:3px}
.mw-focus{outline:2px solid var(--gold)!important;outline-offset:6px;border-radius:12px;scroll-margin-top:170px;animation:mw-in 1.4s ease-out 1}
@keyframes mw-in{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--gold) 55%,transparent)}100%{box-shadow:0 0 0 22px transparent}}
@media (max-width:900px){#mwBar{bottom:84px}#mwBar .mw-lines label{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.mw-focus{animation:none}}
`;

export function mountMorningWalk({ doc = document, win = window } = {}) {
  if (!on('widget.morningwalk')) return false;
  const bar0 = doc.getElementById('hdrsheet');
  if (!bar0 || doc.getElementById('mwBtn')) return false;
  const style = doc.createElement('style'); style.id = 'morningWalkStyle'; style.textContent = CSS; doc.head.appendChild(style);
  bar0.insertAdjacentHTML('afterbegin', '<button type="button" id="mwBtn" class="btn" data-surface="widget.morningwalk" aria-pressed="false" title="The morning in a trader\'s order: eight questions, one panel each, and what stands behind it">Morning</button>');
  const btn = doc.getElementById('mwBtn');
  const bar = doc.createElement('div'); bar.id = 'mwBar'; bar.hidden = true; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Morning walk'); bar.setAttribute('data-surface', 'widget.morningwalk');
  doc.body.appendChild(bar);

  let steps = gradedSteps({}), book = 'loading', i = 0, focused = null, seek = 0, miss = false;
  const N = STEPS.length + 1, today = () => londonDay(Date.now());
  // THE ORDER (2026-12-29): "Your three lines, before you read anyone else's" came after the step that shows the desk's view. The lines now sit before the last
  // question (the desk's view), so they are written first. Position LINES_AT is the lines; stepIx maps a position to its question.
  const LINES_AT = STEPS.length - 1, stepIx = k => (k < LINES_AT ? k : k - 1);
  const loadBook = async () => {
    if (book === 'ok') return;
    try { const m = await import('../deskEvidence.js'); steps = gradedSteps(evidenceMap(m.DESK_EVIDENCE)); book = 'ok'; } catch (e) { book = 'failed'; }
    if (!bar.hidden) paint();
  };
  const unfocus = () => { focused?.classList?.remove('mw-focus'); focused = null; };
  /** The element to outline for a surface: the surface's own node, or its first child when it is a display:contents wrapper. Only inside the tab on screen. */
  const targetOf = surface => {
    if (surface.startsWith('tab.')) { const s = doc.getElementById(surface.slice(4)); return s && !s.hidden ? s.firstElementChild ?? s : null; }
    for (const el of doc.querySelectorAll(`[data-surface="${surface}"]`)) {
      if (el.closest('#mwBar, #tabs, #hdrsheet')) continue;
      const t = win.getComputedStyle(el).display === 'contents' ? el.firstElementChild : el;
      if (t && t.getClientRects().length && t.offsetHeight > 8) return t;
    }
    return null;
  };
  function goStep(s, g = s.go) {
    unfocus(); miss = false; const my = ++seek;
    const tb = doc.querySelector(`#tabs [data-t="${g.tab}"]`);
    if (!tb || win.getComputedStyle(tb).display === 'none') { miss = 'This tab is switched off for this login.'; paint(); return; }
    if (tb.getAttribute('aria-selected') !== 'true') tb.click();
    win.setTimeout(() => { if (my !== seek) return; try { if (g.ov) win.openOverviewSection?.(g.ov); if (g.macro) win.openMacroBoard?.(g.macro); } catch (e) { /* the tab alone still opens */ } }, 140);
    const t0 = Date.now();
    const find = () => {
      if (my !== seek || bar.hidden) return;
      if (g.sort && !find.sorted) { find.sorted = true; try { win.deskAssetSort?.(g.sort); } catch (e) { /* the tab opens on its own sort */ } }
      const t = (g.el ? doc.getElementById(g.el) : null) ?? targetOf(g.surface);
      if (t) { focused = t; t.classList.add('mw-focus');
        // the page's own jumps (a Macro board opening, a section's saved scroll) can land after this one: the panel is brought to the top again once they settle
        const up = () => { if (my !== seek || bar.hidden || focused !== t) return; try { const y = t.getBoundingClientRect().top + (win.scrollY ?? 0) - (doc.querySelector('header')?.offsetHeight ?? 0) - 70; win.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); } catch (e) { /* old browser */ } };
        up(); win.setTimeout(up, 900); win.setTimeout(up, 2200); return; }
      if (g.alt && Date.now() - t0 > 3200) { goStep(s, g.alt); return; }      // the same question from a panel that does not need the morning's desk book
      if (Date.now() - t0 > 6000) { miss = 'This panel is not on screen: there may be no desk book yet today, or it is hidden with the Panels button or switched off for this login.'; paint(); return; }
      win.setTimeout(find, 250);
    };
    win.setTimeout(find, 320);
  }
  const linesStore = () => sanitizeLines(lsGet(LINES_KEY));
  function paint() {
    const pips = `<div class="mw-pips">${Array.from({ length: N }, (_, k) => `<i data-mw-go="${k}" class="${k === i ? 'on' : k < i ? 'done' : ''}" title="${esc(k === LINES_AT ? 'Your three lines' : STEPS[stepIx(k)].q)}"></i>`).join('')}</div>`;
    const nav = `<span class="mw-nav"><button type="button" class="btn" data-mw="back"${i === 0 ? ' disabled' : ''}>Back</button><button type="button" class="btn" data-mw="next">${i >= N - 1 ? 'Done' : 'Next'}</button><button type="button" class="btn" data-mw="close" aria-label="Close the morning walk">Close</button></span>`;
    if (i === LINES_AT) {
      const st = linesStore(), d = today(), mine = st[d] ?? ['', '', ''], last = lastBefore(st, d);
      bar.innerHTML = `<div class="mw-top"><span class="mw-n">MORNING · BEFORE THE DESK'S VIEW</span><span class="mw-q">Your three lines, before you read the desk's</span>${nav}</div>${pips}
<div class="mw-w">Writing a view down before the day runs, then checking it, is how the reading turns into judgment. Kept in this browser only.</div>
<div class="mw-lines">${LINE_PROMPTS.map((p, k) => `<label>${esc(p)}<input type="text" data-mw-line="${k}" maxlength="${LINE_MAX}" value="${esc(mine[k] ?? '')}" autocomplete="off"></label>`).join('')}</div>
${last ? `<div class="mw-last"><b>LAST TIME · ${esc(last.day)}</b>${last.lines.map((l, k) => (l ? `${esc(LINE_PROMPTS[k])}: ${esc(l)}` : '')).filter(Boolean).join('<br>')}</div>` : ''}`;
      return;
    }
    const s = steps[stepIx(i)], g = s.grade, gc = GRADE_VAR[g.kind] ?? 'var(--tx2)';
    // the chip is the strongest entry behind the step; when the others did not get that verdict it says how many did (2026-12-29: "TESTED · PASSED" stood over
    // three entries of which one had passed)
    const same = g.entries.filter(e => e.verdict === g.kind).length, mixed = g.entries.length > 1 && same < g.entries.length;
    const chip = book === 'ok' ? `<span class="mw-g${g.kind === 'reading' ? ' dim' : ''}" style="--gc:${gc}" title="${esc(g.means)}${mixed ? ` The chip is the strongest of the ${g.entries.length} entries behind this step; open "What stands behind it" for each one's verdict.` : ''}">${esc(g.word)}${s.passedFor && g.kind === 'validated' ? ` · ${s.passedFor}` : mixed ? ` · ${same} OF ${g.entries.length} ENTRIES` : ''}</span>` : `<span class="mw-g dim" style="--gc:var(--tx2)">${book === 'failed' ? 'EVIDENCE BOOK DID NOT LOAD' : 'READING THE EVIDENCE BOOK'}</span>`;
    const ev = book === 'ok' && g.entries.length ? `<details><summary>What stands behind it (${g.entries.length})</summary>${g.entries.map(e => `<div class="mw-e" style="--gc:${GRADE_VAR[e.verdict] ?? 'var(--tx2)'}"><code>${esc(e.id)}</code><em>${esc(GRADES[e.verdict]?.word ?? e.verdict)}</em><div>${esc(e.use ?? '')}</div></div>`).join('')}</details>` : '';
    bar.innerHTML = `<div class="mw-top"><span class="mw-n">MORNING · QUESTION ${s.n} OF ${N - 1}</span><span class="mw-q">${esc(s.q)}</span>${chip}${nav}</div>${pips}
<div class="mw-l"><b>Look for</b>${esc(s.look)}</div><div class="mw-x"><b>It cannot tell you</b>${esc(s.limit)}</div><div class="mw-w">${esc(s.why)}</div>${miss ? `<div class="mw-miss">${esc(miss)}</div>` : ''}${ev}`;
  }
  function show(k) {
    i = Math.max(0, Math.min(N - 1, k)); lsPut(LS, { day: today(), step: i });
    if (i !== LINES_AT) goStep(steps[stepIx(i)]); else { unfocus(); seek++; miss = false; }
    paint();
  }
  function open(at = null) {
    bar.hidden = false; btn.setAttribute('aria-pressed', 'true'); loadBook();
    const saved = lsGet(LS); show(at ?? (saved?.day === today() && Number.isInteger(saved.step) ? saved.step : 0));
  }
  function close() { bar.hidden = true; btn.setAttribute('aria-pressed', 'false'); unfocus(); seek++; }
  btn.addEventListener('click', () => (bar.hidden ? open() : close()));
  bar.addEventListener('click', e => {
    const a = e.target.closest('[data-mw]')?.getAttribute('data-mw'), go = e.target.closest('[data-mw-go]')?.getAttribute('data-mw-go');
    if (a === 'close') close(); else if (a === 'back') show(i - 1); else if (a === 'next') { if (i >= N - 1) close(); else show(i + 1); } else if (go != null) show(+go);
  });
  bar.addEventListener('input', e => {
    if (!e.target.matches?.('[data-mw-line]')) return;
    const vals = [...bar.querySelectorAll('[data-mw-line]')].map(x => x.value);
    lsPut(LINES_KEY, withLines(lsGet(LINES_KEY), today(), vals));
  });
  win.deskMorningWalk = { open: () => (open(), true), close, step: () => i, isOpen: () => !bar.hidden };
  return true;
}

// start once the access rules are known, the way the Panels and Layout buttons do
if (typeof document !== 'undefined' && !globalThis.__terminalFeelNoAutoStart) {
  const go = () => { try { mountMorningWalk(); } catch (e) { console.warn('morning walk', e); } };
  if (globalThis.deskAccessState) go(); else addEventListener('deskaccess', go, { once: true });
}
