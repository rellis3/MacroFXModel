// node scripts/push_window.test.mjs: the overnight push window (00:00-01:15 London) and its wiring into .githooks/pre-push.
// The cases that matter are the SUMMER ones: in BST, London is UTC+1, so a guard written against UTC would move
// the window to 23:00-00:15 and wave through a push at 00:30 London. Git Bash's `date` gets this wrong all year
// (it answers GMT in July), which is why the window is computed in node, via Intl.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pushWindow, londonMinutes, WINDOW_END_MIN } from './push_window.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const at = (iso) => pushWindow(new Date(iso));

// GMT (London == UTC)
assert.equal(at('2026-12-24T00:00:00Z').hhmm, '00:00');
assert.ok(at('2026-12-24T00:00:00Z').blocked, 'midnight is in the window');
assert.ok(at('2026-12-24T00:30:00Z').blocked, 'the rebuild starts at 00:30');
assert.ok(at('2026-12-24T01:15:00Z').blocked, '01:15 is the inclusive end of the window');
assert.ok(!at('2026-12-24T01:16:00Z').blocked, '01:16 is clear');
assert.ok(!at('2026-12-24T02:00:00Z').blocked && !at('2026-12-23T23:59:00Z').blocked, 'either side is clear');

// BST (London == UTC+1). These fail if the window is ever computed in UTC.
assert.equal(at('2026-07-15T23:30:00Z').hhmm, '00:30');
assert.ok(at('2026-07-15T23:30:00Z').blocked, 'summer: 23:30Z IS 00:30 London — blocked');
assert.equal(at('2026-07-15T00:30:00Z').hhmm, '01:30');
assert.ok(!at('2026-07-15T00:30:00Z').blocked, 'summer: 00:30Z is 01:30 London — clear');
assert.ok(at('2026-07-15T00:15:00Z').blocked, 'summer: 00:15Z is 01:15 London — the boundary still holds');
assert.ok(!at('2026-07-14T22:30:00Z').blocked, 'summer: 23:30 London is clear');

// midnight must read 00, not 24 (hourCycle h23; hour12:false gives 24 on some ICU builds)
assert.equal(londonMinutes(new Date('2026-12-24T00:00:00Z')), 0);
assert.equal(WINDOW_END_MIN, 75);

// the CLI contract the hook depends on: exit 1 inside the window, 0 outside, reason + escape hatch on stderr
const cli = (iso) => spawnSync(process.execPath, [path.join(HERE, 'push_window.mjs'), '--at', iso], { encoding: 'utf8' });
const blocked = cli('2026-12-24T00:30:00Z');
assert.equal(blocked.status, 1);
assert.match(blocked.stderr, /00:30 London/);
assert.match(blocked.stderr, /LIVE_FIX=1 git push/, 'the message must name the one documented exception');
assert.equal(cli('2026-12-24T02:00:00Z').status, 0);
assert.equal(cli('2026-12-24T02:00:00Z').stderr, '');

// the wiring: the hook must still call the script, honour LIVE_FIX, and fail the push on a non-zero exit
const hook = readFileSync(path.join(HERE, '..', '.githooks', 'pre-push'), 'utf8');
assert.match(hook, /node scripts\/push_window\.mjs \|\| exit 1/, 'pre-push must run the window guard and stop the push');
assert.match(hook, /\[ -z "\$LIVE_FIX" \]/, 'LIVE_FIX must be the override');
assert.match(hook, /\$\{PUSH_BRANCH:-main\}/, 'the window is scoped to pushes that target main, and defaults to main when unset');
assert.ok(hook.indexOf('push_window.mjs') < hook.indexOf('[ -n "$SKIP_GUARD" ]'),
  'the window guard must run before SKIP_GUARD, so skipping the tests does not also skip the window');


// .claude/settings.json must hand the hook the real target, or every session-branch push is caught by the window
const settings = JSON.parse(readFileSync(path.join(HERE, '..', '.claude', 'settings.json'), 'utf8'));
const pre = settings.hooks.PreToolUse.flatMap(m => m.hooks).map(h => h.command).join('\n');
assert.match(pre, /export PUSH_BRANCH/, 'the PreToolUse push hook must export PUSH_BRANCH');
assert.match(pre, /echo "x 0 refs\/heads\/main 0" \| sh \.githooks\/pre-push/, 'it must still force main so the guard tests run on a session branch');

console.log('push window check: ok (00:00-01:15 London, BST included; pre-push wiring intact)');
