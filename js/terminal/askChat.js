// js/terminal/askChat.js: "Ask the desk" as a conversation (owner 2026-12-21). A panel docked on the right of the desk terminal, not a pop-up over it:
// the thread stays on screen (your questions, Helix's answers), the box to type in is always at the bottom, follow-ups are one click under the latest
// answer, and voice is part of the same thread (hold the mic, or hold Space anywhere: the panel opens, shows "Listening", and your words land as a turn).
// The thread is kept in this browser for as long as the server remembers it (askChatCore.js); closing the panel loses nothing, and an answer that
// arrives while it is shut is waiting when you reopen it. Same route as before (POST /api/desk-ask), same voice (askVoice.js). Description only.
import { loadThread, saveThread, addQuestion, settle, setVote, followUps, answerHtml, waitText, turnTime, STARTERS } from './askChatCore.js';
import { makeTalker, mountTalkAnywhere, speak, stopVoice, voiceOn, setVoiceOn } from './askVoice.js';
import { ownerLink } from './links.js';

const WIDE_KEY = 'deskAskWide';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WHO = [['', 'Helix (whole desk)'], ['rates', 'Rates: central banks, yields'], ['flow', 'Flow: positioning, COT, options'], ['vol', 'Vol: ranges and levels'], ['calendar', 'Calendar: data and news'], ['markets', 'Markets: cross-asset and risk']];
const ABOUT = 'Helix starts from today\'s book and the analysts\' reports, then looks up what the question needs: core datasets, live prices, the news wire, an analyst\'s full report, the platform\'s other engines, the Evidence Book, the research register, what the desk has learned, the live book (read only), and the web when that switch is on in Bot Config > Agents. It lists what it looked at, cites its sources and says when the data does not answer. It remembers this conversation for three days, so "and gold?" or "why?" works. Description, never advice.';

export function mountAskChat({ win = globalThis, doc = globalThis.document } = {}) {
  const $ = id => doc.getElementById(id), store = (() => { try { return win.localStorage; } catch { return null; } })();
  const askBtn = $('askbtn'), micBtn = $('micbtn'), tip = $('mictip');
  if (!askBtn || $('askchat')) return null;
  let turns = loadThread(store, Date.now()), busy = false, hear = '', note = '', noteT = 0, tick = 0, t0 = 0;

  const el = doc.createElement('aside');
  el.id = 'askchat'; el.className = 'ac'; el.hidden = true; el.setAttribute('data-surface', 'widget.ask'); el.setAttribute('aria-label', 'Ask Helix');
  el.setAttribute('data-sr-off', '');   // stableRender.js holds a redrawn element's height for 1.5 s: right for the page, wrong for a thread that must shrink when the follow-ups appear
  el.innerHTML = `<header class="ac-hd"><span class="ac-orb" aria-hidden="true"></span><div class="ac-ttl"><b>Helix</b><span class="ac-st" id="acst" role="status" aria-live="polite"></span></div>
<button class="ac-ib" type="button" data-ac="new" title="Start a new conversation: Helix forgets this one">New chat</button>
<button class="ac-ib" type="button" data-ac="about" title="What Helix can look up" aria-expanded="false">?</button>
<button class="ac-ib" type="button" data-ac="wide" title="Wider or narrower">⇔</button>
<button class="ac-ib" type="button" data-ac="close" aria-label="Close" title="Close (Esc). The conversation is kept.">✕</button></header>
<p class="ac-about" id="acabout" hidden>${esc(ABOUT)}</p>
<div class="ac-thread" id="acthread"></div>
<footer class="ac-ft"><div class="ac-chips" id="acchips"></div>
<div class="ac-comp"><button class="ac-mic" id="acmic" type="button" aria-pressed="false" title="Hold to talk: speak, let go to send. Transcribed in this browser; only the text is sent.">🎙</button>
<textarea id="acq" rows="1" placeholder="Ask Helix…" aria-label="Your question"></textarea>
<button class="ac-go" id="acgo" type="button" title="Send (Enter)" aria-label="Send">↑</button></div>
<div class="ac-opts"><select id="acwho" title="A specialist answers from their own lane: their analysts and datasets" aria-label="Who answers">${WHO.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>
<label title="Deep: looks up both sides, then a deeper model writes the answer (up to a few minutes). Not used for spoken answers."><input type="checkbox" id="acdeep"> Deep</label>
<button class="ac-ib" id="acspk" type="button" title="Read answers aloud in Helix's voice"></button>
${ownerLink('ask-review.html', 'Review', { cls: 'ac-rev', target: '_blank', hide: true })}
<span class="ac-hint">Enter sends · hold 🎙 or Space to talk</span></div></footer>`;
  doc.body.appendChild(el);
  const thread = $('acthread'), q = $('acq'), go = $('acgo'), chips = $('acchips'), st = $('acst'), spk = $('acspk');
  const isOpen = () => !el.hidden;

  // ── drawing ──
  const turnHtml = (t, now) => {
    const you = `<div class="ac-u" data-id="${esc(t.id)}"><span class="ac-when">${t.spoken ? '🎙 ' : ''}${esc(turnTime(t.at, now))}</span>${esc(t.q)}</div>`;
    if (t.state === 'wait') return `${you}<div class="ac-a ac-wait"><span class="ac-dots" aria-hidden="true"><i></i><i></i><i></i></span><span id="acwait">${esc(waitText(0, t.deep))}</span></div>`;
    if (t.state !== 'done') return `${you}<div class="ac-a ac-err"><p>${esc(t.error || 'No answer came back.')}</p><button class="ac-chip" type="button" data-again="${esc(t.id)}">Ask again</button></div>`;
    const src = t.sources.length ? `<div class="ac-src">${t.sources.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : '';
    const chk = t.still.length ? `<p class="ac-note">Number check: ${t.still.map(esc).join(', ')} not found in what it looked up; treat as approximate.</p>` : '';
    const look = t.steps.length ? `<details class="ac-look"><summary>Looked at ${t.steps.length} thing${t.steps.length === 1 ? '' : 's'}</summary><p>${t.steps.map(esc).join(' · ')}</p></details>` : '';
    const fb = t.serverAt ? `<span class="ac-fb" data-id="${esc(t.id)}"><button type="button" data-fb="up" aria-pressed="${t.vote === 'up'}" title="A good answer">👍</button><button type="button" data-fb="down" aria-pressed="${t.vote === 'down'}" title="Not good enough: say why">👎</button></span>` : '';
    return `${you}<div class="ac-a" data-id="${esc(t.id)}">${t.name ? `<div class="ac-who">${esc(t.name)}</div>` : ''}<div class="ac-txt">${answerHtml(t.answer, esc)}</div>${src}${chk}${look}<div class="ac-meta"><span>${esc(t.meta)}</span>${fb}</div></div>`;
  };
  function draw({ toLast = false } = {}) {
    const now = Date.now();
    const empty = `<div class="ac-empty"><p><b>Ask about anything on the desk.</b> Type or hold the mic. Follow-ups work: Helix remembers this conversation.</p></div>`;
    thread.innerHTML = (turns.length ? turns.map(t => turnHtml(t, now)).join('') : empty) + (hear ? `<div class="ac-u ac-hear"><span class="ac-dots" aria-hidden="true"><i></i><i></i><i></i></span>${esc(hear)}</div>` : '');
    const offer = busy || hear ? [] : turns.length ? followUps(turns) : STARTERS;
    chips.innerHTML = offer.map(s => `<button class="ac-chip" type="button" data-say="${esc(s)}">${esc(s)}</button>`).join('');
    chips.hidden = !offer.length;
    q.placeholder = turns.length ? 'Ask a follow-up…' : 'Ask Helix…';
    go.disabled = busy;
    const lastYou = thread.querySelectorAll('.ac-u'), anchor = lastYou[lastYou.length - 1];
    if (toLast && anchor && !hear) thread.scrollTop = Math.max(0, anchor.offsetTop - 10); else thread.scrollTop = thread.scrollHeight;
  }
  const status = () => { st.textContent = note || (busy ? 'answering' : turns.length ? `${turns.length} turn${turns.length === 1 ? '' : 's'} in this conversation` : 'on call'); el.classList.toggle('ac-busy', busy); };
  const flash = t => { note = t; status(); win.clearTimeout(noteT); if (t) noteT = win.setTimeout(() => { note = ''; status(); }, 5000); };
  const paintSpk = () => { const on = voiceOn(store); spk.setAttribute('aria-pressed', String(on)); spk.textContent = on ? '🔊 Voice on' : '🔇 Voice off'; };
  const grow = () => { q.style.height = 'auto'; q.style.height = `${Math.min(160, q.scrollHeight)}px`; };

  // ── opening and closing ──
  function open({ focus = true } = {}) {
    if (!isOpen()) { el.hidden = false; doc.documentElement.classList.add('ask-open'); askBtn.classList.remove('has-new'); paintSpk(); draw(); status(); }
    if (focus) q.focus();
  }
  function close() { el.hidden = true; doc.documentElement.classList.remove('ask-open'); stopVoice(win); hear = ''; }

  // ── asking ──
  async function ask(text, { spoken = false } = {}) {
    const text1 = String(text ?? '').trim(); if (!text1) return;
    open({ focus: !spoken });
    if (busy) { flash('Still answering the last one: one question at a time.'); if (!spoken) return; q.value = text1; grow(); return; }
    if (spoken) { setVoiceOn(true, win); paintSpk(); }
    const id = `t${Date.now()}${Math.random().toString(36).slice(2, 6)}`, deep = $('acdeep').checked, who = $('acwho').value;
    turns = addQuestion(turns, { id, at: Date.now(), q: text1, spoken, who, deep }); saveThread(store, turns);
    busy = true; hear = ''; q.value = ''; grow(); draw(); status();
    t0 = Date.now(); win.clearInterval(tick);
    tick = win.setInterval(() => { const w = $('acwait'); if (w) { const s = Math.round((Date.now() - t0) / 1000); w.textContent = `${waitText(s, deep)} · ${s} s`; } }, 1000);
    const r = await win.fetch('/api/desk-ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: text1, who: who || null, depth: deep ? 'deep' : null, mode: voiceOn(store) ? 'voice' : null }) })
      .then(x => x.json()).catch(e => ({ ok: false, error: `Could not reach the desk: ${e.message}` }));
    win.clearInterval(tick); busy = false;
    turns = settle(turns, id, r); saveThread(store, turns);
    if (isOpen()) { draw({ toLast: true }); status(); speak(r, win); } else askBtn.classList.add('has-new');
  }

  // ── voice: the panel's own mic. The floating mic and Space (mountTalkAnywhere below) write to the same thread. ──
  const say = t => {
    if (!isOpen()) return false;
    if (/^(Listening|Transcribing)/.test(t)) { hear = t; draw(); } else { if (hear) { hear = ''; draw(); } flash(t); }
    return true;
  };
  const mic = $('acmic'), talk = makeTalker({ win, say, onText: t => ask(t, { spoken: true }) });
  mic.onpointerdown = e => { e.preventDefault(); mic.setAttribute('aria-pressed', 'true'); talk.press(); };
  const letGo = () => { if (mic.getAttribute('aria-pressed') !== 'true') return; mic.setAttribute('aria-pressed', 'false'); talk.release(); };
  mic.onpointerup = letGo; mic.onpointerleave = letGo; mic.onpointercancel = letGo;
  if (micBtn && tip) mountTalkAnywhere({ btn: micBtn, tip, win, doc, askText: t => ask(t, { spoken: true }), onPress: () => open({ focus: false }), onSay: say,
    enabled: () => micBtn.getClientRects().length > 0 && win.getComputedStyle(micBtn).visibility !== 'hidden' });

  // ── wiring ──
  askBtn.onclick = () => open();
  go.onclick = () => ask(q.value);
  q.addEventListener('input', grow);
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(q.value); } });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); askBtn.focus(); } });
  spk.onclick = () => { const on = !voiceOn(store); setVoiceOn(on, win); paintSpk(); if (!on) stopVoice(win); };
  el.addEventListener('click', async e => {
    const b = e.target.closest?.('button'); if (!b) return;
    if (b.dataset.say) return ask(b.dataset.say);
    if (b.dataset.again) { const t = turns.find(x => x.id === b.dataset.again); if (t) { turns = turns.filter(x => x.id !== t.id); ask(t.q, { spoken: false }); } return; }
    if (b.dataset.ac === 'close') return close();
    if (b.dataset.ac === 'wide') { const w = el.classList.toggle('ac-wide'); doc.documentElement.classList.toggle('ask-wide', w); try { store?.setItem(WIDE_KEY, w ? '1' : '0'); } catch { /* private window */ } return; }
    if (b.dataset.ac === 'about') { const a = $('acabout'); a.hidden = !a.hidden; b.setAttribute('aria-expanded', String(!a.hidden)); return; }
    if (b.dataset.ac === 'new') {
      if (busy) return flash('Wait for this answer first.');
      const r = await win.fetch('/api/desk-ask/forget', { method: 'POST' }).then(x => x.json()).catch(() => null);
      if (!r?.ok) return flash('Could not clear Helix\'s memory, so the conversation is kept.');
      turns = []; saveThread(store, turns); stopVoice(win); draw(); flash('New conversation: the earlier one is forgotten.'); q.focus(); return;
    }
    if (b.dataset.fb) {
      const box = b.closest('.ac-fb'), t = turns.find(x => x.id === box?.dataset.id); if (!t?.serverAt) return;
      const send = async noteTxt => {
        const x = await win.fetch('/api/desk-ask/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ at: t.serverAt, vote: b.dataset.fb, note: noteTxt }) }).then(y => y.json()).catch(err => ({ ok: false, error: err.message }));
        if (x.ok) { turns = setVote(turns, t.id, b.dataset.fb); saveThread(store, turns); box.querySelectorAll('button').forEach(k => k.setAttribute('aria-pressed', String(k.dataset.fb === b.dataset.fb))); }
        flash(x.ok ? 'Thanks: saved for the review.' : `Not saved: ${x.error ?? 'error'}`);
      };
      if (b.dataset.fb === 'up') return send('');
      if (box.parentNode.querySelector('.ac-why')) return;
      const f = doc.createElement('form'); f.className = 'ac-why';
      f.innerHTML = '<input placeholder="What was wrong or missing? (optional)" aria-label="What was wrong or missing"><button class="ac-chip" type="submit">Send</button>';
      f.onsubmit = ev => { ev.preventDefault(); send(f.querySelector('input').value); f.remove(); };
      box.parentNode.after(f); f.querySelector('input').focus();
    }
  });
  try { if (store?.getItem(WIDE_KEY) === '1') { el.classList.add('ac-wide'); doc.documentElement.classList.add('ask-wide'); } } catch { /* private window */ }

  const api = { open, close, ask, isOpen };
  win.askChat = api;
  win.askDeskByVoice = t => ask(t, { spoken: true });   // kept: the name the page has always used
  return api;
}

if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountAskChat()); else mountAskChat(); }
