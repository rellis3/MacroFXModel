// Tests for js/planBuilder.js.   node --test js/planBuilder.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, buildBookPlans } from './planBuilder.js';
import { checkPlan } from './planCheck.js';
import { cardPlan } from './tradeWatch.js';

// USDJPY's lines on 2026-11-27 (the Head wrote zone 158.95-159.62, invalidation 158.35: the zone's top was the first target)
const JPY = { open: 159.29, up: { p50: 159.62, p75: 159.88, p90: 160.2 }, down: { p50: 158.95, p75: 158.67, p90: 158.35 } };
const card = (rating, levels = JPY, size = 0.3) => ({ rating, size, levels });

test('long above the pullback: wait for down p50-p75, invalidation down p90, target up p50; passes the plan check', () => {
  const p = buildPlan(card('LONG'), 159.3);
  assert.deepEqual([p.state, p.zone, p.invalid, p.target], ['waiting', [158.67, 158.95], 158.35, 159.62]);
  const c = buildBookPlans({ USDJPY: card('LONG') }, { USDJPY: 159.3 }).USDJPY;
  assert.equal(checkPlan(c).ok, true, JSON.stringify(checkPlan(c).issues));
  assert.deepEqual(cardPlan(c).zone, [158.67, 158.95]); assert.equal(cardPlan(c).invalid, 158.35);
  assert.equal(c.plan.builtBy, 'code');
});
test('long already in the pullback: the zone runs from the price; past p75: what is left to p90, invalidation a quarter u beyond', () => {
  assert.deepEqual(buildPlan(card('LONG'), 158.8).zone, [158.67, 158.8]);
  const p = buildPlan(card('LONG'), 158.5);
  assert.equal(p.state, 'in-zone'); assert.deepEqual(p.zone, [158.35, 158.5]); assert.ok(p.invalid < 158.35);
  assert.equal(checkPlan({ ...card('LONG'), plan: { zone: `${p.zone[0]}-${p.zone[1]}`, invalidation: String(p.invalid) } }).ok, true);
});
test('no entry: price through p90, or the first target already traded; the card keeps its call, Trade Watch skips it', () => {
  const through = buildPlan(card('LONG'), 158.2); assert.equal(through.state, 'no-entry'); assert.match(through.why, /through today's down p90/);
  const done = buildPlan(card('LONG'), 159.7); assert.equal(done.state, 'no-entry'); assert.match(done.why, /already traded/);
  const c = buildBookPlans({ USDJPY: card('LONG') }, { USDJPY: 158.2 }).USDJPY;
  assert.equal(c.rating, 'LONG'); assert.equal(c.plan.state, 'no-entry'); assert.equal(cardPlan(c), null); assert.equal(checkPlan(c), null);
});
test('short is the mirror (illustrative gold lines)', () => {
  const G = { open: 3640.7, up: { p50: 3661.5, p75: 3676.3, p90: 3692.8 }, down: { p50: 3613.2, p75: 3598.4, p90: 3582.0 } };
  const p = buildPlan(card('SHORT', G, 0.3), 3650.1);
  assert.deepEqual([p.state, p.zone, p.invalid, p.target], ['waiting', [3661.5, 3676.3], 3692.8, 3613.2]);
  assert.equal(checkPlan(buildBookPlans({ GOLD: card('SHORT', G) }, { GOLD: 3650.1 }).GOLD).ok, true);
  assert.equal(buildPlan(card('SHORT', G), 3700).state, 'no-entry');
});
test('flat or unsized: no plan; no lines: no entry, said plainly; no price: the open stands in and says so', () => {
  assert.equal(buildPlan(card('FLAT')), null); assert.equal(buildPlan(card('LONG', JPY, 0)), null);
  assert.match(buildPlan(card('LONG', null)).why, /no forecast lines/);
  assert.match(buildPlan(card('LONG'), null).basis, /the open/);
});
test('the model\'s own plan is kept for audit, its timing carried over', () => {
  const c = { USDJPY: { ...card('LONG'), plan: { zone: '158.95-159.62 only after a hold of the flip', invalidation: '158.35', timing: 'Asia/London handover' }, invalidation: 'Break of 158.35' } };
  buildBookPlans(c, { USDJPY: 159.3 });
  assert.equal(c.USDJPY.modelPlan.plan.zone, '158.95-159.62 only after a hold of the flip'); assert.equal(c.USDJPY.plan.timing, 'Asia/London handover');
  assert.equal(c.USDJPY.plan.zone, '158.67-158.95');
});

test('timing loses price levels, keeps clock times and percentages (30 Nov)', async () => {
  const { stripLevels } = await import('./planBuilder.js');
  assert.equal(stripLevels('London, only on a re-take of 1.0935-1.0941; day budget 71% used'), "London, only on a re-take of the plan's zone; day budget 71% used");
  assert.equal(stripLevels('London, only on a pullback to 159.5-159.6 or a hold above the wall'), "London, only on a pullback to the plan's zone or a hold above the wall");
  assert.equal(stripLevels('London only, small into 13:30'), 'London only, small into 13:30');
  assert.equal(stripLevels(null), null);
});
