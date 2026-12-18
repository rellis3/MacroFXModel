// js/terminal/askVoice.js: Helix's voice in the desk terminal's "Ask the desk" box (owner 2026-12-18: "so I don't need to be in Helix to voice questions").
// The same two pieces Helix's ASK uses, nothing new:
//   - HOLD TO TALK (pushToTalk.js): the microphone is recorded while the button is held and transcribed IN THE BROWSER by Whisper; only the text is sent,
//     to /api/desk-ask like a typed question. If Whisper cannot run, the browser's own recogniser is tried.
//   - THE VOICE (jarvisVoiceClient.js makeNeuralVoice): Helix's British voice reads the answer (Kokoro in the browser when it has loaded, else the server's voice,
//     else the browser's own). A spoken question turns the voice on; the speaker button turns it off and on, remembered in this browser.
// Loaded only when the Ask box is opened (a dynamic import from desk-terminal.html).
import { makePushToTalk } from './pushToTalk.js';
import { makeNeuralVoice } from './jarvisVoiceClient.js';

export const VOICE_KEY = 'deskAskVoice';
let neural = null, ctl = null;      // one voice for the page, so a second answer stops the first

/** The words to read aloud: the server's speech text (cleaned for speaking), else its spoken version, else the answer. Capped so a long answer does not run for minutes. */
export function speechOf(r) {
  const t = String(r?.speech || r?.spoken || r?.answer || '').trim();
  return t.length > 2400 ? `${t.slice(0, 2400).replace(/\s+\S*$/, '')}. The rest is on screen.` : t;
}
export const voiceOn = (store = globalThis.localStorage) => { try { return store?.getItem(VOICE_KEY) === '1'; } catch { return false; } };
const setVoice = (on, store = globalThis.localStorage) => { try { store?.setItem(VOICE_KEY, on ? '1' : '0'); } catch { /* private window */ } };

/** The buttons, for the Ask box's row. */
export const askVoiceHtml = on => `<button class="btn" id="qptt" type="button" title="Hold to talk: speak your question, let go to send. Transcribed in this browser; only the text is sent.">🎙 Hold to talk</button><button class="btn" id="qspk" type="button" aria-pressed="${on}" title="Read answers aloud in Helix's voice">${on ? '🔊' : '🔇'}</button>`;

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

/**
 * Wire the buttons in an open Ask box. root = the box; ask(text) sends a question; say(text) writes the status line.
 * Returns { mode() ('voice' | null, for /api/desk-ask), stop() }.
 */
export function mountAskVoice(root, { ask, say, win = globalThis } = {}) {
  const pb = root.querySelector('#qptt'), sb = root.querySelector('#qspk'), q = root.querySelector('#q');
  const paint = () => { const on = voiceOn(win.localStorage); sb.setAttribute('aria-pressed', String(on)); sb.textContent = on ? '🔊' : '🔇'; };
  sb.onclick = () => { const on = !voiceOn(win.localStorage); setVoice(on, win.localStorage); paint(); if (!on) stopVoice(win); };
  const ptt = makePushToTalk(win, { onStatus: t => say(/^Loading Whisper 100%/.test(t) ? 'Voice ready: hold the button, speak, let go.' : t) });
  const send = t => { q.value = t; setVoice(true, win.localStorage); paint(); ask(t); };
  const browserRec = () => {
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition; if (!SR) { say('Voice input is not supported in this browser.'); return; }
    const rec = new SR(); rec.lang = 'en-GB'; rec.onresult = ev => send(ev.results[0][0].transcript); rec.onerror = () => say('Could not hear that.'); say('Listening…'); rec.start();
  };
  let held = false;
  if (!ptt.supported()) { pb.textContent = '🎙 Speak'; pb.title = 'Speak your question (the browser\'s own recogniser)'; pb.onclick = browserRec; }
  else {
    ptt.warm();       // start loading Whisper now, so the first question is not kept waiting
    pb.onpointerdown = async e => { e.preventDefault(); stopVoice(win); held = true; pb.setAttribute('aria-pressed', 'true'); try { await ptt.start(); } catch (err) { held = false; pb.setAttribute('aria-pressed', 'false'); say(`Microphone: ${err.message}`); } };
    const release = async () => {
      if (!held) return; held = false; pb.setAttribute('aria-pressed', 'false');
      try { const t = await ptt.stop(); if (!t) { say('Did not hear anything.'); return; } send(t); }
      catch (err) { say(`Whisper: ${err.message}. Trying the browser's recogniser…`); browserRec(); }
    };
    pb.onpointerup = release; pb.onpointerleave = release; pb.onpointercancel = release;
  }
  return { mode: () => (voiceOn(win.localStorage) ? 'voice' : null), stop: () => stopVoice(win) };
}
