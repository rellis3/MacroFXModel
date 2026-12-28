# Owner decisions

The owner's standing decisions, one row each, newest first. Read this before you change, build or run anything it covers.
When the owner says "going forward", "from now on", "use this for all" or picks between options, the session writes the row here
in the same turn, before any other work. A decision stands until the owner changes it here. A session never re-asks it, and a
handoff or summary never downgrades it to "unconfirmed".

Status: DONE (built and live), TO BUILD (decided, not built yet: whoever touches the area builds it or says why not), CHANGED (replaced by a later row).

| Date | Area | Decision (owner's words where possible) | Status | Where it lives / what is left |
|---|---|---|---|---|
| 2026-12-28 | Podcast voices: when Chatterbox fails | Once Chatterbox is the default, VibeVoice is off. Edge is only a last resort when Chatterbox cannot run at all, and then the episode is **held** and a failure note sent, never published on Edge (or VibeVoice) in its place. A chapter that misses the transcript check after one re-voice keeps its better Chatterbox take; it does not change the engine. | TO BUILD (in code with the Chatterbox rollout) | `podcast_build.voice_engine` ('hold' when Chatterbox is not set up), `podcast_cb.render` (raises only when Chatterbox cannot run; the builder then holds). VibeVoice or Edge only by hand: `HELIX_PODCAST_ENGINE=vibevoice|edge`. |
| 2026-12-22 | Podcast voices | Chatterbox (Resemble AI, open source, on Modal) replaces VibeVoice for **all** podcasts: "I think we should use this going forward for all podcasts. Sounds better quality and no random sounds." Chosen after the 22 Dec bake-off (VibeVoice: screeches, a scream at 10:40, a host changing accent). Conditions: Helix said as a word, numbers and NULL read like a person (fixed in `jarvis_broadcast/podcast_speak.py`). | TO BUILD (missed 22 to 28 Dec, see note) | Only the 21 Dec Market Profile was re-voiced on Chatterbox. `podcast_build.py` still voices with VibeVoice, falling back to the free Edge voices. Left to do: Chatterbox as the engine in `podcast_build.py` for every show, the Whisper transcript check on its takes, `podcast_speak.py` normalising the text, the runtime copy at `C:\Users\relli\JarvisBroadcast` updated. |

Note on the podcast row: the 22 Dec session judged the rollout "its own piece of work", and its handoff summary then recorded it as
"unconfirmed, do not start without the owner's go-ahead". The owner had already given that go. Nothing was built, and the episodes
of 23 to 27 Dec went out on VibeVoice or Edge. The 27 Dec weekly went out entirely on Edge.
