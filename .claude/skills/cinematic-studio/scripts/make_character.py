#!/usr/bin/env python3
"""Make a rigged 3D person for the film runner: any sex, age, build, height, hair and clothes, on one shared skeleton.
Everything comes from MakeHuman data (CC0). Output: assets/shared/cast/<name>.glb
  make_character.py --setup                     download the data (once, ~310 MB)
  make_character.py --list                      skins, hair, clothes, shoes, eyes to choose from
  make_character.py sam --sex male --age 28 --skin young_caucasian_male2 --hair short02 --clothes male_casualsuit06 --shirt '#e8542f' --shoes none --shorts
age 12-85, weight and muscle 0..1 (0.5 average), height 0..1. --shoes none = bare feet. --shorts / --rolled cut the trousers.
--face 1..999 gives a different face each number. --morph nose/nose-hump-incr=0.4 sets one feature (names in makehuman data/targets).
--shirt '#e8542f' recolours the T-shirt or jumper (casualsuit 02, 04, 06).
"""
import argparse, io, json, struct, subprocess, sys, urllib.request, zipfile
from pathlib import Path

ROOT = Path.cwd().resolve()
WORK = next((p / 'work/studio' for p in [ROOT, *ROOT.parents] if (p / 'work/studio/zackd').is_dir()), ROOT / 'work/studio')
MH, SHARED = WORK / 'makehuman', WORK / 'zackd/assets/shared'
PACKS = 'https://files.makehumancommunity.org/asset_packs/'
PACK = PACKS + 'makehuman_system_assets/makehuman_system_assets_cc0.zip'
EXTRA = {'hair01': 'hair01/hair01_cc0.zip'}                       # more hair, also CC0
REPO = 'https://github.com/makehumancommunity/makehuman'

def setup():
    MH.mkdir(parents=True, exist_ok=True)
    if not (MH / 'src/makehuman/data/3dobjs/base.obj').exists():
        subprocess.run(['git', 'clone', '-q', '--depth', '1', REPO, str(MH / 'src')], check=True, env={'GIT_LFS_SKIP_SMUDGE': '1', **__import__('os').environ})
    if not (MH / 'sys/skins').is_dir():
        z = MH / 'sys.zip'; print('downloading 281 MB (once)'); urllib.request.urlretrieve(PACK, z)
        with zipfile.ZipFile(z) as a:
            for i in a.infolist():
                if not (MH / 'sys' / i.filename).resolve().is_relative_to((MH / 'sys').resolve()): raise SystemExit(f'unsafe path {i.filename}')
            a.extractall(MH / 'sys')
        z.unlink()
    for nm, path in EXTRA.items():
        if (MH / 'sys/packs' / f'{nm}.done').exists(): continue
        z = MH / f'{nm}.zip'
        if not z.exists(): print('downloading', nm); urllib.request.urlretrieve(PACKS + path, z)
        with zipfile.ZipFile(z) as a:
            for i in a.infolist():
                if not (MH / 'sys' / i.filename).resolve().is_relative_to((MH / 'sys').resolve()): raise SystemExit(f'unsafe path {i.filename}')
            a.extractall(MH / 'sys')
        z.unlink(); (MH / 'sys/packs' / f'{nm}.done').write_text('')
    print('READY', MH)

def load_obj(f):
    """-> verts, uvs, faces [(group, [v...], [vt...])]"""
    V, T, F, g = [], [], [], ''
    for ln in open(f, encoding='utf-8', errors='replace'):
        p = ln.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = ' '.join(p[1:])
        elif p[0] == 'f':
            c = [q.split('/') for q in p[1:]]; F.append((g, [int(q[0]) - 1 for q in c], [int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in c]))
    return np.array(V), np.array(T or [[0, 0]]), F

def ramp(x, pts):
    """weights of the named stops around x: [(value, name)...] -> {name: weight}"""
    x = min(max(x, pts[0][0]), pts[-1][0])
    for (a, na), (b, nb) in zip(pts, pts[1:]):
        if x <= b: k = (x - a) / (b - a); return {n: w for n, w in ((na, 1 - k), (nb, k)) if w > 1e-6}

def shape(V, o, data):
    """morph the base body to the asked sex, age, race, build and height"""
    T = data / 'targets/macrodetails'; V = V.copy()
    sex = {o.sex: 1.0}; age = ramp(o.age, [(1, 'baby'), (12, 'child'), (25, 'young'), (90, 'old')])
    mus = ramp(o.muscle, [(0, 'minmuscle'), (.5, 'averagemuscle'), (1, 'maxmuscle')]); wei = ramp(o.weight, [(0, 'minweight'), (.5, 'averageweight'), (1, 'maxweight')])
    hei = ramp(o.height, [(0, 'minheight'), (.5, None), (1, 'maxheight')])
    race = 'african' if 'african' in o.skin else 'asian' if 'asian' in o.skin else 'caucasian'
    def add(f, w):
        if not f.exists(): return
        for ln in open(f):
            if ln[0] in '#\n': continue
            i, x, y, z = ln.split(); V[int(i)] += w * np.array([float(x), float(y), float(z)])
    for s, a in ((s, a) for s in sex for a in age):
        add(T / f'{race}-{s}-{a}.target', age[a])
        for m in mus:
            for w in wei:
                k = age[a] * mus[m] * wei[w]
                add(T / f'universal-{s}-{a}-{m}-{w}.target', k)
                add(T / f'proportions/{s}-{a}-{m}-{w}-idealproportions.target', k * .6)
                for h in hei:
                    if h: add(T / f'height/{s}-{a}-{m}-{w}-{h}.target', k * hei[h])
    # face: a clean default (slimmer nose with a bridge, open eyes, defined jaw), then small personal differences from --face, then --morph
    M = {'nose/nose-scale-depth-incr': .35, 'nose/nose-width3-decr': .45, 'nose/nose-point-width-decr': .45, 'nose/nose-nostrils-width-decr': .3, 'nose/nose-width2-decr': .25, 'nose/nose-greek-incr': .2,
         'eyes/@-eye-scale-incr': .5, 'eyes/@-eye-height2-incr': .5, 'eyes/@-eye-height1-incr': .2, 'eyes/@-eye-height3-incr': .2, 'cheek/@-cheek-bones-incr': .35, 'cheek/@-cheek-volume-decr': .15, 'head/head-fat-decr': .2, 'head/head-scale-horiz-decr': .15, 'chin/chin-jaw-drop-decr': .1, 'eyes/@-eye-epicanthus-out': .4, 'chin/chin-prominent-incr': .15, 'mouth/mouth-scale-vert-decr': .15, 'eyebrows/eyebrows-trans-backward': .35, 'forehead/forehead-nubian-decr': .2}
    if o.sex == 'male': M.update({'eyes/@-eye-scale-incr': .15, 'eyes/@-eye-height2-incr': .3, 'head/head-square': .35, 'chin/chin-width-incr': .3, 'mouth/mouth-scale-vert-decr': .4, 'mouth/mouth-upperlip-volume-decr': .3})
    if race == 'asian': M['eyes/@-eye-epicanthus-out'] = 0
    if race == 'african': M.update({'cheek/@-cheek-volume-decr': .2, 'head/head-fat-decr': .1, 'head/head-scale-horiz-decr': .1,'nose/nose-width3-decr': .1, 'nose/nose-point-width-decr': .15, 'nose/nose-nostrils-width-decr': 0, 'nose/nose-scale-depth-incr': .2})
    if o.face:
        R = np.random.default_rng(o.face)
        for a, b in [('nose/nose-hump-incr', 'nose/nose-curve-concave'), ('nose/nose-scale-vert-incr', 'nose/nose-scale-vert-decr'), ('nose/nose-point-up', 'nose/nose-point-down'), ('nose/nose-volume-incr', 'nose/nose-volume-decr'), ('mouth/mouth-scale-horiz-incr', 'mouth/mouth-scale-horiz-decr'),
                     ('mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-lowerlip-volume-decr'), ('chin/chin-width-incr', 'chin/chin-width-decr'), ('chin/chin-height-incr', 'chin/chin-height-decr'), ('head/head-square', 'head/head-oval'), ('head/head-fat-incr', 'head/head-fat-decr'),
                     ('eyes/@-eye-corner2-up', 'eyes/@-eye-corner2-down'), ('eyes/@-eye-trans-in', 'eyes/@-eye-trans-out'), ('eyebrows/eyebrows-angle-up', 'eyebrows/eyebrows-angle-down'), ('cheek/@-cheek-volume-incr', 'cheek/@-cheek-volume-decr')]:
            v = R.uniform(-.5, .5); n = a if v > 0 else b; M[n] = M.get(n, 0) + abs(v)
    for x in o.morph or []: n, v = x.split('='); M[n] = float(v)
    for n, v in M.items():
        for f in ([n.replace('@', 'l'), n.replace('@', 'r')] if '@' in n else [n]):
            p = data / 'targets' / f'{f}.target'
            if not p.exists(): raise SystemExit(f'no face shape called {f}; look in {data}/targets')
            add(p, v)
    return V

def load_clothes(f, V):
    """fit a .mhclo item to body V -> (obj verts in place, uvs, faces, [(3 body verts, 3 weights)], deleted body verts, material file)"""
    d = f.parent; sc, rows, dele, mode, objf, mat = np.ones(3), [], set(), '', None, None
    for ln in open(f, encoding='utf-8', errors='replace'):
        p = ln.split()
        if not p or p[0] == '#': continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'):
            ax = 'xyz'.index(p[0][0]); sc[ax] = abs(V[int(p[1])][ax] - V[int(p[2])][ax]) / float(p[3])
        elif p[0] == 'obj_file': objf = d / p[1]
        elif p[0] == 'material': mat = d / p[1]
        elif p[0] == 'verts': mode = 'v'
        elif p[0] == 'delete_verts': mode = 'd'
        elif p[0][0].isalpha(): pass            # some files put more header lines after 'verts'
        elif mode == 'v':
            if len(p) == 1: i = int(p[0]); rows.append(([i, i, i], [1, 0, 0], [0, 0, 0]))
            else: rows.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]] if len(p) >= 9 else [0, 0, 0]))
        elif mode == 'd':
            i = 0
            while i < len(p):
                if i + 2 < len(p) and p[i + 1] == '-': dele.update(range(int(p[i]), int(p[i + 2]) + 1)); i += 3
                else: dele.add(int(p[i])); i += 1
    idx = np.array([r[0] for r in rows]); w = np.array([r[1] for r in rows]); off = np.array([r[2] for r in rows]) * sc
    P = (V[idx] * w[..., None]).sum(1) + off
    _, uv, F = load_obj(objf)
    return P, uv, F, idx, w, dele, mat

def material(f):
    out = {}
    for ln in open(f, encoding='utf-8', errors='replace'):
        p = ln.split()
        if len(p) >= 2 and p[0] in ('diffuseTexture', 'normalmapTexture') and (f.parent / p[1]).exists(): out[p[0]] = f.parent / p[1]
    return out

# printed logos to paint out (fractions of the picture), and where the shirt lies in it so --shirt can recolour it
LOGO = {'male_casualsuit02': [(.5, .1, .625, .235)], 'male_casualsuit04': [(.485, .1, .625, .235)], 'male_casualsuit06': [(.195, .112, .295, .172), (.44, .112, .635, .208), (.725, .15, .76, .182)],
        'female_casualsuit01': [(.705, .15, .875, .315)], 'female_casualsuit02': [(.705, .15, .875, .315)]}
def plain_shirt(im, item, shirt):
    a = np.asarray(im.convert('RGB')).astype(float); h, w = a.shape[:2]
    for x0, y0, x1, y1 in LOGO.get(item, ()):
        x0, x1, y0, y1 = int(x0 * w), int(x1 * w), int(y0 * h), int(y1 * h); m = 8
        edge = np.concatenate([a[y0 - m:y0, x0:x1].reshape(-1, 3), a[y1:y1 + m, x0:x1].reshape(-1, 3)]); a[y0:y1, x0:x1] = np.median(edge, 0) + np.random.default_rng(1).normal(0, 2, (y1 - y0, x1 - x0, 1))
    if shirt:
        yy, xx = np.mgrid[0:h, 0:w]; mask = (yy < .41 * h) | ((xx > .73 * w) & (yy < .87 * h) & item.startswith('female'))
        lum = a.mean(-1, keepdims=True); rgb = np.array([int(shirt.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)], float); a = np.where(mask[..., None], rgb * np.clip(lum / np.median(lum[mask]), .55, 1.25), a)
    from PIL import Image
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

class Glb:
    def __init__(s): s.j = {'asset': {'version': '2.0', 'generator': 'make_character.py (MakeHuman CC0 data)'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'wrapS': 10497, 'wrapT': 10497}], 'accessors': [], 'bufferViews': []}; s.b = bytearray(); s.tex = {}; s.shirt = None
    def view(s, data, target=None):
        while len(s.b) % 4: s.b += b'\0'
        v = {'buffer': 0, 'byteOffset': len(s.b), 'byteLength': len(data)}
        if target: v['target'] = target
        s.b += data; s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, ct, ty, target=34962, mm=False):
        d = {'bufferView': s.view(a.tobytes(), target), 'componentType': ct, 'count': len(a), 'type': ty}
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def texture(s, f, alpha):
        if f in s.tex: return s.tex[f]
        from PIL import Image
        im = Image.open(f); im.thumbnail((2048, 2048)); im = plain_shirt(im, f.parent.name, s.shirt) if f.parent.name in LOGO and 'diffuse' in f.name else im; buf = io.BytesIO()
        if alpha: im.convert('RGBA').save(buf, 'PNG'); mime = 'image/png'
        else: im.convert('RGB').save(buf, 'JPEG', quality=92); mime = 'image/jpeg'
        s.j['images'].append({'bufferView': s.view(buf.getvalue()), 'mimeType': mime, 'name': f.stem}); s.j['textures'].append({'source': len(s.j['images']) - 1, 'sampler': 0})
        s.tex[f] = len(s.j['textures']) - 1; return s.tex[f]
    def mat(s, name, tex, alpha):
        m = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .7}}
        if 'diffuseTexture' in tex: m['pbrMetallicRoughness']['baseColorTexture'] = {'index': s.texture(tex['diffuseTexture'], alpha)}
        if 'normalmapTexture' in tex: m['normalTexture'] = {'index': s.texture(tex['normalmapTexture'], False)}
        if alpha: m['alphaMode'] = 'BLEND'
        s.j['materials'].append(m); return len(s.j['materials']) - 1
    def save(s, f):
        while len(s.b) % 4: s.b += b'\0'
        s.j['buffers'] = [{'byteLength': len(s.b)}]; j = json.dumps(s.j).encode(); j += b' ' * (-len(j) % 4)
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(struct.pack('<4sII', b'glTF', 2, 20 + len(j) + 8 + len(s.b)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(s.b), b'BIN\0') + s.b)

def rest_axes(glb):
    """rest rotation of every bone of the engine's hero, so poses and faces written for him work on everyone"""
    d = glb.read_bytes(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]; sk = j['skins'][0]
    a = j['accessors'][sk['inverseBindMatrices']]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    M = np.frombuffer(B, '<f4', a['count'] * 16, o).reshape(-1, 4, 4).transpose(0, 2, 1); out = {}
    for k, i in enumerate(sk['joints']):
        R = np.linalg.inv(M[k].astype(float))[:3, :3]; out[j['nodes'][i]['name']] = R / np.linalg.norm(R, axis=0)
    return out

def quat(R):
    from scipy.spatial.transform import Rotation
    return Rotation.from_matrix(R).as_quat()

def build(name, o):
    data = MH / 'src/makehuman/data'; sysd = MH / 'sys'
    V0, uv, F = load_obj(data / '3dobjs/base.obj'); V = shape(V0, o, data)
    body = [f for f in F if f[0] == 'body']; used = np.array(sorted({i for f in body for i in f[1]}))
    V = V * .1; V[:, 1] -= V[used, 1].min()                                     # decimetres -> metres, feet on the floor
    rig = json.loads((data / 'rigs/default.mhskel').read_text()); J = {k: V[v].mean(0) for k, v in rig['joints'].items()}
    axes = rest_axes(SHARED / 'models/hero_male.glb'); order, bones = [], rig['bones']
    def visit(b):
        if b in order: return
        if bones[b]['parent']: visit(bones[b]['parent'])
        order.append(b)
    for b in bones: visit(b)
    miss = [b for b in order if b not in axes]
    if miss: raise SystemExit(f'rig mismatch, engine hero lacks: {miss[:5]}')
    W = np.zeros((len(V), len(order)), np.float32)
    for b, l in json.loads((data / 'rigs/default_weights.mhw').read_text())['weights'].items():
        for i, w in l: W[i, order.index(b)] = w
    W[W.sum(1) == 0, 0] = 1; W /= W.sum(1, keepdims=True)
    G = Glb(); G.shirt = o.shirt; j = G.j; world = {}
    for b in order:
        M = np.eye(4); M[:3, :3] = axes[b]; M[:3, 3] = J[bones[b]['head']]; world[b] = M; p = bones[b]['parent']
        L = np.linalg.inv(world[p]) @ M if p else M
        j['nodes'].append({'name': b, 'translation': L[:3, 3].tolist(), 'rotation': quat(L[:3, :3]).tolist()})
        if p: j['nodes'][order.index(p)].setdefault('children', []).append(len(j['nodes']) - 1)
        else: j['scenes'][0]['nodes'].append(len(j['nodes']) - 1)
    ibm = np.stack([np.linalg.inv(world[b]).T for b in order]).astype('<f4')
    j['skins'] = [{'joints': list(range(len(order))), 'inverseBindMatrices': G.acc(ibm.reshape(-1, 16), 5126, 'MAT4', None)}]

    def mesh(nm, P, UV, faces, WW, tex, alpha=False):
        nv = np.zeros_like(P)                                                   # smooth normals over shared positions
        tri = [(a, b) for _, a, b in faces]; tv, tt = [], []
        for a, b in tri:
            for k in range(1, len(a) - 1): tv.append((a[0], a[k], a[k + 1])); tt.append((b[0], b[k], b[k + 1]))
        tv, tt = np.array(tv), np.array(tt); n = np.cross(P[tv[:, 1]] - P[tv[:, 0]], P[tv[:, 2]] - P[tv[:, 0]])
        for k in range(3): np.add.at(nv, tv[:, k], n)
        nv /= np.linalg.norm(nv, axis=1, keepdims=True) + 1e-12
        pair, inv = np.unique(np.stack([tv.ravel(), tt.ravel()], 1), axis=0, return_inverse=True); vi, ti = pair[:, 0], pair[:, 1]
        top = np.argsort(-WW[vi], axis=1)[:, :4]; w4 = np.take_along_axis(WW[vi], top, 1); w4 /= w4.sum(1, keepdims=True)
        uvs = UV[ti].copy(); uvs[:, 1] = 1 - uvs[:, 1]
        at = {'POSITION': G.acc(P[vi].astype('<f4'), 5126, 'VEC3', mm=True), 'NORMAL': G.acc(nv[vi].astype('<f4'), 5126, 'VEC3'), 'TEXCOORD_0': G.acc(uvs.astype('<f4'), 5126, 'VEC2'),
              'JOINTS_0': G.acc(top.astype('<u2'), 5123, 'VEC4'), 'WEIGHTS_0': G.acc(w4.astype('<f4'), 5126, 'VEC4')}
        j['meshes'].append({'name': nm, 'primitives': [{'attributes': at, 'indices': G.acc(inv.ravel().astype('<u4'), 5125, 'SCALAR', 34963), 'material': G.mat('GL_Human.' + nm, tex, alpha)}]})
        j['nodes'].append({'name': 'Human.' + nm, 'mesh': len(j['meshes']) - 1, 'skin': 0}); j['scenes'][0]['nodes'].append(len(j['nodes']) - 1)

    knee, ankle = J[bones['lowerleg01.L']['head']][1], J[bones['foot.L']['head']][1]
    cut = knee + .05 if o.shorts else ankle + .13 if o.rolled else -1
    deleted = set()
    def item(kind, nm, label, alpha):
        if nm == 'none': return
        f = sysd / kind / nm / f'{nm}.mhclo'
        if not f.exists(): raise SystemExit(f'no {kind} called {nm}; see --list')
        P, UV, FF, idx, w, dele, mat = load_clothes(f, V)
        if kind == 'clothes' and label == 'suit' and cut > 0:                    # shorten the trousers: drop faces below, straighten the hem
            legs = np.abs(P[:, 0]) < .35
            FF = [q for q in FF if not all(P[i, 1] < cut and legs[i] for i in q[1])]
            for i in {i for q in FF for i in q[1] if P[i, 1] < cut and legs[i]}: P[i, 1] = cut
            dele = {i for i in dele if V[i, 1] > cut + .05}
        if kind == 'clothes':                                                    # 2 mm of air, so skin never pokes through a collar
            n = np.zeros_like(P)
            for _, a, _b in FF: c = np.cross(P[a[1]] - P[a[0]], P[a[2]] - P[a[0]]); n[a] += c
            P += .0022 * n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
        deleted.update(dele)
        tex = material(sysd / 'eyes/materials' / f'{o.eyes}.mhmat') if kind == 'eyes' else material(mat)
        WW = (W[idx] * w[..., None]).sum(1); WW = np.clip(WW, 0, None); WW /= WW.sum(1, keepdims=True) + 1e-12
        mesh(label if label != 'suit' else 'suit-' + nm, P, UV, FF, WW, tex, alpha)
    item('clothes', o.clothes, 'suit', False)
    if o.shoes != 'none': item('clothes', o.shoes, 'shoes-' + o.shoes, False)
    if o.hat != 'none': item('clothes', o.hat, 'hat-' + o.hat, False)
    item('eyes', 'high-poly', 'high-poly', True); item('teeth', 'teeth_base', 'teeth_base', False); item('tongue', 'tongue01', 'tongue01', False)
    item('eyebrows', o.brows, o.brows, True); lash = 'eyelashes02' if o.sex == 'female' else 'eyelashes01'; item('eyelashes', lash, lash, True)
    item('hair', o.hair, 'hair', True)
    skin = material(sysd / 'skins' / o.skin / f'{o.skin}.mhmat')
    mesh('body', V, uv, [f for f in body if sum(i in deleted for i in f[1]) < 3], W, skin)
    out = SHARED / 'cast' / f'{name}.glb'; G.save(out)
    print(f'{out}  {out.stat().st_size / 1e6:.1f} MB, {V[used, 1].max():.2f} m tall')

CAST = {'man_suit': '--age 38 --skin middleage_caucasian_male --hair short04 --clothes male_elegantsuit01 --shoes shoes04 --face 21', 'worker': '--age 32 --skin young_african_male --hair short03 --clothes male_worksuit01 --shoes shoes03 --face 33', 'man_casual': '--age 27 --hair short02 --clothes male_casualsuit04 --shoes shoes01 --face 8',
    'woman_suit': '--sex female --age 34 --skin young_caucasian_female --hair bob02 --clothes female_elegantsuit01 --shoes shoes02 --face 14', 'woman_casual': '--sex female --age 27 --skin young_african_female --hair ponytail01 --clothes female_casualsuit01 --shoes shoes01 --face 45', 'old_man': '--age 72 --skin old_caucasian_male --hair short01 --clothes male_casualsuit03 --shoes shoes04 --face 12'}   # ready people the guides name

def options(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('name', nargs='?'); ap.add_argument('--setup', action='store_true'); ap.add_argument('--list', action='store_true'); ap.add_argument('--cast', action='store_true', help='make the six ready people'); ap.add_argument('--self-test', action='store_true')
    ap.add_argument('--sex', choices=['male', 'female'], default='male'); ap.add_argument('--age', type=float, default=28)
    for k in ('weight', 'muscle', 'height'): ap.add_argument('--' + k, type=float, default=.5)
    for k, d in (('skin', 'young_caucasian_male2'), ('hair', 'short02'), ('clothes', 'male_casualsuit04'), ('shoes', 'shoes02'), ('hat', 'none'), ('shirt', None), ('eyes', 'brownlight'), ('brows', 'eyebrow009')): ap.add_argument('--' + k, default=d)
    ap.add_argument('--face', type=int, default=0); ap.add_argument('--morph', action='append'); ap.add_argument('--shorts', action='store_true'); ap.add_argument('--rolled', action='store_true')
    return ap.parse_args(argv)

if __name__ == '__main__':
    o = options()
    if o.setup: setup(); sys.exit()
    import numpy as np
    if o.self_test:
        assert ramp(.25, [(0, 'a'), (.5, 'b'), (1, 'c')]) == {'a': .5, 'b': .5} and ramp(9, [(0, 'a'), (1, 'b')]) == {'b': 1}
        assert np.allclose(quat(np.eye(3)), [0, 0, 0, 1]); print('SELF-TEST OK'); sys.exit()
    if not (MH / 'sys/skins').is_dir(): sys.exit('run make_character.py --setup first')
    if o.cast:
        for n, a in CAST.items():
            if not (SHARED / f'cast/{n}.glb').exists(): build(n, options([n, *a.split()]))
        sys.exit()
    if o.list or not o.name:
        for k in ('skins', 'hair', 'clothes', 'eyebrows'): print(k + ':', ' '.join(sorted(p.name for p in (MH / 'sys' / k).iterdir() if p.is_dir())))
        print('eyes:', ' '.join(sorted(p.stem for p in (MH / 'sys/eyes/materials').glob('*.mhmat')))); sys.exit()
    build(o.name, o)
