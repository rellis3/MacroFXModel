// Unit test for js/serviceFlags.js — the background-job on/off registry.
//
// The property that matters most here is the FIRST one: deploying the registry
// must not switch anything off by itself. Everything else is precedence.
//
// Run: node js/serviceFlags.test.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SERVICES, envNameFor, resolveService, serviceEnabled, servicesSnapshot, getService } from './serviceFlags.js';
import { serverSource } from './serverSource.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readRepo = f => readFileSync(path.join(__dirname, '..', f), 'utf8');

let pass = 0;
const t = (name, fn) => { fn(); console.log(`  ok  ${name}`); pass++; };

t('an empty env leaves every service in its documented default state', () => {
  for (const s of servicesSnapshot({})) {
    assert.equal(s.enabled, s.defaultOn, `${s.id} should default to ${s.defaultOn}`);
    assert.equal(s.decidedBy, 'default');
  }
});

// The default-off list is spelled out here on purpose. Flipping a default is a
// real behaviour change on the next deploy, so it should fail this test and be
// changed deliberately, with the reason recorded in the registry's `note`.
const DEFAULT_OFF = ['volLevelAlerts', 'tde',   // owner, 2026-12-05: the dormant systems switched off (no reader; alerts already off); qmrMonitors, levelsV2Alerts and fibAtlasPlan deleted the same day
  'hmm5m', 'hmm5mV2', 'hmm1h', 'hmm30m', 'hmm2h',   // owner, 2026-09-16
  'deskRun',    // 2026-11-03: paid model calls every morning; on demand until the owner sets SVC_DESKRUN=1
  'analystScorecardFeedback',   // 2026-11-04: changes what the rulings read while the prereg test runs (amendment A10)
  'biasEngineIntraday',
  'chosenRangeLine',    // built off 2026-12-23: the range-line switch is off until the owner says otherwise (its test was withdrawn)
  'cboeSnapshot', 'cboeRawArchive', 'cboeIntraday', 'hedgingForward', 'oiCboeShadow',   // owner, 2026-12-10: Cboe answers 403 since about 2026-11-20; IBKR CME capture replaces it
  'sessionResearchLive', 'sessionResearchFull'];   // owner, 2026-12-05: their M1 inputs are gitignored and not on the Railway disk, every run failed   // owner, 2026-12-04: three biases is too many (V2 deleted 2026-12-05); this flag now runs the bias fast layer only, off until the owner says

t('exactly the documented services default OFF — a new one must be deliberate', () => {
  const off = servicesSnapshot({}).filter(s => !s.enabled).map(s => s.id).sort();
  assert.deepEqual(off, [...DEFAULT_OFF].sort(),
    'a default changed: add it to DEFAULT_OFF here and say why in the registry note');
});

t('every default-off service explains what stops working', () => {
  for (const id of DEFAULT_OFF) {
    const svc = getService(id);
    assert.ok(svc, `${id} is not in the registry`);
    assert.match(svc.note ?? '', /OFF since/, `${id}: a default-off row must say when and what it costs`);
  }
});

t('a default-off service still comes back with its env var', () => {
  for (const id of DEFAULT_OFF) {
    const r = resolveService(id, { [getService(id).env]: '1' });
    assert.equal(r.enabled, true, `${id} cannot be re-enabled from the env`);
  }
});

t('ids are unique and env names are derived, not hand-written', () => {
  const ids = SERVICES.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate service id');
  for (const s of SERVICES) assert.equal(s.env, envNameFor(s.id));
  assert.equal(envNameFor('hmm5mV2'), 'SVC_HMM5M_V2');
  assert.equal(envNameFor('sessionResearchFull'), 'SVC_SESSION_RESEARCH_FULL');
});

t('every service carries the metadata the docs and /api/services print', () => {
  for (const s of SERVICES) {
    assert.ok(s.label && s.cadence && s.feeds, `${s.id} is missing label/cadence/feeds`);
    assert.ok(['high', 'med', 'low'].includes(s.cost), `${s.id} has an unknown cost tier`);
    assert.ok(['server', 'start.sh'].includes(s.where), `${s.id} has an unknown location`);
  }
});

t('per-service env wins, in both spellings', () => {
  for (const off of ['0', 'false', 'off', 'no', 'OFF']) {
    assert.equal(serviceEnabled('hmm5mV2', { SVC_HMM5M_V2: off }), false, `"${off}" should disable`);
  }
  for (const on of ['1', 'true', 'on', 'yes']) {
    assert.equal(serviceEnabled('hmm5mV2', { SVC_HMM5M_V2: on }), true, `"${on}" should enable`);
  }
});

t('an unparseable value falls through to the default rather than being guessed at', () => {
  const on = resolveService('monitor', { SVC_MONITOR: 'maybe' });
  assert.equal(on.enabled, true);
  assert.equal(on.source, 'default');
  const off = resolveService('hmm5mV2', { SVC_HMM5M_V2: 'sometimes' });
  assert.equal(off.enabled, false, 'garbage must not switch a default-off service back on');
  assert.equal(off.source, 'default');
});

t('legacy opt-out vars still work, so nothing set in Railway today changes meaning', () => {
  assert.equal(serviceEnabled('coneForward',      { CONE_FWD_AUTO: '0' }), false);
  assert.equal(serviceEnabled('surpriseAlerts',   { SURPRISE_ALERT_AUTO: '0' }), false);
  assert.equal(serviceEnabled('mveLog',           { VM_LOG_ENABLED: '0' }), false);
  assert.equal(serviceEnabled('mveHeartbeat',     { VM_HEARTBEAT: '0' }), false);
});

t('the canonical var beats the legacy one when both are set', () => {
  const r = resolveService('coneForward', { SVC_CONE_FORWARD: '1', CONE_FWD_AUTO: '0' });
  assert.equal(r.enabled, true);
  assert.equal(r.source, 'SVC_CONE_FORWARD');
});

t('SERVICES_OFF / SERVICES_ON take comma lists', () => {
  const env = { SERVICES_OFF: 'sessionResearchFull, nasdaqMacroLead ,cogShadow' };
  assert.equal(serviceEnabled('sessionResearchFull', env), false);
  assert.equal(serviceEnabled('nasdaqMacroLead', env), false);
  assert.equal(serviceEnabled('cogShadow', env), false);
  assert.equal(serviceEnabled('monitor', env), true, 'unlisted services are untouched');
});

t('a per-service var overrides SERVICES_OFF', () => {
  const env = { SERVICES_OFF: 'hmm5mV2', SVC_HMM5M_V2: '1' };
  assert.equal(serviceEnabled('hmm5mV2', env), true);
});

t('SERVICE_PROFILE=lean keeps the lean set and drops the rest', () => {
  const snap = servicesSnapshot({ SERVICE_PROFILE: 'lean' });
  const on  = snap.filter(s => s.enabled).map(s => s.id);
  const off = snap.filter(s => !s.enabled).map(s => s.id);
  for (const id of ['monitor', 'levels', 'eventGate', 'botRegimeV2', 'botLevel', 'botGold']) {
    assert.ok(on.includes(id), `lean must keep ${id} — it is live trading or the site's core`);
  }
  for (const id of ['sessionResearchFull', 'nasdaqMacroLead', 'cogShadow', 'hmm5mV2']) {
    assert.ok(off.includes(id), `lean should drop ${id}`);
  }
  // A service that is off by DEFAULT stays off under lean — lean narrows, never widens.
  for (const id of DEFAULT_OFF) assert.ok(off.includes(id), `lean must not re-enable ${id}`);
  assert.ok(on.length < snap.length, 'lean must actually turn something off');
});

t('lean is still overridable per service', () => {
  const env = { SERVICE_PROFILE: 'lean', SVC_SESSION_RESEARCH_LIVE: '1' };
  assert.equal(serviceEnabled('sessionResearchLive', env), true);
});

t('an unknown id is a loud error, not a silent "off"', () => {
  assert.throws(() => serviceEnabled('notAService'), /unknown service id/);
  assert.equal(getService('notAService'), null);
});

t('every start.sh bot in the registry is actually wired into start.sh', () => {
  // start.sh does not reimplement the flag logic — it asks this module by id
  // (`svc_on botGold`), so the id is what must appear there, not the env name.
  const sh = readRepo('start.sh');
  for (const s of SERVICES.filter(x => x.where === 'start.sh')) {
    assert.ok(sh.includes(`start_bot ${s.id} `), `${s.id}: start.sh has no "start_bot ${s.id}" line`);
  }
  const started = [...sh.matchAll(/^start_bot (\w+) /gm)].map(m => m[1]);
  for (const id of started) {
    assert.ok(SERVICES.some(s => s.id === id), `start.sh starts "${id}" but it is not in the registry — it would be unswitchable`);
  }
  assert.equal(started.length, SERVICES.filter(x => x.where === 'start.sh').length);
});

t('every server service is gated at a real call site in server.js', () => {
  const src = serverSource();   // server.js and the sections the split moved out of it
  for (const s of SERVICES.filter(x => x.where === 'server')) {
    assert.ok(src.includes(`'${s.id}'`), `${s.id}: nothing in server.js is gated on it — a flag that gates nothing is worse than no flag`);
  }
});

t('no bare setInterval is left in server.js outside the svcInterval helper', () => {
  const src = serverSource();
  const stray = src.split('\n')
    .map((line, i) => [i + 1, line])
    .filter(([, line]) => /(?<!svc)setInterval\(/.test(line) && !line.trim().startsWith('//') && !line.includes('svcRun(id, fn)'));
  // Three known exceptions stay bare, none of them a background service:
  //   _scheduleDailyUtc's re-arm, the VFR nightly refresh (opt-IN via VFR_REFRESH_UTC), and the shutdown wait for an in-flight brief (cleared as soon as it finishes).
  //   and the 5 s memory-trace sampler, which clears itself after 10 minutes (a diagnostic, not a service),
  //   and the heap-GC guard (2026-11-23, HEAP_GC_MB; 0 switches it off): a process memory cap that checks the heap every 3 s, not a background service.
  assert.ok(stray.length <= 5, `unexpected ungated setInterval(s): ${stray.map(([n]) => n).join(', ')}`);
});

t('every id server.js gates on is in the registry', () => {
  // The reverse of the test above, and the one that matters more: an id the
  // registry has never heard of used to be FATAL. `a51bd7e` shipped
  // `svcInterval('nowcast', ...)` with no row, and server.js died at module
  // scope on boot -- whole site, every route, every scheduled job. svcEnabled
  // now fails open, so the cost is back down to "one job nobody can switch
  // off"; this test is what should catch it first.
  const src = serverSource();
  const ids = new Set(SERVICES.map(s => s.id));
  const used = new Set([...src.matchAll(/svc(?:Interval|Timeout|Run|Enabled)\(\s*'([A-Za-z0-9_]+)'/g)].map(m => m[1]));
  const orphans = [...used].filter(id => !ids.has(id));
  assert.deepEqual(orphans, [], `server.js gates on ${orphans.join(', ')}, which ${orphans.length === 1 ? 'is' : 'are'} not in SERVICES — add the row`);
});

t('svcEnabled fails open rather than killing the process on an unknown id', () => {
  // start.sh made this trade first (see its svc_on comment): a flag lookup that
  // breaks must not stop the thing it was only supposed to gate.
  const src = readRepo('server.js');
  const fn = src.slice(src.indexOf('function svcEnabled(id) {'));
  const body = fn.slice(0, fn.search(/\r?\n}\r?\n/));   // server.js may be CRLF
  assert.ok(/try\s*{/.test(body) && /catch/.test(body), 'svcEnabled must catch the registry throw');
  assert.ok(/on = true/.test(body), 'svcEnabled must fall back to ON, so an unregistered job still runs');
  assert.ok(!/throw/.test(body), 'svcEnabled must not rethrow — it is called at module scope');
});

console.log(`\n${pass} passed`);
