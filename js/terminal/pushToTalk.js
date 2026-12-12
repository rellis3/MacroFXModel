// js/terminal/pushToTalk.js: HOLD TO TALK for Helix's Ask. Records the microphone while the button is held, then transcribes it in the browser with
// Whisper (whisperWorker.js). If Whisper cannot load (old browser, no WebAssembly), it falls back to the browser's own recogniser. Nothing leaves the
// browser but the final text, which goes to /api/desk-ask like a typed question.

/** Mono 16 kHz samples from a recorded blob (Whisper's input). Pure apart from the AudioContext it is handed. */
export async function toMono16k(win, blob) {
  const buf = await blob.arrayBuffer();
  const Ctx = win.OfflineAudioContext || win.webkitOfflineAudioContext;
  const probe = new (win.AudioContext || win.webkitAudioContext)();
  const decoded = await probe.decodeAudioData(buf); probe.close?.();
  const n = Math.ceil(decoded.duration * 16000);
  const off = new Ctx(1, Math.max(1, n), 16000);
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
  return (await off.startRendering()).getChannelData(0);
}

/** Whisper marks non-speech as "(chiming)", "[BLANK_AUDIO]", "[Music]": drop those, so noise is never sent as a question. */
export const cleanTranscript = t => String(t ?? '').replace(/[([][^)\]]*[)\]]/g, ' ').replace(/\s+/g, ' ').trim();

export function makePushToTalk(win, { onStatus = () => {} } = {}) {
  let worker = null, ready = false, seq = 0, rec = null, chunks = [], stream = null;
  const waiting = new Map();
  const ensure = () => {
    if (worker) return worker;
    worker = new win.Worker(new URL('./whisperWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => {
      const d = e.data ?? {};
      if (d.loading != null) onStatus(`Loading Whisper ${Math.round(d.loading * 100)}%… (first time only)`);
      if (d.ready) ready = true;
      if (d.id != null && waiting.has(d.id)) { const w = waiting.get(d.id); waiting.delete(d.id); d.err ? w.reject(new Error(d.err)) : w.resolve(d.text); }
      else if (d.err) onStatus(`Whisper failed to load: ${d.err}`);
    };
    worker.postMessage({ warm: true });
    return worker;
  };
  return {
    supported: () => !!(win.MediaRecorder && win.navigator?.mediaDevices?.getUserMedia && win.Worker),
    warm: () => { try { ensure(); } catch { /* fallback later */ } },
    isReady: () => ready,
    async start() {
      ensure();
      stream = await win.navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      chunks = []; rec = new win.MediaRecorder(stream);
      rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
      rec.start(); onStatus('Listening… release to send');
    },
    /** Stop and transcribe: resolves to the text ('' when nothing was heard). */
    async stop() {
      if (!rec) return '';
      const done = new Promise(r => { rec.onstop = r; }); rec.stop(); await done;
      stream?.getTracks().forEach(t => t.stop()); rec = null;
      const blob = new win.Blob(chunks, { type: chunks[0]?.type || 'audio/webm' });
      if (blob.size < 2000) return '';
      onStatus(ready ? 'Transcribing…' : 'Transcribing (Whisper is still loading)…');
      const audio = await toMono16k(win, blob), id = ++seq;
      const text = await new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ id, audio }, [audio.buffer]); });
      return cleanTranscript(text);
    },
  };
}
