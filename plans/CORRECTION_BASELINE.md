# Correction baseline (2026-12-31)

Owner, 2026-12-31: "count the correction". How often the owner had to correct, repeat or push back in a Claude Code session on
this laptop, measured before the context work of 31 Dec (archived plans, repo / page / API / module maps, memory audit, cut rule
files, the "Finish what was asked" rule), so it can be measured again afterwards.

**Rule** (`scripts/correction-baseline/count.py`, committed in `f6c3d0e66` before the first run): an owner-typed message
(not tool output, system notes, summaries or agent prompts) that contains a correcting cue ("no,", "wrong", "I said", "I asked",
"you didn't", "you missed", "ignoring", "why did you", "stop"), a repeating cue ("again", "as I said", "I already") or frustration
("wtf", "ffs", "fighting"). A text match, not a judgement. Only totals are kept here; the repo is public.

## Result

| Month | Sessions | Owner messages | Flagged | Rate |
|---|---:|---:|---:|---:|
| 2026-09 | 2 | 897 | 72 | 8.0% |
| 2026-10 | 2 | 49 | 10 | 20.4% |
| 2026-11 | 14 | 1,070 | 66 | 6.2% |
| 2026-12 | 40 | 817 | 66 | 8.1% |
| **All** | **58** | **2,833** | **214** | **7.6%** |

- **How good the match is.** Two random samples of 40 flagged messages were read on the laptop: 23 and 16 were real
  corrections, repeats or complaints, so about half (40 to 58%) of the flags are real. Most of the rest is pasted material
  (transcripts, Discord threads) that happens to say "again" or "stop". Corrections phrased without a cue are missed and not measured.
- **So, roughly:** 1 owner message in 25 to 30 is a correction. No trend from November to December.
- **Variant, labelled post-hoc** (chosen after seeing the sample, so it is not the headline): pasted blocks stripped first gives
  203 of 2,830 (7.2%), December 7.7%.

## How to measure the change (written before any later session is counted)

Re-run `python scripts/correction-baseline/count.py <transcripts dir> <out.json>` and take only sessions dated after 2026-12-31.
The December baseline is 8.1% on 817 messages; its noise (one binomial standard error) is about 1 point. **Improved** = the rate
in at least 800 later owner messages is below 6.1% (two standard errors under). **No change** = 6.1% to 10.1%. **Worse** = above 10.1%.
Same rule, unchanged; the precision check (a read of 40 flagged messages) is repeated and reported beside it.

## Causes (rule written 2026-12-31, before any message is sorted)

Owner, 2026-12-31: "Yeah" to sorting the corrections by cause, so the fix goes where the corrections are. Every flagged message
from the baseline (214) is read on the laptop with the assistant message just before it, and given **one main cause**:

| Code | Cause |
|---|---|
| A | **Part of the ask dropped**: something the owner asked for was not done or not answered |
| B | **Own agenda**: the session answered a different question or drifted to its own priorities |
| C | **Misread**: the session misunderstood what the owner meant (a word, a short reply, a reference) |
| D | **Old thing back**: a parked, decided, retired or disproved item came back (from memory, plans, notes or a summary) |
| E | **Overclaim**: called something fixed, checked, working or a result when it was not |
| F | **Hard to follow**: too long, too technical, or unclear |
| G | **Broke a standing rule or decision**: did something the owner had ruled out, or acted without the yes it needed |
| H | **Did it wrong**: the work itself had a fault (a bug, a wrong number, a wrong page or link) |
| X | **Not a correction**: the cue matched pasted material or an ordinary use of the word |

Ties go to the earlier letter that fits. Sorted by readers given only this table, the owner message and the assistant message
before it. Reported as totals per cause (excluding X), with the share of X as the match's precision. Owner words stay on the laptop.

### Result (sorted 2026-12-31)

196 flagged messages (the baseline's flags up to the moment it was taken, 13:40 UTC) were sorted by two readers, 98 each, given
only the table above and the two texts. 61 of the 196 codes are marked low confidence. A hand check of 14 codes agreed with 13;
the one disagreement was a new request coded as a fault.

| Cause | Count | Share of real corrections |
|---|---:|---:|
| H Did it wrong (a bug, a wrong number, a wrong page, a fault in a recording) | 23 | 29% |
| C Misread what the owner meant | 18 | 23% |
| A Part of the ask dropped | 16 | 20% |
| B Own agenda / drifted | 7 | 9% |
| G Broke a standing rule or decision | 7 | 9% |
| F Hard to follow | 4 | 5% |
| E Overclaim | 3 | 4% |
| D Old thing brought back | 1 | 1% |
| **Real corrections** | **79** | |
| X Not a correction (pasted material, ordinary use of the word) | 117 | |

- **Precision of the keyword match:** 79 of 196, 40%: lower than the earlier sample read (about half).
- **What it points to.** Three causes carry 72%: the work had a fault (H), the owner was misread (C), part of the ask was dropped (A).
  An old item coming back (D) is rare, so stale notes and plans are not the main problem, whatever the 31 Dec tidy assumed.
- **Fixes, 2026-12-31:** for C, a one-line read-back of a short or two-way reply, and `plans/GLOSSARY.md` (root `CLAUDE.md`,
  "Finish what was asked"). For A, the checklist rule of the same day. For H, the push guard now runs the tests of the files
  being pushed; nothing yet checks a page, a number or a recording by eye before it is called done.
- **Caveats:** two readers with different leanings (one coded more C, the other more A and H), 31% low confidence, and causes
  read from two texts only. The re-measure counts the rate; re-sort the later flags with this same table to see if the mix moves.
