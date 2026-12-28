"""podcast_speak: written script text turned into text a voice engine reads like a person."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from podcast_speak import speakable, KEEP_LETTERS  # noqa: E402


def test_the_show_name_is_one_word():
    # the 21 Dec episode: Chatterbox read "H.E.L.I.X." as letters
    assert speakable('Welcome to H.E.L.I.X. It is Monday.') == 'Welcome to Helix. It is Monday.'
    assert speakable('the H.E.L.I.X. podcast') == 'the Helix podcast'
    assert speakable('HELIX Weekly') == 'Helix Weekly'


def test_verdict_words_in_capitals_are_spoken_not_spelled():
    # "NULL" was heard as "en you ell ell"
    assert speakable('the verdict was NULL') == 'the verdict was null'
    assert speakable('UNDERPOWERED and CONTEXT and VALIDATED') == 'underpowered and context and validated'


def test_real_initialisms_are_left_as_letters():
    for w in ('CFTC', 'US', 'CPI', 'FOMC', 'VIX', 'NQ', 'GBP'):
        assert w in speakable(f'the {w} number'), w
    assert 'CFTC' in KEEP_LETTERS


def test_ok_is_said_as_a_word():
    assert speakable('OK, and then?') == 'okay, and then?'


def test_numbers_are_said_not_spelled():
    assert speakable('2819 days') == 'two thousand eight hundred and nineteen days'
    assert speakable('86 percent') == 'eighty-six percent'
    assert speakable('9.5 percent') == 'nine point five percent'
    assert speakable('1,250 contracts') == 'one thousand two hundred and fifty contracts'


def test_years_are_said_as_years():
    assert speakable('January 2016') == 'January twenty sixteen'
    assert speakable('in 2026') == 'in twenty twenty-six'
    assert speakable('back in 1987') == 'back in nineteen eighty-seven'
    assert speakable('in 2005') == 'in two thousand and five'


def test_ordinals():
    assert speakable('on the 21st') == 'on the twenty-first'
    assert speakable('the 3rd time') == 'the third time'


def test_decimals_keep_their_value():
    assert speakable('0.25 sigma') == 'zero point two five sigma'
    assert speakable('-0.03R') == 'minus zero point zero three R'


def test_it_is_safe_to_run_twice():
    once = speakable('H.E.L.I.X. covers 2819 days, verdict NULL')
    assert speakable(once) == once


def test_ordinary_text_is_untouched():
    s = 'Price got back to yesterday high or its low on about that many days.'
    assert speakable(s) == s


def test_empty_and_odd_input():
    assert speakable('') == ''
    assert speakable(None) == ''


def test_dates_are_said_as_dates_not_numbers():
    # "Monday 21 December" came out as "Monday twenty-one December"
    assert speakable('Monday 21 December') == 'Monday the twenty-first of December'
    assert speakable('on 3 December') == 'on the third of December'
    assert speakable('December 3') == 'December the third'


def test_a_four_digit_year_beside_a_month_stays_a_year():
    assert speakable('January 2016') == 'January twenty sixteen'
    assert speakable('from January 2016 to 2026') == 'from January twenty sixteen to twenty twenty-six'


def test_index_names_keep_their_number_as_a_number():
    assert speakable('the Nasdaq 100') == 'the Nasdaq one hundred'
    assert speakable('the S&P 500') == 'the S&P five hundred'
