// js/terminal/whisperWorker.js: a module Web Worker that turns speech into text with WHISPER (base.en, open source, MIT) entirely in the browser:
// no server, no key, no cost (2026-12-12, from Quant Guild's Jarvis build: Whisper heard him far better than the browser's own recogniser).
// transformers.js loads from jsdelivr and the model (~80 MB quantised) from Hugging Face the first time; the browser caches both, like Kokoro (kokoroWorker.js).
// Messages in:  { id, audio: Float32Array (16 kHz mono) }   out: { id, text } | { id, err }    and { ready: true } once loaded, { loading: 0..1 } while it downloads.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1';
const MODEL = 'Xenova/whisper-base.en';
let asrP = null;

async function load() {
  asrP ??= (async () => {
    const { pipeline } = await import(LIB);
    const asr = await pipeline('automatic-speech-recognition', MODEL, { dtype: 'q8', device: 'wasm',
      progress_callback: p => { if (p?.status === 'progress' && p.total) self.postMessage({ loading: p.loaded / p.total, file: p.file }); } });
    self.postMessage({ ready: true });
    return asr;
  })();
  asrP.catch(() => { asrP = null; });
  return asrP;
}

self.onmessage = async e => {
  const { id, audio, warm } = e.data ?? {};
  if (warm) { load().catch(err => self.postMessage({ err: String(err?.message ?? err) })); return; }
  try {
    const asr = await load();
    const out = await asr(audio, { chunk_length_s: 30 });
    self.postMessage({ id, text: String(out?.text ?? '').trim() });
  } catch (err) { self.postMessage({ id, err: String(err?.message ?? err) }); }
};
