// js/terminal/cbPathCard.test.mjs: the meeting-by-meeting block on the central-bank futures card (desk-terminal.html cbPathHtml): wired in, labelled, no trade wording.
// node --test js/terminal/cbPathCard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
test('cbPathHtml exists, is called from the futures card, and carries the evidence chip', () => {
  assert.ok(/function cbPathHtml\(x, K\)/.test(html));
  assert.ok(/\$\{x\?\.ok \? cbPathHtml\(x, K\) : ''\}<\/div>`;\s*\}/.test(html), 'called at the end of the futures card');
  assert.ok(html.includes('RATE PATH: PRICED, NOT FORECAST'));
});
test('it states the method limits and the calendar stale guard, and says nothing about trades', () => {
  const i = html.indexOf('function cbPathHtml'), j = html.indexOf('function cbExpectCard');
  const body = html.slice(i, j);
  assert.ok(/not a forecast/i.test(body) && /reading/.test(body) && /calendar needs refreshing/.test(body));
  assert.ok(!/\b(buy|sell|entry|target|stop loss|position size)\b/i.test(body));
});
test('CORE BRAIN (2026-12-03): the futures card, its meeting rows, the statements board column and the Fed path board read the core pricing store', () => {
  assert.ok(html.includes("const coreCbp = () => globalThis.cbSummary?.coreBanksOf?.(E?.['cb-pricing'], Date.now()) ?? null;"));
  const i = html.indexOf('function cbExpectCard'), j = html.indexOf('// ── POSITIONING');
  const card = html.slice(i, j);
  assert.ok(card.includes('const x = D.cbx, K = coreCbp()'), 'the card reads the core');
  assert.ok(!/b\.m3\?\.weekBp|h\.local|h\.month/.test(card), 'no contract-rung number is drawn');
  const p = html.slice(html.indexOf('function cbPathHtml'), i);
  assert.ok(p.includes('k.meetings.filter'), 'meeting rows from the core');
  assert.ok(html.includes("globalThis.cbBoardHtml?.(E['cb-board'], { cbx: coreCbp() })"), 'statements board ~6 month column from the core');
  assert.ok(html.includes("globalThis.fedYieldsHtml?.(fp, E['rates-board'], E['term-premium'], coreCbp())"), 'Fed path board from the core');
});
