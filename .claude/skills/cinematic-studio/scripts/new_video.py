#!/usr/bin/env python3
"""New project from the engine template. Usage: new_video.py <name> [--studio work/studio/zackd]"""
import argparse, shutil
from pathlib import Path

ap = argparse.ArgumentParser(); ap.add_argument('name'); ap.add_argument('--studio', default='work/studio/zackd'); a = ap.parse_args()
studio = Path(a.studio).resolve(); dest = studio / 'projects' / a.name
if not (studio / 'engine').is_dir(): raise SystemExit('engine missing: run scripts/setup.py first')
if (dest / 'tools').exists(): raise SystemExit(f'{dest} already exists')
shutil.copytree(studio / 'engine', dest, dirs_exist_ok=True, ignore=shutil.ignore_patterns('assets', '*.wav', 'lines.json', 'words.*', 'cues.json'))
try: (dest / 'assets').symlink_to(studio / 'assets/shared')
except OSError: shutil.copytree(studio / 'assets/shared', dest / 'assets', dirs_exist_ok=True)  # shortcut: no symlinks here, so later shared assets need a new copy
(dest / 'data').mkdir(exist_ok=True)
print(dest)
