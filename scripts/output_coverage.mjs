// scripts/output_coverage.mjs: what each published output reads, against what the desk reads (owner 2026-12-18). Reads source files only (no network, no model).
// Writes analysis/output/output-coverage/REPORT.md and coverage.json. Run: node scripts/output_coverage.mjs
// The output list is kept by hand below: a new programme, page or letter that writes words for people goes here with the files it reads from.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractRoutes, knownRoutes, region, coverage, reportMd } from '../js/outputCoverage.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const KNOWN = knownRoutes(read('js/core/catalogue.js'), read('js/core/engines.js'));
const R = (f, opts = {}) => extractRoutes(read(f), { known: KNOWN, ...opts });
const uniq = a => [...new Set(a)].sort();

const server = read('server.js'), mod = read('js/terminal/jarvisModBroadcast.js');
const desk = R('js/deskPack.js', { deskPack: true });
// the morning story: the desk run, plus the three reads its context rules take (server.js _hsBuild, getCtx list)
const storyRegion = region(server, 'async function _hsBuild(', '\n}');
const storyCtx = [...storyRegion.matchAll(/\[((?:\s*'[a-z0-9/?=.-]+'\s*,?)+)\]\.map\(getCtx\)/g)].flatMap(m => [...m[1].matchAll(/'([^'?]+)/g)].map(x => x[1]));
const letterRegion = region(mod, 'THE HELIX LETTER (owner 2026-12-10', 'the paper never touches the broadcast */ });');
const bundle = R('js/helixBundle.js'), broadcast = extractRoutes(mod, { known: KNOWN }), letter = extractRoutes(letterRegion, { known: KNOWN });
const RULE_TOPICS = ['funding', 'credit', 'currencies', 'positioning'];

const OUTPUTS = [
  { id: 'story', name: 'Morning story (thesis + 3 stories)', routes: uniq([...desk, ...storyCtx]), usesStory: true, claimsChecked: true, checks: 'live', writes: RULE_TOPICS,
    note: 'written from the desk run; context rules and the claims check stop a bad draft; the listener runs in shadow (server.js _hsBuild)' },
  { id: 'video-am', name: 'Morning video', routes: uniq([...broadcast, ...bundle]), usesStory: true, claimsChecked: false, writes: RULE_TOPICS,
    note: 'speaks the morning story; the rest of the script is built by code from the broadcast inputs (js/terminal/broadcastCore.js), then reworded for speech by one model call with checks (js/jarvis/helixSpoken.js)' },
  { id: 'video-pm', name: 'Evening video', routes: uniq([...broadcast, ...bundle]), usesStory: false, claimsChecked: false, writes: [],
    note: 'no story in the evening; the code-built script has no funding, credit or positioning prose of its own (js/terminal/broadcastCore.js), then the speech rewording' },
  { id: 'letter', name: 'Helix Letter (pages)', routes: uniq([...letter, ...broadcast, ...bundle]), usesStory: true, claimsChecked: false, writes: RULE_TOPICS,
    note: 'the edition prints the story and the broadcast texts, plus its own data pages' },
  { id: 'editor', name: 'Helix Letter AI Editor', routes: uniq([...letter, ...broadcast, ...bundle]), usesStory: false, claimsChecked: true, checks: 'live', writes: RULE_TOPICS,
    note: 'writes its own words from the edition; code drops numbers not in the edition and fields missing context (contextGuard); a high-severity claim withholds its words (2026-12-19)' },
  { id: 'podcast-weekly', name: 'Podcast, weekly show', routes: uniq([...R('js/jarvis/helixPodcastData.js'), ...R('js/jarvis/helixPodcast.js')]), usesStory: true, claimsChecked: false, checks: 'shadow', writes: RULE_TOPICS,
    note: 'reads the week of stored morning stories (js/jarvis/helixPodcast.js) plus the podcast data reads' },
  { id: 'podcast-themed', name: 'Podcast, themed shows', routes: R('js/jarvis/helixPodcastData.js'), usesStory: false, claimsChecked: false, checks: 'shadow', writes: RULE_TOPICS,
    note: 'four hosts written by a model; context rules, claims check and listener in shadow (js/jarvis/helixPodcast.js shadowChecks, 2026-12-19)' },
  { id: 'newsletter', name: 'Desk newsletter (desk run)', routes: uniq([...desk]), usesStory: false, claimsChecked: true, writes: RULE_TOPICS,
    note: 'written inside the desk run from the analysts\' notes; claims-checked after saving (server.js _ccRun)' },
  { id: 'poster', name: 'Newsletter poster (atlas, newsletterTermV2)', routes: R('js/newsletterTermV2.js'), usesStory: false, claimsChecked: false, writes: [],
    note: 'cards of numbers and states, no free prose' },
  { id: 'terminal', name: 'Desk Terminal (owner)', routes: uniq([...R('desk-terminal.html'), ...R('js/terminal/terminalTabs.js'), ...R('js/terminal/macroSubtabs.js')]), usesStory: false, claimsChecked: false, writes: [],
    note: 'boards for the owner; no written analysis' },
];

const cov = coverage(OUTPUTS, desk);
const out = path.join(ROOT, 'analysis/output/output-coverage');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'REPORT.md'), reportMd(cov));
fs.writeFileSync(path.join(out, 'coverage.json'), JSON.stringify({ builtAt: new Date().toISOString(), deskRoutes: desk.length, ...cov }, null, 1));
for (const r of cov.rows) console.log(`${r.name.padEnd(46)} routes ${String(r.routes).padStart(3)}  bare ${r.bare.map(b => b.topic).join(',') || '-'}  unguarded ${r.unguarded.join(',') || '-'}  shadow ${r.shadowOnly.join(',') || '-'}  missing ${r.missing.join(',') || '-'}`);
console.log('wrote', path.relative(ROOT, path.join(out, 'REPORT.md')));
