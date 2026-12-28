"""Turn written script text into text a voice engine reads like a person (owner, 2026-12-22).

Chatterbox reads a written line literally. On the 21 Dec episode that meant:
  "H.E.L.I.X."      -> "aitch ee ell eye ex"
  "NULL"            -> "en you ell ell"
  "2819"            -> "two eight one nine"
VibeVoice had the first of these too, which is why podcast_vv.clean() exists (owner, 2026-12-14). This module keeps
that rule and adds the two it does not cover: ALL-CAPS WORDS and NUMERALS.

What it deliberately does NOT change: a genuine initialism stays letters, because "CFTC" and "US" are meant to be
spelled. The list below is what we keep; anything else in capitals is a written convention (a verdict word like NULL
or UNDERPOWERED, a heading) and is lowered so it is spoken as a word.

Nothing here alters meaning: a number keeps its value, and a word keeps its word. It changes spelling, not substance.
Tested in jarvis_broadcast/test_podcast_speak.py.
"""
from __future__ import annotations

import re

from num2words import num2words

# Said as letters on purpose. Everything else in capitals is lowered.
KEEP_LETTERS = {
    'CFTC', 'US', 'UK', 'EU', 'GDP', 'CPI', 'PCE', 'PPI', 'NFP', 'FOMC', 'ECB', 'BOE', 'BOJ', 'SNB', 'RBA', 'RBNZ',
    'BOC', 'VIX', 'ETF', 'ETFS', 'OI', 'GEX', 'IV', 'RV', 'NQ', 'ES', 'FX', 'CFD', 'CFDS', 'ATM', 'OTC', 'QE', 'QT',
    'EUR', 'USD', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD', 'XAU', 'SPX', 'NDX', 'RUT', 'DXY', 'TLT', 'GLD', 'SLV',
    'AI', 'API', 'CEO', 'PMI', 'ISM', 'COT', 'LUFS', 'UTC', 'GMT', 'BST', 'AM', 'PM', 'R', 'P',
}
# Capitalised words that are read better as an ordinary word.
SAY_AS_WORD = {'OK': 'okay', 'OKAY': 'okay'}
MONTHS = ('January|February|March|April|May|June|July|August|September|October|November|December'
          '|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec')


def _year(n: int) -> str:
    """1900-2099 said the way people say a year: twenty twenty-six, nineteen eighty-seven."""
    if 2000 <= n <= 2009:
        return 'two thousand' + ('' if n == 2000 else ' and ' + num2words(n - 2000))
    a, b = divmod(n, 100)
    return f"{num2words(a)} {'hundred' if b == 0 else num2words(b)}" if b else f"{num2words(a)} hundred"


def _number(tok: str) -> str:
    """One numeric token as words. Keeps the value; only the spelling changes."""
    t = tok.replace(',', '')
    try:
        if '.' in t:
            whole, _, frac = t.partition('.')
            w = num2words(int(whole)) if whole not in ('', '-') else 'zero'
            return w + ' point ' + ' '.join(num2words(int(d)) for d in frac)
        n = int(t)
    except ValueError:
        return tok
    if 1900 <= n <= 2099 and len(t) == 4:
        return _year(n)
    return num2words(n).replace(',', '')


def _signed(m) -> str:
    """A matched number with its sign said aloud, so "-0.03R" is not read as a hyphen."""
    return ('minus ' if m.group(1) else '') + _number(m.group(2))


def _caps(word: str) -> str:
    if word in SAY_AS_WORD:
        return SAY_AS_WORD[word]
    if word in KEEP_LETTERS:
        return word
    return word.lower()


def speakable(text: str) -> str:
    """The text a voice engine should be given. Safe to run twice."""
    t = str(text or '')
    # the show's name first, before the all-caps rule can touch it (podcast_vv.clean does the same thing)
    t = re.sub(r'\bH\.E\.L\.I\.X(\.?)(?=(\s*)(.?))',
               lambda m: 'Helix' + ('.' if m.group(1) and (not m.group(3) or m.group(3).isupper()) else ''), t)
    t = re.sub(r'\bHELIX\b', 'Helix', t)
    # ALL-CAPS words -> a word, unless they are meant to be spelled
    t = re.sub(r'\b[A-Z]{2,}\b', lambda m: _caps(m.group(0)), t)
    # DATES before plain numbers: "Monday 21 December" is a day, not the number twenty-one, and
    # "January 2016" is a year, not a day. A one or two digit number beside a month name is the day.
    t = re.sub(rf'\b(\d{{1,2}})\s+({MONTHS})\b',
               lambda m: f"the {num2words(int(m.group(1)), to='ordinal')} of {m.group(2)}", t)
    t = re.sub(rf'\b({MONTHS})\s+(\d{{1,2}})(?!\d)(?!\s*[-/])\b',
               lambda m: f"{m.group(1)} the {num2words(int(m.group(2)), to='ordinal')}", t)
    # ordinals keep their suffix read correctly: 1st, 2nd, 21st
    t = re.sub(r'\b(\d+)(st|nd|rd|th)\b', lambda m: num2words(int(m.group(1)), to='ordinal'), t, flags=re.I)
    # plain numbers, including decimals and thousands separators.
    # NOT \b at the end: "-0.03R" (an R multiple) left the boundary unmatched, so only the "0" was converted and the
    # line came out as "-zero.03R". A number glued to a letter is split with a space instead.
    NUM = r'(?<![A-Za-z\d.])(-?)(\d[\d,]*(?:\.\d+)?)'
    t = re.sub(NUM + r'(?=[A-Za-z])', lambda m: _signed(m) + ' ', t)
    t = re.sub(NUM, _signed, t)
    return ' '.join(t.split())
