# Discolife — éléments du port (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/port.py   → public/models/port.glb
# Objets nommés : entrepot, grue, conteneur, saintoise, capitainerie, ponton, bollard.
# Repère : 1 unité = 1 m ; façade vers -Y de Blender (= +z dans le jeu). Origine = centre de l'emprise, au sol / niveau du quai (z = 0).
#   saintoise : origine = centre de la ligne de flottaison (z = 0 = eau), étrave vers -Y.
#   ponton    : origine au niveau de l'eau haute ; dessus du platelage à z = +0.5, pieux jusqu'à z = -2.5, long de 24 m selon X.
#   grue      : flèche tendue vers -Y (vers l'eau), rails selon X.
# Matériaux nommés (le jeu peut les teinter) : wall (murs entrepôt), paint (conteneur), roof, steel, glass, wood, white, dark,
#   rope, metal, conc, shut, hull, hull2, red, deck, lamp, flagB/flagW/flagR, sail.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, join, export, OUT


def materials():
    return dict(
        wall=mat('wall', hexc('#c9b48a'), .9), roof=mat('roof', hexc('#8e9499'), .45, .6), steel=mat('steel', hexc('#f2a516'), .55, .3),
        glass=mat('glass', hexc('#5d8196'), .1, .5), wood=mat('wood', hexc('#8a5a32'), .85), deck=mat('deck', hexc('#a8794a'), .9),
        paint=mat('paint', hexc('#c0392b'), .6, .2), white=mat('white', hexc('#f4f2ec'), .8), dark=mat('dark', hexc('#2b2b2e'), .7, .3),
        rope=mat('rope', hexc('#d9c79a'), .95), metal=mat('metal', hexc('#6b7178'), .45, .7), conc=mat('conc', hexc('#b9b4aa'), .95),
        shut=mat('shut', hexc('#2f7d8c'), .8), hull=mat('hull', hexc('#1f8fd1'), .5), hull2=mat('hull2', hexc('#f5d230'), .5),
        red=mat('red', hexc('#c8322b'), .6), lamp=mat('lamp', hexc('#fff3c4'), .3, 0, emit=hexc('#ffd98a')),
        flagB=mat('flagB', hexc('#1f3f99'), .8), flagW=mat('flagW', hexc('#ffffff'), .8), flagR=mat('flagR', hexc('#d0262f'), .8),
        sail=mat('sail', hexc('#efe6d2'), .9))


P = []  # pièces de l'objet en cours


def box(c, s, m, rz=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if rz: bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    P.append(obj_from_bm('p', bm, m, smooth=False))


def cyl(c, r, h, m, seg=8, r2=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(c[0], c[1], c[2] + h / 2))
    P.append(obj_from_bm('p', bm, m, smooth=True))


def bar(a, b, m, s=.08, seg=0):
    """poutre (carrée, ou ronde si seg) entre deux points."""
    a, b = Vector(a), Vector(b); c = (a + b) / 2; L = (b - a).length; d = (b - a).normalized()
    bm = bmesh.new()
    if seg: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=s / 2, radius2=s / 2, depth=L)
    else: bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(s, s, L), verts=bm.verts)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts)
    P.append(obj_from_bm('p', bm, m, smooth=bool(seg)))


def poly(verts, faces, m, smooth=False, both=False):
    bm = bmesh.new()
    for f in faces:
        bm.faces.new([bm.verts.new(verts[i]) for i in f])
        if both: bm.faces.new([bm.verts.new(verts[i]) for i in reversed(f)])
    bm.normal_update(); P.append(obj_from_bm('p', bm, m, smooth=smooth))


def lathe(c, prof, m, seg=12):
    """solide de révolution : prof = [(rayon, z), …] de bas en haut."""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((c[0] + r * math.cos(2 * math.pi * i / seg), c[1] + r * math.sin(2 * math.pi * i / seg), c[2] + z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bm.normal_update(); P.append(obj_from_bm('p', bm, m, smooth=True))


# =====================================================================================
def gable_y(w, d, z0, h, M, over=.5, th=.12, rib_step=.4):
    """toit à deux pans, faîtage selon Y (pignons devant/derrière), tôle ondulée + gouttières et descentes."""
    W, D = w / 2 + over, d / 2 + over; k = h / (w / 2); ze = z0 - over * k
    for sgn in (-1, 1):
        e, r = (sgn * W, ze), (0, z0 + h)
        v = [(e[0], -D, e[1]), (e[0], D, e[1]), (0, D, r[1]), (0, -D, r[1])]
        if sgn > 0: v = [v[1], v[0], v[3], v[2]]
        poly(v, [(0, 1, 2, 3)], M['roof'])
        poly([(x, y, z - th) for x, y, z in v], [(3, 2, 1, 0)], M['roof'])
        # rive
        poly([v[0], v[1], (v[1][0], v[1][1], v[1][2] - th), (v[0][0], v[0][1], v[0][2] - th)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
        # nervures de tôle ondulée dans la pente
        n = int(2 * D / rib_step)
        for i in range(1, n):
            y = -D + i * rib_step
            bar((sgn * W, y, ze + .025), (0, y, z0 + h + .025), M['roof'], .05)
        # gouttière demi-ronde + descentes
        bar((sgn * (W + .08), -D, ze - .06), (sgn * (W + .08), D, ze - .06), M['metal'], .16, 6)
        for y in (-d / 2 + .3, d / 2 - .3):
            bar((sgn * (W + .08), y, ze - .1), (sgn * (w / 2 + .1), y, ze - .6), M['metal'], .1, 6)
            bar((sgn * (w / 2 + .1), y, ze - .6), (sgn * (w / 2 + .1), y, .15), M['metal'], .1, 6)
    bar((0, -D, z0 + h + .06), (0, D, z0 + h + .06), M['roof'], .22)  # faîtière


def entrepot(M):
    w, d, h, rh = 11.0, 12.0, 7.0, 2.2
    box((0, 0, .2), (w + .3, d + .3, .4), M['conc'])  # soubassement béton
    box((0, 0, h / 2), (w, d, h), M['wall'])
    for yy in (-d / 2, d / 2):  # pignons
        s = -1 if yy < 0 else 1
        v = [(-w / 2, yy, h), (w / 2, yy, h), (0, yy, h + rh)]
        poly(v, [(0, 1, 2) if s < 0 else (2, 1, 0)], M['wall'])
        poly([(x, y - s * .01, z) for x, y, z in v], [(2, 1, 0) if s < 0 else (0, 1, 2)], M['wall'])
    # bardage : nervures verticales sur les longs pans et la façade
    for x in [-w / 2 + .5 + i * .5 for i in range(int(w / .5) - 1)]:
        if abs(x) > 3.1: box((x, -d / 2 - .02, h / 2 + .2), (.06, .05, h - .4), M['wall'])
        box((x, d / 2 + .02, h / 2 + .2), (.06, .05, h - .4), M['wall'])
    for y in [-d / 2 + .5 + i * .5 for i in range(int(d / .5) - 1)]:
        for sx in (-1, 1): box((sx * (w / 2 + .02), y, h / 2 + .2), (.05, .06, h - .4), M['wall'])
    # poteaux d'angle et lisse haute en acier
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * w / 2, sy * d / 2, h / 2), (.3, .3, h), M['metal'])
    gable_y(w, d, h, rh, M)
    # grande porte coulissante (ouverte en partie) sur rail
    dw, dh = 5.0, 5.2
    box((0, -d / 2 - .01, dh / 2 + .1), (dw, .04, dh), M['dark'])  # baie (intérieur sombre)
    box((0, -d / 2 - .02, dh + .25), (dw + .4, .1, .3), M['metal'])  # linteau
    box((-.2 - 1.0, -d / 2 - .35, dh + .6), (dw + 5.4, .14, .14), M['metal'])  # rail
    for i, x0 in enumerate((-dw / 2 - 2.6, -dw / 2 + 2.4)):  # deux vantaux, le gauche repoussé
        x = x0 + 1.3
        box((x, -d / 2 - .28, dh / 2 + .3), (2.6, .08, dh + .2), M['metal'])
        for z in (1.0, 2.7, 4.4): box((x, -d / 2 - .33, z), (2.5, .04, .12), M['roof'])
        bar((x - 1.2, -d / 2 - .33, .5), (x + 1.2, -d / 2 - .33, dh + .1), M['roof'], .08)  # écharpe
        box((x, -d / 2 - .3, .25), (.3, .1, .1), M['dark'])
    # porte de service et petites fenêtres hautes
    box((4.0, -d / 2 - .03, 1.1), (1.0, .06, 2.2), M['shut'])
    box((4.0, -d / 2 - .05, 2.3), (1.2, .08, .1), M['white'])
    for x in (-4.0, 4.0): box((x, -d / 2 - .03, 5.3), (1.2, .05, .7), M['glass']); box((x, -d / 2 - .06, 4.92), (1.35, .1, .06), M['white'])
    for y in (-3.5, 0.0, 3.5):
        for sx in (-1, 1):
            box((sx * (w / 2 + .03), y, 5.3), (.05, 1.5, .7), M['glass'])
            box((sx * (w / 2 + .05), y, 4.92), (.1, 1.65, .06), M['white'])
            for dy in (-.25, .25): box((sx * (w / 2 + .05), y + dy, 5.3), (.06, .04, .7), M['white'])
    # oculus de pignon, auvent au-dessus de la porte de service, enseigne
    box((0, -d / 2 - .03, h + .8), (1.4, .05, .5), M['white'])
    for s in (-1, 1): bar((4.0 + s * .7, -d / 2, 2.5), (4.0 + s * .7, -d / 2 - .9, 2.7), M['metal'], .05)
    poly([(3.2, -d / 2, 2.75), (4.8, -d / 2, 2.75), (4.8, -d / 2 - 1.0, 2.55), (3.2, -d / 2 - 1.0, 2.55)], [(0, 1, 2, 3)], M['roof'], both=True)
    # butoirs de quai (bordures sombres) et palettes devant
    for x in (-3.3, 3.3): cyl((x, -d / 2 - .3, 0), .18, .9, M['steel'], 8)
    box((-4.6, -6.6, .07), (1.2, .8, .14), M['wood']); box((-4.6, -6.6, .45), (1.0, .7, .62), M['rope'])  # palette de sacs


# =====================================================================================
def grue(M):
    """grue portuaire à portique (rails selon X), tour pivotante, cabine vitrée, flèche relevable vers -Y."""
    S = M['steel']
    # rails
    for y in (-2.0, 2.0):
        box((0, y, .06), (8.0, .14, .12), M['metal'])
        for x in range(-3, 4): box((x * 1.2, y, .02), (.25, .6, .04), M['dark'])
    # bogies + jambes du portique
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((sx * 2.0, sy * 2.0, .45), (1.3, .45, .55), M['dark'])
            bar((sx * 2.0, sy * 2.0, .7), (sx * 1.6, sy * 1.6, 6.0), S, .45)
    for sy in (-1, 1):  # traverses du portique
        bar((-2.0, sy * 2.0, .85), (2.0, sy * 2.0, .85), S, .3)
        bar((-1.6, sy * 1.6, 6.0), (1.6, sy * 1.6, 6.0), S, .45)
        bar((-1.9, sy * 1.9, 1.0), (1.65, sy * 1.65, 5.6), S, .14)
    for sx in (-1, 1):
        bar((sx * 2.0, -2.0, .85), (sx * 2.0, 2.0, .85), S, .3)
        bar((sx * 1.6, -1.6, 6.0), (sx * 1.6, 1.6, 6.0), S, .45)
        bar((sx * 1.9, -1.9, 1.0), (sx * 1.65, 1.65, 5.6), S, .14)
    box((0, 0, 6.3), (3.6, 3.6, .3), S)  # plateau
    cyl((0, 0, 6.45), 1.5, .35, M['dark'], 16)  # couronne d'orientation
    # tourelle : salle des machines + cabine
    box((0, .6, 7.9), (2.8, 3.4, 2.6), S)
    box((0, .6, 9.25), (2.9, 3.5, .12), M['white'])
    box((0, 2.35, 7.8), (2.0, .05, 1.6), M['dark'])  # grille arrière
    for x in (-1.41, 1.41):
        for z in (7.4, 8.4): box((x, 1.2, z), (.04, 1.6, .5), M['dark'])
    box((0, 2.9, 7.2), (2.4, 1.2, 1.2), M['conc'])  # contrepoids
    # cabine avant gauche, vitrée
    cx, cy, cz = -1.1, -1.55, 7.2
    box((cx, cy, cz + .05), (1.5, 1.6, .1), S)
    box((cx, cy + .2, cz + 1.95), (1.6, 1.9, .12), S)
    for (px, py) in ((-.72, -.76), (.72, -.76), (-.72, .76), (.72, .76)): box((cx + px, cy + py, cz + 1.0), (.08, .08, 1.9), S)
    box((cx, cy - .78, cz + 1.05), (1.4, .04, 1.4), M['glass'])
    box((cx - .74, cy, cz + 1.2), (.04, 1.45, 1.1), M['glass']); box((cx + .74, cy, cz + 1.2), (.04, 1.45, 1.1), M['glass'])
    box((cx, cy - .74, cz + .3), (1.4, .06, .4), S)
    # échelle d'accès le long d'une jambe
    for sx in (1.25, 1.65): bar((sx, -2.25, .9), (sx, -2.25, 6.1), M['metal'], .05)
    for z in range(1, 11): bar((1.25, -2.25, .9 + z * .5), (1.65, -2.25, .9 + z * .5), M['metal'], .04)
    # mât en A au-dessus de la tourelle
    top = Vector((0, 1.0, 16.0))
    for sx in (-1, 1):
        bar((sx * 1.2, 2.2, 9.3), top + Vector((sx * .2, 0, 0)), S, .25)
        bar((sx * 1.2, -.6, 9.3), top + Vector((sx * .2, 0, 0)), S, .25)
        bar((sx * 1.2, 2.2, 12.0), (sx * .7, -.0, 12.6), S, .1)
    box(top + Vector((0, 0, .15)), (.8, .5, .3), S)
    cyl(top + Vector((0, 0, .3)), .12, .2, M['red'], 6)  # feu de balisage
    # flèche en treillis : pied (0,-1.2,9.4) → tête (0,-12,13.5)
    foot, head = Vector((0, -1.3, 9.4)), Vector((0, -12.0, 13.6))
    L = (head - foot).length; ax = (head - foot).normalized(); up = Vector((0, 0, 1)); side = Vector((1, 0, 0))
    nrm = ax.cross(side).normalized()
    if nrm.z < 0: nrm = -nrm
    chords = []
    for sx in (-1, 1):
        for sn in (0, 1):
            off0 = side * sx * .55 + nrm * sn * .8; off1 = side * sx * .2 + nrm * sn * .3
            chords.append((foot + off0, head + off1))
            bar(foot + off0, head + off1, S, .14)
    n = 10
    for i in range(n + 1):
        t = i / n; pts = [a.lerp(b, t) for a, b in chords]  # ordre : (-,0) (-,1) (+,0) (+,1)
        bar(pts[0], pts[2], S, .07); bar(pts[1], pts[3], S, .07)
        bar(pts[0], pts[1], S, .07); bar(pts[2], pts[3], S, .07)
        if i < n:
            q = [a.lerp(b, (i + 1) / n) for a, b in chords]
            bar(pts[0], q[1], S, .06); bar(pts[2], q[3], S, .06)
    cyl(head + Vector((0, -.1, -.25)), .35, .25, M['dark'], 10)  # poulie de tête
    # haubans de relevage mât → tête de flèche
    for sx in (-1, 1): bar(top + Vector((sx * .15, 0, 0)), head + Vector((sx * .15, 0, .3)), M['dark'], .04, 4)
    # câble de levage + crochet
    hp = head + Vector((0, -.2, -.3))
    bar(hp, (hp.x, hp.y, 5.0), M['dark'], .04, 4)
    box((hp.x, hp.y, 4.85), (.5, .3, .3), M['steel'])
    lathe((hp.x, hp.y, 4.0), [(.05, 0), (.18, .1), (.22, .35), (.08, .55), (.05, .7)], M['dark'], 8)


# =====================================================================================
def conteneur(M):
    """conteneur 20 pieds : 2.4 (X) × 6 (Y) × 2.5 (Z), tôle ondulée, portes à l'avant (-Y)."""
    w, d, h = 2.4, 6.0, 2.5; Pm = M['paint']
    box((0, 0, h / 2), (w - .1, d - .1, h - .1), Pm)
    # ondulations des longs pans et du toit
    n = 28
    for i in range(n):
        y = -d / 2 + .25 + i * (d - .5) / (n - 1)
        for sx in (-1, 1): box((sx * (w / 2 - .03), y, h / 2), (.06, .1, h - .3), Pm)
        if i % 2 == 0: box((0, y, h - .03), (w - .3, .1, .05), Pm)
    for i in range(8):  # face arrière
        x = -w / 2 + .3 + i * (w - .6) / 7
        box((x, d / 2 - .03, h / 2), (.1, .06, h - .3), Pm)
    # cadre : poteaux d'angle, longerons, pièces de coin
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((sx * (w / 2 - .08), sy * (d / 2 - .08), h / 2), (.16, .16, h), Pm)
            for z in (.08, h - .08): box((sx * (w / 2 - .08), sy * (d / 2 - .08), z), (.18, .18, .16), M['dark'])
        for z in (.1, h - .07): box((sx * (w / 2 - .06), 0, z), (.12, d - .3, .14), Pm)
    for sy in (-1, 1):
        for z in (.1, h - .07): box((0, sy * (d / 2 - .06), z), (w - .3, .12, .14), Pm)
    # portes à -Y : deux vantaux nervurés, 4 barres de fermeture, poignées
    y = -d / 2 - .01
    for sx in (-1, 1):
        box((sx * .55, y, h / 2), (1.06, .04, h - .3), Pm)
        for z in (.55, 1.0, 1.5, 1.95): box((sx * .55, y - .03, z), (1.0, .03, .06), Pm)
        for xb in (.2, .85):
            x = sx * xb
            bar((x, y - .07, .2), (x, y - .07, h - .2), M['metal'], .045, 6)
            for z in (.22, h - .22): box((x, y - .06, z), (.12, .05, .1), M['metal'])
            box((x + sx * .1, y - .1, 1.1), (.2, .04, .05), M['metal'])
    box((0, y - .02, h / 2), (.03, .03, h - .3), M['dark'])  # jointure


# =====================================================================================
def saintoise(M):
    """saintoise / yole de pêche guadeloupéenne : coque fine en bois peinte, étrave haute vers -Y, tableau + hors-bord à +Y."""
    L, B = 7.0, 1.7
    st = 14
    rows = []
    for i in range(st + 1):
        t = i / st  # 0 = étrave (-Y), 1 = tableau (+Y)
        y = -L / 2 + t * L
        if t < .55: bh = B / 2 * math.sin(min(1, t / .55) * math.pi / 2) ** .8
        else: bh = B / 2 * (1 - .22 * ((t - .55) / .45) ** 2)
        bh = max(bh, .02)
        sheer = .55 + .45 * (1 - t / .4) ** 2 if t < .4 else .55 + .05 * ((t - .4) / .6)  # étrave relevée
        keel = -.32 * math.sin(min(1, t / .25) * math.pi / 2) if t < 1 else -.3
        keel = min(keel, -.05) if t > 0 else .1
        sec = [(bh, sheer), (bh * .97, .25), (bh * .82, .0), (bh * .5, keel * .75), (0, keel)]  # demi-section, de la lisse à la quille
        pts = [(x, y, z) for x, z in sec] + [(-x, y, z) for x, z in reversed(sec[:-1])]
        rows.append(pts)
    nr = len(rows[0])  # 9 points : 0..3 tribord, 4 quille, 5..8 bâbord

    def band(j0, j1, m):
        v, f = [], []
        for i in range(st):
            for j in range(j0, j1):
                a = len(v); v += [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]]
                f.append((a + 3, a + 2, a + 1, a))  # normale vers l'extérieur
        poly(v, f, m, smooth=True)
        # intérieur (faces inversées, légèrement rentrées) pour voir la coque d'en haut
        vi = [(x * .96, y, z + .02) for x, y, z in v]
        poly(vi, [tuple(reversed(q)) for q in f], M['white'] if m is not M['red'] else M['wood'], smooth=True)

    band(0, 1, M['hull2'])  # bordé haut jaune tribord
    band(1, 2, M['hull'])   # bordé bleu
    band(2, 6, M['red'])    # œuvres vives rouges (sous la flottaison)
    band(6, 7, M['hull'])
    band(7, 8, M['hull2'])
    # tableau arrière
    r = rows[-1]; poly(r, [tuple(range(nr))], M['hull'], both=True)
    # lisses (plats-bords) en bois et étrave
    for s in (1, -1):
        for i in range(st):
            a, b = rows[i][0 if s > 0 else nr - 1], rows[i + 1][0 if s > 0 else nr - 1]
            bar(a, b, M['wood'], .07)
    bar(rows[0][4], rows[0][0], M['wood'], .09)
    # bancs (traverses), plancher
    for y in (-1.6, -.3, 1.0, 2.3):
        i = (y + L / 2) / L * st; i0 = int(i); t = i - i0
        bh = rows[i0][1][0] * (1 - t) + rows[min(i0 + 1, st)][1][0] * t
        box((0, y, .32), (2 * bh * .95, .28, .05), M['wood'])
    box((0, .5, -.12), (.7, 4.8, .03), M['wood'])
    # hors-bord sur le tableau
    yt = L / 2
    box((0, yt + .12, .55), (.18, .12, .3), M['dark'])  # chaise
    lathe((0, yt + .32, .55), [(.0, 0), (.2, .05), (.22, .3), (.16, .45), (.0, .5)], M['white'], 10)  # capot
    box((0, yt + .32, .25), (.12, .18, .55), M['dark'])  # embase
    box((0, yt + .32, -.12), (.18, .3, .14), M['dark'])
    for a in range(3): box((0, yt + .32, -.12), (.03, .38, .16), M['metal'], rz=a * math.pi / 3)  # hélice stylisée
    bar((0, yt + .25, .8), (0, yt - .45, .75), M['dark'], .04, 4)  # barre franche
    # petit mât et voile ferlée, réservoir, filet / casiers
    bar((0, -1.6, .3), (0, -1.6, 4.0), M['wood'], .09, 6)
    bar((0, -1.6, 1.3), (0, 1.8, 1.0), M['wood'], .06, 6)  # bôme
    bar((0, -1.5, 1.3), (0, 1.6, 1.1), M['sail'], .18, 6)  # voile roulée
    box((.35, 2.6, .25), (.35, .5, .25), M['red'])  # réservoir
    box((-.3, .3, .2), (.6, .9, .25), M['rope'])  # filet
    lathe((.3, -.6, .05), [(.0, 0), (.25, 0), (.25, .12), (.1, .14)], M['rope'], 8)  # glène de cordage
    # nom peint (bandeau blanc à l'avant)
    for s in (1, -1): box((s * rows[3][1][0] * .99, rows[3][1][1], .38), (.02, .8, .14), M['white'])


# =====================================================================================
def hip(cx, cy, z0, w, d, h, M, over=.5, th=.1):
    W, D = w / 2 + over, d / 2 + over; k = h / (min(w, d) / 2); ze = z0 - over * k
    r = (w - d) / 2
    base = [(cx - W, cy - D, ze), (cx + W, cy - D, ze), (cx + W, cy + D, ze), (cx - W, cy + D, ze)]
    top = [(cx - r, cy, z0 + h), (cx + r, cy, z0 + h)]
    poly(base + top, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], M['red'])
    poly([(x, y, z - th) for x, y, z in base + top], [(4, 5, 1, 0), (5, 4, 3, 2), (5, 2, 1), (4, 0, 3)], M['white'])
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
        p0, p1 = Vector(base[a]), Vector(base[b])
        poly([p0, p1, p1 + Vector((0, 0, -th)), p0 + Vector((0, 0, -th))], [(0, 1, 2, 3), (3, 2, 1, 0)], M['white'])
    bar(top[0], top[1], M['metal'], .16)
    for i, b0 in enumerate(base): bar(b0, top[0] if i in (0, 3) else top[1], M['metal'], .12)
    box((cx, cy - D - .05, ze - .05), (2 * W, .12, .1), M['metal'])  # gouttière


def capitainerie(M):
    """capitainerie coloniale 8 × 6 m : murs blancs, volets persiennés, véranda à colonnes, toit à 4 pans, mât de pavillon."""
    w, d, ph, h = 8.0, 4.4, .45, 3.4
    yb = 6.0 / 2 - d / 2  # corps à l'arrière, véranda devant (emprise totale 8 × 6)
    box((0, 0, ph / 2), (w, 6.0, ph), M['conc'])
    box((0, yb, ph + h / 2), (w - .1, d, h), M['white'])
    box((0, yb, ph + h - .1), (w + .05, d + .05, .2), M['white'])  # corniche
    # portes et fenêtres à persiennes
    yf = yb - d / 2
    for x, wd in ((-2.6, 1.0), (2.6, 1.0)):
        box((x, yf - .02, ph + 1.6), (wd, .05, 1.4), M['glass'])
        for s in (-1, 1):
            box((x + s * (wd / 2 + .27), yf - .05, ph + 1.6), (.5, .06, 1.5), M['shut'])
            for z in range(6): box((x + s * (wd / 2 + .27), yf - .09, ph + 1.0 + z * .23), (.46, .03, .05), M['shut'])
        box((x, yf - .06, ph + 2.45), (wd + 1.2, .1, .14), M['white'])
        box((x, yf - .1, ph + .85), (wd + .2, .2, .08), M['white'])
    box((0, yf - .02, ph + 1.2), (1.4, .06, 2.4), M['shut'])  # double porte
    box((0, yf - .06, ph + 1.2), (.04, .04, 2.4), M['white'])
    box((0, yf - .05, ph + 2.55), (1.8, .1, .3), M['white'])
    box((0, yf - .07, ph + 2.95), (2.2, .05, .35), M['flagB'])  # panneau « Capitainerie »
    for sx in (-1, 1):
        for y in (yb - .9, yb + .9):
            box((sx * (w / 2 - .02), y, ph + 1.6), (.05, .9, 1.3), M['glass'])
            for s in (-1, 1): box((sx * (w / 2 + .02), y + s * .7, ph + 1.6), (.05, .45, 1.4), M['shut'])
    for x in (-2.0, 2.0): box((x, yb + d / 2 + .02, ph + 1.6), (.9, .05, 1.3), M['glass'])
    # véranda : colonnes, garde-corps, plancher
    vy = -3.0 + .15
    box((0, -3.0 + (6 - d) / 2, ph + .02), (w - .1, 6 - d, .04), M['deck'])
    for x in (-3.8, -1.9, 1.9, 3.8):
        cyl((x, vy, ph), .11, h, M['white'], 10)
        box((x, vy, ph + .08), (.32, .32, .16), M['white'])
        box((x, vy, ph + h - .08), (.3, .3, .16), M['white'])
    box((0, vy, ph + h - .15), (w, .22, .3), M['white'])  # sablière
    for x0, x1 in ((-3.8, -1.9), (1.9, 3.8)):
        box(((x0 + x1) / 2, vy, ph + .9), (x1 - x0, .08, .07), M['white'])
        box(((x0 + x1) / 2, vy, ph + .12), (x1 - x0, .06, .05), M['white'])
        n = int((x1 - x0) / .16)
        for i in range(1, n): box((x0 + i * (x1 - x0) / n, vy, ph + .5), (.04, .04, .78), M['white'])
    for k in range(3): box((0, -3.0 - .15 - k * .28, ph - (k + 1) * .15 + .075), (1.8, .3, .15), M['conc'])
    hip(0, 0, ph + h, w + .1, 6.0, 1.7, M, over=.45)
    # mât de pavillon et drapeau, bouée de sauvetage
    fx, fy = w / 2 + 1.2, -2.5
    box((fx, fy, .15), (.6, .6, .3), M['conc'])
    cyl((fx, fy, .3), .06, 7.7, M['white'], 8, r2=.035)
    lathe((fx, fy, 8.0), [(.0, 0), (.09, .04), (.08, .14), (.0, .18)], M['metal'], 8)
    for i, c in enumerate(('flagB', 'flagW', 'flagR')):
        poly([(fx, fy - .04 - i * .45, 7.9), (fx, fy - .04 - (i + 1) * .45, 7.9), (fx, fy - .04 - (i + 1) * .45, 7.0), (fx, fy - .04 - i * .45, 7.0)], [(0, 1, 2, 3)], M[c], both=True)
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=False, segments=12, radius=.27)
    geom = bmesh.ops.extrude_edge_only(bm, edges=bm.edges)['geom']
    bmesh.ops.scale(bm, vec=(.55, .55, 1), verts=[g for g in geom if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(-1.0, yf - .08, ph + 1.7))
    o = obj_from_bm('p', bm, M['red'], smooth=False); P.append(o)


# =====================================================================================
def bollard_parts(M, c=(0, 0, 0), s=1.0):
    x, y, z = c
    box((x, y, z + .03 * s), (.5 * s, .5 * s, .06 * s), M['dark'])
    lathe((x, y, z + .06 * s), [(r * s, zz * s) for r, zz in ((.17, 0), (.15, .08), (.12, .3), (.13, .42), (.21, .48), (.21, .55), (.15, .58), (.0, .6))], M['dark'], 12)


def ponton(M):
    """ponton de pêche en bois 24 × 5 m sur pieux. Dessus du platelage à z = 0.5, pieux jusqu'à z = -2.5."""
    Lx, Wy, top = 24.0, 5.0, .5
    # platelage : planches transversales avec jours
    n = int(Lx / .22)
    for i in range(n):
        x = -Lx / 2 + (i + .5) * Lx / n
        box((x, 0, top - .03), (Lx / n - .025, Wy, .06), M['deck'])
    # longerons et chapeaux de pieux
    for y in (-2.2, -.75, .75, 2.2): box((0, y, top - .16), (Lx, .14, .2), M['wood'])
    for i in range(9):
        x = -Lx / 2 + .3 + i * (Lx - .6) / 8
        box((x, 0, top - .33), (.25, Wy + .1, .16), M['wood'])
        for y in (-2.45, 2.45):
            cyl((x, y, -2.5), .14, 3.4 + (.3 if i % 2 == 0 else 0), M['wood'], 8)  # pieux, certains dépassant en garde-corps
            cyl((x, y, -.4), .145, .5, M['dark'], 8)  # bande d'algues/goudron à la ligne d'eau
        bar((x, -2.45, -1.9), (x, 2.45, -.4), M['wood'], .08)  # contreventement
    for sx in (-1, 1): box((sx * (Lx / 2 + .05), 0, top - .15), (.12, Wy + .2, .3), M['wood'])  # about
    for sy in (-1, 1): box((0, sy * (Wy / 2 + .05), top - .12), (Lx, .1, .24), M['wood'])  # lisse de rive
    # bollards, taquets, cordages
    for x in (-9, -3, 3, 9):
        for sy in (-1, 1): bollard_parts(M, (x, sy * 2.15, top), .8)
    for x in (-6, 6):
        for sy in (-1, 1):
            box((x, sy * 2.3, top + .06), (.4, .08, .06), M['metal']); box((x, sy * 2.3, top + .02), (.12, .08, .06), M['metal'])
    lathe((-9.5, 1.5, top), [(.0, 0), (.32, 0), (.32, .1), (.12, .12)], M['rope'], 10)
    bar((-9.0, 2.15, top + .35), (-9.0, 2.9, -.05), M['rope'], .04, 4)
    # lampadaires (style port, fonte noire, lanterne)
    for x in (-7.5, 7.5):
        y = -2.1
        box((x, y, top + .05), (.3, .3, .1), M['dark'])
        cyl((x, y, top + .1), .07, 3.6, M['dark'], 8, r2=.05)
        bar((x, y, top + 3.6), (x, y + .5, top + 3.75), M['dark'], .05)
        lathe((x, y + .5, top + 3.3), [(.0, 0), (.1, .02), (.16, .35), (.18, .4), (.0, .55)], M['lamp'], 8)
        lathe((x, y + .5, top + 3.68), [(.2, 0), (.0, .15)], M['dark'], 8)
    # échelle de bain/accès en bout
    for y in (-.3, .3): bar((Lx / 2 + .15, y, top + .5), (Lx / 2 + .15, y, -1.5), M['metal'], .05, 6)
    for k in range(6): bar((Lx / 2 + .15, -.3, top - .1 - k * .35), (Lx / 2 + .15, .3, top - .1 - k * .35), M['metal'], .04, 4)
    # bouée et banc
    box((2.0, 1.6, top + .45), (1.8, .4, .06), M['wood'])
    for dx in (-.75, .75): box((2.0 + dx, 1.6, top + .21), (.08, .38, .42), M['wood'])


def bollard(M):
    bollard_parts(M)


# =====================================================================================
def build():
    reset(); M = materials(); objs = []; global P
    for i, (name, fn) in enumerate([('entrepot', entrepot), ('grue', grue), ('conteneur', conteneur), ('saintoise', saintoise),
                                    ('capitainerie', capitainerie), ('ponton', ponton), ('bollard', bollard)]):
        P = []; fn(M); o = join(P, name)
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.name = name; o.location.x = i * 30
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(name, tris, 'tris', tuple(round(v, 2) for v in o.dimensions))
        objs.append(o)
    export(os.path.join(OUT, 'port.glb'), objs)


if __name__ == '__main__':
    build()
