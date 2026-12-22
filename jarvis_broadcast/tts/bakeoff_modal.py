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

GAP_S = 0.28          # the pause dropped between turns when an engine voices one line at a time
TORCH = ["torch==2.6.0", "torchaudio==2.6.0"]
CUDA = "https://download.pytorch.org/whl/cu124"


def _refs(spec):
    """{'SOPHIE': '/weights/refs/vctk/p276_tight.wav', ...} from the voices list."""
    out = {}
    for seat, v in zip(spec["order"], spec["voices"]):
        name = v.split(":", 1)[1] if ":" in v else v
        out[seat] = f"/weights/refs/vctk/{name}.wav"
    return out


def _join(pieces, sr, gap_s=GAP_S):
    """Concatenate per-line audio with a short gap; returns (wav, manifest)."""
    import numpy as np
    gap = np.zeros(int(gap_s * sr), dtype=np.float32)
    out, man, t = [], [], 0.0
    for seat, a in pieces:
        a = np.asarray(a, dtype=np.float32).reshape(-1)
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
    for seat, text in spec["lines"]:
        w = m.generate(text, audio_prompt_path=refs[seat], exaggeration=exaggeration, cfg_weight=cfg_weight)
        a = w.squeeze(0).detach().cpu().numpy() if isinstance(w, torch.Tensor) else np.asarray(w).reshape(-1)
        pieces.append((seat, a))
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


@app.function(image=reftext_image, gpu="L4", volumes={"/weights": weights}, timeout=1800)
def reftext(names: str, head_s: float = 9.0) -> dict:
    # a comma-separated string, not a list: `modal run x::reftext` cannot parse a bare `list` annotation
    """{'p276_tight': {'text': ..., 'clip': '/weights/refs/vctk/p276_head.wav'}}: the first head_s of each reference, and its words."""
    import json, os, soundfile as sf
    from faster_whisper import WhisperModel
    m = WhisperModel("large-v3", device="cuda", compute_type="float16")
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
        "pip install -r /opt/CosyVoice/requirements.txt || pip install hyperpyyaml onnxruntime-gpu librosa soundfile "
        "conformer diffusers lightning transformers modelscope huggingface_hub[hf_transfer] WeTextProcessing inflect",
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
    cache = {}
    for seat, path in refs.items():
        n = path.split("/")[-1].replace(".wav", "")
        h = heads[n]
        w, sr = torchaudio.load(h["clip"])
        if sr != 16000:
            w = torchaudio.transforms.Resample(sr, 16000)(w)
        cache[seat] = (h["text"], w)
    for seat, text in spec["lines"]:
        ptext, pw = cache[seat]
        got = [o["tts_speech"] for o in m.inference_zero_shot(text, ptext, pw, stream=False)]
        a = torch.cat(got, dim=1).squeeze(0).cpu().numpy() if got else np.zeros(1, dtype=np.float32)
        pieces.append((seat, a))
    wav, man = _join(pieces, m.sample_rate)
    sf.write("/tmp/out.wav", wav, m.sample_rate)
    return {"engine": "cosyvoice2", "sr": m.sample_rate, "load_s": round(load_s, 1), "gen_s": round(time.time() - t1, 1),
            "secs": round(len(wav) / m.sample_rate, 1), "manifest": man, "wav": open("/tmp/out.wav", "rb").read()}


@app.local_entrypoint()
def main(lines: str, out: str, engine: str = "chatterbox"):
    spec = json.loads(open(lines, encoding="utf-8").read())
    fn = {"chatterbox": chatterbox, "cosyvoice": cosyvoice}[engine]
    r = fn.remote(spec)
    open(out, "wb").write(r.pop("wav"))
    open(out + ".json", "w", encoding="utf-8").write(json.dumps(r, indent=1))
    print(json.dumps({k: v for k, v in r.items() if k != "manifest"}, indent=1))
