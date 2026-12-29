// Browser history for the terminal's tabs (site review 2026-12-29): which finished gesture adds a history entry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { commitAction, pageNow, navKey, mountTabHistory } from './tabHistory.js';

test('a page the user opened adds one entry; the same page, or no address change, adds none', () => {
  assert.equal(commitAction({ beforeUrl: '/d#overview/today', afterUrl: '/d#tab/assets', beforePage: 'overview', afterPage: 'assets' }), 'push');
  assert.equal(commitAction({ beforeUrl: '/d#macro/economy', afterUrl: '/d#macro/policy', beforePage: 'macro@economy', afterPage: 'macro@policy' }), 'push');
  assert.equal(commitAction({ beforeUrl: '/d#overview/today', afterUrl: '/d#overview/currencies', beforePage: 'overview', afterPage: 'overview' }), 'none');
  assert.equal(commitAction({ beforeUrl: '/d#tab/assets', afterUrl: '/d#tab/assets', beforePage: 'assets', afterPage: 'world' }), 'none');
});

test('a market the page pushed itself, and Back / Forward inside the gesture, are left alone', () => {
  const g = { beforeUrl: '/d#tab/assets', afterUrl: '/d#pair=EURUSD', beforePage: 'assets', afterPage: 'pair' };
  assert.equal(commitAction({ ...g, pushed: true }), 'none');
  assert.equal(commitAction({ ...g, traversed: true }), 'none');
  assert.equal(commitAction(g), 'push');
});

test('Alt / Ctrl / Meta key presses never count as opening a page (Alt+Left is Back)', () => {
  assert.equal(navKey({ key: 'ArrowLeft', altKey: true }), false);
  assert.equal(navKey({ key: '2' }), true);
  assert.equal(navKey({ key: 'k', ctrlKey: true }), false);
});

// a tiny fake page: one user click that moves the tab and rewrites the address, as the tab handler does
function fakePage() {
  const entries = [{ url: '/d#overview/today', state: null }]; let at = 0, tab = 'overview';
  const listeners = {}, timers = [];
  const loc = { pathname: '/d', search: '', get hash() { const u = entries[at].url; return u.includes('#') ? u.slice(u.indexOf('#')) : ''; } };
  const history = { get length() { return entries.length; }, get state() { return entries[at].state; },
    pushState(s, _t, u) { entries.splice(at + 1); entries.push({ url: u.startsWith('#') ? '/d' + u : u, state: s }); at++; },
    replaceState(s, _t, u) { entries[at] = { url: u.startsWith('#') ? '/d' + u : u, state: s }; } };
  const win = { history, location: loc, addEventListener() {}, setTimeout: f => { timers.push(f); } };
  const doc = { addEventListener: (t, f) => { listeners[t] = f; }, querySelector: sel => (sel.startsWith('#tabs') ? { getAttribute: () => tab } : null), getElementById: () => null };
  return { win, doc, entries, listeners, run: () => { while (timers.length) timers.shift()(); }, setTab: t => { tab = t; }, at: () => at };
}

test('wired: a user click that changes the page leaves the old address on the old entry and adds the new one', () => {
  const p = fakePage(); assert.equal(mountTabHistory(p.win, p.doc), true);
  p.listeners.click({ isTrusted: true, type: 'click', target: { closest: () => null } });
  p.setTab('assets'); p.win.history.replaceState(null, '', '#tab/assets');           // what the tab handler does
  p.run();
  assert.deepEqual(p.entries.map(e => e.url), ['/d#overview/today', '/d#tab/assets']);
  assert.equal(p.at(), 1);
});

test('wired: a click the terminal walks (the Morning walk bar) and a script click add nothing', () => {
  const p = fakePage(); mountTabHistory(p.win, p.doc);
  p.listeners.click({ isTrusted: true, type: 'click', target: { closest: s => (s.includes('#mwBar') ? {} : null) } });
  p.setTab('assets'); p.win.history.replaceState(null, '', '#tab/assets'); p.run();
  assert.deepEqual(p.entries.map(e => e.url), ['/d#tab/assets']);
  p.listeners.click({ isTrusted: false, type: 'click', target: { closest: () => null } });
  p.setTab('macro'); p.win.history.replaceState(null, '', '#macro/policy'); p.run();
  assert.deepEqual(p.entries.map(e => e.url), ['/d#macro/policy']);
});

test('wired: a market that added its own entry is not doubled', () => {
  const p = fakePage(); mountTabHistory(p.win, p.doc);
  p.listeners.click({ isTrusted: true, type: 'click', target: { closest: () => null } });
  p.setTab('pair'); p.win.history.pushState(null, '', '#pair=EURUSD'); p.run();
  assert.deepEqual(p.entries.map(e => e.url), ['/d#overview/today', '/d#pair=EURUSD']);
});

test('pageNow reads the open tab', () => {
  const doc = { querySelector: s => (s.startsWith('#tabs') ? { getAttribute: () => 'assets' } : null), getElementById: () => null };
  assert.equal(pageNow(doc), 'assets');
});
