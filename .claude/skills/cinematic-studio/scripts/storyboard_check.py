#!/usr/bin/env python3
"""Gate between story and code: script + storyboard. Usage: storyboard_check.py <project> | --self-test
Also checks pace against data/lines.json once the voice exists."""
import json, re, sys
from pathlib import Path

MOVES = {'dolly-in', 'dolly-out', 'track', 'orbit', 'crane', 'push-through', 'whip', 'macro', 'hold'}
FIELDS = ('see', 'action', 'camera', 'target', 'size', 'change', 'sound')
TURN = re.compile(r'\b(but|so|then|instead|until|now|except|yet)\b', re.I)
FILLER = re.compile(r'\b(hey|hello|welcome|in this video|subscribe|follow for|let.s dive|did you know)\b', re.I)

def check_script(script, duration=None):
    bad, lines = [], [l['text'] for l in script['lines']]
    words = sum(len(l.split()) for l in lines)
    if not script.get('sources'): bad.append('script has no sources')
    if len(lines[0].split()) > 16: bad.append('hook (line 1) over 16 words')
    if not re.search(r'\b(you|your|if|what|why|how|never|nobody)\b', lines[0], re.I): bad.append('hook does not address the viewer or open a question')
    bad += [f'line {i}: filler "{m[0]}"' for i, l in enumerate(lines) if (m := FILLER.search(l))]
    bad += [f'line {i}: over 18 words, split it' for i, l in enumerate(lines) if len(l.split()) > 18]
    if len(lines) > 3 and not any(TURN.search(l) for l in lines[1:]): bad.append('no turn word (but/so/then...): no escalation')
    if duration and not 2.2 <= words / duration <= 3.2: bad.append(f'pace {words / duration:.1f} words/s, want 2.2-3.2')
    return bad

def check(script, board, duration=None):
    bad, shots = check_script(script, duration), board.get('shots', [])
    bad += [f'line {i} has no shot' for i in sorted(set(range(len(script['lines']))) - {s.get('line') for s in shots})]
    prev = None
    for s in shots:
        n = s.get('id', '?')
        bad += [f'{n}: missing "{f}"' for f in FIELDS if not str(s.get(f, '')).strip()]
        if s.get('camera') and s['camera'] not in MOVES: bad.append(f'{n}: unknown camera "{s["camera"]}"')
        if not 0.7 <= s.get('dur', 0) <= 4.5: bad.append(f'{n}: dur must be 0.7-4.5 s')
        key = (s.get('size'), str(s.get('target', '')).lower())
        if key == prev: bad.append(f'{n}: same size and target as the shot before')
        prev = key
    if len(shots) > 3:
        if len({s.get('size') for s in shots}) < 3: bad.append('fewer than 3 shot sizes')
        if len({s.get('camera') for s in shots}) < 3: bad.append('fewer than 3 camera moves')
    return bad

def self_test():
    script = {'sources': ['x'], 'lines': [{'text': 'If you jump'}, {'text': 'you land'}]}
    shot = dict(id='S1', line=0, dur=2, see='a', action='b', camera='hold', target='cup', size='close', change='c', sound='pop')
    assert check(script, {'shots': [shot, {**shot, 'id': 'S2', 'line': 1, 'size': 'wide'}]}) == []
    got = check(script, {'shots': [shot, {**shot, 'id': 'S2', 'camera': 'zoom'}]})
    assert any('line 1' in e for e in got) and any('unknown camera' in e for e in got) and any('same size' in e for e in got), got
    bad = check_script({'lines': [{'text': 'Hey welcome back'}]}, duration=10)
    assert any('filler' in e for e in bad) and any('pace' in e for e in bad) and any('sources' in e for e in bad), bad
    print('self-test OK')

if __name__ == '__main__':
    if sys.argv[1] == '--self-test': self_test()
    else:
        p = Path(sys.argv[1]); t = p / 'data/lines.json'
        errs = check(json.loads((p / 'script.json').read_text()), json.loads((p / 'storyboard.json').read_text()),
                     json.loads(t.read_text())['duration'] if t.exists() else None)
        print('\n'.join(errs) or 'STORYBOARD OK'); sys.exit(1 if errs else 0)
