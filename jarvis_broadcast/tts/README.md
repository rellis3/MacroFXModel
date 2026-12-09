# Podcast voices: VibeVoice on Modal

The podcast's four hosts are voiced by VibeVoice-7B (Microsoft, MIT weights). The laptop has no NVIDIA card, so the model runs on a rented Modal GPU (an L40S).

**Where it runs**
- The laptop copy is `C:\Users\relli\JarvisBroadcast\tts\`.
- It has its own `.venv` holding the Modal client and kokoro-onnx. Never install these into the recorder's `.venv-local`.
- The Modal token is in `~/.modal.toml` (workspace rellis3).

**Files**

| File | What it does |
|---|---|
| `vibevoice_modal.py` | Voices a script: `--script x.txt --out x.wav --voices a,b,c,d`. With `--parts`, voices a whole episode in one call (used by `podcast_vv.py`). With `--audition`, voices one line per voice. |
| `vctk_refs_modal.py` | Builds the English reference voices from the VCTK corpus (Edinburgh CSTR, CC BY 4.0, speakers recorded with consent). |
| `tighten_refs_modal.py` | Cuts the gaps inside a reference to 0.12 s. VibeVoice copies the pacing of its reference, so gappy references gave choppy pauses. |

**The cast** (owner, 2026-12-08) is set in `../podcast_vv.py`:

| Host | Role | VCTK speaker | Voice |
|---|---|---|---|
| Sophie | host | p276 | woman, Oxford |
| Tom | quant | p243 | man, London |
| Hannah | macro | p268 | woman, Southern England |
| Graham | sceptic | p232 | man, Southern England |
| guest | | p254 | man, Surrey |

**Who is on which show** is set once in `js/jarvis/helixPodcastPublic.js` (`SHOWS`, `PEOPLE`): the player shows it, and the script writer reads it.

**Cost and speed:** about 1 s of GPU time per second of speech (roughly 50p for an 8-minute episode). The Starter plan includes about $30 a month of free compute.

**On for every podcast since 9 Dec 2026** (owner: all podcasts the way the gold episode was made). VibeVoice sometimes ad-libs, babbles or swears (8 Dec: an ad-libbed "ah shit"), so after voicing, `podcast_vv.render` sends every chapter to Whisper large-v3 (`whisper_modal.py --parts`) and compares what was heard with the script (`podcast_vv.check`: under 85% of words lining up, a run of 4+ words added, dropped or changed, or a swear word not in the script fails the chapter). A failed chapter is voiced once more at cfg_scale 1.6 (decoding is greedy, so the same settings repeat the same audio) and checked again; if any chapter still fails, the episode uses the free Edge voices instead. The results are in `vv_qa.json` in the episode folder. `HELIX_PODCAST_EDGE=1` forces the free voices.

The scripts are written for the cast by the server (`CAST` and `ROLES` in `js/jarvis/helixPodcastCore.js`: flash Sophie, Hannah, Tom; weekly all four; daily Sophie, Tom). The older HOST/ANALYST names become Sophie and Tom.

**If it fails:** `podcast_build.py` falls back to the free voices for that episode and does not retry. Set `HELIX_PODCAST_EDGE=1` to force the free voices.
