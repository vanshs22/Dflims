#!/usr/bin/env python3
"""Docs stay small and complete: SKILL.md < 4 KB, every card < 2 KB, no backticked name of the old film-file.md lost, no card out of reach."""
import pathlib, re, subprocess, sys
SKILL = pathlib.Path(__file__).resolve().parent.parent
OLD = '768e790:.claude/skills/cinematic-studio/references/film-file.md'   # the last one-file version
ticks = lambda t: set(re.findall(r'`([^`\n]+)`', re.sub(r'(?ms)^```.*?^```', '', t)))
cards = {p.stem: p.read_text() for p in (SKILL / 'references/cards').glob('*.md')}
index = ''.join((SKILL / f).read_text() for f in ('SKILL.md', 'references/film-file.md', 'references/crew.md'))
old = ticks(subprocess.check_output(['git', '-C', str(SKILL), 'show', OLD], text=True))
have = ticks('\n'.join(cards.values()))
bad = [f'{f.name}: {f.stat().st_size} bytes, limit {n}' for f, n in [(SKILL / 'SKILL.md', 4096), *((SKILL / f'references/cards/{c}.md', 2048) for c in cards)] if f.stat().st_size >= n]
bad += [f'in no card: `{t}`' for t in sorted(old - have)]
bad += [f'card {c} is named in neither SKILL.md, film-file.md nor crew.md' for c in cards if not c.startswith('tpl_') and not re.search(rf'(?<![\w-]){re.escape(c)}(\.md| \|)', index)]
assert len(old) > 200, 'the backtick scan of the old file found too little'
print('\n'.join(bad) or f'CARDS OK: {len(cards)} cards, {len(old)} names kept')
sys.exit(bool(bad))
