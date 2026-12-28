// js/learnHub.js: the Education Terminal's list of what there is to learn from, and who may open it. Pure: no fetch, no env (the one fs helper is handed its
// reader). Page: education-terminal.html. Routes: GET/POST /api/learn-hub (server.js). Tests: js/learnHub.test.mjs.
//
// Two kinds of reader:
//   owner    the main login, or the Theory Lab owner login: sees every item, and the main login flips the switches.
//   learner  the shared education password: sees and opens only what is switched on.
// Switches live in KV learn_hub_access_v1 ({ [id]: true|false, updatedAt }); an id with no saved switch uses `on` below. `on: true` is only for pages the
// education login could already open when the hub was made (2026-12-25), so the hub changed nothing for a learner until the owner flipped a switch.
// `lock` = never shown to a learner and has no switch, with the reason the owner reads (the library keeps its own login rule, _libAuthOk in server.js). `idea` = not built: only the owner sees it. A new education page starts off for learners: the owner turns it on.
// `card: false` = no card, but its rule still holds (a locked page reached from somewhere else).
// `within` = part of another item: a row under its card in Access, open only while that item is on.
// `at` = the page addresses an item covers (exact, or a folder ending in "/"). An item switched off is a 404 for a learner, not just a missing card.

export const LEARN_ACCESS_KV = 'learn_hub_access_v1';

export const TRACKS = [
  { id: 'start', name: 'Find your feet', blurb: 'Start with the lessons. Pick an order, or go straight to a subject.' },
  { id: 'judge', name: 'Train your judgement', blurb: 'Make a call before you see the answer. Find out how often you are right.' },
  { id: 'desk', name: 'Sit at the desk', blurb: 'Watch real past days unfold the way a trading desk saw them.' },
  { id: 'risk', name: 'Protect your money', blurb: 'What to check before a trade, and what to write down after it.' },
  { id: 'build', name: 'Build and test', blurb: 'See what happens to an idea when it meets a market, and how real tests came out.' },
  { id: 'ref', name: 'Look things up', blurb: 'Papers to search, read and listen to.' },
  { id: 'next', name: 'In the workshop', blurb: 'Not built yet. Only you can see this.' },
];

/** How much an item expects of you: `level` on the item is 1, 2 or 3. */
export const LEVELS = { 1: 'Easy start', 2: 'Some background', 3: 'Advanced' };

const T = '/theory-lab/', DESK = "Uses the desk's own data and verdicts";
export const ITEMS = [
  // The Theory Lab is one card: its own front page and skill tree pick the route, the lesson and the format (read, slides, watch, class).
  { id: 'lab', level: 1, track: 'start', wide: true, title: 'Theory Lab', blurb: 'Every lesson, from the first idea to the full maths. Follow a route or pick a subject, and go at your own pace.', href: T + 'index.html', on: true, art: 'tree',
    at: [...['index', 'start', 'watch', 'stories', 'hub', 'tree', 'paths', 'glossary', 'cheatsheet', 'capstone-risk', 'capstone-systems', 'capstone-trader', 'lab'].map(p => T + p + '.html'), T + 'lessons/'] },
  // Three sets of lessons, kept apart (owner 2026-12-26; told apart by the slug, js/learnClasses.js). Drawn as rows under the Theory Lab card in Access, not as cards.
  { id: 'classes', card: false, within: 'lab', track: 'start', title: 'Classes', blurb: 'The narrated class beside a Theory Lab lesson. Learners get them without the parts about your own tests.', href: T + 'class.html', at: [T + 'class.html', T + 'class/'], on: true },
  { id: 'own-lessons', card: false, within: 'lab', track: 'start', title: 'Your own lessons', href: T + 'hub.html', at: [], lock: 'From Analysis to Action, and its classes. Yours only' },
  { id: 'institutional', card: false, within: 'lab', track: 'start', title: 'Institutional lessons', href: T + 'hub.html', at: [], lock: 'The Institutional Methods set, and its classes. Yours only' },
  // Reached from the skill tree, so no card here, but still closed to learners.
  { id: 'cap-vol', card: false, track: 'start', title: 'Project: a weekly vol read', href: T + 'capstone-vol.html', at: [T + 'capstone-vol.html'], lock: DESK },
  { id: 'cap-macro', card: false, track: 'start', title: 'Project: a morning macro read', href: T + 'capstone-macro.html', at: [T + 'capstone-macro.html'], lock: DESK },

  { id: 'practice', level: 1, track: 'judge', title: 'Practice Lab', blurb: 'Read a situation, pick an answer, find out why. Easy ones first.', href: T + 'practice.html', at: [T + 'practice.html'], on: true, art: 'target' },
  { id: 'ghost', level: 1, track: 'judge', title: 'Meet Your Ghost', blurb: 'Answer 20 charts. We build a copy of you and let it loose on 27 years of markets.', href: '/ghost.html', at: ['/ghost.html'], art: 'ghost' },
  { id: 'errors', level: 1, track: 'judge', title: 'Spot the error', blurb: 'Four lines of working, one of them wrong. Tap it.', href: T + 'errors.html', at: [T + 'errors.html'], on: true, art: 'error' },
  { id: 'prophet', level: 1, track: 'judge', title: 'The Perfect Prophet', blurb: 'Six correct calls in a row. Then you find out how it was done.', href: '/prophet.html', at: ['/prophet.html'], art: 'eye' },
  { id: 'wall', level: 1, track: 'judge', title: 'You Are the Wall', blurb: 'Play the dealer who has to trade, and see where price levels are said to come from.', href: '/wall.html', at: ['/wall.html'], art: 'limit' },
  { id: 'evidence-game', level: 2, track: 'judge', title: 'Believe It or Bin It', blurb: 'Read a trading claim. Decide whether the test backed it.', href: '/evidence-game.html', at: ['/evidence-game.html'], warn: 'Shows verdicts from your Evidence Book.', art: 'cards' },
  { id: 'courtroom', level: 3, track: 'judge', title: 'The Courtroom', blurb: 'A study goes on trial. Hear both sides, then the verdict.', href: '/courtroom.html', at: ['/courtroom.html'], warn: 'Loads your whole Evidence Book, and the Papers tab reads your private library.', art: 'scales' },
  { id: 'tape', level: 3, track: 'judge', title: 'Reading the tape', blurb: 'Real days from the desk board. Read them before the reveal.', href: T + 'market-reading.html', at: [T + 'market-reading.html'], lock: DESK, art: 'bars' },

  { id: 'replay', level: 2, track: 'desk', title: 'Replay a real day', blurb: 'Trade a famous day bar by bar, knowing only what they knew.', href: T + 'replay.html', at: [T + 'replay.html'], lock: 'Plays back price data licensed to you', art: 'candles' },
  { id: 'morning-sim', level: 3, track: 'desk', title: 'The Morning, Live', blurb: 'Sit in the room while the desk works through a real morning.', href: '/morning-sim.html', at: ['/morning-sim.html'], warn: "Shows stored desk runs, including your analysts' views.", art: 'screens' },
  { id: 'morning-replay', level: 3, track: 'desk', title: 'The Morning, Replayed', blurb: 'The same morning, one scene at a time, at your own pace.', href: '/morning-replay.html', at: ['/morning-replay.html'], warn: "Shows stored desk runs, including your analysts' views.", art: 'steps' },
  { id: 'desk-day', level: 2, track: 'desk', title: 'Desk Day', blurb: 'One past session, with the news that moved it as it landed.', href: '/desk-day.html', at: ['/desk-day.html'], warn: 'Uses your price and economic data.', art: 'day' },
  { id: 'radio', level: 1, track: 'desk', title: 'Market Radio', blurb: 'Hear the live session as sound.', href: '/market-radio.html', at: ['/market-radio.html'], warn: 'Uses your live price feed.', art: 'wave' },
  { id: 'oracle', level: 2, track: 'desk', title: 'The Oracle Ledger', blurb: 'Dated market calls, and what happened next.', href: '/oracle-ledger.html', at: ['/oracle-ledger.html'], lock: 'It names the people who made the calls, and its data is already for your main login only', art: 'ledger' },

  { id: 'checklist', level: 1, track: 'risk', title: 'Pre-trade checklist', blurb: 'Seven quick questions before you put money on it.', href: T + 'checklist.html', at: [T + 'checklist.html'], on: true, art: 'check' },
  { id: 'thousand', level: 1, track: 'risk', title: 'A Thousand Yous', blurb: 'One day, the same decisions, a thousand different runs of luck.', href: '/thousand.html', at: ['/thousand.html'], art: 'fan' },
  { id: 'journal', level: 1, track: 'risk', title: 'Trade journal', blurb: 'Write down each trade and see how you are really doing.', href: T + 'journal.html', at: [T + 'journal.html'], on: true, art: 'ledger' },
  { id: 'challenge', level: 2, track: 'risk', title: 'Challenge Run', blurb: 'A prop-firm challenge on real past days. One breach ends it.', href: '/challenge-run.html', at: ['/challenge-run.html'], warn: 'Plays back your price data.', art: 'limit' },

  { id: 'tank', level: 1, track: 'build', title: 'The Tank', blurb: 'A living market of little traders. Drop in a strategy, then let others copy it.', href: '/tank.html', at: ['/tank.html'], art: 'tank' },
  { id: 'galaxy', level: 3, track: 'build', title: 'The Evidence Galaxy', blurb: 'Every test we have logged, as a star you can fly to.', href: '/evidence-galaxy.html', at: ['/evidence-galaxy.html'], warn: 'Loads your whole Evidence Book.', art: 'stars' },

  { id: 'library', level: 3, track: 'ref', title: 'Research library', blurb: 'Papers to search, read and listen to.', href: '/library.html', at: [], lock: 'The papers are copyrighted. Its own address still opens with the education password, as before', art: 'books' },
  // No card for now, not even for the owner (owner 2026-12-27, until they ask for it back): delete `card: false` to restore it. The page itself still opens.
  { id: 'cog', card: false, level: 3, track: 'ref', title: 'COG hub', blurb: 'Course notes and the COG case study.', href: '/cog/hub.html', at: [], lock: 'Built from a paid course and your own systems', art: 'path' },

  { id: 'idea-builder', track: 'next', title: 'System builder', blurb: 'Snap data and analysis into a system. The beginner wireframe opens here.', idea: true, href: '/plans/mockups/backtest-generator/beginner-guided.html', art: 'blocks' },
];

const BY = new Map(ITEMS.map(i => [i.id, i]));
export const switchable = i => !i.lock && !i.idea;
/** Open to a learner. A part of an item (`within`) also needs that item to be on. */
export const isOn = (i, saved) => switchable(i) && (typeof saved?.[i.id] === 'boolean' ? saved[i.id] : !!i.on) && (!i.within || isOn(BY.get(i.within), saved));

/** What a session is sent. A learner gets only what is on, and none of the owner's notes. */
export function hubFor(role, saved = {}) {
  const items = ITEMS.filter(i => i.card !== false && (role === 'owner' || isOn(i, saved))).map(i => {
    const o = { id: i.id, track: i.track, title: i.title, blurb: i.blurb, href: i.href ?? null, art: i.art, level: LEVELS[i.level] ?? null, wide: !!i.wide };
    if (role === 'owner') Object.assign(o, { on: isOn(i, saved), lock: i.lock ?? null, warn: i.warn ?? null, idea: !!i.idea, parts: ITEMS.filter(p => p.within === i.id).map(p => ({ id: p.id, title: p.title, blurb: p.blurb ?? '', on: isOn(p, saved), lock: p.lock ?? null })) });
    return o;
  });
  return { tracks: TRACKS.filter(t => items.some(i => i.track === t.id)), items };
}

/** The switches in a POST body: known, switchable ids with a real boolean. Anything else is refused whole. */
export function cleanSwitches(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) return { ok: false, error: 'send { id: true|false }' };
  for (const [k, v] of Object.entries(body)) {
    const i = BY.get(k);
    if (!i || !switchable(i)) return { ok: false, error: `not a switch: ${String(k).slice(0, 40)}` };
    if (typeof v !== 'boolean') return { ok: false, error: `${k} must be true or false` };
  }
  return { ok: true, clean: { ...body } };
}

/** One spelling per page: decoded, no double slashes or "..", with its .html. null when it cannot be read as a plain path. */
export function pagePath(p) {
  let s; try { s = decodeURIComponent(String(p)); } catch { return null; }
  s = s.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  if (s.includes('\0') || s.split('/').some(x => x === '..' || x === '.')) return null;
  if (s.endsWith('/')) return s + 'index.html';
  return /\.[a-z0-9]+$/i.test(s) ? s : s + '.html';
}
/** The item a page belongs to, or null when the hub has no rule for it. */
export function itemAt(p) {
  const s = pagePath(p)?.toLowerCase(); if (!s) return null;
  return ITEMS.find(i => i.at?.some(a => (a.endsWith('/') ? s.startsWith(a) : s === a))) ?? null;
}
export const isMainZone = i => !!i.at?.length && !i.at[0].startsWith('/theory-lab/');

/** Every local .js/.css/.json file a page loads, followed through imports: the only files a learner's cookie opens beside the page itself. `read(path)` returns text or null. */
export function assetsOf(page, read) {
  const seen = new Set(), todo = [page];
  while (todo.length) {
    const f = todo.pop(), src = read(f); if (src == null) continue;
    const dir = f.slice(0, f.lastIndexOf('/') + 1), html = f.endsWith('.html');
    const found = html ? [...src.matchAll(/(?:src|href)=["']([^"']+)["']|(?:from|import)\s*\(?\s*["']([^"']+)["']|:\s*["'](\.{0,2}\/[^"']+\.js)["']/g)].map(m => m[1] ?? m[2] ?? m[3])
      : /\.m?js$/.test(f) ? [...src.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)].map(m => m[1]) : [];
    for (const u of found) {
      if (/^(?:[a-z]+:|\/\/|#)/i.test(u)) continue;
      const abs = new URL(u.split(/[?#]/)[0], 'http://x' + (u.startsWith('/') ? '/' : dir)).pathname;
      if (/\.(?:m?js|css|json|svg|png|woff2)$/i.test(abs) && !seen.has(abs)) { seen.add(abs); todo.push(abs); }
    }
  }
  return seen;
}

/** A dashboard page as a learner gets it: a way back to the hub, and links they cannot open turned into plain text (js/learnFrame.js). */
export function learnerPage(html, openPaths) {
  const tag = `<script src="/js/learnFrame.js" data-open="${openPaths.join(' ')}" defer></script>`;
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => tag + '</body>') : html + tag;
}
