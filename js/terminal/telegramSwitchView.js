// The "Telegram feeds" panel on the Desk Terminal (owner request 2026-11-30): one on/off per message type the macrodash bot sends
// (live layer, desk watch, surprises, trade watcher ...) plus the master switch for all of them. Opened from the News tab button and
// the TELEGRAM command. The server keeps the switches (GET/POST /api/telegram/senders, /api/telegram/master; ai_alert_cfg.tgMaster and
// tg_master_all in KV), also shown on site-settings.html, which mounts this same panel. A switch can only silence a sender, never start one.
// Pure render helpers + a small mount, tested in telegramSwitchView.test.mjs.
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "Desk watch: an early-warning state ..." → { name: 'Desk watch', what: 'an early-warning state ...' }; no colon → name only. */
export function splitLabel(label) {
  const s = String(label ?? '');
  const i = s.indexOf(': ');
  return i > 0 && i < 60 ? { name: s.slice(0, i), what: s.slice(i + 2) } : { name: s, what: '' };
}

/** The switch shown for a sender: its own stored switch (true unless explicitly off), whatever the master says. */
export const switchOn = s => (typeof s?.switch === 'boolean' ? s.switch : s?.on !== false);

export function rowHtml(s, masterOn) {
  const { name, what } = splitLabel(s.label);
  const on = switchOn(s);
  return `<label class="tgs-row" style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--line2);cursor:pointer">
<input type="checkbox" class="tgs-cb" data-key="${esc(s.key)}"${on ? ' checked' : ''} style="width:18px;height:18px;margin-top:2px;flex:none">
<span style="flex:1;min-width:0"><b>${esc(name)}</b>${!on ? ' <span class="chip">off</span>' : masterOn === false ? ' <span class="chip dn">muted by master</span>' : ''}${what ? `<br><span class="muted" style="font-size:12px">${esc(what)}</span>` : ''}</span></label>`;
}

export function modalHtml(d) {
  if (!d?.ok || !Array.isArray(d.senders)) return `<div class="ch"><span class="lbl">Telegram feeds</span><button class="x" aria-label="Close">✕</button></div><p class="muted">${esc(d?.error ?? 'The switch list did not load.')} Nothing was changed.</p>`;
  const masterOn = d.master?.on !== false;
  const off = d.senders.filter(s => !switchOn(s)).length;
  return `<div class="ch"><span class="lbl">Telegram feeds</span><button class="x" aria-label="Close">✕</button></div>
<p class="muted">Turn each kind of message from the bot on or off. Changes apply at once and are kept on the server. A switch only silences a feed; a feed with its own setting elsewhere still needs that on too.</p>
<label style="display:flex;gap:10px;align-items:center;padding:10px;margin:8px 0;border:1px solid var(--line2);border-radius:8px;cursor:pointer">
<input type="checkbox" id="tgs-master"${masterOn ? ' checked' : ''} style="width:20px;height:20px">
<span><b>All Telegram messages</b> <span class="chip ${masterOn ? 'up' : 'dn'}">${masterOn ? 'on' : 'all muted'}</span><br><span class="muted" style="font-size:12px">The master switch. Off silences every feed below at once and keeps each one's own setting for when it comes back on.</span></span></label>
<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:4px 0"><span class="muted" id="tgs-count">${d.senders.length - off} of ${d.senders.length} feeds on</span>
<input id="tgs-find" type="search" placeholder="Find a feed" autocomplete="off" style="flex:1;min-width:140px;background:var(--bg3);color:var(--tx);border:1px solid var(--line2);border-radius:8px;padding:6px 9px;font:13px var(--sans)"></div>
<p id="tgs-msg" class="muted" role="status" style="min-height:1em;margin:4px 0"></p>
<div id="tgs-list">${d.senders.map(s => rowHtml(s, masterOn)).join('')}</div>
<p class="muted" style="font-size:12px;margin-top:10px">Not covered here: the Cloudflare cron worker's own messages and the H.E.L.I.X. recorder on the laptop, which send directly.</p>`;
}

export function mount({ doc = document, fetchFn = (...a) => fetch(...a), open }) {
  const g = id => doc.getElementById(id);
  const call = async (url, method = 'GET', body) => {
    try {
      const r = await fetchFn(url, { method, cache: 'no-store', credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
      if (r.status === 401) return { ok: false, error: 'Log in to the dashboard first.' };
      if (r.status === 403) return { ok: false, error: 'Only the owner can change these.' };
      return (await r.json().catch(() => null)) ?? { ok: false, error: 'unreadable answer' };
    } catch (e) { return { ok: false, error: e.message }; }
  };
  async function show() {
    const d = await call('/api/telegram/senders');
    open(modalHtml(d));
    if (!d?.ok) return;
    const say = (t, bad) => { const m = g('tgs-msg'); if (m) { m.textContent = t; m.style.color = bad ? 'var(--dn)' : ''; } };
    const count = () => { const all = [...doc.querySelectorAll('.tgs-cb')]; const c = g('tgs-count'); if (c) c.textContent = `${all.filter(x => x.checked).length} of ${all.length} feeds on`; };
    let masterOn = d.master?.on !== false;
    // Each click updates only its own row (never a reload of the list), and the saves go to the server one at a time in click order.
    let queue = Promise.resolve();
    const paintRow = (cb, s) => { const chip = cb.closest('.tgs-row')?.querySelector('b'); if (!chip) return; chip.parentElement.querySelectorAll('.chip').forEach(x => x.remove()); const tag = !switchOn(s) ? ' <span class="chip">off</span>' : masterOn === false ? ' <span class="chip dn">muted by master</span>' : ''; if (tag) chip.insertAdjacentHTML('afterend', tag); };
    doc.querySelectorAll('.tgs-cb').forEach(cb => {
      const s = d.senders.find(x => x.key === cb.dataset.key) ?? { key: cb.dataset.key, label: cb.dataset.key };
      cb.onchange = () => {
        const on = cb.checked; s.switch = on; paintRow(cb, s); count(); say('Saving…');
        queue = queue.then(async () => {
          const r = await call('/api/telegram/senders', 'POST', { key: s.key, on });
          if (!r.ok) { s.switch = !on; cb.checked = !on; paintRow(cb, s); count(); return say(`Not changed: ${splitLabel(s.label).name}: ${r.error ?? 'unknown problem'}`, true); }
          say(`${splitLabel(s.label).name} turned ${on ? 'on' : 'off'}. Saved.`);
        });
      };
    });
    const m = g('tgs-master'); if (m) m.onchange = () => {
      const on = m.checked;
      if (!on && !confirm('Mute ALL Telegram messages from the bot?')) { m.checked = true; return; }
      queue = queue.then(async () => {
        const r = await call('/api/telegram/master', 'POST', { on });
        if (!r.ok) { m.checked = !on; return say(`Not changed: ${r.error ?? 'unknown problem'}`, true); }
        masterOn = on;
        const chip = m.parentElement.querySelector('.chip'); if (chip) { chip.className = `chip ${on ? 'up' : 'dn'}`; chip.textContent = on ? 'on' : 'all muted'; }
        doc.querySelectorAll('.tgs-cb').forEach(cb => paintRow(cb, d.senders.find(x => x.key === cb.dataset.key) ?? {}));
        say(on ? 'All Telegram messages back on (each feed keeps its own switch).' : 'All Telegram messages muted.');
      });
    };
    const f = g('tgs-find'); if (f) f.oninput = () => { const q = f.value.trim().toLowerCase(); doc.querySelectorAll('.tgs-row').forEach(r => { r.style.display = !q || r.textContent.toLowerCase().includes(q) ? '' : 'none'; }); };
    count();
  }
  return { show };
}
