// site-settings.html: the settings that used to sit in pop-ups on the old front page, moved 2026-12-23. Everything is read from the server on
// open and written back to the server; nothing is kept in this browser. Level settings reuse js/caps.js, the feed switches js/terminal/telegramSwitchView.js.
import { openCfgModal, saveCaps, resetCaps, vbRebuildNow } from './caps.js';
import { mount as mountFeeds } from './terminal/telegramSwitchView.js';
import { loadOIAutoTarget, setOIAutoTarget } from './oiAutoTarget.js';
import { toForm, fromForm, switchesOff, FLAGS } from './siteSettingsCore.js';

const $ = id => document.getElementById(id);
const say = (id, text, kind = '') => { const e = $(id); if (e) { e.textContent = text; e.className = `ss-msg ${kind}`; } };
async function call(url, method = 'GET', body) {
  const r = await fetch(url, { method, cache: 'no-store', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(j?.error || `the server answered ${r.status}`);
  return j;
}

// ── Telegram: credentials and test ──
async function loadBot() {
  try { const j = await call('/api/telegram/config'); say('botState', j.configured ? `Set up. Messages go to chat ${j.chatId}.` : 'Not set up yet: enter a token and a chat ID.', j.configured ? 'ok' : 'err'); }
  catch (e) { say('botState', `Could not check: ${e.message}`, 'err'); }
}
async function saveBot() {
  const token = $('botToken').value.trim(), chatId = $('botChat').value.trim();
  if (!token || !chatId) return say('botMsg', 'Both the bot token and the chat ID are needed.', 'err');
  try { const j = await call('/api/telegram/config', 'PUT', { token, chatId }); if (!j.ok) throw new Error(j.error || 'not saved'); $('botToken').value = ''; say('botMsg', 'Saved.', 'ok'); loadBot(); }
  catch (e) { say('botMsg', `Not saved: ${e.message}`, 'err'); }
}
async function testBot() {
  say('botMsg', 'Sending…');
  try { const j = await call('/api/telegram/test-server', 'POST'); if (!j.ok) throw new Error(j.error || 'not sent'); say('botMsg', 'Test sent. Check Telegram.', 'ok'); }
  catch (e) { say('botMsg', `Not sent: ${e.message}`, 'err'); }
}

// ── Level alert filters (KV ai_alert_cfg) ──
const readStored = async () => { const j = await call('/api/kv/get?key=ai_alert_cfg'); if (j.miss && j.reason) throw new Error(j.reason); return j.data ?? null; };
async function loadFilters() {
  $('filterSave').disabled = true;
  try {
    const f = toForm(await readStored() ?? {});
    for (const k of Object.keys(FLAGS)) $(`f_${k}`).checked = f[k];
    for (const k of ['minGrade', 'vuManChu', 'cooldownMin', 'flipCandles']) $(`f_${k}`).value = f[k];
    $('f_proxFx').value = f.prox.default; $('f_proxGold').value = f.prox['XAU/USD']; $('f_proxNas').value = f.prox.NAS100_USD;
    $('f_pairs').value = f.pairs.join(', ');
    document.querySelectorAll('[data-day]').forEach(c => { c.checked = f.activeDays.includes(+c.dataset.day); });
    $('filterNotes').textContent = f.notes.join(' ');
    $('filterSave').disabled = false; say('filterMsg', '');
  } catch (e) { say('filterMsg', `Could not read the stored settings (${e.message}), so saving is off. Reload the page to try again.`, 'err'); }
}
async function saveFilters() {
  $('filterSave').disabled = true; say('filterMsg', 'Saving…');
  try {
    const f = { prox: { default: $('f_proxFx').value, 'XAU/USD': $('f_proxGold').value, NAS100_USD: $('f_proxNas').value }, pairs: $('f_pairs').value.split(','),
      activeDays: [...document.querySelectorAll('[data-day]:checked')].map(c => +c.dataset.day) };
    for (const k of Object.keys(FLAGS)) f[k] = $(`f_${k}`).checked;
    for (const k of ['minGrade', 'vuManChu', 'cooldownMin', 'flipCandles']) f[k] = $(`f_${k}`).value;
    // Read again just before writing: a feed switch may have been clicked above since the page opened.
    const [stored, feeds] = await Promise.all([readStored(), call('/api/telegram/senders')]);
    const { cfg, error } = fromForm(stored, f, switchesOff(stored?.tgMaster, feeds.senders));
    if (error) throw new Error(error);
    const j = await call('/api/kv/set', 'POST', { key: 'ai_alert_cfg', data: cfg, timestamp: Date.now() });
    if (j.ok === false) throw new Error(j.error || 'the server refused it');
    $('filterNotes').textContent = ''; say('filterMsg', 'Saved. The server picks it up within a minute.', 'ok');
  } catch (e) { say('filterMsg', `Not saved: ${e.message}`, 'err'); }
  $('filterSave').disabled = false;
}
async function reloadLevels() {
  say('filterMsg', 'Asking the server to reload its levels…');
  try { const j = await call('/api/levels/reload', 'POST'); say('filterMsg', j.message ?? j.error ?? (j.ok ? 'Reload started.' : 'Not started.'), j.ok ? 'ok' : 'err'); }
  catch (e) { say('filterMsg', `Not started: ${e.message}`, 'err'); }
}

// ── Rebuild the open interest levels from the stored chains (was two buttons on the first OI dashboard) ──
async function oiRerun(live) {
  const btns = [$('oiRean'), $('oiRebasis')]; btns.forEach(b => { b.disabled = true; }); say('oiMsg', 'Working… this can take a minute.');
  try { const j = await call('/api/oi/reanalyse' + (live ? '?live=1' : ''), 'POST'); if (!j.ok) throw new Error(j.error || 'failed'); say('oiMsg', `${j.count} markets ${live ? 're-priced' : 're-analysed'}.`, 'ok'); }
  catch (e) { say('oiMsg', `Not done: ${e.message}`, 'err'); }
  btns.forEach(b => { b.disabled = false; });
}

// ── COT report addresses ──
const COT = { fx: 'cotFx', gold: 'cotGold', equity: 'cotEquity' };
async function loadCot() {
  $('cotSave').disabled = true;
  try { const { urls = {} } = await call('/api/cot/urls'); for (const [k, id] of Object.entries(COT)) $(id).value = urls[k] ?? ''; $('cotSave').disabled = false; }
  catch (e) { say('cotMsg', `Could not read the stored addresses (${e.message}), so saving is off.`, 'err'); }
}
async function saveCot() {
  const urls = {}; for (const [k, id] of Object.entries(COT)) urls[k] = $(id).value.trim() || null;
  if (!urls.fx && !urls.gold && !urls.equity) return say('cotMsg', 'Enter at least one address.', 'err');
  try { const j = await call('/api/cot/urls', 'PUT', urls); if (!j.ok) throw new Error(j.error || 'refused'); say('cotMsg', 'Saved.', 'ok'); }
  catch (e) { say('cotMsg', `Not saved: ${e.message}`, 'err'); }
}

// The level form is long: every block after the first folds shut, one per market.
document.querySelectorAll('#cfgModal .cfg-section').forEach((sec, i) => {
  if (!i) return;
  const d = document.createElement('details'), title = sec.querySelector('.cfg-section-title'), sum = document.createElement('summary');
  d.className = 'ss-fold'; sum.append(title); d.append(sum); sec.before(d); d.append(sec);
});

$('botSave').onclick = saveBot; $('botTest').onclick = testBot;
$('filterSave').onclick = saveFilters; $('levelsReload').onclick = reloadLevels;
$('cotSave').onclick = saveCot;
$('oiRean').onclick = () => oiRerun(false); $('oiRebasis').onclick = () => oiRerun(true);
$('oiAutoTargetLive').onchange = e => setOIAutoTarget(e.target.checked, 'set from Site settings');
Object.assign(window, { saveCaps, resetCaps, vbRebuildNow });   // the moved level form keeps its onclick handlers
mountFeeds({ open: html => { $('feeds').innerHTML = html; } }).show();
loadBot(); loadFilters(); loadCot(); loadOIAutoTarget(); openCfgModal();
