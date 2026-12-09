# vibevoice_modal.py: voice a multi-speaker podcast script with VibeVoice (Microsoft, MIT weights) on a rented Modal GPU.
# The laptop has no NVIDIA card, so the model runs on Modal and only the finished WAV comes back.
#   modal run vibevoice_modal.py --script scene.txt --out scene.wav [--voices Alice,Carter,Maya,Frank] [--model 7B|1.5B]
# Script lines look like "Speaker 1: ...". Speaker N takes the Nth voice in --voices.
import modal

app = modal.App("helix-vibevoice")
weights = modal.Volume.from_name("vibevoice-weights", create_if_missing=True)
MODELS = {"7B": "vibevoice/VibeVoice-7B", "1.5B": "microsoft/VibeVoice-1.5B"}

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "ffmpeg")
    .pip_install("torch==2.6.0", "torchaudio==2.6.0", index_url="https://download.pytorch.org/whl/cu124")
    .run_commands("git clone --depth 1 https://github.com/vibevoice-community/VibeVoice.git /opt/VibeVoice",
                  "pip install -e /opt/VibeVoice huggingface_hub[hf_transfer]",
                  # flash attention: the model card says only flash_attention_2 is fully tested; sdpa may sound worse
                  "pip install https://github.com/Dao-AILab/flash-attention/releases/download/v2.7.4.post1/flash_attn-2.7.4.post1+cu12torch2.6cxx11abiFALSE-cp311-cp311-linux_x86_64.whl")
    .env({"HF_HUB_ENABLE_HF_TRANSFER": "1", "HF_HOME": "/weights/hf"})
)


@app.function(image=image, gpu="L40S", volumes={"/weights": weights}, timeout=3600)
def voice(script: str, voices: list[str], model: str = "7B", cfg_scale: float = 1.3, steps: int = 10, audition: bool = False, parts: list | None = None) -> dict:
    import glob, io, os, time, torch, numpy as np, soundfile as sf
    from vibevoice.modular.modeling_vibevoice_inference import VibeVoiceForConditionalGenerationInference
    from vibevoice.processor.vibevoice_processor import VibeVoiceProcessor

    path = MODELS[model]
    t0 = time.time()
    proc = VibeVoiceProcessor.from_pretrained(path)
    try:
        m = VibeVoiceForConditionalGenerationInference.from_pretrained(path, torch_dtype=torch.bfloat16, device_map="cuda", attn_implementation="flash_attention_2")
        attn = "flash_attention_2"
    except Exception:
        m = VibeVoiceForConditionalGenerationInference.from_pretrained(path, torch_dtype=torch.bfloat16, device_map="cuda", attn_implementation="sdpa")
        attn = "sdpa"
    weights.commit()
    m.eval(); m.set_ddpm_inference_steps(num_steps=steps)
    load_s = time.time() - t0

    # a voice is a built-in demo name (Alice, Carter...) or "vctk:p226" (a British VCTK reference built by vctk_refs_modal.py)
    bank = {os.path.basename(p).split("_")[0].split("-")[-1].lower(): p for p in glob.glob("/opt/VibeVoice/demo/voices/*.wav")}
    def ref(v):
        kind, _, name = v.partition(":")
        if kind.lower() in ("vctk", "lv", "ami"): return f"/weights/refs/{kind.lower()}/{name}.wav"
        return bank[v.lower()]

    def say(text, vs):
        inputs = proc(text=[text.replace("’", "'").strip()], voice_samples=[[ref(v) for v in vs]], padding=True, return_tensors="pt", return_attention_mask=True)
        inputs = {k: (v.to("cuda") if torch.is_tensor(v) else v) for k, v in inputs.items()}
        out = m.generate(**inputs, max_new_tokens=None, cfg_scale=cfg_scale, tokenizer=proc.tokenizer,
                         generation_config={"do_sample": False}, verbose=False, is_prefill=True)
        return out.speech_outputs[0].float().cpu().numpy().squeeze()

    def say_with(text, vs, cfg):
        inputs = proc(text=[text.replace("’", "'").strip()], voice_samples=[[ref(v) for v in vs]], padding=True, return_tensors="pt", return_attention_mask=True)
        inputs = {k: (v.to("cuda") if torch.is_tensor(v) else v) for k, v in inputs.items()}
        out = m.generate(**inputs, max_new_tokens=None, cfg_scale=float(cfg), tokenizer=proc.tokenizer,
                         generation_config={"do_sample": False}, verbose=False, is_prefill=True)
        return out.speech_outputs[0].float().cpu().numpy().squeeze()

    def flow(a, sr=24000, max_gap=0.28):
        """Cap every silence at max_gap seconds, so turns follow on like real talk instead of waiting."""
        win = int(sr * 0.02); n = len(a) // win
        e = np.sqrt(np.mean(a[: n * win].reshape(n, win) ** 2, axis=1))
        quiet = e < max(e.max() * 0.03, 1e-4); keep, run = [], 0
        for i in range(n):
            run = run + 1 if quiet[i] else 0
            if run * win <= max_gap * sr: keep.append(a[i * win:(i + 1) * win])
        return np.concatenate(keep) if keep else a

    def wav(a):
        a = flow(a)
        buf = io.BytesIO(); sf.write(buf, a, 24000, format="WAV"); return buf.getvalue()

    t1 = time.time()
    if audition:   # one line per voice, each voice on its own, so voices can be judged one by one
        clips = {v: wav(say(f"Speaker 1: {script}", [v])) for v in voices}
        return {"clips": clips, "load_s": load_s, "gen_s": time.time() - t1, "attn": attn, "model": path}
    if parts:      # an episode: [[script, [voices]], ...], one model load, one WAV per part (chapter)
        # a part may carry a third item, its own cfg_scale: the re-voice of a part that failed the transcript check (decoding is greedy, so the same
        # settings would give the same audio; 2026-12-09)
        wavs = [wav(say_with(p[0], p[1], p[2] if len(p) > 2 else cfg_scale)) for p in parts]
        return {"wavs": wavs, "load_s": load_s, "gen_s": time.time() - t1, "attn": attn, "model": path}
    audio = say(script, voices)
    return {"wav": wav(audio), "seconds": len(audio) / 24000, "load_s": load_s, "gen_s": time.time() - t1, "attn": attn, "model": path}


@app.local_entrypoint()
def main(script: str, out: str, voices: str = "Alice,Carter,Maya,Frank", model: str = "7B", audition: bool = False, parts: bool = False):
    text = open(script, encoding="utf-8").read()
    if parts:      # script is a JSON list [[text, [voices]], ...]; out is a folder; writes part_000.wav ... and done.json
        import json, os
        r = voice.remote("", [], model, parts=json.loads(text))
        os.makedirs(out, exist_ok=True)
        for i, b in enumerate(r["wavs"]):
            open(os.path.join(out, f"part_{i:03d}.wav"), "wb").write(b)
        json.dump({k: r[k] for k in ("load_s", "gen_s", "attn", "model")} | {"parts": len(r["wavs"])}, open(os.path.join(out, "done.json"), "w"))
        print(f"{len(r['wavs'])} parts in {r['gen_s']:.1f} s ({r['attn']}) -> {out}")
        return
    vs = [v.strip() for v in voices.split(",")]
    if audition:   # out is a folder; one WAV per voice
        import os
        r = voice.remote(text.strip(), vs, model, audition=True)
        os.makedirs(out, exist_ok=True)
        for v, b in r["clips"].items():
            open(os.path.join(out, v.replace(":", "_") + ".wav"), "wb").write(b)
        print(f"{len(r['clips'])} auditions in {r['gen_s']:.1f} s -> {out}")
        return
    r = voice.remote(text, vs, model)
    open(out, "wb").write(r["wav"])
    print(f"{r['model']} ({r['attn']}): {r['seconds']:.1f} s of audio, generated in {r['gen_s']:.1f} s, load {r['load_s']:.1f} s -> {out}")
