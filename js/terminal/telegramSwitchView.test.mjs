// Tests for js/terminal/telegramSwitchView.js.   node js/terminal/telegramSwitchView.test.mjs
import assert from 'node:assert/strict';
import { splitLabel, switchOn, rowHtml, modalHtml } from './telegramSwitchView.js';
import { buildCommands } from './commandCore.js';

let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const D = { ok: true, master: { on: true }, senders: [
  { key: 'liveLayer', label: 'Desk Terminal live layer: a p75/p90 line reached', on: true, switch: true },
  { key: 'deskWatch', label: 'Desk watch: an early-warning state <started>', on: false, switch: false },
  { key: 'levelProximity', label: 'Level proximity (main monitor)', on: true },
] };

t('label split into a name and what it sends; no colon = name only', () => {
  assert.deepEqual(splitLabel('Desk watch: a state'), { name: 'Desk watch', what: 'a state' });
  assert.deepEqual(splitLabel('Level proximity (main monitor)'), { name: 'Level proximity (main monitor)', what: '' });
});

t('the shown switch is the sender\'s own, not the master: master off still shows each feed\'s setting', () => {
  assert.equal(switchOn({ on: false, switch: true }), true);
  assert.equal(switchOn({ on: false, switch: false }), false);
  assert.equal(switchOn({ on: true }), true);
  assert.match(rowHtml(D.senders[0], false), /checked[\s\S]*muted by master/);
});

t('the modal: one checkbox per feed, off ones marked, count, master switch, text escaped', () => {
  const m = modalHtml(D);
  assert.equal((m.match(/class="tgs-cb"/g) ?? []).length, 3);
  assert.match(m, /data-key="deskWatch"(?! checked)[\s\S]*?chip">off/);
  assert.match(m, /2 of 3 feeds on/);
  assert.match(m, /id="tgs-master" checked/);
  assert.ok(m.includes('&lt;started&gt;') && !m.includes('<started>'));
  assert.match(modalHtml({ ...D, master: { on: false } }), /all muted/);
  assert.match(modalHtml({ ok: false, error: 'owner only' }), /owner only[\s\S]*Nothing was changed/);
});

t('the TELEGRAM command opens the panel', () => {
  const cmds = buildCommands();
  const c = cmds.find(x => x.id === 'telegram');
  assert.ok(c && c.aliases.includes('TG') && c.action?.kind === 'telegram');
});

console.log(`telegramSwitchView: ${n} passed`);
