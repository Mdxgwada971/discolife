# Discolife — village du premier âge (« âge des cases ») : bâtiments en bois et chaume façon Guadeloupe rurale du XIXe.
# Lancer :  python3 tools/blender/village.py   → public/models/village.glb
# Objets : case_commune, ajoupa, case, case2, tente, puits, poste_garde, torche, charrette.
# Repère : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF). Origine de chaque objet = centre de son emprise au sol (z = 0).
# Façade (porte / côté ouvert) vers -Y de Blender = +z dans le jeu.
# Matériaux nommés (couleurs unies) : wood, wood_light, wood_dark, thatch, thatch_dark, stone, stone_dark, roof, canvas, white, red,
# rope, sign, metal, flame, dark, shutter, earth, flag, water.
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, join, export, OUT

R = random.Random(11)
P = []  # pièces de l'objet en cours


def materials():
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    return dict(wood=c('wood', '#8a5f3a'), wood_light=c('wood_light', '#a7784b'), wood_dark=c('wood_dark', '#5a3b24'),
                thatch=c('thatch', '#b79a5b', .95), thatch_dark=c('thatch_dark', '#8a7043', .95),
                stone=c('stone', '#8f877b', .95), stone_dark=c('stone_dark', '#6c665d', .95), roof=c('roof', '#8c5a45', .6, .4),
                canvas=c('canvas', '#ddd3b8', .9), white=c('white', '#f4f2ec', .8), red=c('red', '#c62828', .7),
                rope=c('rope', '#bfa36f', .95), sign=c('sign', '#b98d5c', .8), metal=c('metal', '#4a4d52', .5, .7),
                flame=c('flame', '#ffb02e', .6, 0.0, hexc('#ff9a1f')), dark=c('dark', '#2a211b', .95),
                shutter=c('shutter', '#5f7f78', .85), earth=c('earth', '#9c7b55', 1.0), flag=c('flag', '#f4f2ec', .9),
                water=c('water', '#1f3a40', .15, .2))


# ------------------------------------------------------------------ primitives
def add(bm, m, smooth=False):
    P.append(obj_from_bm('p', bm, m, smooth=smooth))


def box(c, s, m, rz=0.0, rx=0.0, ry=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    rot = Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X')
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    add(bm, m)


def cyl(c, r, h, m, seg=8, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(c[0], c[1], c[2] + h / 2))
    add(bm, m, smooth=True)


def beam(a, b, m, s=.08, round_=False, seg=6, s2=None):
    """poutre (carrée) ou rondin (rond) entre deux points."""
    a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a).normalized()
    bm = bmesh.new()
    if round_:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=s, radius2=s if s2 is None else s2, depth=L)
    else:
        bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(s, s, L), verts=bm.verts)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts)
    add(bm, m, smooth=round_)


def post(x, y, z0, h, m, r=.1, lean=.04):
    """poteau brut : rondin légèrement penché et irrégulier."""
    top = (x + R.uniform(-lean, lean), y + R.uniform(-lean, lean), z0 + h)
    beam((x, y, z0), top, m, s=r * R.uniform(.9, 1.1), round_=True, seg=7, s2=r * R.uniform(.75, .9))


def poly(verts, faces, m, smooth=False):
    bm = bmesh.new()
    for f in faces: bm.faces.new([bm.verts.new(verts[i]) for i in f])  # sommets propres à chaque face (recto/verso)
    bm.normal_update(); add(bm, m, smooth)


def lathe(c, prof, m, seg=12, smooth=True):
    """solide de révolution : prof = [(rayon, z)] du bas vers le haut, fermé aux deux bouts."""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((c[0] + r * math.cos(2 * math.pi * i / seg), c[1] + r * math.sin(2 * math.pi * i / seg), c[2] + z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg; bm.faces.new([a[i], a[j], b[j], b[i]])
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); add(bm, m, smooth)


def slab(grid, th, m, closed=False, smooth=True):
    """plaque épaisse à partir d'une grille de points (rangées × colonnes) : dessus, dessous décalé de th vers le bas, chants."""
    bm = bmesh.new(); Rn, Cn = len(grid), len(grid[0])
    T = [[bm.verts.new(p) for p in row] for row in grid]
    B = [[bm.verts.new(Vector(p) - Vector((0, 0, th))) for p in row] for row in grid]
    cols = range(Cn) if closed else range(Cn - 1)
    for i in range(Rn - 1):
        for j in cols:
            k = (j + 1) % Cn
            bm.faces.new([T[i][j], T[i][k], T[i + 1][k], T[i + 1][j]]); bm.faces.new([B[i][j], B[i + 1][j], B[i + 1][k], B[i][k]])
    for i in (0, Rn - 1):
        for j in cols:
            k = (j + 1) % Cn; bm.faces.new([T[i][j], B[i][j], B[i][k], T[i][k]])
    if not closed:
        for j in (0, Cn - 1):
            for i in range(Rn - 1): bm.faces.new([T[i][j], B[i][j], B[i + 1][j], T[i + 1][j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add(bm, m, smooth)


# ------------------------------------------------------------------ chaume
def thatch_gable(cx, cy, z0, w, d, h, M, over=.6, th=.22, tiers=3, nu=None):
    """toit de chaume à deux pans (faîtage selon X) : nappes superposées en gradins, égout irrégulier, faîtage roulé."""
    z0 += .12  # le chaume repose sur les sablières (pas d'intersection avec les poutres)
    W = w / 2 + over * .8; D = d / 2 + over; k = h / (d / 2); ze = z0 - over * k; zr = z0 + h
    nu = nu or max(6, int(2 * W / .45))
    bounds = [(i / tiers - (.08 if i else 0), (i + 1) / tiers + .06) for i in range(tiers)]
    for s in (-1, 1):
        for t, (va, vb) in enumerate(bounds):
            vb = min(vb, 1.0); lift = t * .05; rows = 3
            grid = []
            for r in range(rows):
                v = va + (vb - va) * r / (rows - 1); row = []
                for j in range(nu + 1):
                    u = j / nu; x = cx - W + 2 * W * u
                    vv = v; dx = 0.0
                    if r == 0:  # bord inférieur effrangé
                        vv = v - R.uniform(0, .05 if t else .035) - (.02 if t == 0 and j % 2 else 0)
                    if j in (0, nu): dx = (-1 if j == 0 else 1) * R.uniform(-.06, .1)
                    y = cy + s * D * (1 - vv); z = ze + (zr - ze) * vv + lift + R.uniform(-.025, .025) * (0 < r < rows - 1)
                    row.append((x + dx, y, z))
                grid.append(row if s < 0 else list(reversed(row)))
            slab(grid, th * (1.25 if t == 0 else 1), M['thatch'])
    # faîtage : boudin de chaume + bâtons croisés
    beam((cx - W - .05, cy, zr + .06 + tiers * .04), (cx + W + .05, cy, zr + .06 + tiers * .04), M['thatch_dark'], s=.24, round_=True, seg=8)
    n = max(2, int(2 * W / 1.6))
    for i in range(n + 1):
        x = cx - W + .25 + (2 * W - .5) * i / n
        for sg in (-1, 1):
            beam((x, cy + sg * .45, zr - .15), (x, cy - sg * .3, zr + .55), M['wood_dark'], s=.035, round_=True, seg=5)
    return ze


def thatch_hip(cx, cy, z0, w, d, h, M, over=.7, th=.25, tiers=3, nx=14, ny=10):
    """toit de chaume à quatre pans (ajoupa) : anneaux qui se resserrent vers le faîtage, nappes en gradins."""
    if d > w: raise ValueError('w >= d attendu')
    W, D = w / 2 + over, d / 2 + over; k = h / (d / 2); ze = z0 - over * k; zr = z0 + h; vmax = .96
    bounds = [(i / tiers * vmax - (.06 if i else 0), min(vmax, (i + 1) / tiers * vmax + .05)) for i in range(tiers)]

    def ring(v, lift, jit):
        ax = W - v * D; ay = max(.03, D - v * D); pts = []
        z = ze + (zr - ze) * v / 1.0 + lift
        sides = [((-ax, -ay), (ax, -ay), nx), ((ax, -ay), (ax, ay), ny), ((ax, ay), (-ax, ay), nx), ((-ax, ay), (-ax, -ay), ny)]
        for (a, b, n) in sides:
            for i in range(n):
                t = i / n; x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t
                dz = -R.uniform(0, jit) if jit else 0
                o = 1 + (R.uniform(0, jit) * .8 / max(ax, ay) if jit else 0)
                pts.append((cx + x * o, cy + y * o, z + dz))
        return pts
    for t, (va, vb) in enumerate(bounds):
        lift = t * .05
        grid = [ring(va, lift, .14 if t == 0 else .07), ring((va + vb) / 2, lift, 0), ring(vb, lift, 0)]
        slab(grid, th * (1.25 if t == 0 else 1), M['thatch'], closed=True)
    rl = max(.3, w - d)
    beam((cx - rl / 2 - .35, cy, zr + .04), (cx + rl / 2 + .35, cy, zr + .04), M['thatch_dark'], s=.26, round_=True, seg=8)
    cyl((cx - rl / 2 - .3, cy, zr - .05), .08, .55, M['wood_dark'], 6); cyl((cx + rl / 2 + .3, cy, zr - .05), .08, .55, M['wood_dark'], 6)
    return ze


# ------------------------------------------------------------------ murs de planches
def wq(face, fixed, u0, u1, z0, z1a, z1b, m, off=.03):
    if face == '-y': y = fixed - off; v = [(u0, y, z0), (u1, y, z0), (u1, y, z1b), (u0, y, z1a)]
    elif face == '+y': y = fixed + off; v = [(u1, y, z0), (u0, y, z0), (u0, y, z1a), (u1, y, z1b)]
    elif face == '-x': x = fixed - off; v = [(x, u1, z0), (x, u0, z0), (x, u0, z1a), (x, u1, z1b)]
    else: x = fixed + off; v = [(x, u0, z0), (x, u1, z0), (x, u1, z1b), (x, u0, z1a)]
    poly(v, [(0, 1, 2, 3)], m)


def planks(face, fixed, u0, u1, z0, z1, M, holes=(), gable=None):
    """planches verticales de largeurs variables, avec jours entre elles ; holes = [(ua, ub, za, zb)] ; gable = (uc, zr) pignon."""
    mats = [M['wood'], M['wood_light'], M['wood'], M['wood_dark']]
    u = u0
    while u < u1 - .02:
        wd = min(R.uniform(.17, .32), u1 - u); a, b = u, u + wd - .018; u += wd
        top = lambda q: z1 if gable is None else z1 + (gable[1] - z1) * max(0.0, 1 - abs(q - gable[0]) / ((u1 - u0) / 2))
        m = R.choice(mats) if R.random() < .85 else M['wood']
        zt0, zt1 = top(a) + R.uniform(-.02, .02), top(b)
        zb = z0 + R.uniform(0, .04)
        hole = next((h for h in holes if a < h[1] and b > h[0]), None)
        if hole:
            if hole[2] > zb + .05: wq(face, fixed, a, b, zb, hole[2], hole[2], m)
            if hole[3] < min(zt0, zt1) - .05: wq(face, fixed, a, b, hole[3], zt0, zt1, m)
        else:
            wq(face, fixed, a, b, zb, zt0, zt1, m)


def opening(face, fixed, uc, z0, w, h, M, kind='window', open_=True, sign=None):
    """porte ou fenêtre : renfoncement sombre, cadre, vantaux de bois (volets ouverts contre le mur ou fermés)."""
    def at(u, n, z):  # u le long du mur, n vers l'extérieur
        if face == '-y': return (u, fixed - n, z)
        if face == '+y': return (u, fixed + n, z)
        if face == '-x': return (fixed - n, u, z)
        return (fixed + n, u, z)
    alongx = face in ('-y', '+y')
    def bx(u, n, z, su, sn, sz, m):
        box(at(u, n, z), (su, sn, sz) if alongx else (sn, su, sz), m)
    bx(uc, .01, z0 + h / 2, w, .04, h, M['dark'])
    # cadre
    bx(uc, .06, z0 + h + .05, w + .3, .1, .12, M['wood_dark'])
    for s in (-1, 1): bx(uc + s * (w / 2 + .05), .06, z0 + h / 2, .1, .1, h, M['wood_dark'])
    if kind == 'window':
        bx(uc, .09, z0 - .05, w + .3, .16, .07, M['wood_dark'])
    if kind == 'door':
        leaves = 2 if w > 1.2 else 1
        lw = w / leaves
        for i in range(leaves):
            c = uc - w / 2 + lw * (i + .5)
            if open_ and leaves == 2:  # porte à deux battants entrouverte
                bx(c, .04, z0 + h / 2, lw - .04, .05, h - .04, M['wood_dark'])
            else:
                bx(c, .05, z0 + h / 2, lw - .04, .05, h - .04, M['wood'])
                for zz in (.25, .5, .78): bx(c, .09, z0 + h * zz, lw - .12, .03, .1, M['wood_dark'])
                bx(c, .09, z0 + h * .5, .08, .03, h * .55, M['wood_dark'])
    else:
        if open_:
            for s in (-1, 1):  # volets rabattus contre le mur
                uu = uc + s * (w / 2 + .1 + w / 4)
                bx(uu, .08, z0 + h / 2, w / 2 - .02, .04, h, M['shutter'])
                for zz in (.2, .8): bx(uu, .11, z0 + h * zz, w / 2 - .1, .02, .08, M['wood_dark'])
        else:
            for s in (-1, 1):
                uu = uc + s * w / 4
                bx(uu, .07, z0 + h / 2, w / 2 - .02, .04, h - .02, M['shutter'])
                for zz in (.2, .8): bx(uu, .1, z0 + h * zz, w / 2 - .1, .02, .08, M['wood_dark'])


def walls(w, d, z0, hgt, M, front=(), back=(), left=(), right=(), gable_h=None, ox=0.0, oy=0.0):
    """corps de case : noyau sombre, planches des 4 faces (pignons sur ±X si gable_h), poteaux d'angle."""
    box((ox, oy, z0 + hgt / 2), (w, d, hgt), M['wood_dark'])
    hx, hy = w / 2, d / 2
    planks('-y', oy - hy, ox - hx, ox + hx, z0, hgt + z0, M, holes=[(o[0] - o[2] / 2 - .05, o[0] + o[2] / 2 + .05, o[1] - .05, o[1] + o[3] + .1) for o in front])
    planks('+y', oy + hy, ox - hx, ox + hx, z0, hgt + z0, M, holes=[(o[0] - o[2] / 2 - .05, o[0] + o[2] / 2 + .05, o[1] - .05, o[1] + o[3] + .1) for o in back])
    for face, fx, ops in (('-x', ox - hx, left), ('+x', ox + hx, right)):
        holes = [(o[0] - o[2] / 2 - .05, o[0] + o[2] / 2 + .05, o[1] - .05, o[1] + o[3] + .1) for o in ops]
        planks(face, fx, oy - hy, oy + hy, z0, z0 + hgt, M, holes=holes, gable=None if gable_h is None else (oy, z0 + hgt + gable_h))
        if gable_h is not None:  # pignon plein derrière les planches
            for s in (1,):
                xs = fx
                poly([(xs, oy - hy, z0 + hgt), (xs, oy + hy, z0 + hgt), (xs, oy, z0 + hgt + gable_h)], [(0, 1, 2), (2, 1, 0)], M['wood_dark'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((ox + sx * hx, oy + sy * hy, z0 + hgt / 2), (.2, .2, hgt + .05), M['wood_dark'])
    # sablière
    box((ox, oy - hy - .04, z0 + hgt - .1), (w + .2, .12, .14), M['wood_dark']); box((ox, oy + hy + .04, z0 + hgt - .1), (w + .2, .12, .14), M['wood_dark'])
    for o in front: opening('-y', oy - hy, o[0], o[1], o[2], o[3], M, o[4], o[5] if len(o) > 5 else True)
    for o in back: opening('+y', oy + hy, o[0], o[1], o[2], o[3], M, o[4], o[5] if len(o) > 5 else True)
    for o in left: opening('-x', ox - hx, o[0], o[1], o[2], o[3], M, o[4], o[5] if len(o) > 5 else True)
    for o in right: opening('+x', ox + hx, o[0], o[1], o[2], o[3], M, o[4], o[5] if len(o) > 5 else True)


def stone_base(w, d, h, M, ox=0.0, oy=0.0, stones=True):
    box((ox, oy, h / 2), (w + .2, d + .2, h), M['stone'])
    if not stones: return
    for (ax, ay, L, alongx) in ((ox, oy - d / 2 - .1, w + .2, True), (ox, oy + d / 2 + .1, w + .2, True), (ox - w / 2 - .1, oy, d + .2, False), (ox + w / 2 + .1, oy, d + .2, False)):
        u = -L / 2
        while u < L / 2 - .2:
            sl = R.uniform(.35, .7); sz = R.uniform(.16, .26); zc = R.choice((h * .3, h * .72))
            c = (ax + u + sl / 2, ay, zc) if alongx else (ax, ay + u + sl / 2, zc)
            box(c, (sl * .92, .08, sz) if alongx else (.08, sl * .92, sz), R.choice((M['stone_dark'], M['stone'])))
            u += sl * R.uniform(.9, 1.6)


def barrel(x, y, z, M, h=.9, r=.32):
    lathe((x, y, z), [(r * .85, 0), (r, h * .3), (r * 1.04, h * .5), (r, h * .7), (r * .85, h)], M['wood'], seg=12)
    for zz in (.08, .3, .7, .92):
        rr = r * (.88 if zz in (.08, .92) else 1.01) + .012
        lathe((x, y, z + h * zz - .025), [(rr, 0), (rr, .05)], M['metal'], seg=12, smooth=False)
    cyl((x, y, z + h - .02), r * .8, .03, M['wood_dark'], 12)


def stool(x, y, M, h=.65):
    cyl((x, y, h - .06), .2, .06, M['wood_light'], 8)
    for i in range(3):
        a = 2 * math.pi * i / 3 + R.uniform(0, .5)
        beam((x + .2 * math.cos(a), y + .2 * math.sin(a), 0), (x + .1 * math.cos(a), y + .1 * math.sin(a), h - .06), M['wood_dark'], s=.03, round_=True, seg=5)


def bench(x, y, L, M, rz=0.0, h=.45):
    c, s = math.cos(rz), math.sin(rz)
    box((x, y, h - .03), (L, .32, .06), M['wood_light'], rz=rz)
    for sgn in (-1, 1):
        dx, dy = c * sgn * (L / 2 - .2), s * sgn * (L / 2 - .2)
        box((x + dx, y + dy, (h - .06) / 2), (.08, .28, h - .06), M['wood_dark'], rz=rz)


# =====================================================================================
def case_commune(M):
    w, d, zf, hgt = 14.0, 9.0, .5, 3.4
    stone_base(w, d, zf, M)
    walls(w, d, zf, hgt, M,
          front=[(0, zf, 1.7, 2.45, 'door'), (-3.2, zf + .95, 1.0, 1.3, 'window'), (3.2, zf + .95, 1.0, 1.3, 'window'),
                 (-5.6, zf + .95, 1.0, 1.3, 'window', False), (5.6, zf + .95, 1.0, 1.3, 'window')],
          back=[(-3.5, zf + .95, 1.0, 1.3, 'window', False), (0, zf, 1.0, 2.1, 'door'), (3.5, zf + .95, 1.0, 1.3, 'window')],
          left=[(-1.8, zf + .95, 1.0, 1.3, 'window'), (1.8, zf + .95, 1.0, 1.3, 'window', False)],
          right=[(-1.8, zf + .95, 1.0, 1.3, 'window'), (1.8, zf + .95, 1.0, 1.3, 'window')], gable_h=4.6)
    thatch_gable(0, 0, zf + hgt, w, d, 4.6, M, over=.75, th=.24, tiers=3)
    # véranda : plancher, marches de pierre, poteaux, toit en appentis de chaume
    vy0, vy1, vx = -d / 2, -d / 2 - 2.3, 4.4
    box((0, (vy0 + vy1) / 2, zf - .06), (2 * vx, vy0 - vy1, .12), M['wood_light'])
    for i in range(int(2 * vx / .3)):
        box((-vx + .15 + i * .3, (vy0 + vy1) / 2, zf + .002), (.02, vy0 - vy1 - .05, .01), M['wood_dark'])
    box((0, (vy0 + vy1) / 2, (zf - .12) / 2), (2 * vx, vy0 - vy1, zf - .12), M['stone'])
    for i, (ww, yy) in enumerate(((2.6, vy1 - .2), (3.0, vy1 - .55))):
        hh = zf * (2 - i) / 3; box((0, yy, hh / 2), (ww, .4, hh), M['stone_dark' if i else 'stone'])
    ph = 3.0
    for x in (-vx + .2, -1.6, 1.6, vx - .2):
        post(x, vy1 + .2, zf, ph, M['wood'], r=.11, lean=.02)
        box((x, vy1 + .2, zf + .06), (.3, .3, .12), M['stone_dark'])
    beam((-vx - .2, vy1 + .2, zf + ph), (vx + .2, vy1 + .2, zf + ph), M['wood_dark'], s=.16)
    for x in (-vx + .2, -1.6, 1.6, vx - .2):
        beam((x, vy1 + .2, zf + ph), (x, vy0, zf + hgt - .1), M['wood_dark'], s=.1)
    # appentis (une nappe de chaume)
    rows = []
    for r_, (yy, zz) in enumerate(((vy1 - .55, zf + ph - .35), (vy1 + 1.0, zf + ph + .1), (vy0 + .05, zf + hgt + .05))):
        row = []
        for j in range(13):
            x = -vx - .5 + (2 * vx + 1) * j / 12
            row.append((x, yy - (R.uniform(0, .1) if r_ == 0 else 0), zz + .1 - (R.uniform(0, .08) if r_ == 0 else 0) + (R.uniform(-.02, .02) if r_ == 1 else 0)))
        rows.append(row)
    slab(rows, .22, M['thatch'])
    # enseigne sculptée au-dessus de la porte (planche vierge)
    sy = -d / 2 - .1
    box((0, sy, zf + 2.95), (2.6, .07, .62), M['sign'])
    box((0, sy - .02, zf + 3.29), (2.9, .1, .08), M['wood_dark']); box((0, sy - .02, zf + 2.61), (2.9, .1, .08), M['wood_dark'])
    for s in (-1, 1):
        box((s * 1.45, sy - .02, zf + 2.95), (.1, .1, .76), M['wood_dark'])
        lathe((s * 1.6, sy - .03, zf + 2.95), [(.0, -.12), (.1, -.06), (.1, .06), (.0, .12)], M['wood_dark'], seg=8)  # volutes
    # mât du drapeau sur socle de pierres
    fx, fy = -w / 2 - 1.6, -d / 2 - 1.5
    for i in range(3):
        box((fx, fy, .12 + i * .2), (1.0 - i * .25, 1.0 - i * .25, .22), M['stone' if i % 2 == 0 else 'stone_dark'], rz=R.uniform(-.2, .2))
    beam((fx, fy, .5), (fx, fy, 8.0), M['wood'], s=.07, round_=True, seg=8, s2=.045)
    cyl((fx, fy, 8.0), .08, .1, M['wood_dark'], 8)
    fl = [];  # drapeau ondulé
    for r_ in range(2):
        row = []
        for j in range(7):
            u = j / 6; row.append((fx + .06 + 1.6 * u, fy + .12 * math.sin(u * 5.0), 7.85 - r_ * 1.05 - .1 * u))
        fl.append(row)
    slab(fl, .02, M['flag'], smooth=False)
    beam((fx + .03, fy, 7.85), (fx + .03, fy, .9), M['rope'], s=.008, round_=True, seg=4)
    # tonneau de pluie et banc sous la véranda
    barrel(w / 2 + .5, -d / 2 + .6, 0, M)
    bench(-2.9, vy0 - .5, 1.8, M, h=zf + .45)


def ajoupa(M):
    # sol de terre battue légèrement surélevé
    lathe((0, 0, 0), [(5.0, 0), (5.0, .06), (4.8, .1)], M['earth'], seg=20, smooth=False)
    for P_ in [(-4.0, -3.1), (0, -3.25), (4.0, -3.1), (-4.0, 3.1), (0, 3.25), (4.0, 3.1)]:
        post(P_[0], P_[1], 0, 2.95, M['wood'], r=.13, lean=.06)
        cyl((P_[0], P_[1], 0), .22, .12, M['stone_dark'], 7)
    beam((-4.5, -3.15, 2.9), (4.5, -3.15, 2.9), M['wood_dark'], s=.15, round_=True, seg=7)
    beam((-4.5, 3.15, 2.9), (4.5, 3.15, 2.9), M['wood_dark'], s=.15, round_=True, seg=7)
    for x in (-4.0, 0, 4.0): beam((x, -3.5, 3.0), (x, 3.5, 3.0), M['wood_dark'], s=.12, round_=True, seg=7)
    # chevrons visibles sous le chaume
    zroof = lambda x, y: 3.0 + 2.9 * min((4.55 - abs(x)) / 3.55, (3.55 - abs(y)) / 3.55, 1.0)  # dessus du chaume (hors débord)
    for x in (-3.0, -1.5, 1.5, 3.0):
        for s in (-1, 1): beam((x, s * 3.15, 2.85), (x * .4, 0, zroof(x * .4, 0) - .45), M['wood'], s=.05, round_=True, seg=5)
    thatch_hip(0, 0, 3.0, 9.1, 7.1, 2.9, M, over=.7, th=.24)
    # comptoir en planches (côté fond), dessus épais
    box((-.5, 1.6, .55), (5.0, .5, 1.0), M['wood'])
    for i in range(16): box((-3.0 + .155 + i * .31, 1.33, .52), (.26, .04, .94), M['wood_light' if i % 3 else 'wood'])
    box((-.5, 1.55, 1.1), (5.4, .75, .1), M['wood_dark'])
    box((2.25, .6, .55), (.5, 1.6, 1.0), M['wood'])
    box((2.25, .55, 1.1), (.75, 1.9, .1), M['wood_dark'])
    # étagère du fond et bouteilles / calebasses
    box((-.5, 2.8, 1.5), (4.0, .35, .06), M['wood_dark']); box((-.5, 2.8, 2.1), (4.0, .35, .06), M['wood_dark'])
    for x in (-2.4, 1.4): box((x, 2.8, 1.25), (.08, .3, 2.5), M['wood_dark'])
    for i in range(9):
        x = -2.2 + i * .45
        lathe((x, 2.8, 1.53), [(.06, 0), (.07, .2), (.03, .28), (.02, .36)], M['dark' if i % 2 else 'stone_dark'], seg=6)
    for i in range(4):
        x = -2.0 + i * 1.0
        lathe((x, 2.8, 2.13), [(.1, 0), (.15, .1), (.12, .22), (.03, .28)], M['wood_light'], seg=8)
    # tabourets devant le comptoir, tonneaux, bancs et table rustique
    for x in (-2.4, -1.2, 0.0, 1.2): stool(x + R.uniform(-.1, .1), .65 + R.uniform(-.08, .08), M)
    barrel(-3.6, 2.4, 0, M); barrel(-3.55, 1.55, 0, M); barrel(3.4, 2.5, 0, M, h=.8, r=.3)
    barrel(3.3, -1.9, 0, M, h=1.0, r=.36)  # tonneau-table
    box((3.3, -1.9, 1.04), (.9, .9, .06), M['wood_light'], rz=.3)
    box((-2.4, -1.7, .75), (2.0, .9, .07), M['wood_light'], rz=-.05)
    for sx in (-1, 1):
        for sy in (-1, 1): box((-2.4 + sx * .85, -1.7 + sy * .33, .36), (.08, .08, .72), M['wood_dark'], rz=-.05)
    bench(-2.4, -2.45, 2.0, M, rz=-.05); bench(-2.4, -.95, 2.0, M, rz=-.05)
    # lanterne suspendue
    beam((0, 0, 3.0), (0, 0, 2.4), M['rope'], s=.01, round_=True, seg=4)
    box((0, 0, 2.25), (.22, .22, .3), M['flame']); box((0, 0, 2.43), (.28, .28, .05), M['metal']); box((0, 0, 2.08), (.26, .26, .04), M['metal'])


def case(M):
    w, d, zf, hgt = 5.5, 4.5, .35, 2.4
    for sx in (-1, 1):
        for sy in (-1, 0, 1): box((sx * (w / 2 - .1), sy * (d / 2 - .1), zf / 2), (.4, .4, zf), M['stone_dark' if sy else 'stone'], rz=R.uniform(-.3, .3))
    box((0, 0, zf - .05), (w, d, .1), M['wood_dark'])
    walls(w, d, zf, hgt, M, front=[(-1.1, zf, .85, 1.9, 'door'), (1.3, zf + .8, .8, .85, 'window')],
          back=[(.6, zf + .8, .7, .8, 'window', False)], right=[(0, zf + .8, .7, .8, 'window', False)], gable_h=2.4)
    thatch_gable(0, 0, zf + hgt, w, d, 2.4, M, over=.5, th=.2, tiers=2)
    # marche du perron : dalle de pierre + marche de bois
    box((-1.1, -d / 2 - .55, .08), (1.3, .7, .16), M['stone'], rz=.05)
    box((-1.1, -d / 2 - .22, .25), (1.1, .4, .08), M['wood_light'])
    for sx in (-.45, .45): box((-1.1 + sx, -d / 2 - .22, .1), (.1, .3, .2), M['wood_dark'])
    # canari (jarre) et petit banc
    lathe((2.3, -d / 2 - .45, 0), [(.12, 0), (.26, .2), (.24, .45), (.14, .55), (.16, .6)], M['earth'], seg=10)
    bench(.9, -d / 2 - .45, 1.2, M)


def case2(M):
    """variante : plus longue et basse, toit de tôle rapiécé de chaume, appentis latéral."""
    w, d, zf, hgt = 6.4, 4.0, .4, 2.5
    for sx in (-1, 0, 1):
        for sy in (-1, 1): box((sx * (w / 2 - .1), sy * (d / 2 - .1), zf / 2), (.38, .38, zf), M['stone'], rz=R.uniform(-.3, .3))
    box((0, 0, zf - .05), (w, d, .1), M['wood_dark'])
    walls(w, d, zf, hgt, M, front=[(.4, zf, .85, 1.95, 'door'), (-1.8, zf + .8, .8, .85, 'window'), (2.2, zf + .8, .7, .8, 'window', False)],
          back=[(-1.0, zf + .8, .8, .85, 'window')], left=[(.3, zf + .8, .7, .8, 'window', False)], gable_h=1.6)
    # toit de tôle : feuilles ondulées qui se chevauchent, légèrement de travers
    z0, h, over = zf + hgt + .15, 1.6, .45  # posé sur les sablières
    D = d / 2 + over; ze = z0 - over * h / (d / 2); zr = z0 + h
    for s in (-1, 1):
        x = -w / 2 - .35
        while x < w / 2 + .35:
            sw = R.uniform(.8, 1.0); dz = R.uniform(-.015, .025)
            a = Vector((x, s * D, ze + dz)); b = Vector((x + sw, s * D, ze + dz)); c = Vector((x + sw, 0, zr + .02)); d_ = Vector((x, 0, zr + .02))
            nn = 6
            for i in range(nn):  # ondulations : bandes alternativement hautes/basses
                t0, t1 = i / nn, (i + 1) / nn; off = Vector((0, 0, .03 if i % 2 else 0))
                q = [a.lerp(b, t0) + off, a.lerp(b, t1) + off, d_.lerp(c, t1) + off, d_.lerp(c, t0) + off]
                if s > 0: q = list(reversed(q))
                poly(q, [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
            x += sw - .08
        # rive : planche
        beam((-w / 2 - .4, s * D, ze - .05), (w / 2 + .4, s * D, ze - .05), M['wood_dark'], s=.08)
    beam((-w / 2 - .4, 0, zr + .06), (w / 2 + .4, 0, zr + .06), M['metal'], s=.12)
    # rapiéçages de chaume et pierres qui tiennent la tôle
    for (px, s, v0, pw) in ((-1.6, -1, .25, 1.4), (1.9, 1, .4, 1.6), (2.4, -1, .6, 1.0)):
        grid = []
        for r_ in range(3):
            v = v0 + .3 * r_ / 2; row = []
            for j in range(5):
                x = px - pw / 2 + pw * j / 4
                row.append((x + (R.uniform(-.1, .1) if j in (0, 4) else 0), s * D * (1 - v) - s * (R.uniform(0, .08) if r_ == 0 else 0), ze + (zr - ze) * v + .08))
            grid.append(row if s < 0 else list(reversed(row)))
        slab(grid, .1, M['thatch'])
    for (px, s, v) in ((-.3, -1, .5), (.9, 1, .3), (-2.5, 1, .7), (2.6, -1, .3)):
        box((px, s * D * (1 - v), ze + (zr - ze) * v + .1), (.25, .22, .14), M['stone_dark'], rz=R.uniform(0, 1))
    # appentis latéral (bois sous un toit de tôle à une pente) avec du bois coupé
    ax = w / 2
    for y in (-1.4, 1.4): post(ax + 1.5, y, 0, 1.9, M['wood'], r=.07, lean=.02)
    for y in (-1.6, -.6, .4, 1.4):
        poly([(ax + .05, y, zf + hgt - .1), (ax + .05, y + .95, zf + hgt - .1), (ax + 1.8, y + .95, 1.85), (ax + 1.8, y, 1.85)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
    for i in range(14):
        r_, c_ = divmod(i, 5)
        beam((ax + .3 + c_ * .2, -1.0, .1 + r_ * .17), (ax + .3 + c_ * .2, 1.0, .1 + r_ * .17), M['wood_light' if i % 2 else 'wood'], s=.08, round_=True, seg=6)
    # marche
    box((.4, -d / 2 - .3, .18), (1.1, .5, .1), M['wood_light']); box((.4, -d / 2 - .45, .06), (1.4, .7, .12), M['stone'])


def tente(M):
    """tente médicale de campagne (tente à murs) : faîtière, toile tendue, rabats relevés, haubans et piquets, croix rouge."""
    W, D, hw, hr = 3.5, 3.0, 1.35, 3.2
    def roof_pt(x, y):  # point du pan (x signé) avec léger affaissement entre les perches
        s = abs(x) / W; z = hr - (hr - hw) * s
        sag = .07 * math.sin(math.pi * s) * (1 - abs(math.cos(math.pi * y / D))) * .6
        return (x, y, z - sag)
    nu, nv = 6, 6
    for s in (-1, 1):
        grid = [[roof_pt(s * W * i / nu, -D - .15 + (2 * D + .3) * j / nv) for j in range(nv + 1)] for i in range(nu + 1)]
        slab(grid, .03, M['canvas'], smooth=False)
        # murs latéraux verticaux avec un peu de jeu
        wall = [[(s * (W + .02 * math.sin(math.pi * j / nv)), -D + 2 * D * j / nv, z) for j in range(nv + 1)] for z in (hw, .02)]
        slab(wall, .03, M['canvas'], smooth=False)
    # fond fermé
    slab([[(-W, D, .02), (W, D, .02)], [(-W, D, hw), (W, D, hw)]], .03, M['canvas'], smooth=False)
    poly([(-W, D - .01, hw), (W, D - .01, hw), (0, D - .01, hr)], [(0, 1, 2), (2, 1, 0)], M['canvas'])
    # devant : triangle haut fermé, rabats relevés et noués sur les côtés
    poly([(-W, -D, hw), (W, -D, hw), (0, -D, hr)], [(0, 1, 2), (2, 1, 0)], M['canvas'])
    for s in (-1, 1):
        lathe((s * (W - .35), -D - .08, .25), [(.0, 0), (.16, .05), (.18, 1.0), (.0, 1.1)], M['canvas'], seg=8)
        beam((s * (W - .35) - .2, -D - .08, .9), (s * (W - .35) + .2, -D - .08, .9), M['rope'], s=.02)
    # perches et faîtière
    for y in (-D - .05, D + .05): beam((0, y, 0), (0, y, hr + .25), M['wood'], s=.05, round_=True, seg=6)
    beam((0, -D - .25, hr + .02), (0, D + .25, hr + .02), M['wood'], s=.05, round_=True, seg=6)
    for s in (-1, 1):
        for y in (-D, 0, D): beam((s * W, y, 0), (s * W, y, hw + .02), M['wood'], s=.035, round_=True, seg=5)
    # haubans et piquets
    for s in (-1, 1):
        for y in (-D + .2, 0, D - .2):
            a = (s * W, y, hw); b = (s * (W + 1.3), y, .05)
            beam(a, b, M['rope'], s=.01, round_=True, seg=4)
            beam((b[0] + s * .05, y, -.05), (b[0] - s * .05, y, .25), M['wood_light'], s=.03)
    for y in (-1, 1):
        beam((0, y * (D + .05), hr + .2), (0, y * (D + 1.4), .05), M['rope'], s=.01, round_=True, seg=4)
        beam((0, y * (D + 1.4), -.05), (0, y * (D + 1.42), .25), M['wood_light'], s=.03)
    # croix rouge sur panneaux blancs (sur chaque pan et au fronton)
    def cross_on(c, ax_u, ax_v, n, size):
        c = Vector(c); ax_u = Vector(ax_u).normalized(); ax_v = Vector(ax_v).normalized(); n = Vector(n).normalized()
        def q(cu, cv, hu, hv, off, m):
            o = c + n * off
            pts = [o + ax_u * (cu - hu) + ax_v * (cv - hv), o + ax_u * (cu + hu) + ax_v * (cv - hv), o + ax_u * (cu + hu) + ax_v * (cv + hv), o + ax_u * (cu - hu) + ax_v * (cv + hv)]
            if ax_u.cross(ax_v).dot(n) < 0: pts = list(reversed(pts))
            poly(pts, [(0, 1, 2, 3)], m)
        q(0, 0, size / 2, size / 2, .02, M['white'])
        a, b = size * .38, size * .12
        q(0, 0, a, b, .035, M['red']); q(0, 0, b, a, .035, M['red'])
    sl = Vector((W, 0, hw - hr)).normalized()
    for s in (-1, 1):
        mid = Vector(roof_pt(s * W * .5, 0)); nrm = Vector((s * (hr - hw), 0, W)).normalized()
        cross_on(mid, (0, 1, 0), Vector((s * sl.x, 0, sl.z)), nrm, 1.3)
    cross_on((0, -D - .02, (hw + hr) / 2 + .1), (1, 0, 0), (0, 0, 1), (0, -1, 0), .9)
    # panneau sur pied devant l'entrée
    for x in (-.35, .35): beam((-W - .6 + x, -D - .9, 0), (-W - .6 + x, -D - .9, 1.3), M['wood'], s=.04)
    box((-W - .6, -D - .9, 1.15), (.9, .05, .7), M['white'])
    box((-W - .6, -D - .93, 1.15), (.5, .02, .14), M['red']); box((-W - .6, -D - .93, 1.15), (.14, .02, .5), M['red'])
    # intérieur : sol de toile, lits de camp, table, caisse, bassine
    box((0, 0, .01), (2 * W - .1, 2 * D - .1, .02), M['wood_light'])
    for x in (-2.1, 2.1):
        for sx in (-1, 1):
            beam((x + sx * .36, -1.9, .48), (x + sx * .36, 1.4, .48), M['wood'], s=.035, round_=True, seg=5)
        for y in (-1.6, 0, 1.1):
            beam((x - .4, y - .15, .02), (x + .4, y + .15, .46), M['wood_dark'], s=.03); beam((x + .4, y - .15, .02), (x - .4, y + .15, .46), M['wood_dark'], s=.03)
        box((x, -.25, .5), (.72, 3.25, .04), M['canvas'])
        box((x, 1.1, .56), (.6, .4, .1), M['white'])  # oreiller
        box((x, -.6, .54), (.74, 1.6, .04), M['white'])  # drap
    box((0, 2.0, .75), (1.2, .6, .05), M['wood_light'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * .55, 2.0 + sy * .25, .37), (.05, .05, .74), M['wood_dark'])
    box((-.25, 2.0, .86), (.4, .3, .18), M['white']); box((-.25, 1.84, .88), (.12, .01, .04), M['red'])
    box((.3, 2.0, .82), (.3, .3, .1), M['metal'])
    box((0, -1.6, .25), (.7, .5, .5), M['wood'], rz=.2)


def puits(M):
    ro, ri, hh = .95, .68, .85
    lathe((0, 0, 0), [(ro + .12, 0), (ro + .12, .12)], M['stone_dark'], seg=14, smooth=False)
    courses = 3; n = 11
    for c in range(courses):
        for i in range(n):
            a = 2 * math.pi * (i + (.5 if c % 2 else 0)) / n; rr = (ro + ri) / 2
            box((rr * math.cos(a), rr * math.sin(a), .12 + hh / courses * (c + .5)), (ro - ri, 2 * math.pi * rr / n * .95, hh / courses * .92),
                M['stone' if (i + c) % 3 else 'stone_dark'], rz=a)
    lathe((0, 0, .12 + hh), [(ro + .02, 0), (ro + .02, .08), (ri - .02, .08), (ri - .02, 0)], M['stone'], seg=14, smooth=False)
    cyl((0, 0, .25), ri - .02, .02, M['water'], 14)
    # montants, treuil à manivelle
    for s in (-1, 1):
        post(s * 1.15, 0, 0, 2.55, M['wood'], r=.1, lean=.01)
        box((s * 1.15, 0, .1), (.35, .35, .2), M['stone_dark'])
    beam((-1.3, 0, 1.55), (1.3, 0, 1.55), M['wood_dark'], s=.09, round_=True, seg=8)
    beam((1.3, 0, 1.55), (1.3, -.25, 1.55), M['wood_dark'], s=.03); beam((1.3, -.25, 1.55), (1.45, -.25, 1.55), M['wood_dark'], s=.025, round_=True, seg=5)
    beam((-.3, 0, 1.55), (.3, 0, 1.55), M['rope'], s=.12, round_=True, seg=8)  # corde enroulée
    beam((.1, -.11, 1.55), (.1, -.11, .95), M['rope'], s=.012, round_=True, seg=4)
    # seau
    lathe((.1, -.11, .62), [(.13, 0), (.17, .3)], M['wood'], seg=10)
    for z in (.05, .25): lathe((.1, -.11, .62 + z), [(.14 + z * .13, 0), (.15 + z * .13, .03)], M['metal'], seg=10, smooth=False)
    beam((-.07, -.11, .93), (.1, -.11, .97), M['metal'], s=.01); beam((.27, -.11, .93), (.1, -.11, .97), M['metal'], s=.01)
    # petit toit de chaume à deux pans
    beam((-1.25, 0, 2.5), (1.25, 0, 2.5), M['wood_dark'], s=.08)
    thatch_gable(0, 0, 2.3, 2.4, 1.3, .75, M, over=.35, th=.14, tiers=2, nu=7)


def poste_garde(M):
    w, d, zf, hgt = 6.0, 5.0, .4, 2.7
    stone_base(w, d, zf, M)
    walls(w, d, zf, hgt, M, front=[(-.6, zf, .95, 2.05, 'door'), (1.7, zf + .9, .8, .8, 'window')],
          back=[(0, zf + .9, .7, .6, 'window', False)], left=[(0, zf + .9, .8, .8, 'window')], right=[(.5, zf + .9, .8, .8, 'window', False)], gable_h=2.6)
    thatch_gable(0, 0, zf + hgt, w, d, 2.6, M, over=.55, th=.2, tiers=2)
    # porche : plancher, deux poteaux, auvent de planches
    py = -d / 2 - 1.5
    box((-.3, -d / 2 - .75, zf - .05), (3.0, 1.5, .1), M['wood_light']); box((-.3, -d / 2 - .75, (zf - .1) / 2), (3.0, 1.5, zf - .1), M['stone'])
    box((-.3, py - .25, .12), (1.3, .5, .24), M['stone_dark'])
    for x in (-1.7, 1.1):
        post(x, py + .12, zf, 2.35, M['wood'], r=.09, lean=.015)
    beam((-1.9, py + .12, zf + 2.35), (1.3, py + .12, zf + 2.35), M['wood_dark'], s=.12)
    for i in range(12):
        x = -1.9 + .27 * i + .135
        poly([(x - .13, py - .2, zf + 2.25), (x + .13, py - .2, zf + 2.25), (x + .13, -d / 2, zf + hgt + .05), (x - .13, -d / 2, zf + hgt + .05)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['wood' if i % 2 else 'wood_light'])
    # enseigne vierge au-dessus de la porte
    box((-.6, -d / 2 - .1, zf + 2.35), (1.5, .06, .42), M['sign']); box((-.6, -d / 2 - .12, zf + 2.58), (1.65, .08, .06), M['wood_dark'])
    # lanterne accrochée à une potence
    lx, ly = 1.1, py + .12
    beam((lx, ly, zf + 2.0), (lx + .45, ly, zf + 2.0), M['metal'], s=.03)
    beam((lx + .42, ly, zf + 2.0), (lx + .42, ly, zf + 1.85), M['metal'], s=.012)
    box((lx + .42, ly, zf + 1.7), (.18, .18, .24), M['flame'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((lx + .42 + sx * .09, ly + sy * .09, zf + 1.7), (.025, .025, .26), M['metal'])
    lathe((lx + .42, ly, zf + 1.82), [(.13, 0), (.02, .12)], M['metal'], seg=6, smooth=False)
    box((lx + .42, ly, zf + 1.57), (.2, .2, .03), M['metal'])
    # banc, tonneau, râtelier
    bench(-2.2, -d / 2 - .9, 1.1, M, h=zf + .45)
    barrel(w / 2 + .5, -d / 2 + .5, 0, M, h=.85, r=.3)
    box((-w / 2 - .25, 0, 1.1), (.08, 1.4, .1), M['wood_dark'])
    for y in (-.45, 0, .45): beam((-w / 2 - .3, y, .1), (-w / 2 - .3, y + .05, 1.7), M['wood_light'], s=.025, round_=True, seg=5)


def torche(M):
    for i in range(6):
        a = 2 * math.pi * i / 6 + R.uniform(0, .4)
        box((.22 * math.cos(a), .22 * math.sin(a), .08), (.2, .16, .16), M['stone' if i % 2 else 'stone_dark'], rz=a)
    beam((0, 0, 0), (0, 0, 1.75), M['wood'], s=.05, round_=True, seg=7, s2=.04)
    for z in (1.1, 1.45): lathe((0, 0, z), [(.055, 0), (.055, .06)], M['rope'], seg=7)
    # tête : panier de fer garni de fibres
    lathe((0, 0, 1.68), [(.06, 0), (.14, .12), (.16, .25)], M['metal'], seg=8)
    cyl((0, 0, 1.85), .14, .06, M['wood_dark'], 8)
    # flammes : cônes torsadés emboîtés
    for i, (r, h, dx, dy) in enumerate(((.15, .38, 0, 0), (.1, .32, .05, .03), (.09, .28, -.05, -.02), (.06, .45, 0, .02))):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=r, radius2=.0, depth=h)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(i * .7, 3, 'Z'))
        for v in bm.verts:
            if v.co.z > 0: v.co.x += .03 * math.sin(i)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(dx, dy, 1.9 + h / 2))
        add(bm, M['flame'], smooth=True)


def charrette(M):
    """charrette à bras / à bœufs : deux grandes roues à rayons, caisse en planches, brancards posés sur une béquille."""
    rw, ax = .72, .85
    for s in (-1, 1):
        x = s * ax
        n = 16; rm, ro = rw - .07, rw
        for i in range(n):  # jante en segments
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            beam((x, rm * math.cos(a0) * 1.0 + 0, rw + rm * math.sin(a0)), (x, rm * math.cos(a1), rw + rm * math.sin(a1)), M['wood_dark'], s=.09)
        for i in range(10):
            a = 2 * math.pi * i / 10
            beam((x, .06 * math.cos(a), rw + .06 * math.sin(a)), (x, (rm - .03) * math.cos(a), rw + (rm - .03) * math.sin(a)), M['wood'], s=.035, round_=True, seg=5)
        beam((x - s * .12, 0, rw), (x + s * .12, 0, rw), M['wood_dark'], s=.11, round_=True, seg=8)
        beam((x - s * .02, 0, rw), (x + s * .17, 0, rw), M['metal'], s=.05, round_=True, seg=6)
    beam((-ax - .05, 0, rw), (ax + .05, 0, rw), M['wood_dark'], s=.07)
    # caisse
    bz = rw + .12; L, Wd = 2.3, 1.4
    box((0, .15, bz), (Wd, L, .08), M['wood_light'])
    for s in (-1, 1):
        for zz in (.17, .37): box((s * Wd / 2, .15, bz + zz), (.05, L, .17), M['wood' if zz < .3 else 'wood_light'])
        for y in (-.9, .15, 1.2): box((s * (Wd / 2 + .02), y, bz + .25), (.06, .07, .5), M['wood_dark'])
    box((0, .15 + L / 2, bz + .25), (Wd, .05, .42), M['wood'])
    box((0, .15 - L / 2, bz + .2), (Wd, .05, .3), M['wood'])
    # brancards inclinés jusqu'à la béquille
    for s in (-1, 1):
        beam((s * .55, 1.2, bz - .08), (s * .45, -2.7, .55), M['wood_dark'], s=.08)
    beam((-.5, -2.3, .6), (.5, -2.3, .6), M['wood_dark'], s=.07)
    beam((0, -2.4, .62), (0, -2.45, 0), M['wood'], s=.05, round_=True, seg=5)
    # chargement : sacs de toile et un tonneau
    for (x, y, rz) in ((-.35, .6, .2), (.35, .4, -.3), (0, .9, 1.4)):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=1.0)
        for v in bm.verts: v.co = Vector((v.co.x * .3, v.co.y * .45, v.co.z * .2))
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, bz + .22 + (.15 if y > .8 else 0)))
        add(bm, M['canvas'], smooth=True)
    barrel(.2, -.55, bz + .04, M, h=.7, r=.26)


# =====================================================================================
def build():
    reset(); M = materials(); objs = []; global P
    items = [('case_commune', case_commune), ('ajoupa', ajoupa), ('case', case), ('case2', case2), ('tente', tente),
             ('puits', puits), ('poste_garde', poste_garde), ('torche', torche), ('charrette', charrette)]
    for i, (name, fn) in enumerate(items):
        P = []; fn(M); o = join(P, name)
        o.data.name = name; o.location = (i * 22.0, 0, 0)  # origine = (0,0,0) de la construction : centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles()
        print('%-13s %6d tris' % (name, len(me.loop_triangles)))
        objs.append(o)
    export(os.path.join(OUT, 'village.glb'), objs)


if __name__ == '__main__':
    build()
