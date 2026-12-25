#!/usr/bin/env python3
"""Fetch the pinned post-processing libraries from npm into the studio (never into git). Needs npm and three r170.
Usage: fetch_libs.py [studio dir, default work/studio/zackd]"""
import hashlib, subprocess, sys, tarfile, tempfile
from pathlib import Path

# name, version, sha1 of the npm tarball, file inside it
LIBS = [('postprocessing', '6.39.6', 'fcc4d2e5501d08a38ed731cb979ccf94f26670a6', 'build/index.js'),
        ('n8ao', '2.1.2', 'a60109cf115d0c1971019e8037924e6cca5d9ad5', 'dist/N8AO.js'),
        ('three-good-godrays', '0.12.2', 'cbf3ba123a5bd84bea23df7d4e3ca989c4245e55', 'build/three-good-godrays.esm.js')]

def fetch(studio):
    out = Path(studio) / 'engine/vendor/libs'; out.mkdir(parents=True, exist_ok=True)
    for name, v, sha, member in LIBS:
        js, stamp = out / f'{name}.js', out / f'{name}.version'
        if js.exists() and stamp.exists() and stamp.read_text() == v: continue
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(['npm', 'pack', f'{name}@{v}', '--silent'], cwd=d, check=True, capture_output=True)
            tgz = next(Path(d).glob('*.tgz'))
            if hashlib.sha1(tgz.read_bytes()).hexdigest() != sha: raise SystemExit(f'{name}@{v}: the download does not match the pinned checksum')
            with tarfile.open(tgz) as t:
                js.write_bytes(t.extractfile(f'package/{member}').read())
                lic = next((m for m in t.getnames() if m.startswith('package/LICENSE')), None)
                if lic: (out / f'LICENSE-{name}').write_bytes(t.extractfile(lic).read())
        stamp.write_text(v)
    return out

if __name__ == '__main__':
    print(fetch(sys.argv[1] if len(sys.argv) > 1 else 'work/studio/zackd'))
