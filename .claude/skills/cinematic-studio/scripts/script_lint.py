#!/usr/bin/env python3
"""Check the words before anything is voiced or built. Usage: script_lint.py <film.json> | --self-test
FAIL = a viewer leaves or nothing follows (no hook subject, a plea for likes, narrator talking about themselves).
note = what strong shorts usually do; the writer may have a reason not to."""
import json, re, sys
from pathlib import Path

CTA = re.compile(r'\b(subscribe|follow (me|us|for)|like (and|this|the)|comment (below|down)|part (two|2)|let me know|thanks? for watching)\b', re.I)
SELF = re.compile(r"\b(I|I'm|I've|I'll|my|me)\b")
TURN = re.compile(r'^(but|however|except|until|suddenly|so why)\b', re.I)

EMOJI = re.compile('[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF]')
YOU = re.compile(r"\byou(r|rs|'re|'ll|'d|'ve|rself)?\b", re.I)

def syllables(w):
    w = re.sub(r'[^a-z]', '', w.lower()); n = len(re.findall(r'[aeiouy]+', w)) - (w.endswith('e') and not w.endswith(('le', 'ee')))
    return max(1, n)

def lint(lines, title='', direct=False):
    fails, notes = [], []
    text = ' '.join(lines); sents = [s.strip() for s in re.split(r'(?<=[.?!])\s+', text) if s.strip()]; words = text.split()
    if not sents: return ['there are no words'], []
    for s in sents:
        if CTA.search(s): fails.append(f'"{s}": asks for likes or follows; end on the answer instead')
        if SELF.search(s): fails.append(f'"{s}": the narrator talks about themselves; say "you" or name the thing')
        if len(s.split()) > 26: fails.append(f'"{s[:50]}...": {len(s.split())} words in one sentence; cut it in two (26 at most)')
    first = sents[0]
    if len(first.split()) > 20: fails.append(f'first sentence is {len(first.split())} words; 20 at most, naming the thing')
    if not re.match(r'(if|when)\b', first, re.I): notes.append('the first sentence does not open on "If" or "When" or an action under way' + (' (it is a question)' if first.endswith('?') else ''))
    if not 70 <= len(words) <= 135: notes.append(f'{len(words)} words: at about 170 a minute, 95 to 135 is 35 to 48 seconds (75 to 95 for one mechanism)')
    at, turns = 0, []
    for s in sents:
        if TURN.match(s): turns.append(at / len(words))
        at += len(s.split())
    if not any(.18 <= p <= .5 for p in turns): notes.append('no "but" turn about a quarter to half way in: nothing breaks what the viewer expects')
    grade = .39 * len(words) / len(sents) + 11.8 * sum(map(syllables, words)) / len(words) - 15.59
    if grade > 8: notes.append(f'reading grade {grade:.1f}: use shorter words and sentences (8 or under)')
    if title:
        n, e = len(EMOJI.sub(' ', title).replace('\ufe0f', ' ').split()), len(EMOJI.findall(title))
        if n > 8 or e != 1: notes.append(f'title has {n} words and {e} emoji; at most 8 words and exactly one emoji reads at a glance')
    if direct and (share := sum(bool(YOU.search(x)) for x in sents) / len(sents)) < .25: notes.append(f'"you" is in {share:.0%} of sentences; a what-if or body film puts the viewer in it (1 in 4 or more)')
    return fails, notes

def of_film(F):
    lines = [l['text'] for l in F.get('lines', [])] + [b['say'] for s in F.get('scenes', []) for b in s.get('beats', []) if b.get('say')]   # script.json or film.json
    return lint(lines, F.get('title', ''), F.get('shape') == 'what-if' or bool(F.get('medical')))

def self_test():
    good = ['If you drop a penny off a tower, it heads for the street.', 'You would think it keeps speeding up.', 'But the air pushes back on it.']
    f, _ = lint(good); assert not f, f
    f, n = lint(['Have you ever wondered about pennies?', 'I think so.', 'Subscribe for part two.']); assert len(f) >= 2 and n, (f, n)
    assert not any('title' in x for x in lint(good, 'Drop a penny off a tower 🪙')[1])
    assert all(any('title' in x for x in lint(good, t)[1]) for t in ('No emoji here', 'Two 🪙 of them 🪙', 'one two three four five six seven eight nine 🪙'))
    assert any('"you"' in x for x in lint(['When a coin falls, air pushes back.'], direct=True)[1]) and not any('"you"' in x for x in lint(good, direct=True)[1])
    assert of_film({'lines': [{'text': good[0]}]}) == of_film({'scenes': [{'beats': [{'say': good[0]}]}]})
    assert syllables('penny') == 2 and syllables('made') == 1
    print('SELF-TEST OK')

if __name__ == '__main__':
    if '--self-test' in sys.argv: self_test(); sys.exit()
    f, n = of_film(json.loads(Path(sys.argv[1]).read_text()))
    print('\n'.join(['FAIL ' + x for x in f] + ['note ' + x for x in n]) or 'SCRIPT OK'); sys.exit(1 if f else 0)
