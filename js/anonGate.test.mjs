import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { anonDecision, isLoopback, tokenOk, makeAnonLog, ANON_PRIVATE } from './anonGate.js';

test('a caller with no login cannot read the owner\'s trades, spend or ops ledgers', () => {
  for (const p of ['/api/trade-history', '/api/trade-history?bot=x', '/api/ai-spend', '/api/ai-spend/anthropic', '/api/ai-config', '/api/egress-audit', '/api/monitor/status', '/api/anon-calls'])
    assert.equal(anonDecision('GET', p, {}), 'deny', p);
});

test('the hedge records are closed to a caller with no login, for reading and for writing', () => {
  for (const [m, p] of [['GET', '/api/hedge-audit'], ['POST', '/api/hedge-audit/entries'], ['PATCH', '/api/hedge-audit/entries/123'], ['HEAD', '/api/hedge-audit/']]) {
    assert.equal(anonDecision(m, p, {}), 'deny', `${m} ${p}`);
    for (const who of [{ owner: true }, { token: true }, { loopback: true }]) assert.equal(anonDecision(m, p, who), 'allow');
  }
  assert.equal(anonDecision('GET', '/api/hedge-alerts', {}), 'record', 'the correlation table is not a record of trades');
});

test('capital letters do not get round the list (Express ignores case)', () => {
  assert.equal(anonDecision('GET', '/api/Hedge-Audit', {}), 'deny'); assert.equal(anonDecision('GET', '/API/trade-history', {}), 'deny');
});

test('the hedge records are not in the open storage route either', () => {
  assert.doesNotMatch(readFileSync(new URL('../_worker.js', import.meta.url), 'utf8'), /hedge_audit_log/);
});

test('the owner, a token, a desk viewer and the server itself are let through', () => {
  for (const who of [{ owner: true }, { token: true }, { loopback: true }, { viewer: true }])
    assert.equal(anonDecision('GET', '/api/trade-history', who), 'allow');
});

test('what the bots and laptop jobs call is never blocked, only recorded', () => {
  assert.equal(anonDecision('GET', '/api/kv/get?key=x', {}), 'record');
  assert.equal(anonDecision('POST', '/api/kv/set', {}), 'record');
  assert.equal(anonDecision('POST', '/api/trade-history/backfill', {}), 'record');   // a write: recorded until its caller has a key
  assert.equal(anonDecision('GET', '/api/bot-config', {}), 'record');
  assert.equal(anonDecision('GET', '/api/desk-run', {}), 'record');
  assert.equal(anonDecision('POST', '/api/roe/push', {}), 'record');
});

test('market data and the healthcheck stay open', () => {
  for (const p of ['/api/config', '/api/vol-forecast', '/api/quote?i=EUR_USD', '/api/core/oi', '/api/cot-extremes', '/api/state'])
    assert.equal(anonDecision('GET', p, {}), 'allow', p);
  assert.equal(anonDecision('GET', '/desk-terminal.html', {}), 'allow');
});

test('a private prefix does not swallow a longer different route name', () => {
  assert.equal(anonDecision('GET', '/api/ledgerish', {}), 'allow');
  assert.equal(anonDecision('GET', '/api/monitors', {}), 'allow');
  assert.ok(ANON_PRIVATE.every(p => p.startsWith('/api/')));
});

test('loopback needs a local socket and no proxy header', () => {
  assert.equal(isLoopback('127.0.0.1', undefined), true);
  assert.equal(isLoopback('::ffff:127.0.0.1', ''), true);
  assert.equal(isLoopback('127.0.0.1', '203.0.113.5'), false);
  assert.equal(isLoopback('10.0.0.4', undefined), false);
});

test('a token must be configured, long enough and exact', () => {
  const t = 'a'.repeat(30);
  assert.equal(tokenOk(t, t), true);
  assert.equal(tokenOk('Bearer ' + t, t), true);
  assert.equal(tokenOk(t, ''), false);
  assert.equal(tokenOk('short', 'short'), false);
  assert.equal(tokenOk('b'.repeat(30), t), false);
});

test('the record counts callers and is capped', () => {
  const log = makeAnonLog(2);
  log.note('POST', '/api/kv/set?x=1', 'python-requests/2.31', 1000);
  log.note('POST', '/api/kv/set', 'python-requests/2.31', 2000);
  log.note('GET', '/api/bot-config', '', 3000);
  log.note('GET', '/api/other', 'curl/8', 4000);   // over the cap: dropped
  const l = log.list();
  assert.equal(l.length, 2);
  assert.equal(l[0].key, 'POST /api/kv/set · python');
  assert.equal(l[0].n, 2);
  const again = makeAnonLog(); again.load(log.dump());
  assert.equal(again.size, 2);
});
