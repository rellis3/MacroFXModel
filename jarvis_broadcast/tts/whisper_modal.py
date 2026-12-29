# whisper_modal.py: transcribe an episode with faster-whisper large-v3 on a Modal GPU, to check what VibeVoice actually said.
#   modal run whisper_modal.py --audio ep.wav --out ep.transcript.json
#   modal run whisper_modal.py --audio clips.json --out transcripts.json --parts     (a list of WAVs, one model load)
import modal

app = modal.App("helix-whisper")
vol = modal.Volume.from_name("vibevoice-weights", create_if_missing=True)
image = (modal.Image.from_registry("nvidia/cuda:12.4.1-cudnn-runtime-ubuntu22.04", add_python="3.11")
         .pip_install("faster-whisper==1.1.1", "requests").env({"HF_HOME": "/weights/hf"}))


@app.function(image=image, gpu="L4", volumes={"/weights": vol}, timeout=1800)
def transcribe(audio: bytes) -> list:
    from faster_whisper import WhisperModel
    open("/tmp/a.wav", "wb").write(audio)
    m = WhisperModel("large-v3", device="cuda", compute_type="float16")
    segs, _ = m.transcribe("/tmp/a.wav", language="en", vad_filter=True, beam_size=5, condition_on_previous_text=False, word_timestamps=True)
    out = [{"start": round(s.start, 1), "end": round(s.end, 1), "text": s.text.strip(), "p": round(min((w.probability for w in s.words), default=1), 2), "words": [[round(w.start, 2), round(w.end, 2), w.word.strip(), round(w.probability, 2)] for w in s.words]} for s in segs]
    vol.commit()
    return out


@app.function(image=image, gpu="L4", volumes={"/weights": vol}, timeout=1800)
def transcribe_many(audios: list) -> list:
    """Several clips, one model load: a list of segment lists (the podcast's per-chapter check, 2026-12-09)."""
    from faster_whisper import WhisperModel
    m = WhisperModel("large-v3", device="cuda", compute_type="float16")
    res = []
    for i, audio in enumerate(audios):
        open(f"/tmp/a{i}.wav", "wb").write(audio)
        segs, _ = m.transcribe(f"/tmp/a{i}.wav", language="en", vad_filter=True, beam_size=5, condition_on_previous_text=False, word_timestamps=True)
        # "words" ([start, end, word]) are for the player's transcript with speakers (podcast_cues, 2026-12-29); the check itself reads only "text"
        res.append([{"start": round(s.start, 1), "end": round(s.end, 1), "text": s.text.strip(), "p": round(min((w.probability for w in s.words), default=1), 2),
                     "words": [[round(w.start, 2), round(w.end, 2), w.word.strip()] for w in s.words]} for s in segs])
    vol.commit()
    return res


# THE MUSIC CHECK (owner 2026-12-14: "build the music check"). VibeVoice sometimes makes up background music under the hosts (14 Dec Market Profiles,
# about 9-17 s into the opening chapter), and the words still match, so the transcript check passes it. An AudioSet classifier (AST, 527 sound
# classes) scores "Music" on 3 s windows every 1 s of each chapter; podcast_vv flags a chapter with a run of high scores and re-voices it.
music_image = (modal.Image.debian_slim(python_version="3.11")
               .pip_install("torch==2.5.1", "transformers==4.46.3", "numpy<2", "soundfile==0.12.1", "scipy==1.14.1").env({"HF_HOME": "/weights/hf"}))
MUSIC_MODEL = "MIT/ast-finetuned-audioset-10-10-0.4593"


# THE NOISE CHECK (owner 2026-12-20: the 19 Dec lesson had "mic scraping" at 2:11 and 3:29, "a huff" at 3:09 and an illegible word at 1:53; all
# four were VibeVoice's own output, and neither Whisper nor the music check could see them). The same model scores these AudioSet classes in the
# same windows; each row gains p_noise (the highest of them) and the index of the one that scored it. Rows stay [t, p_music, p_speech, ...], so
# a caller that reads only the first three columns is unchanged.
NOISE_CLASSES = ["Scrape", "Rub", "Scratch", "Rustle", "Crumpling, crinkling", "Breathing", "Gasp", "Pant", "Snort", "Static", "Noise", "White noise",
                 "Pink noise", "Crackle", "Hiss", "Clicking", "Distortion", "Squeak", "Squeal", "Buzz", "Hum"]


@app.function(image=music_image, gpu="T4", volumes={"/weights": vol}, timeout=1800)
def music_many(audios: list, win_s: float = 3.0, hop_s: float = 1.0) -> list:
    """For each clip: [[t, p_music, p_speech, p_noise, noise_index], ...] at window starts t (seconds), sigmoid scores from the AudioSet model.
    noise_index points into NOISE_CLASSES (-1 when none of them is in the model's labels)."""
    import io, numpy as np, soundfile as sf, torch
    from scipy.signal import resample_poly
    from transformers import ASTFeatureExtractor, ASTForAudioClassification
    fe = ASTFeatureExtractor.from_pretrained(MUSIC_MODEL); m = ASTForAudioClassification.from_pretrained(MUSIC_MODEL).to("cuda").eval()
    lab = {v: int(k) for k, v in m.config.id2label.items()}; mi, si = lab["Music"], lab["Speech"]
    ni = [(j, lab[c]) for j, c in enumerate(NOISE_CLASSES) if c in lab]
    res = []
    for audio in audios:
        x, sr = sf.read(io.BytesIO(audio), dtype="float32")
        if x.ndim > 1: x = x.mean(1)
        if sr != 16000: x = resample_poly(x, 16000, sr).astype("float32")
        W, H = int(win_s * 16000), int(hop_s * 16000)
        starts = list(range(0, max(1, len(x) - W + 1), H))
        out = []
        for b in range(0, len(starts), 32):
            chunk = [x[s:s + W] for s in starts[b:b + 32]]
            f = fe(chunk, sampling_rate=16000, return_tensors="pt").to("cuda")
            with torch.no_grad(): p = torch.sigmoid(m(**f).logits).cpu().numpy()
            for k in range(len(chunk)):
                nz = max(((float(p[k, c]), j) for j, c in ni), default=(0.0, -1))
                out.append([round(starts[b + k] / 16000, 1), round(float(p[k, mi]), 3), round(float(p[k, si]), 3), round(nz[0], 3), nz[1]])
        res.append(out)
    vol.commit()
    return res

@app.local_entrypoint()
def main(audio: str, out: str, parts: bool = False, music: bool = False, music_only: bool = False, win: float = 3.0, hop: float = 1.0):
    import json
    if parts:      # audio is a JSON list of WAV paths; out gets a JSON list of transcripts, one per clip
        files = json.load(open(audio, encoding="utf-8"))
        blobs = [open(f, "rb").read() for f in files]
        mj = music_many.spawn(blobs, win, hop) if (music or music_only) else None          # the music check runs beside Whisper, same call
        if not music_only:
            r = transcribe_many.remote(blobs)
            json.dump(r, open(out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
            print(f"{len(r)} clips -> {out}")
        if mj is not None:
            mout = out[:-5] + ".music.json" if out.endswith(".json") else out + ".music.json"
            try:
                json.dump(mj.get(), open(mout, "w", encoding="utf-8"))
                print(f"music scores -> {mout}")
            except Exception as e:      # the music check never stops the transcript check
                print(f"music check failed: {e}")
        return
    r = transcribe.remote(open(audio, "rb").read())
    json.dump(r, open(out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"{len(r)} segments -> {out}")

