# `theory-lab/assets/*`: what each does, and who loads it

| Asset | Role | Load in |
|---|---|---|
| `theory.css` | The one stylesheet for full lessons, hub, glossary, paths and start (`tl-*`). Never copy it; add new classes here and document them in the style guide | full lessons (head) |
| `deck.css` | Deck skin (`sl-*`, its own `:root` colours) | micro decks (head) |
| `deck.js` | Deck runtime: prev/next, arrows, swipe, progress bar, auto-wires `.sl-tabs`/`.sl-panel` and `.sl-quiz-q`. Saves `localStorage.theoryLabProgress[slug-without-micro]`. Folds `.sl-fullnote` after 3 s on phones. "Finish ✓" → `../hub.html` | decks: plain `<script>` (not defer) right after `#deck` |
| `progress.js?v=1` | Scroll/time reading progress; parses "~N min read" in `.tl-meta`; adds `#tl-progress-bar` | full lessons, defer |
| `tts.js?v=5` | "Listen to this lesson" (speech synthesis). Needs `#tts-toggle` and `#page` | full lessons, defer |
| ELI5 inline script | localStorage `theoryLabELI5`, toggles `body.eli5-on`. Needs `#eli5-toggle`. Copy verbatim from `kelly-criterion.html` | full lessons |
| `paths-data.js` | `window.TL_PATHS = {core, paths[], lessons{slug:{t,min,micro:true}}}`. Hand-edited | only lessons on a path |
| `paths-admin.js` | Adds the `action-*` stages; server 404s it for non-admins | DESK-wrapped, after paths-data |
| `paths.js` | "On your path" bar before `.tl-footer-nav` (or in the last deck slide); renders `paths.html` | only lessons on a path, after the two above |
| `verdicts.js` | Finds `[data-evidence]` on `.tl-verdict`/`.sl-stamp`, fetches `/theory-lab/desk-verdicts.json?ids=…`, updates tags and adds "re-tested since" notes. Does nothing offline | any page with `data-evidence`, defer |
| `whiteboard.css` / `whiteboard.js` | "▶ Watch it" animations (`<div class="wb">` with JSON). Inserted by `education/tools/build_whiteboards.py` | CSS in head, JS defer at the end, only with a board |
| `capstone.js` | `capstone-vol.html` / `capstone-macro.html` only | never in lessons |
| `sync.js` | Cross-device progress sync, loaded by progress.js/deck.js | never include directly |
| `prereq.js` | "Before this lesson" box under `.tl-meta` (prerequisites from `lesson-index.js` `p`/`h`, your standing on each, a one-question Quick check); exposes `window.TLPrereq` (state, needs, unmet, dependents) | loaded by `vark.js` on full lessons; tree.html and practice.html load it directly |

## Moving class scenes (`motion.js`, added 2027-01-01)

- A class scene with `"motion": "<name>"` shows a moving picture from `assets/motion.js` instead of its whiteboard. First one: `owner-and-dog` in `cog-why-macro-comes-first`, which the owner liked.
- It is a pure function of the narration clock (`draw(t)`), so pause, seek and speed stay in step. No timers, no libraries.
- Adding one needs **no re-recording**: the audio hash covers only the spoken text. Keep the scene's whiteboard `do` ops: they are the fallback for the browser voice.
- `cues` are the sentence starts (seconds from the scene start) in `<slug>.timing.json`. If the number of sentences changes, the player falls back to the whiteboard, so update `cues` after re-wording.
- Use it only where the movement is the idea (zooming, drifting, a curve changing shape). Bump `motion.js?v=` or `motion-scenes.js?v=` in `class.html` when either changes.
- The other 51 scenes (money between banks, the yield curve, bonds, the carry trade, the dollar smile, dealer hedging, macro regimes, why noise cancels, order books, the futures roll, drawdowns) are in `assets/motion-scenes.js`. Each is `TLMotion.add(name, { build(stage) })`, drawn with the shared kit in `motion.js` (`text`, `box`, `line`, `pipe`, `token`, `col`, `man`, `plot`, `group`, each with `on`/`off` times); its sentence starts go in the `TLMotion.cues` table at the foot of the file.
- For a slider, give `zoomTitle`, `zoomEnds` and `zoomAt`, and read `k.m` (0 to 1, or null while the recording leads).
- On an ASK step nothing may show the answer before the voice gives it. Look at the frame at the pause.
- Both files are public: no owner names, private course wording or results in them. Label invented shapes as sketches.
