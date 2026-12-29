"""python -m pytest jarvis_broadcast/test_podcast_cues.py. The transcript with speakers: script lines lined up with what Whisper heard."""
import podcast_cues as PQ

LINES = [['SOPHIE', "OK, so here's the strangest thing. Nobody knows what those rates are."], ['TOM', 'Just gone.'], ['SOPHIE', "It's Tuesday 29 December. Tom, quick version?"]]
HEARD = [{'start': 0.0, 'end': 2.0, 'text': "Okay, so here's the strangest thing."}, {'start': 2.4, 'end': 4.4, 'text': 'Nobody knows what those rates are.'},
         {'start': 5.0, 'end': 5.6, 'text': 'Just gone.'}, {'start': 6.0, 'end': 8.0, 'text': "It's Tuesday the 29th of December."}, {'start': 8.2, 'end': 9.0, 'text': 'Tom, quick version?'}]


def test_sentences_split_at_full_stops_not_inside_numbers_or_initials():
    assert PQ.sentences('Rates rose 2.75 percent. The U.S. dollar fell! Why?  "Because." OK.') == ['Rates rose 2.75 percent.', 'The U.S. dollar fell!', 'Why?', '"Because."', 'OK.']
    assert PQ.sentences('') == [] and PQ.sentences('  one line  ') == ['one line']


def test_each_sentence_gets_its_speaker_and_the_time_it_was_heard():
    c = PQ.part_cues(LINES, HEARD)
    assert [x['s'] for x in c] == ['Sophie', 'Sophie', 'Tom', 'Sophie', 'Sophie']
    assert [x['x'] for x in c][2:4] == ['Just gone.', "It's Tuesday 29 December."], 'the text is the script as written, never what Whisper wrote'
    assert [x['t'] for x in c] == [0.0, 2.4, 5.0, 6.0, 8.2]


def test_word_times_are_used_when_whisper_sends_them():
    heard = [{'start': 0.0, 'end': 3.0, 'text': 'Just gone. Looks like magic.', 'words': [[0.1, 0.4, 'Just'], [0.4, 0.8, 'gone.'], [1.9, 2.2, 'Looks'], [2.2, 2.5, 'like'], [2.5, 3.0, 'magic.']]}]
    c = PQ.part_cues([['TOM', 'Just gone.'], ['SOPHIE', 'Looks like magic.']], heard)
    assert [(x['s'], x['t']) for x in c] == [('Tom', 0.1), ('Sophie', 1.9)]


def test_a_sentence_whisper_missed_sits_between_its_neighbours_and_time_never_runs_backwards():
    heard = [{'start': 1.0, 'end': 2.0, 'text': 'First one here.'}, {'start': 6.0, 'end': 7.0, 'text': 'Third one here.'}]
    c = PQ.part_cues([['TOM', 'First one here. Something unheard entirely. Third one here.']], heard)
    assert c[0]['t'] == 1.0 and c[2]['t'] == 6.0 and c[0]['t'] < c[1]['t'] < c[2]['t']
    assert PQ.part_cues(LINES, []) == [] and PQ.part_cues([], HEARD) == []


def test_unheard_takes_are_spread_by_length_and_keep_their_speakers():
    c = PQ.even_cues([['SOPHIE', 'Ten chars.'], ['TOM', 'Ten chars.']], 10.0)
    assert [(x['s'], x['t']) for x in c] == [('Sophie', 0.0), ('Tom', 5.0)]


def test_episode_clock_adds_each_takes_start_less_its_front_trim_and_falls_back_when_times_do_not_fit():
    items = [{'kind': 'intro', 'start': 0, 'dur': 4}, {'kind': 'line', 'index': 0, 'start': 4.0, 'dur': 9.0}, {'kind': 'sting', 'start': 13.6, 'dur': 1.6},
             {'kind': 'line', 'index': 1, 'start': 15.2, 'dur': 4.0}, {'kind': 'line', 'index': 2, 'start': 19.5, 'dur': 2.0}]
    segs = [{'speaker': 'SOPHIE', 'text': 'x', 'lines': LINES, 'cues': PQ.part_cues(LINES, HEARD)},
            {'speaker': 'CLIP', 'text': 'Markets fell. Then they rose.'},                                        # Helix's clip: no heard times, one voice
            {'speaker': 'TOM', 'text': 'Short.', 'lines': [['TOM', 'Short.']], 'cues': [{'t': 50.0, 's': 'Tom', 'x': 'Short.'}]}]   # times from another take
    c = PQ.episode_cues(items, segs, [0.2, 0.0, 0.0])
    assert c[0] == {'t': 4.0, 's': 'Sophie', 'x': "OK, so here's the strangest thing."} and c[2]['t'] == 8.8, 'start 4.0 + 5.0 heard - 0.2 trimmed'
    assert [(x['s'], x['t']) for x in c[5:]] == [('Helix', 15.2), ('Helix', 17.06), ('Tom', 19.5)]
    assert all(a['t'] <= b['t'] for a, b in zip(c, c[1:])) and PQ.speakers(c) == ['Sophie', 'Tom', 'Helix']
