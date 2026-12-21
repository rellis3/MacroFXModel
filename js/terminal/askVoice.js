// js/terminal/askVoice.js: Helix's voice in the desk terminal's "Ask the desk" box (owner 2026-12-18: "so I don't need to be in Helix to voice questions").
// The same two pieces Helix's ASK uses, nothing new:
//   - HOLD TO TALK (pushToTalk.js): the microphone is recorded while the button is held and transcribed IN THE BROWSER by Whisper; only the text is sent,
//     to /api/desk-ask like a typed question. If Whisper cannot run, the browser's own recogniser is tried.
//   - THE VOICE (jarvisVoiceClient.js makeNeuralVoice): Helix's British voice reads the answer (Kokoro in the browser when it has loaded, else the server's voice,
//     else the browser's own). A spoken question turns the voice on; the speaker button turns it off and on, remembered in this browser.
// Used by the Ask panel (js/terminal/askChat.js), which owns the buttons; this file is the voice and the hold-to-talk behind them.
import { makePushToTalk } from './pushToTalk.js';
import { makeNeuralVoice } from './jarvisVoiceClient.js';

export const VOICE_KEY = 'deskAskVoice';
let neural = null, ctl = null;      // one voice for the page, so a second answer stops the first
// 2026-12-18 later: ask from anywhere, the floating mic above "Ask the desk" and holding Space (mountTalkAnywhere below).

/** The words to read aloud: the server's speech text (cleaned for speaking), else its spoken version, else the answer. Capped so a long answer does not run for minutes. */
export function speechOf(r) {
  const t = String(r?.speech || r?.spoken || r?.answer || '').trim();
  return t.length > 2400 ? `${t.slice(0, 2400).replace(/\s+\S*$/, '')}. The rest is on screen.` : t;
}
export const voiceOn = (store = globalThis.localStorage) => { try { return store?.getItem(VOICE_KEY) === '1'; } catch { return false; } };
const setVoice = (on, store = globalThis.localStorage) => { try { store?.setItem(VOICE_KEY, on ? '1' : '0'); } catch { /* private window */ } };

/** Switch the voice on or off (remembered in this browser). */
export const setVoiceOn = (on, win = globalThis) => setVoice(!!on, win.localStorage);

export function stopVoice(win = globalThis) { try { ctl?.stop?.(); } catch { /* done */ } ctl = null; try { win.speechSynthesis?.cancel(); } catch { /* none */ } }

/** Read an answer aloud, when the voice is on. */
export async function speak(r, win = globalThis) {
  if (!voiceOn(win.localStorage) || !r?.ok) return;
  const t = speechOf(r); if (!t) return;
  stopVoice(win);
  neural ??= makeNeuralVoice(win);
  const my = {}; ctl = my;
  const c = await neural.play(t, 1).catch(() => null);
  if (ctl !== my) { c?.stop?.(); return; }
  if (c) { ctl = c; return; }
  if (win.speechSynthesis && win.SpeechSynthesisUtterance) { const u = new win.SpeechSynthesisUtterance(t.slice(0, 1200)); u.lang = 'en-GB'; win.speechSynthesis.speak(u); }   // last resort: the browser's own voice
}

// ONE Whisper for the page (the Ask box's button, the floating mic and the Space key share it), so the model is loaded once.
let ptt = null, sink = () => {};
const pttFor = win => (ptt ??= makePushToTalk(win, { onStatus: t => sink(/^Loading Whisper 100%/.test(t) ? 'Voice ready: hold, speak, let go.' : t) }));

/**
 * Hold-to-talk on any element: press(e) starts recording, release() stops, transcribes and hands the text to onText. say(text) shows progress.
 * Falls back to the browser's own recogniser (one press, no hold) where Whisper cannot run. Returns { press, release, holding() }.
 */
export function makeTalker({ win = globalThis, onText, say }) {
  const p = pttFor(win); let held = false;
  const browserRec = () => {
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition; if (!SR) { say('Voice input is not supported in this browser.'); return; }
    const rec = new SR(); rec.lang = 'en-GB'; rec.onresult = ev => onText(ev.results[0][0].transcript); rec.onerror = () => say('Could not hear that.'); say('Listening…'); rec.start();
  };
  return {
    holding: () => held,
    async press() {
      sink = t => { if (held && /^(Voice ready|Loading Whisper)/.test(t)) return; say(t); };   // while held, "Listening…" stays up
      stopVoice(win);
      if (!p.supported()) { browserRec(); return; }
      held = true; say(p.isReady() ? 'Listening… let go to send' : 'Listening… let go to send (the voice model is still loading, first time only)');
      try { await p.start(); } catch (err) { held = false; say(`Microphone: ${err.message}`); }
    },
    async release() {
      if (!held) return; held = false;
      try { const t = await p.stop(); if (!t) { say('Did not hear anything.'); return; } onText(t); }
      catch (err) { say(`Whisper: ${err.message}. Trying the browser's recogniser…`); browserRec(); }
    },
    warm: () => { if (p.supported()) p.warm(); },
  };
}

/** Keys that are someone else's: typing in a box, a key another part of the page already used (Replay's play, the time dock), or the Ask box (it has its own button). */
export function spaceIsOurs(e, doc = globalThis.document) {
  if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return false;
  const t = e.target;
  if (t?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="slider"], #modal')) return false;
  return !(doc?.getElementById?.('modal') && !doc.getElementById('modal').hidden);
}

/**
 * ASK FROM ANYWHERE (owner 2026-12-18): the floating mic button above "Ask the desk", and holding SPACE anywhere on the page (not while typing).
 * btn = the mic button, tip = a small status line beside it, askText(text) opens the Ask panel and asks. onPress() runs as the hold starts (the panel
 * opens, so the listening shows in the thread); onSay(text) is offered each status line first and returns true when it showed it. Returns { destroy() }.
 */
export function mountTalkAnywhere({ btn, tip, askText, win = globalThis, doc = globalThis.document, enabled = () => true, onPress = null, onSay = null }) {
  let hideT = 0;
  const say = t => { if (onSay?.(t)) { tip.hidden = true; return; } tip.textContent = t; tip.hidden = !t; win.clearTimeout(hideT); if (t && !/Listening|Transcribing|Loading/.test(t)) hideT = win.setTimeout(() => { tip.hidden = true; }, 4000); };
  const talk = makeTalker({ win, say, onText: t => { say(''); setVoice(true, win.localStorage); askText(t); } });
  const on = v => { btn.setAttribute('aria-pressed', String(v)); btn.classList.toggle('on', v); };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); on(true); onPress?.(); talk.press(); });
  const up = () => { if (!talk.holding()) return; on(false); talk.release(); };
  btn.addEventListener('pointerup', up); btn.addEventListener('pointerleave', up); btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerenter', () => talk.warm(), { once: true });
  let spaceDown = false;
  const kd = e => {
    if (!spaceIsOurs(e, doc) || !enabled()) return;
    e.preventDefault();                 // no page scroll, no button press
    if (e.repeat || spaceDown) return;
    spaceDown = true; on(true); onPress?.(); talk.press();
  };
  const ku = e => { if (e.key !== ' ' || !spaceDown) return; e.preventDefault(); spaceDown = false; on(false); talk.release(); };
  const blur = () => { if (spaceDown) { spaceDown = false; on(false); talk.release(); } };
  win.addEventListener('keydown', kd); win.addEventListener('keyup', ku); win.addEventListener('blur', blur);
  return { destroy() { win.removeEventListener('keydown', kd); win.removeEventListener('keyup', ku); win.removeEventListener('blur', blur); } };
}
