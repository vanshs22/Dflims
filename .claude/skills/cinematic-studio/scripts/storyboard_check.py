#!/usr/bin/env python3
"""Gate between storyboard and code. Usage: storyboard_check.py <project> | --self-test"""
import json, sys
from pathlib import Path

MOVES = {'dolly-in', 'dolly-out', 'track', 'orbit', 'crane', 'push-through', 'whip', 'macro', 'hold'}
FIELDS = ('see', 'action', 'camera', 'target', 'size', 'change')

def check(script, board):
    bad, shots = [], board.get('shots', [])
    if not script.get('sources'): bad.append('script.json has no sources')
    for i in sorted(set(range(len(script['lines']))) - {s.get('line') for s in shots}): bad.append(f'line {i} has no shot')
    prev = None
    for s in shots:
        n = s.get('id', '?')
        bad += [f'{n}: missing "{f}"' for f in FIELDS if not str(s.get(f, '')).strip()]
        if s.get('camera') and s['camera'] not in MOVES: bad.append(f'{n}: unknown camera "{s["camera"]}"')
        if not 0.7 <= s.get('dur', 0) <= 8: bad.append(f'{n}: dur must be 0.7-8 s')
        key = (s.get('size'), str(s.get('target', '')).lower())
        if key == prev: bad.append(f'{n}: same size and target as the shot before')
        prev = key
    return bad

def self_test():
    script = {'sources': ['x'], 'lines': [{}, {}]}
    shot = dict(id='S1', line=0, dur=2, see='a', action='b', camera='hold', target='cup', size='close', change='c')
    assert check(script, {'shots': [shot, {**shot, 'id': 'S2', 'line': 1, 'size': 'wide'}]}) == []
    got = check(script, {'shots': [shot, {**shot, 'id': 'S2', 'camera': 'zoom'}]})
    assert any('line 1' in e for e in got) and any('unknown camera' in e for e in got) and any('same size' in e for e in got), got
    print('self-test OK')

if __name__ == '__main__':
    if sys.argv[1] == '--self-test': self_test()
    else:
        p = Path(sys.argv[1])
        errs = check(json.loads((p / 'script.json').read_text()), json.loads((p / 'storyboard.json').read_text()))
        print('\n'.join(errs) or 'STORYBOARD OK'); sys.exit(1 if errs else 0)
