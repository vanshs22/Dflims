#!/usr/bin/env python3
"""Fetch free assets into the engine's shared folder. Only fetches what is missing. Every file is logged in CREDITS.json.
  fetch_assets.py bones                    posable arm and leg bones, pelvis, spine, ribs, whole lungs (BodyParts3D, CC BY 4.0: credit it)
  fetch_assets.py sfx                      real sound effects (wyzowl/sfx-kit, CC0)
  fetch_assets.py prop WoodenChair_01 ...  3D props by Poly Haven name (CC0). `props [word]` lists the names
  fetch_assets.py sky <name> ...           HDRI backgrounds from Poly Haven (CC0). `skies [word]` lists the names
  fetch_assets.py texture <name> ...       tiling surface: colour, bump, roughness (Poly Haven, CC0). `textures [word]` lists
  fetch_assets.py model <name> <url or file> --licence cc0|cc-by --credit "..." --source <page>
                  [--member x.obj] [--up y|z|-z] [--only <obj group>] [--max-tris 80000] [--color #hex] [--allow-sa]
                  any OBJ/STL/GLB/glTF (or one inside a zip); cast it as {"is": "prop", "model": "<name>", "height": m}
  fetch_assets.py music "<Title>"          a track by Kevin MacLeod (CC BY 4.0: credit it). `tracks <mood> [bpm-bpm]` lists
"""
import argparse, base64, io, json, posixpath, re, shutil, sys, tempfile, urllib.parse, urllib.request, zipfile
from pathlib import Path
try: import numpy as np
except ImportError: np = None   # only "model", "bones" and the self-test need it

ROOT = Path.cwd().resolve()
STUDIO = next((p / 'work/studio/zackd' for p in [ROOT, *ROOT.parents] if (p / 'work/studio/zackd').is_dir()), None)
BP = 'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/'
BONES = {                                  # one rigid piece per rig bone: words that pick its parts in the archive's name list
    'femur': ['{s} femur'], 'shank': ['{s} tibia', '{s} fibula', '{s} patella'], 'foot': ['{s} foot'],
    'humerus': ['{s} humerus'], 'forearm': ['{s} radius', '{s} ulna'], 'hand': ['{s} hand'], 'shoulder': ['{s} scapula', '{s} clavicle'],
}
TRUNK = {'pelvis': ['right hip bone', 'left hip bone', 'sacrum'], 'spine': ['vertebral column'], 'ribcage': ['rib cage']}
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
    want = {f'{k}{s[0].upper()}': [w.format(s=s) for w in words] for k, words in BONES.items() for s in ('right', 'left')} | TRUNK
    path = lambda k: shared / 'anatomy' / f'{k}.obj'
    want = {k: w for k, w in want.items() if not path(k).exists()}   # only the missing ones
    if not want: return print('bones: already there')
    rows = [l.split('\t') for l in get(BP + 'partof_element_parts.txt').decode().splitlines()[1:]]
    ids = {}
    for _, name, fj in rows: ids.setdefault(name.strip().lower(), set()).add(fj.strip())
    with tempfile.TemporaryDirectory() as td:
        z = Path(archive) if archive else Path(td) / 'bp.zip'
        if not archive: print('bones: downloading 65 MB (once)'); get(BP + 'partof_BP3D_4.0_obj_99.zip', z)
        with zipfile.ZipFile(z) as arc:
            names = {Path(n).stem: n for n in arc.namelist() if n.endswith('.obj')}
            path(next(iter(want))).parent.mkdir(parents=True, exist_ok=True)
            for k, words in want.items():
                fj = sorted({i for w in words for i in ids.get(w, ())} & set(names))
                if not fj: raise SystemExit(f'bones: no parts found for {k}')
                path(k).write_text(merge_obj([arc.read(names[i]).decode() for i in fj])); print(f'{k}.obj: {len(fj)} parts')
    credit(shared, 'BodyParts3D', by='The Database Center for Life Science', licence='CC BY 4.0', url=BP,
           credit='BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International')

def lungs(shared):
    """the archive holds only the airway tree of a lung: grow a smooth lung around it (needs scikit-image)"""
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

# ── any model. Everything downloaded is untrusted: parsed as data, never run, never extracted by its own names ──
MAX_BYTES = 200 * 1024 * 1024
KINDS = ('.glb', '.gltf', '.obj', '.stl')

def licence_of(text, allow_sa=False):
    t = re.sub(r'[\s_]+', '-', text.strip().lower()); v = r'(-[1-4]\.\d(-[a-z]{2})?)?'
    if re.fullmatch(r'cc0(-1\.0)?', t): return 'CC0 1.0'
    if re.fullmatch('cc-by' + v, t): return t.upper().replace('CC-BY', 'CC BY').replace('-', ' ')
    if re.fullmatch('cc-by-sa' + v, t):
        if allow_sa: return 'CC BY-SA' + t[8:].upper().replace('-', ' ')
        raise SystemExit(f'licence {text}: share-alike binds what you make from it; only with --allow-sa')
    raise SystemExit(f'licence "{text}" refused: use cc0 or cc-by (never non-commercial, no-derivatives or unknown)')

def capped(f, what):
    b = f.read(MAX_BYTES + 1)
    if len(b) > MAX_BYTES: raise SystemExit(f'{what}: bigger than {MAX_BYTES >> 20} MB')
    return b

def fetch_bytes(url):
    if Path(url).is_file():
        with open(url, 'rb') as f: return capped(f, url)
    if not url.startswith('https://'): raise SystemExit(f'need an https URL or a file: {url}')
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r: return capped(r, url)

def unsafe(n): return n.startswith(('/', '\\')) or ':' in n or '..' in n.replace('\\', '/').split('/')

def source(url, member=None):
    """-> (model file name, its bytes, read(relative name) for the files beside it)"""
    data = fetch_bytes(url)
    if data[:4] == b'PK\x03\x04':
        z = zipfile.ZipFile(io.BytesIO(data)); names = z.namelist()
        if bad := [n for n in names if unsafe(n)]: raise SystemExit(f'unsafe path in the zip, nothing taken: {bad[0]!r}')
        def read(n):
            if n not in names: raise SystemExit(f'not in the zip: {n}')
            with z.open(n) as f: return capped(f, n)
        found = next((m for k in KINDS if (m := [n for n in names if n.lower().endswith(k)])), [])
        if not member and len(found) != 1: raise SystemExit(f'choose one with --member: {found or names[:40]}')
        name = member or found[0]; base = posixpath.dirname(name)
        return name, read(name), lambda rel: read(posixpath.normpath(posixpath.join(base, rel)))
    def beside(rel):
        if unsafe(rel): raise SystemExit(f'unsafe path in the model: {rel!r}')
        if Path(url).is_file(): return fetch_bytes(str(Path(url).parent / rel))
        return fetch_bytes(urllib.parse.urljoin(url, urllib.parse.quote(rel)))
    name = member or urllib.parse.unquote(url)
    if not name.lower().endswith(KINDS):   # a download link with no extension: tell by the content
        name = 'm' + ('.glb' if data[:4] == b'glTF' else '.gltf' if data.lstrip()[:1] == b'{' else '.stl' if len(data) > 84 and len(data) == 84 + 50 * int.from_bytes(data[80:84], 'little') else '.obj')
    return name, data, beside

# a mesh part: {'p': (n,3), 'f': (m,3), 'uv': (n,2) or None, 'color': [r,g,b,a], 'metal', 'rough', 'maps': {key: (ext, bytes)}}
def part(p, f, uv=None, color=(0.6, 0.6, 0.6, 1), metal=0.0, rough=0.7, maps=None):
    return dict(p=p, f=f, uv=uv, color=list(color), metal=metal, rough=rough, maps=maps or {})

def image(b):
    ext = 'png' if b[:4] == b'\x89PNG' else 'jpg' if b[:3] == b'\xff\xd8\xff' else None
    return (ext, b) if ext else None   # anything else is left out

def read_stl(data):
    n = int.from_bytes(data[80:84], 'little') if len(data) >= 84 else -1
    if len(data) == 84 + 50 * n: p = np.frombuffer(data, np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')]), n, 84)['v'].reshape(-1, 3).astype(float)
    else: p = np.array(re.findall(rb'vertex\s+(\S+)\s+(\S+)\s+(\S+)', data), dtype=float).reshape(-1, 3)
    p, inv = np.unique(p, axis=0, return_inverse=True)   # weld, so that it can be shaded smooth
    return [part(p, inv.reshape(-1, 3))]

def read_obj(data, read, only=None):
    v, vt, faces, mats, mat, group = [], [], {}, {}, '', ''
    for ln in data.decode('utf-8', 'replace').splitlines():
        w = ln.split()
        if not w: continue
        if w[0] == 'v': v.append([float(x) for x in w[1:4]])
        elif w[0] == 'vt': vt.append([float(w[1]), 1 - float(w[2]) if len(w) > 2 else 0])   # glTF counts v from the top
        elif w[0] in ('g', 'o'): group = ' '.join(w[1:])
        elif w[0] == 'usemtl': mat = ' '.join(w[1:])
        elif w[0] == 'f' and (not only or re.fullmatch(only, group)):
            c = []
            for q in w[1:]:
                i = q.split('/'); a = int(i[0]); b = int(i[1]) if len(i) > 1 and i[1] else 0
                c.append((a - 1 if a > 0 else len(v) + a, (b - 1 if b > 0 else len(vt) + b) if b else -1))
            for k in range(1, len(c) - 1): faces.setdefault(mat, []).append((c[0], c[k], c[k + 1]))
        elif w[0] == 'mtllib':
            try: lib = read(' '.join(w[1:])).decode('utf-8', 'replace')
            except (SystemExit, OSError): continue   # no materials: plain grey
            cur = None
            for q in (l.split() for l in lib.splitlines()):
                if not q: continue
                if q[0] == 'newmtl': cur = mats.setdefault(' '.join(q[1:]), {})
                elif cur is not None and q[0] == 'Kd': cur['color'] = [float(x) for x in q[1:4]] + [1]
                elif cur is not None and q[0] == 'map_Kd':
                    try: img = image(read(q[-1]))
                    except (SystemExit, OSError): img = None
                    if img: cur['maps'] = {'base': img}; cur['color'] = [1, 1, 1, 1]
    out = []; v, vt = np.array(v), np.array(vt)
    for name, f in faces.items():
        pairs, inv = np.unique(np.array(f).reshape(-1, 2), axis=0, return_inverse=True)
        uv = vt[pairs[:, 1]] if len(vt) and (pairs[:, 1] >= 0).all() else None
        if pairs[:, 0].min() < 0: raise SystemExit('obj: a face points outside the file')
        out.append(part(v[pairs[:, 0]], inv.reshape(-1, 3), uv, **mats.get(name, {})))
    return out

def read_gltf(data, read):
    blob = None
    if data[:4] == b'glTF':
        n = int.from_bytes(data[12:16], 'little'); rest = data[20 + n:]; data = data[20:20 + n]
        blob = rest[8:8 + int.from_bytes(rest[:4], 'little')] if rest else None
    g = json.loads(data)
    if g.get('extensionsRequired'): raise SystemExit(f'gltf: needs {g["extensionsRequired"]} (compressed?): take an uncompressed file')
    uri = lambda u: base64.b64decode(u.split(',', 1)[1]) if u.startswith('data:') else read(urllib.parse.unquote(u))
    bufs = [uri(b['uri']) if 'uri' in b else blob for b in g.get('buffers', [])]
    def view(i):
        w = g['bufferViews'][i]; o = w.get('byteOffset', 0); return bufs[w['buffer']][o:o + w['byteLength']], w.get('byteStride')
    def acc(i):
        a = g['accessors'][i]
        if 'sparse' in a or 'bufferView' not in a: raise SystemExit('gltf: sparse accessors are not read')
        t = np.dtype({5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]); k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        raw, stride = view(a['bufferView']); n, size = a['count'], k * t.itemsize; stride = stride or size; o = a.get('byteOffset', 0)
        rows = np.frombuffer(raw, 'u1', (n - 1) * stride + size, o)
        x = rows[(np.arange(n)[:, None] * stride + np.arange(size)).ravel()].view(t).reshape(n, k).astype(float)
        return x / np.iinfo(t).max if a.get('normalized') else x
    def img(ref):
        if not ref: return None
        t = g['textures'][ref['index']]; i = g['images'][t['source']]
        return image(uri(i['uri']) if 'uri' in i else view(i['bufferView'])[0])
    def local(n):
        if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
        x, y, z, w = n.get('rotation', [0, 0, 0, 1]); m = np.eye(4)
        m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * n.get('scale', [1, 1, 1])
        m[:3, 3] = n.get('translation', [0, 0, 0]); return m
    out, seen, nodes = [], set(), g.get('nodes', [])
    kids = {c for n in nodes for c in n.get('children', [])}
    todo = [(i, np.eye(4)) for i in (g['scenes'][g.get('scene', 0)]['nodes'] if g.get('scenes') else [i for i in range(len(nodes)) if i not in kids])]
    while todo:
        i, up = todo.pop()
        if i in seen: continue
        seen.add(i); n = nodes[i]; m = up @ local(n); todo += [(c, m) for c in n.get('children', [])]
        if 'mesh' not in n: continue
        w = np.eye(4) if 'skin' in n else m   # a skinned mesh stays in its bind pose
        for q in g['meshes'][n['mesh']]['primitives']:
            if q.get('mode', 4) != 4: continue
            p = acc(q['attributes']['POSITION']) @ w[:3, :3].T + w[:3, 3]
            f = (acc(q['indices']).ravel() if 'indices' in q else np.arange(len(p))).astype(int).reshape(-1, 3)
            if np.linalg.det(w[:3, :3]) < 0: f = f[:, ::-1]
            mt = g['materials'][q['material']] if 'material' in q else {}; pbr = mt.get('pbrMetallicRoughness', {})
            maps = {k: v for k, v in (('base', img(pbr.get('baseColorTexture'))), ('mr', img(pbr.get('metallicRoughnessTexture'))), ('normal', img(mt.get('normalTexture')))) if v}
            out.append(part(p, f, acc(q['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in q['attributes'] else None,
                            pbr.get('baseColorFactor', [1, 1, 1, 1]), pbr.get('metallicFactor', 1) if pbr else 0, pbr.get('roughnessFactor', 1), maps))
    return out

def decimate(parts, limit):
    """vertex clustering on the finest grid that fits. shortcut: coarse on thin walls and texture seams; a quadric simplifier if that shows"""
    if sum(len(q['f']) for q in parts) <= limit: return parts
    every = np.vstack([q['p'] for q in parts]); lo = every.min(0); span = max((every.max(0) - lo).max(), 1e-12)
    def at(res):
        out = []
        for q in parts:
            key = np.floor((q['p'] - lo) / span * res).astype(np.int64)
            if q['uv'] is not None: key = np.hstack([key, np.floor(q['uv'] * 8).astype(np.int64)])
            _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
            f = inv[q['f']]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
            f = f[np.unique(np.sort(f, axis=1), axis=0, return_index=True)[1]]
            mean = np.zeros((len(first), 3)); np.add.at(mean, inv, q['p']); mean /= np.bincount(inv)[:, None]
            out.append({**q, 'p': mean, 'f': f, 'uv': None if q['uv'] is None else q['uv'][first]})
        return out
    a, b, best = 2, 4096, None
    while a <= b:
        m = (a + b) // 2; t = at(m)
        if sum(len(q['f']) for q in t) <= limit: best, a = t, m + 1
        else: b = m - 1
    return best

def write_gltf(d, parts):
    """one model.gltf + model.bin, y up, standing on zero, its largest side 1 m"""
    g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': []}], 'materials': [], 'accessors': [], 'bufferViews': [], 'images': [], 'textures': []}
    blob = bytearray()
    def add(x, kind, t, **more):
        b = x.astype(t).tobytes(); g['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}); blob.extend(b + b'\0' * (-len(b) % 4))
        g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5126 if t == '<f4' else 5125, 'count': len(x), 'type': kind, **more}); return len(g['accessors']) - 1
    d.mkdir(parents=True, exist_ok=True)
    for q in parts:
        used, inv = np.unique(q['f'], return_inverse=True); f = inv.reshape(-1, 3); p = q['p'][used].astype('<f4')
        if not len(f): continue
        fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); nrm = np.zeros((len(p), 3))
        for k in range(3): np.add.at(nrm, f[:, k], fn)
        length = np.linalg.norm(nrm, axis=1)[:, None]; nrm = np.where(length > 0, nrm / np.maximum(length, 1e-20), [0, 1, 0])
        at = {'POSITION': add(p, 'VEC3', '<f4', min=p.min(0).tolist(), max=p.max(0).tolist()), 'NORMAL': add(nrm, 'VEC3', '<f4')}
        if q['uv'] is not None: at['TEXCOORD_0'] = add(q['uv'][used], 'VEC2', '<f4')
        mt = {'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': q['color'], 'metallicFactor': q['metal'], 'roughnessFactor': q['rough']}}
        for k, (ext, b) in (q['maps'].items() if q['uv'] is not None else ()):
            f_ = f'tex{len(g["images"])}.{ext}'; (d / f_).write_bytes(b); g['images'].append({'uri': f_}); g['textures'].append({'source': len(g['images']) - 1}); ref = {'index': len(g['textures']) - 1}
            if k == 'normal': mt['normalTexture'] = ref
            else: mt['pbrMetallicRoughness'][{'base': 'baseColorTexture', 'mr': 'metallicRoughnessTexture'}[k]] = ref
        g['materials'].append(mt)
        g['meshes'][0]['primitives'].append({'attributes': at, 'indices': add(f.ravel(), 'SCALAR', '<u4'), 'material': len(g['materials']) - 1})
    for k in ('images', 'textures'):
        if not g[k]: del g[k]
    g['buffers'] = [{'uri': 'model.bin', 'byteLength': len(blob)}]
    (d / 'model.bin').write_bytes(blob); (d / 'model.gltf').write_text(json.dumps(g))

def model(shared, argv):
    ap = argparse.ArgumentParser(prog='fetch_assets.py model'); ap.add_argument('name'); ap.add_argument('url')
    for k in ('--licence', '--credit', '--source'): ap.add_argument(k, required=True)
    ap.add_argument('--member'); ap.add_argument('--only'); ap.add_argument('--up', choices=['y', 'z', '-z']); ap.add_argument('--max-tris', type=int, default=80000); ap.add_argument('--color'); ap.add_argument('--allow-sa', action='store_true')
    a = ap.parse_args(argv)
    lic = licence_of(a.licence, a.allow_sa)   # before anything is downloaded
    if not a.credit.strip() or not a.source.strip(): raise SystemExit('model: --credit and --source may not be empty')
    d = shared / 'props' / safe(a.name)
    if d.exists(): raise SystemExit(f'{a.name} already there: {d}')
    if a.color and not re.fullmatch(r'#[0-9A-Fa-f]{6}', a.color): raise SystemExit('--color is #rrggbb')
    name, data, read = source(a.url, a.member); ext = Path(name).suffix.lower()
    parts = read_stl(data) if ext == '.stl' else read_obj(data, read, a.only) if ext == '.obj' else read_gltf(data, read)
    parts = [q for q in parts if len(q['f'])]
    if not parts: raise SystemExit('model: no triangles found')
    for q in parts:
        if not np.isfinite(q['p']).all() or q['f'].min() < 0 or q['f'].max() >= len(q['p']): raise SystemExit('model: broken geometry')
        if a.color and not q['maps']: q['color'] = [(int(a.color[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)] + [1]
    up = a.up or ('z' if ext == '.stl' else 'y')
    for q in parts:
        if up != 'y': x, y, z = q['p'].T; q['p'] = np.stack([x, z, -y] if up == 'z' else [x, -z, y], 1)
    before = sum(len(q['f']) for q in parts); parts = decimate(parts, a.max_tris)
    every = np.vstack([q['p'][np.unique(q['f'])] for q in parts]); lo, hi = every.min(0), every.max(0); size = (hi - lo).max()
    if not size > 0: raise SystemExit('model: it has no size')
    for q in parts: q['p'] = (q['p'] - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / size
    write_gltf(d, parts)
    credit(shared, a.name, by=a.credit.strip(), licence=lic, url=a.source.strip(), credit=a.credit.strip())
    w, h, dp = (hi - lo) / size
    print(f'model {a.name}: {before} -> {sum(len(q["f"]) for q in parts)} triangles, {w:.2f} x {h:.2f} x {dp:.2f} (w h d). Cast: {{"is": "prop", "model": "{a.name}", "height": {h:.2f}}}')

def self_test():
    m = merge_obj(['v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1//1 2//2 3//3', 'v 0 0 1\nv 1 0 1\nv 0 1 1\nf 1 2 3'])
    assert 'f 1 2 3' in m and 'f 4 5 6' in m
    try: safe('../x'); raise AssertionError('unsafe name accepted')
    except SystemExit: pass
    for bad in ('cc-by-nc', 'CC BY-NC 4.0', 'cc-by-nd', 'cc-by-nc-sa', 'cc-by-sa', 'unknown', 'gpl', '', 'cc-by-9'):
        try: licence_of(bad); raise AssertionError(f'licence accepted: {bad}')
        except SystemExit: pass
    assert licence_of('CC0') == 'CC0 1.0' and licence_of('cc-by') == 'CC BY' and licence_of('CC BY 4.0') == 'CC BY 4.0' and licence_of('cc-by-sa-4.0', True) == 'CC BY-SA 4.0'
    try: licence_of('cc-by-nc-sa', True); raise AssertionError('non-commercial accepted with --allow-sa')
    except SystemExit: pass
    with tempfile.TemporaryDirectory() as td:
        t = Path(td); sh = t / 'shared'; ok = ['--licence', 'cc0', '--credit', 'me', '--source', 'here']
        for evil in ('../evil.obj', '/evil.obj', 'a/../../evil.obj', 'C:\\evil.obj'):
            with zipfile.ZipFile(t / 'z.zip', 'w') as z: z.writestr('good.obj', 'v 0 0 0\n'); z.writestr(evil, 'x')
            try: model(sh, ['z', str(t / 'z.zip'), '--member', 'good.obj', *ok]); raise AssertionError(f'zip path accepted: {evil}')
            except SystemExit as e: assert 'unsafe' in str(e), e
        assert not (sh / 'props').exists()
        n = 60; v = ''.join(f'v {i} {j} 0\n' for j in range(n) for i in range(n)); q = ''.join(f'f {j * n + i + 1} {j * n + i + 2} {(j + 1) * n + i + 2} {(j + 1) * n + i + 1}\n' for j in range(n - 1) for i in range(n - 1))
        (t / 'm.mtl').write_text('newmtl red\nKd 1 0 0\n'); (t / 'g.obj').write_text('mtllib m.mtl\nusemtl red\ng body\n' + v + q + 'g helper\nf 1 2 3\n')
        model(sh, ['grid', str(t / 'g.obj'), '--only', 'body', '--max-tris', '500', *ok])
        parts = read_gltf((sh / 'props/grid/model.gltf').read_bytes(), lambda r: (sh / 'props/grid' / r).read_bytes())
        p = parts[0]['p']; assert 0 < len(parts[0]['f']) <= 500 and parts[0]['color'][:3] == [1, 0, 0] and abs(np.ptp(p[:, 0]) - 1) < 1e-6 and abs(p[:, 1].min()) < 1e-6
        tri = np.array([[0, 0, 0], [1, 0, 0], [0, 0, 2]], '<f4')
        (t / 's.stl').write_bytes(bytes(80) + (1).to_bytes(4, 'little') + bytes(12) + tri.tobytes() + bytes(2))
        model(sh, ['stl', str(t / 's.stl'), *ok]); assert np.ptp(read_gltf((sh / 'props/stl/model.gltf').read_bytes(), lambda r: (sh / 'props/stl' / r).read_bytes())[0]['p'][:, 1]) == 1   # z up became y up
        assert json.loads((sh / 'CREDITS.json').read_text())['grid']['credit'] == 'me'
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
    if a[0] == 'model': model(S, a[1:])
    elif a[0] == 'bones': bones(S, *a[1:]); lungs(S)
    elif a[0] == 'sfx': sfx(S)
    elif a[0] in ('prop', 'sky', 'texture', 'music') and a[1:]:
        for n in a[1:]: {'prop': prop, 'sky': sky, 'texture': texture, 'music': music}[a[0]](S, n)
    else: sys.exit(__doc__)
