# Discolife — petits objets de vie de quartier (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/life.py        → public/models/life.glb
#           python3 tools/blender/lite.py life   → public/models/life_lite.glb (version téléphones)
# Pensés pour les envies du jour, besoins/humeur, fil social et fêtes :
#   étals de marché par âge : etal_cases (1–2), etal_colonial (3–4), etal_moderne (5–6), etal_or (7–8) ;
#   bancs : banc_bois, banc_fer (fer forgé colonial), banc_moderne ;
#   information : crieur (estrade + cloche, âge des cases), gazette (présentoir colonial), borne_info (borne écran moderne) ;
#   détente : table_domino (table + 4 tabourets), hamac (entre deux poteaux), barbecue_fut (fût coupé, braises) ;
#   ponton_peche (court ponton avec seau et canne).
# Repère (identique à village.py / town.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF).
#   Origine de chaque objet = centre de son emprise au sol (z = 0) ; côté « client » / façade vers -Y de Blender (= +z dans le jeu).
#   Exception : ponton_peche — origine au niveau du sol de la berge, au centre du ponton ; le ponton part vers +Y (= -z du jeu,
#   vers la mer), son tablier est à z = .45 et ses pieux descendent jusqu'à z = -1.2 (dans l'eau).
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : wood, wood_light, wood_dark, thatch, palm, basket, rope,
#   paint, trim, awning, white, red, yellow, green, blue, iron, metal, dark, conc, stone, gold, truck, glass, paper, sign,
#   fruitR, fruitY, fruitG, drum, water ; lumineux : flame (braises), lamp (ampoules), light (écran de la borne).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, join, export, OUT

P = []  # pièces de l'objet en cours


def materials():
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M = dict(wood=c('wood', '#8a5f3a'), wood_light=c('wood_light', '#b5834f'), wood_dark=c('wood_dark', '#5a3b24'),
             thatch=c('thatch', '#c2a25e', .95), palm=c('palm', '#7f9a3e', .9), basket=c('basket', '#c09257', .95),
             rope=c('rope', '#cfb27a', .95), paint=c('paint', '#2f8c8c', .7), trim=c('trim', '#f4f2ec', .8),
             awning=c('awning', '#d8483a', .9), white=c('white', '#fbf8f0', .6), red=c('red', '#d0302a', .6),
             yellow=c('yellow', '#f3c623', .6), green=c('green', '#2f9a52', .7), blue=c('blue', '#2f6fb3', .6),
             iron=c('iron', '#22282a', .55, .5), metal=c('metal', '#9aa1a8', .35, .8), dark=c('dark', '#2a2622', .9),
             conc=c('conc', '#d6d0c4', .95), stone=c('stone', '#b9ad98', .95), gold=c('gold', '#e2b13c', .28, 1.0),
             truck=c('truck', '#3fb6c9', .45, .2), glass=c('glass', '#5d8196', .1, .5), paper=c('paper', '#efe6cf', .9),
             sign=c('sign', '#f1ead8', .7), fruitR=c('fruitR', '#d23a26', .6), fruitY=c('fruitY', '#f2c230', .6),
             fruitG=c('fruitG', '#5d9a2c', .6), drum=c('drum', '#8a3b26', .7, .3), water=c('water', '#3cc3d8', .1, .1),
             flame=c('flame', '#ff8a1f', .6, 0.0, hexc('#ff7a12')), lamp=c('lamp', '#fff3c4', .3, 0.0, hexc('#ffe4a0')),
             light=c('light', '#bfefff', .2, 0.0, hexc('#9fe6ff')))
    return M


# ------------------------------------------------------------------ primitives
def add(bm, m, smooth=False):
    P.append(obj_from_bm('p', bm, m, smooth=smooth))


def box(c, s, m, rz=0.0, rx=0.0, ry=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    rot = Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X')
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=rot)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c); add(bm, m)


def cyl(c, r, h, m, seg=8, r2=None, axis='Z', smooth=True):
    """cylindre / tronc de cône ; axe Z : base en c ; axes X/Y : centré en c."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if axis == 'Y': bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    if axis == 'X': bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    off = h / 2 if axis == 'Z' else 0
    bmesh.ops.translate(bm, verts=bm.verts, vec=(c[0], c[1], c[2] + off)); add(bm, m, smooth)


def rod(a, b, r, m, seg=0):
    """barre de a à b : section carrée (seg=0, côté 2r) ou ronde."""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    bm = bmesh.new()
    if seg: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=L)
    else: bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(2 * r, 2 * r, L), verts=bm.verts)
    up = 'Y' if abs(d.normalized().y) < .99 else 'X'
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ d.normalized().to_track_quat('Z', up).to_matrix().to_4x4(), verts=bm.verts)
    add(bm, m, smooth=bool(seg))


def path(pts, r, m, seg=0):
    for a, b in zip(pts, pts[1:]): rod(a, b, r, m, seg)


def ball(c, r, m, seg=(6, 4), sc=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * sc[0], v.co.y * sc[1], v.co.z * sc[2])) + Vector(c)
    add(bm, m, True)


def lathe(c, prof, m, seg=8, smooth=True, rot=0.0):
    """révolution d'un profil [(r, z)...] autour de Z ; r=0 → pointe ; bouchons aux extrémités."""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        if r < 1e-6: rings.append([bm.verts.new((c[0], c[1], c[2] + z))])
        else: rings.append([bm.verts.new((c[0] + r * math.cos(rot + 2 * math.pi * i / seg), c[1] + r * math.sin(rot + 2 * math.pi * i / seg), c[2] + z)) for i in range(seg)])
    for A, B in zip(rings, rings[1:]):
        for i in range(seg):
            i2 = (i + 1) % seg
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: bm.faces.new((A[0], B[i], B[i2]))
            elif len(B) == 1: bm.faces.new((A[i], A[i2], B[0]))
            else: bm.faces.new((A[i], A[i2], B[i2], B[i]))
    for R_ in (rings[0], rings[-1]):
        if len(R_) > 2:
            try: bm.faces.new(R_)
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); add(bm, m, smooth)


def prism_yz(pts, x0, x1, m):
    """profil (y, z) extrudé selon X de x0 à x1."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x0, y, z)) for y, z in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(x1 - x0, 0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); add(bm, m)


def sheet(grid, m, t=.03):
    """surface épaissie : grid[i][j] = points (Vector) ; dalle fermée d'épaisseur t (vers -Z)."""
    bm = bmesh.new(); n, k = len(grid), len(grid[0])
    top = [[bm.verts.new(p) for p in row] for row in grid]
    bot = [[bm.verts.new(p - Vector((0, 0, t))) for p in row] for row in grid]
    for i in range(n - 1):
        for j in range(k - 1):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j], bot[i][j]))
    for i in range(n - 1):
        for j in (0, k - 1):
            bm.faces.new((top[i][j], bot[i][j], bot[i + 1][j], top[i + 1][j]))
    for j in range(k - 1):
        for i in (0, n - 1):
            bm.faces.new((top[i][j], top[i][j + 1], bot[i][j + 1], bot[i][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); add(bm, m, True)


def fruit_basket(x, y, z, M, cols=('fruitR', 'fruitY'), r=.22):
    lathe((x, y, z), [(r * .7, 0), (r, r * .55), (r * 1.08, r * .62), (r * .9, r * .62)], M['basket'], seg=8, smooth=False)
    ball((x, y, z + r * .62), r * .86, M[cols[0]], seg=(8, 4), sc=(1, 1, .45))   # tas de fruits
    ball((x + r * .3, y - r * .2, z + r * .9), r * .32, M[cols[1]])
    ball((x - r * .35, y + r * .1, z + r * .88), r * .3, M[cols[-1]])


def crate(x, y, z, M, fruit='fruitG', w=.5, d=.36, h=.24):
    for dz in (.05, h - .05): box((x, y, z + dz), (w, d, .08), M['wood_light'])
    for sx in (-1, 1): box((x + sx * (w / 2 - .03), y, z + h / 2), (.05, d, h), M['wood_light'])
    box((x, y, z + .02), (w - .02, d - .02, .04), M['wood_light'])
    ball((x, y, z + h - .02), w * .45, M[fruit], seg=(6, 4), sc=(1, d / w, .35))


def wheel(c, r, M, axis='X', spokes=6, w=.08):
    """roue de charrette : jante (anneau polygonal), moyeu, rayons."""
    x, y, z = c; n = 8
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        pts.append(Vector((x, y + r * math.cos(a), z + r * math.sin(a))) if axis == 'X' else Vector((x + r * math.cos(a), y, z + r * math.sin(a))))
    for i in range(n): rod(pts[i], pts[(i + 1) % n], w / 2, M['wood_dark'])
    cyl(c, r * .18, w * 2.2, M['iron'], seg=6, axis=axis)
    for i in range(spokes):
        a = 2 * math.pi * i / spokes
        e = Vector((x, y + r * .95 * math.cos(a), z + r * .95 * math.sin(a))) if axis == 'X' else Vector((x + r * .95 * math.cos(a), y, z + r * .95 * math.sin(a)))
        rod(c, e, .02, M['wood'])


def stripes_awning(x0, x1, y0, y1, z0, z1, M, n=6, cols=('awning', 'white'), valance=True, scallop=True):
    """auvent rayé incliné : bord haut (y1, z1) → bord bas (y0, z0) ; lambrequin festonné au bord bas."""
    w = (x1 - x0) / n; dy, dz = y1 - y0, z1 - z0; L = math.hypot(dy, dz); ang = math.atan2(dz, dy)
    for i in range(n):
        cx = x0 + w * (i + .5)
        box((cx, (y0 + y1) / 2, (z0 + z1) / 2), (w, L, .04), M[cols[i % 2]], rx=ang)
        if valance:
            box((cx, y0 - .01, z0 - .1), (w, .03, .2), M[cols[i % 2]])
            if scallop: box((cx, y0 - .01, z0 - .23), (w * .5, .03, .08), M[cols[i % 2]])


# =====================================================================================
# Étals de marché
# =====================================================================================
def etal_cases(M):
    """tréteaux + planches, toile de palme sur 4 perches, paniers de fruits, régime de bananes."""
    W, D, H = 2.4, 1.1, .8
    for sx in (-1, 1):                                        # tréteaux en A
        x = sx * .85
        for sy in (-1, 1):
            rod((x - .12, sy * .42, 0), (x, sy * .3, H - .04), .03, M['wood_dark'])
            rod((x + .12, sy * .42, 0), (x, sy * .3, H - .04), .03, M['wood_dark'])
        box((x, 0, H - .06), (.1, .8, .06), M['wood_dark'])
    for k in range(3): box((0, -.36 + k * .36, H), (W, .34, .05), M['wood_light'])   # plateau en planches
    for sx in (-1, 1):                                        # perches (avant plus hautes → toit qui penche vers l'arrière)
        rod((sx * 1.15, -.62, 0), (sx * 1.15, -.62, 2.15), .035, M['wood'])
        rod((sx * 1.15, .62, 0), (sx * 1.15, .62, 1.85), .035, M['wood'])
    ang = math.atan2(.3, 1.5)
    box((0, 0, 2.03), (2.8, 1.6, .07), M['palm'], rx=-ang)     # toile de palmes tressées
    for i in range(9):                                        # palmes qui pendent à l'avant
        x = -1.25 + i * .3125
        box((x, -.82, 2.04), (.18, .03, .38), M['palm'], rx=.25, ry=.12 * (1 if i % 2 else -1))
    box((0, -.78, 2.2), (2.8, .1, .08), M['thatch'])
    fruit_basket(-.75, -.1, H + .025, M, ('fruitR', 'fruitY', 'fruitG'))
    fruit_basket(0, .05, H + .025, M, ('fruitG', 'fruitY'), r=.25)
    fruit_basket(.72, -.12, H + .025, M, ('fruitY', 'fruitR'))
    lathe((.45, -.55, 0), [(.16, 0), (.22, .22), (.2, .26)], M['basket'], seg=8, smooth=False)   # panier au sol
    ball((.45, -.55, .2), .18, M['fruitG'], seg=(8, 4), sc=(1, 1, .5))
    for k in range(4):                                        # régime de bananes pendu à la perche avant
        ball((-1.05, -.62, 1.55 - k * .1), .1 - k * .012, M['fruitY'], seg=(6, 4), sc=(1, 1, 1.2))
    rod((-1.15, -.62, 1.7), (-1.05, -.62, 1.6), .012, M['rope'])
    box((0, -.57, H - .2), (1.4, .03, .3), M['sign'])           # ardoise des prix


def etal_colonial(M):
    """charrette-étal en bois peint sur deux roues, brancards, auvent rayé sur montants tournés."""
    W, D = 2.2, 1.2; z0 = .62
    box((0, 0, z0 + .03), (W, D, .06), M['wood'])              # plancher
    for sy in (-1, 1): box((0, sy * (D / 2 - .03), z0 + .25), (W, .06, .4), M['paint'])   # ridelles peintes
    for sx in (-1, 1): box((sx * (W / 2 - .03), 0, z0 + .25), (.06, D, .4), M['paint'])
    for sy in (-1, 1): box((0, sy * (D / 2 - .02), z0 + .47), (W + .04, .09, .05), M['trim'])
    for sx in (-1, 1): box((sx * (W / 2 - .02), 0, z0 + .47), (.09, D + .04, .05), M['trim'])
    box((0, -D / 2 - .02, z0 + .25), (1.1, .03, .26), M['sign'])   # panneau de l'enseigne
    for sy in (-1, 1): wheel((.25, sy * (D / 2 + .1), .45), .45, M, axis='Y', spokes=4)   # deux roues, une de chaque côté
    rod((.25, -D / 2 - .14, .45), (.25, D / 2 + .14, .45), .03, M['iron'], seg=6)   # essieu
    for sy in (-1, 1): rod((-W / 2 + .15, sy * .4, z0), (-W / 2 + .1, sy * .45, 0), .03, M['wood_dark'])   # béquilles
    for sy in (-1, 1): rod((W / 2 - .1, sy * .4, z0 + .02), (W / 2 + 1.0, sy * .32, .3), .035, M['wood_dark'])  # brancards
    rod((W / 2 + .95, -.34, .32), (W / 2 + .95, .34, .32), .03, M['wood_dark'])
    for sx in (-1, 1):                                       # montants tournés
        for sy in (-1, 1):
            h = 2.25 if sy < 0 else 2.0
            rod((sx * (W / 2 - .06), sy * (D / 2 - .06), z0 + .5), (sx * (W / 2 - .06), sy * (D / 2 - .06), z0 + h - .62), .03, M['trim'])
    stripes_awning(-W / 2 - .15, W / 2 + .15, -D / 2 - .35, D / 2 + .1, z0 + 2.25 - .62 + .02, z0 + 2.0 - .62 + .04, M, n=8, scallop=False)
    crate(-.62, -.15, z0 + .06, M, 'fruitR'); crate(0, .1, z0 + .06, M, 'fruitY'); crate(.62, -.15, z0 + .06, M, 'fruitG')
    rod((W / 2 - .06, -D / 2 - .1, 2.0), (W / 2 - .06, -D / 2 - .1, 1.85), .01, M['rope'])
    lathe((W / 2 - .06, -D / 2 - .1, 1.7), [(.05, 0), (.08, .06), (.05, .16), (.02, .18)], M['lamp'], seg=6)   # lanterne


def etal_moderne(M):
    """food truck compact : caisse, cabine, comptoir, volet-auvent relevé, néon, roues."""
    L, D, H, z0 = 3.6, 1.9, 1.9, .42
    box((-.25, 0, z0 + H / 2), (L - .5, D, H), M['truck'])           # caisse
    box((-.25, 0, z0 + H + .06), (L - .4, D + .06, .12), M['white'])  # toit
    box((-.25, 0, z0 + .06), (L - .5, D + .02, .12), M['dark'])      # bas de caisse
    box((L / 2 - .4, 0, z0 + .7), (.8, D - .1, 1.4), M['truck'])     # cabine
    box((L / 2 - .1, 0, z0 + 1.0), (.12, D - .3, .55), M['glass'], ry=-.25)   # pare-brise
    box((L / 2 - .4, -D / 2 - .005, z0 + 1.0), (.5, .02, .4), M['glass'])
    box((L / 2 + .02, 0, z0 + .3), (.08, D, .22), M['metal'])        # pare-chocs
    for sy in (-1, 1): box((L / 2 + .01, sy * .65, z0 + .55), (.04, .2, .1), M['lamp'])   # phares
    # passe-plat côté client (-Y)
    box((-.45, -D / 2 - .005, z0 + 1.25), (2.0, .02, .8), M['dark'])
    box((-.45, -D / 2 - .01, z0 + 1.66), (2.08, .03, .05), M['metal'])
    box((-.45, -D / 2 - .01, z0 + .84), (2.08, .03, .05), M['metal'])
    box((-.45, -D / 2 - .16, z0 + .86), (2.2, .32, .05), M['metal'])  # comptoir
    for sx in (-1, 1): rod((-.45 + sx * 1.0, -D / 2 - .02, z0 + .62), (-.45 + sx * 1.0, -D / 2 - .28, z0 + .84), .015, M['metal'])
    # volet relevé (auvent) + béquilles + bande néon
    box((-.45, -D / 2 - .45, z0 + 2.0), (2.2, .95, .04), M['awning'], rx=math.radians(-18))
    box((-.45, -D / 2 - .9, z0 + 1.82), (2.2, .04, .14), M['white'])
    for sx in (-1, 1): rod((-.45 + sx * 1.05, -D / 2 - .01, z0 + 1.66), (-.45 + sx * 1.05, -D / 2 - .85, z0 + 1.88), .015, M['metal'])
    box((-.45, -D / 2 - .03, z0 + 1.62), (1.8, .02, .04), M['lamp'])
    box((-.25, -D / 2 + .15, z0 + H + .4), (2.2, .08, .55), M['sign'])   # enseigne sur le toit
    for sx in (-1, 1): rod((-.25 + sx * .9, -D / 2 + .15, z0 + H + .12), (-.25 + sx * .9, -D / 2 + .15, z0 + H + .14), .03, M['metal'])
    # produits sur le comptoir et bonbonne de gaz
    for k, mm in enumerate(('red', 'yellow', 'fruitG', 'red')): cyl((-1.2 + k * .5, -D / 2 - .2, z0 + .885), .05, .16, M[mm], seg=6)
    box((-.2, -D / 2 - .2, z0 + .93), (.3, .2, .09), M['paper'])
    cyl((-L / 2 + .05, .45, 0), .16, .55, M['red'], seg=8)
    for sx, sy in ((-1.25, -1), (-1.25, 1), (.95, -1), (.95, 1)):    # roues
        cyl((sx, sy * (D / 2 - .05), .34), .34, .24, M['dark'], seg=10, axis='Y')
        cyl((sx, sy * (D / 2 + .075), .34), .17, .02, M['metal'], seg=8, axis='Y')
    for sx in (-1.25, .95): box((sx, 0, z0 + .02), (.85, D + .08, .06), M['truck'])   # ailes


def etal_or(M):
    """kiosque doré : socle octogonal, comptoir circulaire, 8 colonnettes dorées, coupole, lanternon."""
    R = 1.5; rot = math.pi / 8
    lathe((0, 0, 0), [(R + .25, 0), (R + .25, .18), (R + .05, .18), (R + .05, .3)], M['stone'], seg=8, smooth=False, rot=rot)
    lathe((0, 0, .3), [(R - .2, 0), (R - .2, .9), (R - .1, .9), (R - .1, 1.0), (R - .55, 1.0), (R - .55, 0)], M['white'], seg=8, smooth=False, rot=rot)
    lathe((0, 0, 1.0), [(R - .05, 0), (R - .05, .07), (R - .62, .07), (R - .62, 0)], M['wood_light'], seg=8, smooth=False, rot=rot)  # plateau
    lathe((0, 0, .32), [(R - .19, 0), (R - .19, .12)], M['gold'], seg=8, smooth=False, rot=rot)      # bandeau doré
    for i in range(8):
        a = 2 * math.pi * i / 8 + rot
        x, y = (R - .1) * math.cos(a), (R - .1) * math.sin(a)
        cyl((x, y, 1.07), .045, 1.55, M['gold'], seg=6)
        cyl((x, y, 2.55), .09, .1, M['gold'], seg=6)
    lathe((0, 0, 2.62), [(R + .25, 0), (R + .25, .18), (R + .05, .26), (1e-7, .26)], M['white'], seg=8, smooth=False, rot=rot)  # entablement
    for i in range(8):                                       # lambrequin festonné
        a = 2 * math.pi * (i + .5) / 8 + rot
        box(((R + .24) * math.cos(a), (R + .24) * math.sin(a), 2.55), (.9, .04, .14), M['gold'], rz=a + math.pi / 2)
    lathe((0, 0, 2.86), [(R + .02, 0), (R * .92, .45), (R * .72, .85), (R * .42, 1.12), (R * .12, 1.24), (1e-7, 1.26)], M['gold'], seg=8, rot=rot)
    cyl((0, 0, 4.1), .2, .32, M['lamp'], seg=6)                   # lanternon lumineux
    lathe((0, 0, 4.42), [(.26, 0), (1e-7, .3)], M['gold'], seg=6, smooth=False)
    ball((0, 0, 4.82), .09, M['gold'])
    rod((0, 0, 4.7), (0, 0, 5.05), .015, M['gold'])
    cyl((0, 0, 2.5), .14, .12, M['lamp'], seg=6)                  # lustre sous la coupole
    rod((0, 0, 2.62), (0, 0, 2.86), .015, M['gold'])
    for i in range(4):                                       # coupes de fruits sur le comptoir
        a = 2 * math.pi * i / 4 + math.pi / 4
        x, y = (R - .33) * math.cos(a), (R - .33) * math.sin(a)
        lathe((x, y, 1.07), [(.05, 0), (.16, .08), (.14, .09)], M['gold'], seg=6, smooth=False)
        ball((x, y, 1.13), .13, M[('fruitR', 'fruitY', 'fruitG', 'fruitR')[i]], seg=(6, 4), sc=(1, 1, .5))
    for sy in (-1,):                                         # marche d'accès côté client
        box((0, sy * (R + .45), .09), (1.0, .4, .18), M['stone'])


# =====================================================================================
# Bancs
# =====================================================================================
def banc_bois(M):
    L = 1.8
    for sx in (-1, 1):
        x = sx * .7
        for sy in (-.17, .17): box((x, sy, .21), (.07, .07, .42), M['wood_dark'])
        box((x, 0, .4), (.07, .46, .06), M['wood_dark'])
        box((x, .2, .62), (.07, .06, .5), M['wood_dark'], rx=-.18)
        box((x, 0, .12), (.06, .4, .05), M['wood_dark'])
    for k in range(3): box((0, -.15 + k * .15, .45), (L, .13, .04), M['wood'])
    for k in range(2): box((0, .25 + k * .03, .62 + k * .17), (L, .03, .12), M['wood'], rx=-.18)
    box((0, 0, .12), (1.4, .05, .05), M['wood_dark'])


def banc_fer(M):
    """banc public colonial : flasques en fer forgé à volutes, lattes de bois peint vert."""
    L = 1.9
    for sx in (-1, 1):
        x = sx * .78
        path([(x, -.26, 0), (x, -.2, .2), (x, -.22, .42)], .022, M['iron'])           # pied avant galbé
        path([(x, .26, 0), (x, .2, .3), (x, .2, .42), (x, .28, .7), (x, .32, .88)], .022, M['iron'])   # pied arrière + dossier
        rod((x, -.24, .42), (x, .22, .42), .022, M['iron'])
        path([(x, -.25, .43), (x, -.3, .55), (x, -.24, .64), (x, -.06, .64), (x, .14, .62)], .02, M['iron'])   # accoudoir à volute
        r = .06
        pts = [(x, -.25 + r * math.cos(t), .52 + r * math.sin(t)) for t in [i * math.pi / 3 for i in range(7)]]
        path(pts, .012, M['iron'])                                                    # boucle de volute
        rod((x, -.2, .1), (x, .2, .1), .015, M['iron'])
        cyl((x, -.26, 0), .045, .04, M['iron'], seg=6); cyl((x, .26, 0), .045, .04, M['iron'], seg=6)
    for k in range(4): box((0, -.2 + k * .125, .45), (L, .1, .035), M['green'])
    for k in range(3):
        t = .2 + k * .25
        box((0, .2 + .12 * t / .2 * .3 + .02, .48 + t * .55), (L, .03, .09), M['green'], rx=-.35)


def banc_moderne(M):
    """bloc béton avec assise en lattes de bois et petit dossier métal."""
    L = 2.0
    for sx in (-1, 1): box((sx * .75, 0, .2), (.3, .5, .4), M['conc'])
    box((0, 0, .38), (L - .1, .48, .04), M['dark'])
    for k in range(5): box((0, -.2 + k * .1, .43), (L, .085, .06), M['wood_light'])
    for sx in (-1, 1): box((sx * .7, .22, .68), (.05, .05, .45), M['metal'], rx=-.1)
    box((0, .245, .82), (1.6, .04, .18), M['wood_light'], rx=-.1)
    box((0, 0, .02), (L - .2, .55, .04), M['conc'])


# =====================================================================================
# Information
# =====================================================================================
def crieur(M):
    """estrade du crieur public : plancher, marches, potence avec cloche, rouleau d'avis cloué."""
    W, D, H = 1.8, 1.5, .55
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * (W / 2 - .08), sy * (D / 2 - .08), H / 2), (.12, .12, H), M['wood_dark'])
    for k in range(5): box((0, -D / 2 + .15 + k * .3, H), (W, .28, .06), M['wood_light'])
    for sx in (-1, 1): box((sx * (W / 2 - .03), 0, H - .12), (.05, D, .16), M['wood'])
    box((0, -D / 2 - .03, H - .12), (W, .05, .16), M['wood'])
    for k in range(2): box((0, -D / 2 - .22 - k * .25, (H / 3) * (2 - k) - .03), (.8, .25, .06), M['wood_light'])  # marches
    for k in range(2):
        for sx in (-1, 1): box((sx * .38, -D / 2 - .22 - k * .25, (H / 3) * (2 - k) / 2 - .03), (.06, .2, (H / 3) * (2 - k) - .06), M['wood_dark'])
    px, py = .55, .45
    rod((px, py, H), (px, py, 2.6), .06, M['wood'])                       # potence
    rod((px, py, 2.55), (px - .75, py, 2.55), .05, M['wood'])
    rod((px, py, 2.2), (px - .3, py, 2.55), .03, M['wood'])
    rod((px - .6, py, 2.55), (px - .6, py, 2.42), .012, M['rope'])
    lathe((px - .6, py, 2.08), [(.17, 0), (.15, .05), (.1, .2), (.08, .3), (.05, .34), (1e-7, .35)], M['gold'], seg=8)  # cloche
    ball((px - .6, py, 2.06), .035, M['iron'], seg=(4, 3))
    rod((px - .6, py, 2.06), (px - .65, py - .1, 1.2), .008, M['rope'])     # corde de la cloche
    box((px, py - .07, 1.4), (.32, .02, .42), M['paper'])                  # avis cloué sur la potence
    box((px, py - .085, 1.58), (.36, .02, .05), M['wood_dark'])
    cyl((-.5, -.1, H + .03), .2, .35, M['wood'], seg=8)                    # tonneau-pupitre
    box((-.5, -.1, H + .4), (.36, .26, .03), M['paper'], rx=.2)
    lathe((-.5, .2, H + .03), [(.07, 0), (.04, .5), (.11, .62), (.1, .64)], M['metal'], seg=6)   # porte-voix posé
    box((.0, .3, H + .06), (.04, .04, 1.4), M['wood'])                      # mât à fanion
    box((.0, .3, H + 1.3), (.04, .04, .04), M['wood'])
    box((.22, .3, H + 1.32), (.4, .02, .22), M['red'])


def gazette(M):
    """présentoir à journaux colonial : meuble peint, tablettes inclinées garnies, fronton-enseigne, petit toit."""
    W = 1.3
    box((0, 0, .06), (W + .1, .55, .12), M['wood_dark'])
    for sx in (-1, 1): box((sx * (W / 2 - .03), 0, .9), (.06, .5, 1.6), M['paint'])   # joues
    box((0, .23, .9), (W, .04, 1.6), M['paint'])                                         # fond
    box((0, -.05, .45), (W - .06, .5, .7), M['paint'])                                   # caisson bas
    box((0, -.31, .45), (W - .3, .02, .5), M['trim'])                                    # panneau mouluré
    box((0, -.32, .45), (W - .45, .02, .35), M['paint'])
    for k in range(3):                                         # tablettes inclinées
        z = .95 + k * .38; y = -.05 + k * .04
        box((0, y, z), (W - .06, .36, .03), M['wood'], rx=.5)
        box((0, y - .17, z - .05), (W - .06, .03, .08), M['wood'])
        for j in range(4):
            box((-.45 + j * .3, y + .01, z + .04), (.26, .3, .04), M['paper'], rx=.5)
            box((-.45 + j * .3, y - .02, z + .1), (.2, .02, .04), M[('dark', 'red', 'dark', 'blue')[(j + k) % 4]], rx=.5)
    box((0, -.02, 1.78), (W + .2, .6, .06), M['trim'])                                   # corniche
    box((0, -.29, 1.98), (W - .1, .04, .34), M['sign'])                                  # fronton-enseigne
    box((0, -.3, 2.17), (W, .06, .05), M['trim'])
    prism_yz([(-.4, 1.82), (.35, 1.82), (-.02, 2.18)], -W / 2 - .12, W / 2 + .12, M['awning'])   # petit toit
    for sx in (-1, 1): ball((sx * (W / 2 + .05), -.29, 2.2), .05, M['gold'], seg=(6, 4))   # pommeaux
    lathe((-W / 2 - .2, -.1, 1.4), [(.05, 0), (.08, .06), (.05, .16), (.02, .18)], M['lamp'], seg=6)   # lanterne latérale
    rod((-W / 2, -.1, 1.65), (-W / 2 - .2, -.1, 1.65), .015, M['iron'])
    rod((-W / 2 - .2, -.1, 1.65), (-W / 2 - .2, -.1, 1.58), .008, M['iron'])
    cyl((W / 2 + .25, -.05, 0), .16, .38, M['wood'], seg=8)                              # tabouret du vendeur


def borne_info(M):
    """borne d'information moderne : fût alu, écran tactile lumineux (light), bandeau, socle béton, petit toit."""
    box((0, 0, .05), (.8, .55, .1), M['conc'])
    box((0, .05, .9), (.62, .3, 1.6), M['metal'])
    box((0, .05, 1.75), (.66, .34, .1), M['dark'])
    box((0, -.11, 1.15), (.52, .02, .82), M['dark'])                    # cadre
    box((0, -.125, 1.15), (.46, .02, .74), M['light'])                  # écran lumineux
    box((0, -.13, .52), (.4, .1, .03), M['dark'], rx=.5)                 # pupitre / lecteur
    box((0, -.13, .45), (.12, .02, .08), M['light'])
    box((0, -.11, 1.67), (.6, .02, .1), M['blue'])                       # bandeau i
    box((0, -.125, 1.67), (.06, .01, .07), M['white'])
    box((0, .03, 2.0), (.9, .55, .05), M['white'], rx=-.08)              # auvent
    for sx in (-1, 1): rod((sx * .3, .2, 1.8), (sx * .3, .2, 1.98), .015, M['metal'])
    box((0, .03, 2.03), (.8, .45, .02), M['metal'], rx=-.08)            # panneau solaire
    box((.38, .2, .3), (.06, .06, .5), M['dark'])                         # prise de recharge
    box((.38, .165, .45), (.04, .01, .04), M['light'])


# =====================================================================================
# Détente
# =====================================================================================
def table_domino(M):
    """table carrée de quartier + 4 tabourets, partie de dominos en cours, verre et bouteille."""
    T = .9; H = .74
    box((0, 0, H), (T, T, .05), M['wood_light'])
    box((0, 0, H - .06), (T - .08, T - .08, .07), M['wood'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * (T / 2 - .07), sy * (T / 2 - .07), (H - .02) / 2), (.07, .07, H - .02), M['wood'])
    for sx, sy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
        x, y = sx * .72, sy * .72
        cyl((x, y, 0), .14, .4, M['wood_dark'], seg=6, r2=.12)
        cyl((x, y, .4), .18, .05, M['wood'], seg=8)
    dom = [(-.24, .0, 0), (-.12, .0, 0), (0, .0, 0), (.06, .09, math.pi / 2), (.06, .21, math.pi / 2), (.18, .0, 0), (.3, .0, 0),
           (-.33, -.09, math.pi / 2), (-.33, -.21, math.pi / 2)]
    for x, y, r in dom:                                       # chaîne de dominos sur la table
        box((x, y, H + .035), (.11, .055, .02), M['white'], rz=r)
        box((x, y, H + .046), (.012, .05, .003) if r == 0 else (.05, .012, .003), M['dark'])
    for sx, sy in ((0, -1), (0, 1), (-1, 0), (1, 0)):        # main de chaque joueur (dominos debout)
        for k in range(3):
            off = (k - 1) * .06
            x = sx * .36 + (off if sx == 0 else 0); y = sy * .36 + (off if sy == 0 else 0)
            box((x, y, H + .05), (.05 if sx == 0 else .02, .02 if sx == 0 else .05, .1), M['white'])
    cyl((.3, .3, H + .025), .04, .25, M['green'], seg=6, r2=.035)            # bouteille
    cyl((.3, .3, H + .275), .015, .06, M['green'], seg=6)
    cyl((.2, .33, H + .025), .03, .07, M['glass'], seg=6)                  # verre
    cyl((-.3, .3, H + .025), .07, .02, M['dark'], seg=8)                   # cendrier / jetons


def hamac(M):
    """hamac à rayures tendu entre deux poteaux de bois, cordes en éventail."""
    S = 3.4; ph = 2.0; hz = 1.45
    for sx in (-1, 1):
        x = sx * S / 2
        cyl((x, 0, 0), .09, ph, M['wood'], seg=6, r2=.075)
        ball((x, 0, ph), .08, M['wood'], seg=(6, 3))
        rod((x, 0, .02), (x - sx * .02, 0, .12), .14, M['wood_dark'])
        rod((x - sx * .0, 0, hz + .05), (x - sx * .0, 0, hz - .05), .1, M['rope'])   # nœud
    # toile : 10 tranches sur la longueur, 3 bandes de couleur sur la largeur
    x0, x1 = -1.05, 1.05; n = 10; sag = .55; w = .5
    bands = [('red', -w, -w / 3), ('yellow', -w / 3, w / 3), ('green', w / 3, w)]
    for mname, y0, y1 in bands:
        grid = []
        for i in range(n + 1):
            t = i / n; x = x0 + (x1 - x0) * t; z = hz - .1 - sag * (1 - (2 * t - 1) ** 2)
            wid = .55 + .45 * math.sin(math.pi * t)            # la toile s'élargit au milieu
            grid.append([Vector((x, y * wid, z + .1 * (abs(y * wid) / w) ** 2)) for y in (y0, (y0 + y1) / 2, y1)])
        sheet(grid, M[mname], t=.025)
    for sx in (-1, 1):                                         # cordes en éventail
        a = Vector((sx * (S / 2 - .1), 0, hz))
        for y in (-.27, 0, .27): rod(a, (sx * 1.06, y * .55, hz - .02 + .1 * (abs(y) / .5) ** 2), .008, M['rope'])
    box((-.1, .0, hz - .48), (.36, .25, .08), M['white'], rz=.3)          # coussin


def barbecue_fut(M):
    """fût métallique coupé dans la longueur, sur pieds en X, couvercle ouvert, grille et braises."""
    R, L, z = .3, .9, .78
    arc = [(R * math.cos(a), R * math.sin(a)) for a in [math.pi + i * math.pi / 6 for i in range(7)]]
    prism_yz([(y, z + zz) for y, zz in arc], -L / 2, L / 2, M['drum'])            # demi-fût (cuve)
    for sx in (-1, 1): rod((sx * (L / 2 - .1), -R, z - .02), (sx * (L / 2 - .1), R, z - .02), .012, M['dark'])  # cercles du fût
    box((0, 0, z + .01), (L - .06, 2 * R - .06, .03), M['flame'])                 # braises
    for k in range(8): rod((-L / 2 + .02, -R + .06 + k * .068, z + .06), (L / 2 - .02, -R + .06 + k * .068, z + .06), .006, M['metal'])  # grille
    for sx in (-1, 1): rod((sx * (L / 2 - .03), -R, z + .06), (sx * (L / 2 - .03), R, z + .06), .008, M['metal'])
    # couvercle : demi-fût tourné de ~100° autour de la charnière arrière (y = +R)
    lid = [(R * math.cos(a), R * math.sin(a)) for a in [i * math.pi / 6 for i in range(7)]]
    ang = math.radians(-105); cy, cz = R, z
    rot = [((y - cy) * math.cos(ang) - (zz) * math.sin(ang) + cy, (y - cy) * math.sin(ang) + zz * math.cos(ang) + cz) for y, zz in lid]
    prism_yz(rot, -L / 2, L / 2, M['drum'])
    rod((-.15, R + .32, z + .25), (.15, R + .32, z + .25), .015, M['wood'], seg=6)  # poignée
    for sx in (-1, 1):                                          # pieds en X
        x = sx * (L / 2 - .12)
        rod((x, -R - .05, 0), (x, R * .6, z - .2), .018, M['iron'])
        rod((x, R + .05, 0), (x, -R * .6, z - .2), .018, M['iron'])
    rod((-L / 2 + .12, 0, .3), (L / 2 - .12, 0, .3), .015, M['iron'])
    box((L / 2 + .2, 0, z - .1), (.3, .5, .03), M['wood'])                       # tablette latérale
    rod((L / 2 + .05, -.2, z - .1), (L / 2 + .05, -.2, .3), .012, M['iron'])
    for k in range(3): ball((-.2 + k * .2, -.05, z + .1), .06, M['fruitR'], seg=(6, 3), sc=(1.6, .8, .5))   # brochettes / poulet boucané
    cyl((.65, -.15, 0), .14, .26, M['basket'], seg=8)                             # sac de charbon
    box((.65, -.15, .27), (.2, .2, .02), M['dark'])


def ponton_peche(M):
    """court ponton sur pieux, avec seau, canne posée en appui et petite caisse."""
    W, L, Z = 1.4, 4.0, .45
    y0, y1 = -L / 2, L / 2
    for sy in [y0 + .1, 0, y1 - .1]:
        for sx in (-1, 1): cyl((sx * (W / 2 - .05), sy, -1.2), .08, Z + 1.2 + (.4 if sy == y1 - .1 else 0), M['wood_dark'], seg=6)
    for sx in (-1, 1): box((sx * (W / 2 - .05), 0, Z - .1), (.1, L, .14), M['wood_dark'])   # longerons
    n = 12
    for k in range(n):                                        # lattes
        y = y0 + (k + .5) * L / n
        box((0, y, Z), (W, L / n - .04, .05), M['wood_light' if k % 3 else 'wood'])
    rod((-W / 2 + .05, y1 - .1, Z + .38), (W / 2 - .05, y1 - .1, Z + .38), .03, M['wood_dark'])   # garde-corps au bout
    box((0, y0 - .25, .1), (1.0, .5, .2), M['wood_light'])                          # marche d'accès
    # seau métallique avec poissons
    lathe((.35, .9, Z + .025), [(.11, 0), (.15, .28), (.13, .28), (.09, .03)], M['metal'], seg=8, smooth=False)
    ball((.35, .9, Z + .26), .1, M['water'], seg=(6, 3), sc=(1.2, 1.2, .25))
    rod((.22, .9, Z + .3), (.48, .9, Z + .3), .006, M['metal'])
    ball((.36, .86, Z + .3), .06, M['blue'], seg=(6, 3), sc=(1.8, .6, .6))           # queue de poisson
    # canne à pêche calée, ligne jusqu'à l'eau, bouchon
    tip = Vector((-.35, y1 + 1.6, Z + 1.7))
    rod((-.35, .9, Z + .05), tip, .015, M['wood'], seg=6)
    cyl((-.35, 1.0, Z + .03), .04, .06, M['dark'], seg=6, axis='Y')
    rod(tip, (-.35, y1 + 1.6, -.15), .003, M['white'])
    ball((-.35, y1 + 1.6, -.15), .04, M['red'], seg=(6, 3))
    crate(-.3, 1.65, Z + .025, M, 'fruitY', w=.45, d=.35, h=.3)                     # caisse / siège
    box((.3, -.6, Z + .04), (.5, .3, .04), M['red'])                              # coussin du pêcheur


# =====================================================================================
ITEMS = [('etal_cases', etal_cases), ('etal_colonial', etal_colonial), ('etal_moderne', etal_moderne), ('etal_or', etal_or),
         ('banc_bois', banc_bois), ('banc_fer', banc_fer), ('banc_moderne', banc_moderne),
         ('crieur', crieur), ('gazette', gazette), ('borne_info', borne_info),
         ('table_domino', table_domino), ('hamac', hamac), ('barbecue_fut', barbecue_fut), ('ponton_peche', ponton_peche)]


def build():
    reset(); M = materials(); objs = []; total = 0; global P
    for i, (name, fn) in enumerate(ITEMS):
        P = []; fn(M); o = join(P, name)
        o.data.name = name; o.location = ((i % 7) * 6.0, (i // 7) * 8.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        print('%-14s %5d tris  dims %s' % (name, tris, tuple(round(v, 2) for v in o.dimensions)))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'life.glb'), objs)


if __name__ == '__main__':
    build()
