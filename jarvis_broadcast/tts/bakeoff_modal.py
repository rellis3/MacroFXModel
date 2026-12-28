# bakeoff_modal.py: voice ONE excerpt with several TTS engines so they can be compared on the desk's own script and
# the desk's own four voices (owner, 2026-12-22: "run the bake-off, want them to sound as lifelike as they do").
#
# Every engine is given the SAME lines and the SAME VCTK references the podcast cast already uses
# (/weights/refs/vctk/*_tight.wav, built by vctk_refs_modal.py), so the only thing that changes is the engine.
#
#   modal run bakeoff_modal.py::chatterbox --lines lines.json --out out.wav
#   modal run bakeoff_modal.py::cosyvoice  --lines lines.json --out out.wav
#   modal run bakeoff_modal.py::dia        --lines lines.json --out out.wav
#
# lines.json: {"lines": [["SOPHIE", "text"], ...], "voices": ["vctk:p276_tight", ...], "order": ["SOPHIE", ...]}
# Each engine returns one wav of the whole excerpt plus timings, and writes a per-line manifest beside it so the
# scoring rig (jarvis_broadcast/podcast_audio.py) can line faults up with who was speaking.
import json
import modal

app = modal.App("helix-tts-bakeoff")
weights = modal.Volume.from_name("vibevoice-weights", create_if_missing=True)

GAP_S = 0.10          # the pause dropped between turns when an engine voices one line at a time.
                      # WAS 0.28, which was my own fault and audible: a line-by-line engine already leaves trailing
                      # silence, so a fixed 0.28 s on top gave Chatterbox a 0.45 s median pause and 19% silence
                      # against the 0.15 s / 2% of the episode the owner actually ships. Lines are now trimmed of
                      # their own leading and trailing silence first, then joined with this much.
TORCH = ["torch==2.6.0", "torchaudio==2.6.0"]
CUDA = "https://download.pytorch.org/whl/cu124"


def _refs(spec):
    """{'SOPHIE': '/weights/refs/vctk/p276_tight.wav', ...} from the voices list."""
    out = {}
    for seat, v in zip(spec["order"], spec["voices"]):
        name = v.split(":", 1)[1] if ":" in v else v
        out[seat] = f"/weights/refs/vctk/{name}.wav"
    return out


def _gap_for(prev_text, this_text):
    """How long a pause before this turn. A fixed gap is what made the first Chatterbox take drag: real talk does not
    pause equally everywhere. An answer follows a question almost immediately; a short interjection lands on top of the
    line before it; a long statement after a long statement can breathe."""
    p = (prev_text or "").strip()
    t = (this_text or "").strip()
    if not p:
        return 0.0
    if p.endswith("?"):
        return 0.05                      # answers come straight back
    if len(t.split()) <= 4:
        return 0.04                      # "Harsh." / "You are not." land fast
    if len(p.split()) <= 4:
        return 0.08                      # after a quick interjection, pick up quickly
    return 0.14


def _join(pieces, sr, gap_s=GAP_S):
    """Concatenate per-line audio with a short gap; returns (wav, manifest)."""
    import numpy as np
    gap = np.zeros(int(gap_s * sr), dtype=np.float32)

    def trim(a, sr, thr_rel=0.06, pad=0.03):
        """Cut a line's own leading and trailing silence, so the only pause between turns is the one we choose."""
        w = max(1, int(0.02 * sr))
        r = np.sqrt(np.array([(a[i:i + w] ** 2).mean() for i in range(0, max(1, len(a) - w), w)]))
        loud = np.where(r > (np.median(r[r > 0.005]) if (r > 0.005).any() else 0) * thr_rel)[0]
        if not len(loud):
            return a
        i0 = max(0, int((loud[0] * 0.02 - pad) * sr))
        i1 = min(len(a), int((loud[-1] * 0.02 + pad) * sr) + w)
        return a[i0:i1]

    out, man, t = [], [], 0.0
    texts = [x[2] if len(x) > 2 else None for x in pieces]
    for k, piece in enumerate(pieces):
        seat, a = piece[0], piece[1]
        gap = np.zeros(int(_gap_for(texts[k - 1] if k else None, texts[k]) * sr), dtype=np.float32)
        a = trim(np.asarray(a, dtype=np.float32).reshape(-1), sr)
        m = float(np.abs(a).max() or 1.0)
        a = a / m * 0.22                                     # even level per line, so one loud take cannot skew the mix
        man.append({"speaker": seat, "start": round(t, 2), "end": round(t + len(a) / sr, 2)})
        out.append(a); out.append(gap)
        t += (len(a) + len(gap)) / sr
    return np.concatenate(out) if out else np.zeros(1, dtype=np.float32), man


chatterbox_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "ffmpeg")
    .pip_install(*TORCH, index_url=CUDA)
    .pip_install("chatterbox-tts", "soundfile", "numpy")
    .env({"HF_HOME": "/weights/hf"})
)


@app.function(image=chatterbox_image, gpu="L40S", volumes={"/weights": weights}, timeout=2400)
def chatterbox(spec: dict, exaggeration: float = 0.5, cfg_weight: float = 0.5) -> dict:
    """Resemble AI Chatterbox (MIT). One line at a time, cloned from the cast reference."""
    import time, numpy as np, soundfile as sf, torch
    from chatterbox.tts import ChatterboxTTS
    t0 = time.time()
    m = ChatterboxTTS.from_pretrained(device="cuda")
    weights.commit()
    load_s = time.time() - t0
    refs, pieces, t1 = _refs(spec), [], time.time()
    # the lines arrive ALREADY speakable (jarvis_broadcast/podcast_speak.py, applied where the job is built):
    # text policy belongs in one place, and this way neither the Modal image nor the client needs num2words
    for seat, text in spec["lines"]:
        w = m.generate(text, audio_prompt_path=refs[seat], exaggeration=exaggeration, cfg_weight=cfg_weight)
        a = w.squeeze(0).detach().cpu().numpy() if isinstance(w, torch.Tensor) else np.asarray(w).reshape(-1)
        pieces.append((seat, a, text))
    wav, man = _join(pieces, m.sr)
    buf = "/tmp/out.wav"; sf.write(buf, wav, m.sr)
    return {"engine": "chatterbox", "sr": m.sr, "load_s": round(load_s, 1), "gen_s": round(time.time() - t1, 1),
            "secs": round(len(wav) / m.sr, 1), "manifest": man, "wav": open(buf, "rb").read()}


# ── reference transcripts ────────────────────────────────────────────────────────────────────────────────────────
# CosyVoice's zero-shot clone wants the prompt audio AND what that audio says. The cast references are 24 s of VCTK
# with no transcript to hand, so Whisper writes one once and it is cached on the volume beside the refs.
reftext_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")
    .pip_install(*TORCH, index_url=CUDA)
    .pip_install("faster-whisper", "soundfile", "numpy")
    .env({"HF_HOME": "/weights/hf"})
)


# CPU: only ~36 s of reference audio to transcribe, and the slim image has no cuBLAS for faster-whisper
@app.function(image=reftext_image, cpu=4, memory=8192, volumes={"/weights": weights}, timeout=1800)
def reftext(names: str, head_s: float = 9.0) -> dict:
    # a comma-separated string, not a list: `modal run x::reftext` cannot parse a bare `list` annotation
    """{'p276_tight': {'text': ..., 'clip': '/weights/refs/vctk/p276_head.wav'}}: the first head_s of each reference, and its words."""
    import json, os, soundfile as sf
    from faster_whisper import WhisperModel
    m = WhisperModel("large-v3", device="cpu", compute_type="int8")
    out = {}
    for n in [x.strip() for x in names.split(",") if x.strip()]:
        src = f"/weights/refs/vctk/{n}.wav"
        a, sr = sf.read(src, dtype="float32")
        a = a[: int(head_s * sr)]
        clip = f"/weights/refs/vctk/{n}_head.wav"
        sf.write(clip, a, sr)
        segs, _ = m.transcribe(clip, language="en", beam_size=5)
        out[n] = {"text": " ".join(x.text.strip() for x in segs).strip(), "clip": clip, "sr": sr}
    os.makedirs("/weights/refs", exist_ok=True)
    with open("/weights/refs/vctk/heads.json", "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
    weights.commit()
    return out


cosy_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "ffmpeg", "sox", "libsox-dev", "build-essential")
    .pip_install(*TORCH, index_url=CUDA)
    .run_commands(
        "git clone --recursive --depth 1 https://github.com/FunAudioLLM/CosyVoice.git /opt/CosyVoice",
        # the repo pins some heavy extras we do not need; install what the CLI actually imports
        # the repo pins deepspeed 0.15.1, which builds from source and fails on a slim image, so the fallback list is
        # what the CLI actually imports. openai-whisper is NOT optional: cosyvoice/cli/frontend.py imports `whisper`.
        "pip install -r /opt/CosyVoice/requirements.txt || pip install hyperpyyaml onnxruntime-gpu librosa soundfile "
        "conformer diffusers lightning transformers modelscope huggingface_hub[hf_transfer] WeTextProcessing inflect",
        "pip install openai-whisper wget omegaconf hydra-core pyworld gdown matplotlib pyarrow tensorboard",
        "pip install huggingface_hub[hf_transfer] soundfile numpy")
    .env({"HF_HOME": "/weights/hf", "HF_HUB_ENABLE_HF_TRANSFER": "1", "PYTHONPATH": "/opt/CosyVoice:/opt/CosyVoice/third_party/Matcha-TTS"})
)


@app.function(image=cosy_image, gpu="L40S", volumes={"/weights": weights}, timeout=3600)
def cosyvoice(spec: dict) -> dict:
    """Alibaba CosyVoice 2 (Apache 2.0). Zero-shot clone per line from the cast reference and its transcript."""
    import json, sys, time, numpy as np, soundfile as sf, torch
    sys.path += ["/opt/CosyVoice", "/opt/CosyVoice/third_party/Matcha-TTS"]
    from huggingface_hub import snapshot_download
    from cosyvoice.cli.cosyvoice import CosyVoice2
    import torchaudio
    t0 = time.time()
    mdir = snapshot_download("FunAudioLLM/CosyVoice2-0.5B", local_dir="/weights/cosyvoice2")
    m = CosyVoice2(mdir, load_jit=False, load_trt=False)
    weights.commit()
    load_s = time.time() - t0
    heads = json.load(open("/weights/refs/vctk/heads.json", encoding="utf-8"))
    refs, pieces, t1 = _refs(spec), [], time.time()
    # PASS THE PATH, not audio. In this build frontend._extract_speech_feat calls load_wav() on prompt_speech_16k
    # itself, so handing it a tensor ends in soundfile's "Invalid file: tensor(...)". Traced from the stack, not guessed.
    cache = {}
    for seat, path in refs.items():
        n = path.split("/")[-1].replace(".wav", "")
        h = heads[n]
        cache[seat] = (h["text"], h["clip"])
    # per line, not all-or-nothing: a short interjection ("You are not.") drives a conv layer to a 2-frame input and
    # throws. Catching it here gives a usable take and names the lines the engine cannot say, which is the finding.
    failed = []
    for n, (seat, text) in enumerate(spec["lines"]):
        ptext, pw = cache[seat]
        try:
            got = [o["tts_speech"] for o in m.inference_zero_shot(text, ptext, pw, stream=False)]
            a = torch.cat(got, dim=1).squeeze(0).cpu().numpy() if got else np.zeros(1, dtype=np.float32)
        except Exception as e:
            failed.append({"line": n, "words": len(text.split()), "text": text[:60], "err": str(e)[:120]})
            a = np.zeros(int(0.35 * 24000), dtype=np.float32)
        pieces.append((seat, a))
    wav, man = _join(pieces, m.sample_rate)
    sf.write("/tmp/out.wav", wav, m.sample_rate)
    return {"engine": "cosyvoice2", "sr": m.sample_rate, "load_s": round(load_s, 1), "gen_s": round(time.time() - t1, 1),
            "secs": round(len(wav) / m.sample_rate, 1), "failed": failed, "manifest": man, "wav": open("/tmp/out.wav", "rb").read()}


# ── MOSS-TTSD (OpenMOSS, Apache 2.0 code, 8B) ────────────────────────────────────────────────────────────────────
# The one engine found that is BOTH dialogue-native and documented for more than two voices: the README states 1 to 5
# speakers via [S1]-[S5] tags, and it generates the whole multi-turn conversation in a single pass, which is the thing
# Chatterbox cannot do (it reads each line alone, and the owner heard that as "off"). Zero-shot cloning needs a short
# reference clip AND its transcript per speaker - which reftext() already produced for the cast.
#
# Driven through the batch CLI rather than the Python API on purpose: the JSONL contract is documented and stable, so
# there are fewer unknowns to get wrong on a paid GPU.
moss_image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "ffmpeg")
    # MOSS pins torch==2.9.1+cu128, which is NOT on the default index and clashes with the 2.6.0+cu124 the other
    # engines use. Install its torch from the cu128 index first, then the rest of its requirements with the torch
    # lines stripped, so pip cannot try to resolve the pin again.
    .pip_install("torch==2.9.1", "torchaudio==2.9.1", index_url="https://download.pytorch.org/whl/cu128")
    .run_commands(
        "git clone --depth 1 https://github.com/OpenMOSS/MOSS-TTSD.git /opt/MOSS-TTSD",
        "grep -viE '^(torch|torchaudio|torchvision)([=<>~!]|$)' /opt/MOSS-TTSD/requirements.txt > /tmp/req.txt",
        "pip install -r /tmp/req.txt",
        # flash-attn is a long source build and the code falls back to sdpa without it: never fail the image for it
        "pip install flash-attn --no-build-isolation || echo 'flash-attn skipped, sdpa will be used'",
        "pip install soundfile numpy huggingface_hub[hf_transfer]")
    .env({"HF_HOME": "/weights/hf", "HF_HUB_ENABLE_HF_TRANSFER": "1"})
)


@app.function(image=moss_image, gpu="A100-80GB", volumes={"/weights": weights}, timeout=5400)
def moss(spec: dict, max_new_tokens: int = 4000) -> dict:
    """MOSS-TTSD v1.0: the whole round table in one pass, each host cloned from the cast reference."""
    import json, os, subprocess, time, soundfile as sf
    heads = json.load(open("/weights/refs/vctk/heads.json", encoding="utf-8"))
    refs = _refs(spec)
    seats = spec["order"]                                   # [S1] is the first host to speak, and so on
    rec = {"text": "\n".join(f"[S{seats.index(seat) + 1}] {text}" for seat, text in spec["lines"])}
    for i, seat in enumerate(seats, start=1):
        n = refs[seat].split("/")[-1].replace(".wav", "")
        rec[f"prompt_audio_speaker{i}"] = heads[n]["clip"]   # absolute path on the volume
        rec[f"prompt_text_speaker{i}"] = heads[n]["text"]
    work = "/tmp/moss"; os.makedirs(work, exist_ok=True)
    jl = f"{work}/in.jsonl"
    with open(jl, "w", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")   # ONE line: the reader is json.loads per physical line
    t0 = time.time()
    cmd = ["python", "inference.py",
           "--model_path", "OpenMOSS-Team/MOSS-TTSD-v1.0",
           "--codec_model_path", "OpenMOSS-Team/MOSS-Audio-Tokenizer",
           "--input_jsonl", jl, "--save_dir", f"{work}/out",
           "--mode", "voice_clone_and_continuation", "--batch_size", "1",
           "--max_new_tokens", str(max_new_tokens),
           "--text_normalize", "--sample_rate_normalize"]
    r = subprocess.run(cmd, cwd="/opt/MOSS-TTSD", capture_output=True, text=True)
    weights.commit()
    outs = sorted(x for x in os.listdir(f"{work}/out") if x.endswith(".wav")) if os.path.isdir(f"{work}/out") else []
    if not outs:
        tail = (r.stdout + r.stderr).strip().splitlines()[-25:]
        return {"engine": "moss-ttsd", "error": "no audio written", "log": "\n".join(tail)[:3000], "speakers": len(seats)}
    wav_path = f"{work}/out/{outs[0]}"
    a, sr = sf.read(wav_path, dtype="float32")
    return {"engine": "moss-ttsd", "sr": sr, "gen_s": round(time.time() - t0, 1), "speakers": len(seats),
            "secs": round(len(a) / sr, 1), "manifest": [], "wav": open(wav_path, "rb").read()}


@app.local_entrypoint()
def main(lines: str, out: str, engine: str = "chatterbox", exaggeration: float = 0.5, cfg_weight: float = 0.5):
    """--exaggeration / --cfg_weight only reach Chatterbox: they are its expressiveness dials (0.5 is its default;
    higher is more animated, which is the lever worth trying against VibeVoice's livelier delivery)."""
    spec = json.loads(open(lines, encoding="utf-8").read())
    if engine == "chatterbox":
        r = chatterbox.remote(spec, exaggeration=exaggeration, cfg_weight=cfg_weight)
    else:
        r = {"cosyvoice": cosyvoice, "moss": moss}[engine].remote(spec)
    open(out, "wb").write(r.pop("wav"))
    open(out + ".json", "w", encoding="utf-8").write(json.dumps(r, indent=1))
    print(json.dumps({k: v for k, v in r.items() if k != "manifest"}, indent=1))
