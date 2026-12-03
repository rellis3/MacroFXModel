# Credit default swaps explained from zero (Oracle, Microsoft, Nvidia)

| | |
|---|---|
| Lane / source | informational / jessinskip |
| Speaker(s) | JS = Jessinskip |
| URL | https://www.facebook.com/share/v/1DkMFDdTcY/ |
| ReelScribe id | j5744m6zg3nybm3nmbpzdvg3tx8kdear · 6:28 |
| Recorded | posted 2026-12-03 (her figures are "as of November 2026") |
| Processed | 2026-12-03 (research hub drop box, no owner note) |

## Lesson
JS explains a credit default swap (CDS) to someone who doesn't know what a bond is. A company borrows by selling
bonds. Her example is an Oracle 5.2% bond issued September 2025, due 2035. When the bond's price falls, its yield
rises. A CDS lets the bondholder pass on just the default risk. The **protection buyer** pays a quarterly premium. The
**protection seller** takes that income and, if the issuer defaults, pays the buyer's loss (face value minus what is
recovered; the market usually assumes about 40% recovery). Five years is the standard term. The premium is quoted as
a spread in basis points. How to read it: compare the level against peers (Microsoft 49 bp, Nvidia 143 bp, Oracle
371 bp for 5-year protection), watch how fast it widens (Oracle about 76 → 371 bp in a year), and read the CDS curve
like a yield curve (when short-dated protection costs more than long-dated, the curve is inverted and the risk is near-term).

## Approach
- **Question**: is credit risk rising for a name, and is it rising faster than for its peers? "That's when we find out if
  things are bubbly."
- **Evidence**: one snapshot of three names, plus one year-on-year change. This is a reading guide, not a test.
- **Habit**: always read a credit gauge three ways: the level against peers, the speed of change, and the shape of the curve.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Bond price down = yield up: "that's why these work inversely" (JS) | mechanism | Textbook; Theory Lab `bond-pricing-ytm` covers it. Caveat below |
| 2 | Buyer pays a quarterly premium, seller pays the loss on default, recovery ~40%, 5y most common (JS) | mechanism | Textbook (ISDA standard terms); no desk test applies |
| 3 | "The wider that the spread is … the more risk that's associated with it"; read level vs peers, speed of widening, curve shape (JS) | mechanism | PARTLY ON FILE at **index** level only: `credit-leads-equities` NULL (Moody's Baa-Aaa / Baa-Treasury do not lead NAS100/SPX at 1–20 sessions, direction or vol); `mv-creditstack-range` CONTEXT; `bounce-confirmation` UNDERPOWERED. **Single-name CDS is a different object and UNTESTED**: we have no single-name CDS feed |
| 4 | Rising credit risk is how you find out "if things are bubbly, like gonna pop" (JS, about AI names) | mechanism / view | UNTESTED for single-name CDS. The index-level "credit moves first" version is the NULL above; this differs (single name, AI-capex borrowers, level/speed rather than a 20-day z) |
| 5 | Oracle 5y CDS ~76 → 371 bp in a year; MSFT 49, NVDA 143 (JS, Nov 2026) | dated fact | Not a call; context only |

## What we could learn
- Nothing for method.
- Knowledge worth keeping, which she leaves implicit: **spread ≈ default probability × (1 − recovery)** (the "credit
  triangle"). With 40% recovery, Oracle's 371 bp implies roughly a 6% a year risk-neutral default intensity, Nvidia's
  143 bp about 2.4% and Microsoft's 49 bp about 0.8%. This is the desk's addition, not JS's.
- Teaching caveat: the 6.6% she computes (52 / 787) is the **current yield**. Held to 2035, the yield to maturity is
  about 8.5%, because the bond also gains about $213 back to par. She also says "$50 a year" once where she means $52.
  Fine for a first pass; a lesson should name both yields.

## Research ideas
Not carded. Single-name CDS (the AI-capex borrowers: ORCL, META and so on) is the version that differs from the banked
index-level null, but we have no point-in-time single-name CDS data, and it is paid (Markit / Bloomberg). A free
stand-in (the ORCL bond price, or its spread over Treasuries, from TRACE) would be a new data project, so the owner
would have to want it first. The index version already has a named next step in `credit-leads-equities`: HY OAS →
next-week vol, using HYG/JNK from 2007.

## Routes
- Knowledge -> `education/knowledge/macro.md`: how a CDS works, how to read one (level vs peers, speed, curve), and the
  credit triangle, with its status against the index-level null.
- Teach -> `education/knowledge/LESSON_CANDIDATES.md`: a clear from-zero CDS explainer; Theory Lab has bond pricing and
  mentions CDS in the AIG / systemic-risk lessons, but has no CDS lesson.

## Quotes
- "I wanted to make sure that I can explain credit default swaps to somebody who doesn't even know what a bond is." (0:08)
- "Our goal is to transfer the credit risk away from the buyer into the seller." (2:20)
- "The wider that the spread is, or the bigger this number is, the more risk that's associated with it." (4:47)
- "What we're trying to solve is credit risk rising. That's when we find out if things are bubbly." (4:59)
- "Is it an inverted curve? In which case, that says that there are more near-term risks." (5:50)
