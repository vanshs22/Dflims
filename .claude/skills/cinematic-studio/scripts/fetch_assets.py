#!/usr/bin/env python3
"""Fetch free assets into the engine's shared folder. Only fetches what is missing. Every file is logged in CREDITS.json.
  fetch_assets.py bones                    posable arm and leg bones, whole lungs (BodyParts3D, CC BY-SA 2.1 JP: credit it)
  fetch_assets.py sfx                      real sound effects (wyzowl/sfx-kit, CC0)
  fetch_assets.py prop WoodenChair_01 ...  3D props by Poly Haven name (CC0). `props [word]` lists the names
  fetch_assets.py sky <name> ...           HDRI backgrounds from Poly Haven (CC0). `skies [word]` lists the names
  fetch_assets.py texture <name> ...       tiling surface: colour, bump, roughness (Poly Haven, CC0). `textures [word]` lists
  fetch_assets.py music "<Title>"          a track by Kevin MacLeod (CC BY 4.0: credit it). `tracks <mood> [bpm-bpm]` lists
"""
import json, re, shutil, sys, tempfile, urllib.parse, urllib.request, zipfile
from pathlib import Path

ROOT = Path.cwd().resolve()
STUDIO = next((p / 'work/studio/zackd' for p in [ROOT, *ROOT.parents] if (p / 'work/studio/zackd').is_dir()), None)
BP = 'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/'
BONES = {                                  # one rigid piece per rig bone: words that pick its parts in the archive's name list
    'femur': ['{s} femur'], 'shank': ['{s} tibia', '{s} fibula', '{s} patella'], 'foot': ['{s} foot'],
    'humerus': ['{s} humerus'], 'forearm': ['{s} radius', '{s} ulna'], 'hand': ['{s} hand'], 'shoulder': ['{s} scapula', '{s} clavicle'],
}
SFX = 'https://huggingface.co/datasets/wyzowl/sfx-kit/resolve/main/'
UA = {'User-Agent': 'asset-fetcher/1.0'}

def get(url, dest=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        if dest is None: return r.read()
        dest.parent.mkdir(parents=True, exist_ok=True); tmp = dest.with_name(dest.name + '.part')
        with open(tmp, 'wb') as f: shutil.copyfileobj(r, f)
        tmp.rename(dest)

def credit(shared, key, **info):
    f = shared / 'CREDITS.json'; d = json.loads(f.read_text()) if f.exists() else {}
    d[key] = info; f.write_text(json.dumps(d, indent=1, sort_keys=True))

def merge_obj(texts):
    """several OBJ texts -> one (vertex numbers shifted; texture and normal indices dropped)"""
    out, base = [], 0
    for t in texts:
        n = 0
        for ln in t.splitlines():
            if ln.startswith('v '): out.append(ln); n += 1
            elif ln.startswith('f '): out.append('f ' + ' '.join(str(int(p.split('/')[0]) + base) for p in ln.split()[1:]))
        base += n
    return '\n'.join(out) + '\n'

def bones(shared, archive=None):
    want = [(k, s) for k in BONES for s in ('right', 'left')]
    path = lambda k, s: shared / 'anatomy' / f'{k}{s[0].upper()}.obj'
    if all(path(*w).exists() for w in want): return print('bones: already there')
    rows = [l.split('\t') for l in get(BP + 'partof_element_parts.txt').decode().splitlines()[1:]]
    ids = {}
    for _, name, fj in rows: ids.setdefault(name.strip().lower(), set()).add(fj.strip())
    with tempfile.TemporaryDirectory() as td:
        z = Path(archive) if archive else Path(td) / 'bp.zip'
        if not archive: print('bones: downloading 65 MB (once)'); get(BP + 'partof_BP3D_4.0_obj_99.zip', z)
        with zipfile.ZipFile(z) as arc:
            names = {Path(n).stem: n for n in arc.namelist() if n.endswith('.obj')}
            for k, s in want:
                fj = sorted({i for w in BONES[k] for i in ids.get(w.format(s=s), ())} & set(names))
                if not fj: raise SystemExit(f'bones: no parts found for {s} {k}')
                path(k, s).write_text(merge_obj([arc.read(names[i]).decode() for i in fj])); print(f'{path(k, s).name}: {len(fj)} parts')
    credit(shared, 'BodyParts3D', by='The Database Center for Life Science', licence='CC BY-SA 2.1 JP', url='https://lifesciencedb.jp/bp3d/')

def lungs(shared):
    """the archive holds only the airway tree of a lung: grow a smooth lung around it (needs scikit-image)"""
    import numpy as np
    from scipy import ndimage as nd
    from skimage import measure
    for s in 'RL':
        src, out = shared / f'anatomy/lung{s}.obj', shared / f'anatomy/lobe{s}.obj'
        if out.exists() or not src.exists(): continue
        p = np.array([[float(x) for x in l.split()[1:4]] for l in src.open() if l.startswith('v ')]); mm, pad = 3.0, 36; lo = p.min(0) - pad; g = np.zeros(np.ceil((p.max(0) + pad - lo) / mm).astype(int) + 1, bool)
        g[tuple(((p - lo) / mm).astype(int).T)] = True; ball = lambda r: np.linalg.norm(np.mgrid[-r:r + 1, -r:r + 1, -r:r + 1], axis=0) <= r
        v = nd.binary_fill_holes(nd.binary_erosion(nd.binary_dilation(g, ball(11)), ball(7))); L, _ = nd.label(v); v = L == np.bincount(L.ravel())[1:].argmax() + 1; f = nd.gaussian_filter(v.astype(float), 3.6); V, F, _, _ = measure.marching_cubes(f, 0.5); V = V * mm + lo
        out.write_text(''.join('v %.2f %.2f %.2f\n' % tuple(q) for q in V) + ''.join('f %d %d %d\n' % tuple(q + 1) for q in F)); print(out.name, len(V), 'points')

def sfx(shared):
    d = shared / 'sfx'; idx = json.loads(get('https://huggingface.co/api/datasets/wyzowl/sfx-kit'))
    if (idx.get('cardData') or {}).get('license') not in ('cc0-1.0', None): raise SystemExit('sfx: the licence changed, not downloading')
    files = [s['rfilename'] for s in idx['siblings'] if s['rfilename'].endswith('.wav')]; new = 0
    from concurrent.futures import ThreadPoolExecutor
    todo = [f for f in files if not (d / Path(f).name).exists()]
    with ThreadPoolExecutor(8) as ex: list(ex.map(lambda f: get(SFX + urllib.parse.quote(f), d / Path(f).name), todo))
    credit(shared, 'sfx-kit', by='Wyzowl', licence='CC0', url='https://huggingface.co/datasets/wyzowl/sfx-kit'); print(f'sfx: {len(files)} sounds ({len(todo)} new) in {d}')

def ph_list(kind, word):
    d = json.loads(get(f'https://api.polyhaven.com/assets?type={kind}'))
    for k, v in sorted(d.items()):
        if not word or word.lower() in (k + ' ' + ' '.join(v['categories'] + v['tags'])).lower(): print(k, '|', ', '.join(v['categories'][:4]))

def safe(n):
    if not re.fullmatch(r'[A-Za-z0-9_]+', n): raise SystemExit(f'bad asset name: {n}')
    return n

def prop(shared, n):
    d = shared / 'props' / safe(n)
    if (d / 'model.gltf').exists(): return print(n, 'already there')
    g = json.loads(get(f'https://api.polyhaven.com/files/{n}'))['gltf']['1k']['gltf']
    for rel, f in g['include'].items():
        if not (d / rel).resolve().is_relative_to(d.resolve()): raise SystemExit(f'unsafe path in {n}: {rel}')
        get(f['url'], d / rel)
    get(g['url'], d / 'model.gltf'); credit(shared, n, by='Poly Haven', licence='CC0', url=f'https://polyhaven.com/a/{n}'); print('prop', n)

def sky(shared, n):
    f = shared / 'hdri' / f'{safe(n)}.hdr'
    if not f.exists(): get(json.loads(get(f'https://api.polyhaven.com/files/{n}'))['hdri']['2k']['hdr']['url'], f)
    credit(shared, n, by='Poly Haven', licence='CC0', url=f'https://polyhaven.com/a/{n}'); print('sky', n)

def texture(shared, n):
    d = shared / 'textures' / safe(n)
    if all((d / f'{x}.jpg').exists() for x in ('color', 'normal', 'rough')): return print(n, 'already there')   # no network once cached
    j = json.loads(get(f'https://api.polyhaven.com/files/{n}'))
    for out, key in (('color', 'Diffuse'), ('normal', 'nor_gl'), ('rough', 'Rough')):
        if key in j and not (d / f'{out}.jpg').exists(): get(j[key]['1k']['jpg']['url'], d / f'{out}.jpg')
    credit(shared, n, by='Poly Haven', licence='CC0', url=f'https://polyhaven.com/a/{n}'); print('texture', n)

PIECES = 'https://incompetech.com/music/royalty-free/'
def tracks(mood='', bpm='60-140'):
    lo, hi = map(int, bpm.split('-'))
    for p in json.loads(get(PIECES + 'pieces.json')):
        if mood.lower() in (p['feel'] or '').lower() and (p['bpm'] or '').isdigit() and lo <= int(p['bpm']) <= hi:
            print(f"{p['title']} | {p['bpm']} bpm | {p['feel']} | {p['instruments']} | {p['length']}")

def music(shared, title):
    p = next((p for p in json.loads(get(PIECES + 'pieces.json')) if p['title'].lower() == title.lower()), None)
    if not p: raise SystemExit(f'music: no track called "{title}"; list them with: tracks <mood>')
    f = shared / 'music' / (re.sub(r'[^A-Za-z0-9]+', '-', p['title']).strip('-').lower() + '.mp3')
    if not f.exists(): get(PIECES + 'mp3-royaltyfree/' + urllib.parse.quote(p['filename']), f)
    credit(shared, p['title'], by='Kevin MacLeod (incompetech.com)', licence='CC BY 4.0', url='https://creativecommons.org/licenses/by/4.0/'); print(f'music "assets/music/{f.name}"')

def self_test():
    m = merge_obj(['v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1//1 2//2 3//3', 'v 0 0 1\nv 1 0 1\nv 0 1 1\nf 1 2 3'])
    assert 'f 1 2 3' in m and 'f 4 5 6' in m
    try: safe('../x'); raise AssertionError('unsafe name accepted')
    except SystemExit: pass
    print('SELF-TEST OK')

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['--self-test']: self_test(); sys.exit()
    if not a: sys.exit(__doc__)
    lists = {'props': 'models', 'skies': 'hdris', 'textures': 'textures'}
    if a[0] in lists: ph_list(lists[a[0]], ' '.join(a[1:])); sys.exit()
    if a[0] == 'tracks': tracks(*a[1:]); sys.exit()
    if not STUDIO: sys.exit('engine missing: run scripts/setup.py first')
    S = STUDIO / 'assets/shared'
    if a[0] == 'bones': bones(S, *a[1:]); lungs(S)
    elif a[0] == 'sfx': sfx(S)
    elif a[0] in ('prop', 'sky', 'texture', 'music') and a[1:]:
        for n in a[1:]: {'prop': prop, 'sky': sky, 'texture': texture, 'music': music}[a[0]](S, n)
    else: sys.exit(__doc__)
