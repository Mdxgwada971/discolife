# Discolife — arbres et buissons tropicaux pour la ville (Blender, bpy 5.3).
# Lancer :  python tools/blender/trees.py   → public/models/trees.glb
# Un seul fichier avec plusieurs objets nommés (manguier, flamboyant, arbre à pain, buisson, buisson fleuri) ; le jeu les instancie.
# Feuillage : beaucoup de petites touffes déformées de plusieurs verts (donne du volume et des trous de lumière), tronc et branches.
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, join, export, OUT

random.seed(11)


def materials():
    return dict(bark=mat('bark', hexc('#6b4a2e'), .95), barkL=mat('barkL', hexc('#8a6a4a'), .95),
                leafD=mat('leafD', hexc('#2f6b2c'), .85), leaf=mat('leaf', hexc('#3f8a35'), .85), leafL=mat('leafL', hexc('#5fa645'), .85),
                leafY=mat('leafY', hexc('#7db54a'), .85), banL=mat('banL', hexc('#6fae3a'), .6), banD=mat('banD', hexc('#4f8f2c'), .6), banDry=mat('banDry', hexc('#9a7b45'), .9),
                stem=mat('stem', hexc('#8a9a4a'), .8), fern=mat('fern', hexc('#4c8a2e'), .7), fernL=mat('fernL', hexc('#6aa83a'), .7), fbark=mat('fbark', hexc('#3e3024'), .95), gbark=mat('gbark', hexc('#b9b2a4'), .9), bud=mat('bud', hexc('#6b2140'), .6), banFr=mat('banFr', hexc('#7fa03a'), .7), flower=mat('flower', hexc('#e8401f'), .8), flowerO=mat('flowerO', hexc('#ff7a1a'), .8),
                pink=mat('pink', hexc('#ff4f8b'), .8), fruit=mat('fruit', hexc('#c9a43a'), .7))


def blob(name, c, r, material, seed, sub=1, squash=(1, 1, 1), rough=.28):
    """touffe de feuillage : icosphère déformée par du bruit, aplatie dessous."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    for v in bm.verts:
        p = v.co.copy(); n = noise.noise(p * 2.6 + off) * .7 + noise.noise(p * 6.0 + off) * .3
        k = 1 + rough * n
        if p.z < -.3: k *= .75  # dessous plus plat
        v.co = Vector((p.x * r * squash[0] * k, p.y * r * squash[1] * k, p.z * r * squash[2] * k)) + Vector(c)
    o = obj_from_bm(name, bm, material, smooth=True)
    return o


def branch(name, a, b, r0, r1, material, segs=6):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=segs, radius1=r0, radius2=r1, depth=L)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, L / 2))
    rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(a) @ rot, verts=bm.verts)
    return obj_from_bm(name, bm, material, smooth=True)


def canopy(parts, M, center, rx, rz, h, n, shades, seed, size=(1.0, 1.6), flat=.75):
    """nuage de touffes réparties dans un ellipsoïde (plus dense en haut)."""
    rnd = random.Random(seed)
    for i in range(n):
        u, v = rnd.random() * 2 * math.pi, rnd.random()
        rr = math.sqrt(rnd.random())
        x = center[0] + math.cos(u) * rx * rr; y = center[1] + math.sin(u) * rx * rr
        z = center[2] + (rnd.random() - .35) * h * (1 - rr * .5)
        r = size[0] + rnd.random() * (size[1] - size[0])
        sh = shades[0] if z < center[2] - h * .1 else shades[2] if z > center[2] + h * .25 else shades[1]
        if rnd.random() < .25: sh = shades[rnd.randrange(3)]
        parts.append(blob('lf', (x, y, z), r, M[sh], seed * 100 + i, squash=(1, 1, flat)))


def trunk(parts, M, base_r, height, lean, branches, seed):
    rnd = random.Random(seed)
    top = (lean[0], lean[1], height)
    parts.append(branch('tr', (0, 0, 0), top, base_r, base_r * .65, M['bark'], 8))
    # racines contrefort
    for k in range(4):
        a = k / 4 * 2 * math.pi + rnd.random() * .4
        parts.append(branch('rt', (math.cos(a) * base_r * 1.6, math.sin(a) * base_r * 1.6, 0), (0, 0, height * .22), base_r * .45, base_r * .3, M['bark'], 5))
    ends = []
    for k in range(branches):
        a = k / branches * 2 * math.pi + rnd.random() * .5
        L = height * (.45 + rnd.random() * .25)
        s = (top[0] * .8, top[1] * .8, height * (.75 + rnd.random() * .15))
        e = (s[0] + math.cos(a) * L, s[1] + math.sin(a) * L, s[2] + L * (.35 + rnd.random() * .35))
        parts.append(branch('br', s, e, base_r * .45, base_r * .18, M['bark'], 6)); ends.append(e)
    return top, ends


def banana_leaf(name, base, ang, length, width, droop, material, seed, torn=True):
    """feuille de bananier : longue et large, nervure centrale, s'arque et retombe, souvent déchirée en lanières."""
    rnd = random.Random(seed); bm = bmesh.new(); nU, nV = 14, 4
    d = Vector((math.cos(ang), math.sin(ang), 0)); side = Vector((-d.y, d.x, 0)); rows = []
    for i in range(nU + 1):
        u = i / nU; w = width * math.sin(math.pi * min(1, u * 1.15)) ** .7 * (1 - .25 * u)
        z = math.sin(u * math.pi * .5) * length * .62 - droop * length * u ** 2.4
        c = Vector(base) + d * (u * length) + Vector((0, 0, z)); row = []
        for j in range(-nV, nV + 1):
            v = j / nV; tear = 0.0
            if torn and abs(v) > .2 and (int(u * 9 + seed) % 3 == 0): tear = .035 * rnd.random()
            p = c + side * (v * w) + Vector((0, 0, -abs(v) * w * .25 - tear))
            row.append(bm.verts.new(p))
        rows.append(row)
    for i in range(nU):
        for j in range(2 * nV):
            if torn and j != nV - 1 and j != nV and (i + j + seed) % 5 == 0 and i > 3: continue  # lanières déchirées par le vent
            bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    return obj_from_bm(name, bm, material, smooth=True)


def make_banana(M, seed=3):
    """bananier : faux-tronc (gaines de feuilles), 7-9 grandes feuilles arquées, 1-2 feuilles sèches pendantes, régime et fleur violette."""
    rnd = random.Random(seed); parts = []
    H = 2.6
    parts.append(branch('ps', (0, 0, 0), (.04, 0, H), .17, .11, M['stem'], 10))
    for k in range(3): parts.append(branch('ps2', (0, 0, 0), (.0, .0, H * (.55 + .15 * k)), .19 - k * .02, .13, M['banD'], 9))
    for k in range(9):
        a = k / 9 * 2 * math.pi + rnd.random() * .4
        parts.append(banana_leaf('bl', (.04, 0, H - .05 + rnd.random() * .2), a, 2.0 + rnd.random() * .6, .4 + rnd.random() * .07, .3 + rnd.random() * .3, M['banL' if k % 2 else 'banD'], seed * 10 + k))
    for k in range(2):
        a = rnd.random() * 2 * math.pi
        parts.append(banana_leaf('bd', (.04, 0, H - .35), a, 1.2, .2, 1.4, M['banDry'], seed * 10 + 50 + k))
    # régime de bananes qui pend + fleur (popote) violette
    s = Vector((.15, .05, H - .1)); e = Vector((.45, .1, H - .9)); parts.append(branch('rg', s, e, .03, .025, M['stem'], 6))
    for i in range(5):
        c = s.lerp(e, .3 + i * .12)
        for k in range(6):
            a = k / 6 * 2 * math.pi
            parts.append(branch('bn', c + Vector((math.cos(a) * .05, math.sin(a) * .05, 0)), c + Vector((math.cos(a) * .13, math.sin(a) * .13, .1)), .022, .016, M['banFr'], 5))
    parts.append(blob('bud', tuple(e + Vector((0, 0, -.12))), .11, M['bud'], 99, sub=1, squash=(.8, .8, 1.5), rough=.1))
    return parts


def fern_frond(name, base, ang, length, material, seed):
    """fronde de fougère arborescente : rachis arqué et folioles fines alternées (vue de loin : grande feuille découpée)."""
    rnd = random.Random(seed); bm = bmesh.new(); d = Vector((math.cos(ang), math.sin(ang), 0)); side = Vector((-d.y, d.x, 0)); n = 16; prev = None
    for i in range(n + 1):
        u = i / n; c = Vector(base) + d * (u * length) + Vector((0, 0, math.sin(u * math.pi * .45) * length * .45 - (u ** 2) * length * .55))
        if prev is not None and i > 1:
            w = .32 * math.sin(math.pi * min(1, u * 1.05)) * length / 2.4
            for sd in (-1, 1):  # foliole : triangle fin, légèrement tombant
                tip = c + side * (sd * w) + Vector((0, 0, -w * .35)) + d * (-.05)
                bm.faces.new((bm.verts.new(prev), bm.verts.new(c), bm.verts.new(tip)))
        prev = c
    return obj_from_bm(name, bm, material, smooth=False)


def make_fern(M, seed=5):
    """fougère arborescente : stipe sombre et fibreux de 3-5 m, couronne de grandes frondes en parasol (sous-bois de la forêt humide)."""
    rnd = random.Random(seed); parts = []; H = 3.6
    parts.append(branch('fs', (0, 0, 0), (.08, .05, H), .13, .1, M['fbark'], 8))
    for k in range(12):
        a = k / 12 * 2 * math.pi + rnd.random() * .3
        parts.append(fern_frond('ff', (.08, .05, H), a, 2.2 + rnd.random() * .5, M['fern' if k % 2 else 'fernL'], seed * 20 + k))
    for k in range(4):  # crosses (jeunes frondes enroulées) au centre
        parts.append(blob('cr', (.08 + math.cos(k) * .1, .05 + math.sin(k) * .1, H + .15), .07, M['fernL'], 300 + k, sub=1, rough=.1))
    return parts


def make_gommier(M, seed=8):
    """gommier blanc : grand arbre de la forêt dense humide, fût droit et clair sans branches jusqu'à la couronne, contreforts, couronne large."""
    rnd = random.Random(seed); parts = []; H = 8.5
    parts.append(branch('gt', (0, 0, 0), (.1, 0, H), .45, .3, M['gbark'], 10))
    for k in range(5):
        a = k / 5 * 2 * math.pi + rnd.random() * .3
        parts.append(branch('gr', (math.cos(a) * .9, math.sin(a) * .9, 0), (0, 0, 1.8), .28, .12, M['gbark'], 5))
    for k in range(5):
        a = k / 5 * 2 * math.pi + rnd.random() * .5
        e = (math.cos(a) * 2.6, math.sin(a) * 2.6, H + 1.6 + rnd.random())
        parts.append(branch('gb', (.1, 0, H - .4), e, .2, .09, M['gbark'], 6))
    canopy(parts, M, (0, 0, H + 2.2), 4.2, 0, 1.9, 70, ('leafD', 'leaf', 'leafL'), 31, size=(.9, 1.35), flat=.7)
    return parts


def make_tree(kind, M, ratio=.42):
    parts = []
    if kind == 'mango':  # manguier : grosse couronne ronde et dense, vert foncé
        top, ends = trunk(parts, M, .32, 2.6, (.1, .05), 5, 1)
        canopy(parts, M, (0, 0, 4.3), 3.0, 0, 2.6, 64, ('leafD', 'leaf', 'leafL'), 3, size=(.8, 1.25))
        for e in ends: canopy(parts, M, e, 1.1, 0, 1.0, 5, ('leafD', 'leaf', 'leafL'), int(e[0] * 10) % 97 + 7, size=(.8, 1.2))
    elif kind == 'flamboyant':  # flamboyant : couronne large en parasol, fleurs rouge-orangé
        top, ends = trunk(parts, M, .28, 3.0, (-.15, .1), 6, 2)
        canopy(parts, M, (0, 0, 4.6), 4.2, 0, 1.4, 70, ('leaf', 'leafL', 'leafY'), 5, size=(.75, 1.15), flat=.62)
        rnd = random.Random(9)
        for i in range(90):
            u = rnd.random() * 2 * math.pi; rr = math.sqrt(rnd.random()) * 4.0
            parts.append(blob('fl', (math.cos(u) * rr, math.sin(u) * rr, 5.15 + rnd.random() * .45), .2 + rnd.random() * .16, M['flower' if rnd.random() < .7 else 'flowerO'], 500 + i, squash=(1, 1, .6)))
    elif kind == 'breadfruit':  # arbre à pain : haut, grandes feuilles claires, fruits verts-jaunes
        top, ends = trunk(parts, M, .36, 4.0, (.05, -.1), 4, 3)
        canopy(parts, M, (0, 0, 5.6), 3.0, 0, 3.2, 60, ('leaf', 'leafL', 'leafY'), 7, size=(.8, 1.25), flat=.85)
        rnd = random.Random(4)
        for i in range(8):
            u = rnd.random() * 2 * math.pi
            parts.append(blob('fr', (math.cos(u) * 1.6, math.sin(u) * 1.6, 4.4 + rnd.random()), .22, M['fruit'], 700 + i, sub=1, rough=.1))
    elif kind == 'fern':  # fougère arborescente
        parts += make_fern(M)
    elif kind == 'gommier':  # gommier blanc
        parts += make_gommier(M)
    elif kind == 'banana':  # bananier
        parts += make_banana(M)
    elif kind == 'bush':  # buisson
        canopy(parts, M, (0, 0, .55), 1.0, 0, .7, 10, ('leafD', 'leaf', 'leafL'), 13, size=(.45, .7), flat=.8)
    elif kind == 'bushF':  # buisson fleuri (hibiscus / bougainvillier)
        canopy(parts, M, (0, 0, .6), 1.0, 0, .8, 10, ('leafD', 'leaf', 'leafL'), 17, size=(.45, .7), flat=.8)
        rnd = random.Random(21)
        for i in range(14):
            u = rnd.random() * 2 * math.pi; rr = .5 + rnd.random() * .6
            parts.append(blob('fl', (math.cos(u) * rr, math.sin(u) * rr, .55 + rnd.random() * .6), .14 + rnd.random() * .08, M['pink' if i % 3 else 'flower'], 900 + i, sub=1, rough=.15))
    o = join(parts, kind)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    dm = o.modifiers.new('dec', 'DECIMATE'); dm.ratio = ratio * (.3 if kind == 'banana' else .45 if kind == 'fern' else .6 if kind == 'gommier' else 1)  # moins de triangles (téléphones) ; bananier très allégé (planté en nombre)
    return o


def build(ratio, fname):
    reset(); M = materials(); objs = []
    for i, k in enumerate(['mango', 'flamboyant', 'breadfruit', 'bush', 'bushF', 'banana', 'fern', 'gommier']):
        o = make_tree(k, M, ratio); o.location.x = i * 12; objs.append(o)
    export(os.path.join(OUT, fname), objs)


if __name__ == '__main__':
    build(.42, 'trees.glb')       # téléphones
    build(1.0, 'trees_hd.glb')    # PC : feuillage complet
