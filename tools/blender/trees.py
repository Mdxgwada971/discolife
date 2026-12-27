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
                leafY=mat('leafY', hexc('#7db54a'), .85), flower=mat('flower', hexc('#e8401f'), .8), flowerO=mat('flowerO', hexc('#ff7a1a'), .8),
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
    dm = o.modifiers.new('dec', 'DECIMATE'); dm.ratio = ratio  # moins de triangles (téléphones)
    return o


def build(ratio, fname):
    reset(); M = materials(); objs = []
    for i, k in enumerate(['mango', 'flamboyant', 'breadfruit', 'bush', 'bushF']):
        o = make_tree(k, M, ratio); o.location.x = i * 12; objs.append(o)
    export(os.path.join(OUT, fname), objs)


if __name__ == '__main__':
    build(.42, 'trees.glb')       # téléphones
    build(1.0, 'trees_hd.glb')    # PC : feuillage complet
