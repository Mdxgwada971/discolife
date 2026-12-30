# Discolife — bâtiments de ville « âge colonial » (style Pointe-à-Pitre), Blender bpy 5.3.
# Lancer :  python3 tools/blender/town.py   → public/models/town.glb
# Objets : banque, commissariat, hopital, epicerie, tikafe, mode, agence, garage, concession.
# Repère : 1 unité = 1 m, Z en haut ; façade (porte) vers -Y de Blender (= +z dans le jeu).
#   Origine = centre de l'emprise du corps principal, au sol. Le corps tient exactement dans l'emprise L×P demandée
#   (corniche et égout du toit au ras de l'emprise) ; murs jusqu'à la hauteur h, le toit est posé au-dessus.
#   Seuls galeries, balcons, auvents, perrons et étals dépassent, vers l'avant (-Y), de 2,5 m au plus.
# Matériaux nommés (le jeu peut les teinter) : wall (murs), roof, shut (persiennes), trim (modénature blanche), wood, deck,
#   stone, glass, metal, iron (ferronnerie), sign (enseigne vierge), blue, red, white, awning, dark, fruitR/fruitY/fruitG, lamp.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, join, export, OUT


def materials():
    return dict(
        wall=mat('wall', hexc('#f3d9a4'), .9), roof=mat('roof', hexc('#a8463c'), .55, .35), shut=mat('shut', hexc('#2f7d8c'), .8),
        trim=mat('trim', hexc('#f4f2ec'), .8), wood=mat('wood', hexc('#8a5a32'), .85), deck=mat('deck', hexc('#a8794a'), .85),
        stone=mat('stone', hexc('#9a9187'), .95), glass=mat('glass', hexc('#5d8196'), .1, .5), metal=mat('metal', hexc('#6b7178'), .45, .65),
        iron=mat('iron', hexc('#1e2124'), .55, .5), sign=mat('sign', hexc('#f1ead8'), .7), blue=mat('blue', hexc('#1f4f9a'), .7),
        red=mat('red', hexc('#c8322b'), .6), white=mat('white', hexc('#ffffff'), .7), awning=mat('awning', hexc('#d8483a'), .9),
        dark=mat('dark', hexc('#2a2827'), .9), fruitR=mat('fruitR', hexc('#d23a26'), .6), fruitY=mat('fruitY', hexc('#f2c230'), .6),
        fruitG=mat('fruitG', hexc('#5d9a2c'), .6), lamp=mat('lamp', hexc('#fff3c4'), .3, 0, emit=hexc('#ffd98a')))


P = []       # pièces de l'objet en cours
SIGNS = {}   # centre des enseignes (repère de l'objet)
CUR = ['']


# ------------------------------------------------------------------ primitives
def box(c, s, m, rz=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if rz: bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    P.append(obj_from_bm('p', bm, m, smooth=False))


def cyl(c, r, h, m, seg=8, r2=None, axis='Z'):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if axis == 'Y': bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    if axis == 'X': bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    off = (0, 0, h / 2) if axis == 'Z' else (0, 0, 0)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(c[0] + off[0], c[1] + off[1], c[2] + off[2]))
    P.append(obj_from_bm('p', bm, m, smooth=True))


def bar(a, b, m, s=.08, seg=0):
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
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((c[0] + r * math.cos(2 * math.pi * i / seg), c[1] + r * math.sin(2 * math.pi * i / seg), c[2] + z)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bm.normal_update(); P.append(obj_from_bm('p', bm, m, smooth=True))


def prism_xz(pts, y0, y1, m):
    """profil (x, z) extrudé selon Y de y0 à y1 (arcades, frontons, acrotères)."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y0, z)) for x, z in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, y1 - y0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P.append(obj_from_bm('p', bm, m, smooth=False))


def prism_yz(pts, x0, x1, m):
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x0, y, z)) for y, z in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(x1 - x0, 0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P.append(obj_from_bm('p', bm, m, smooth=False))


def quad(c, su, sz, m, face, tilt=0.0):
    x, y, z = c; hu, hz = su / 2, sz / 2; tz = math.sin(tilt) * hz; ty = math.cos(tilt) * hz
    if face == '-y': v = [(x - hu, y + tz, z - ty), (x + hu, y + tz, z - ty), (x + hu, y - tz, z + ty), (x - hu, y - tz, z + ty)]
    elif face == '+y': v = [(x + hu, y - tz, z - ty), (x - hu, y - tz, z - ty), (x - hu, y + tz, z + ty), (x + hu, y + tz, z + ty)]
    elif face == '-x': v = [(x + tz, y + hu, z - ty), (x + tz, y - hu, z - ty), (x - tz, y - hu, z + ty), (x - tz, y + hu, z + ty)]
    else: v = [(x - tz, y - hu, z - ty), (x - tz, y + hu, z - ty), (x + tz, y + hu, z + ty), (x + tz, y - hu, z + ty)]
    poly(v, [(0, 1, 2, 3)], m)


def sphere(c, r, m, seg=(6, 4)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    P.append(obj_from_bm('p', bm, m, smooth=True))


# ------------------------------------------------------------------ éléments d'architecture
def _wallbox(face):
    ax = face in ('-y', '+y'); s = -1 if face in ('-y', '-x') else 1
    def B(x, y, u, v, dz, su, sv, sz, m, z):
        if ax: box((x + u, y + s * v, z + dz), (su, sv, sz), m)
        else: box((x + s * v, y + u, z + dz), (sv, su, sz), m)
    return ax, s, B


def louvres(x, y, z, u, w, h, face, s, ax, M, v=.13, pitch=.17):
    for k in range(int((h - .1) / pitch)):
        zz = z + .1 + k * pitch
        if ax: quad((x + u, y + s * v, zz), w - .1, .1, M['shut'], face, tilt=-.6)
        else: quad((x + s * v, y + u, zz), w - .1, .1, M['shut'], face, tilt=-.6)


def window(x, y, z, w, h, M, face='-y', louvre=True, open_=False, arch=False, sill=True):
    """fenêtre coloniale : chambranle blanc, vitre, appui, volets persiennés (fermés ou ouverts contre le mur)."""
    ax, s, B = _wallbox(face)
    B(x, y, 0, .02, h / 2, w, .04, h, M['glass'], z)
    B(x, y, 0, .06, h + .08, w + .34, .12, .16, M['trim'], z)          # linteau / corniche de fenêtre
    if arch: B(x, y, 0, .07, h + .26, w * .6, .1, .2, M['trim'], z)    # clé
    if sill: B(x, y, 0, .09, -.05, w + .3, .2, .1, M['trim'], z)
    for q in (-1, 1): B(x, y, q * (w / 2 + .06), .05, h / 2, .12, .1, h + .1, M['trim'], z)
    sw = w / 2
    for q in (-1, 1):
        u = q * (w / 2 + .12 + sw / 2) if open_ else q * sw / 2
        B(x, y, u, .1, h / 2, sw - .02, .05, h, M['shut'], z)
        if louvre: louvres(x, y, z, u, sw, h, face, s, ax, M)


def door(x, y, z, w, h, M, face='-y', glass=False, fan=True, open_=False):
    """porte : vantaux persiennés (ou vitrés), imposte, chambranle."""
    ax, s, B = _wallbox(face)
    if open_:
        B(x, y, 0, .02, h / 2, w, .04, h, M['dark'], z)
        for q in (-1, 1):
            u = q * (w / 2 + .12 + w / 4)
            B(x, y, u, .1, h / 2, w / 2 - .02, .05, h, M['shut'], z); louvres(x, y, z, u, w / 2, h, face, s, ax, M)
    else:
        B(x, y, 0, .03, h / 2, w, .06, h, M['glass'] if glass else M['shut'], z)
        if not glass:
            for q in (-1, 1): louvres(x, y, z, q * w / 4, w / 2, h, face, s, ax, M, v=.08)
        B(x, y, 0, .07, h / 2, .05, .06, h, M['trim'], z)
    if fan:
        B(x, y, 0, .04, h + .3, w, .05, .5, M['glass'], z)
        B(x, y, 0, .07, h + .04, w + .1, .08, .08, M['trim'], z)
        h += .55
    B(x, y, 0, .07, h + .08, w + .36, .14, .16, M['trim'], z)
    for q in (-1, 1): B(x, y, q * (w / 2 + .07), .07, h / 2, .14, .12, h + .1, M['trim'], z)


def iron_rail(x0, x1, y, z, M, h=1.0, pitch=.13, face='y'):
    """garde-corps en fer forgé : lisses, barreaux fins (lames à 2 faces), volutes stylisées (losanges)."""
    L = x1 - x0
    if face == 'y':
        box(((x0 + x1) / 2, y, z + h), (L, .07, .05), M['iron']); box(((x0 + x1) / 2, y, z + .1), (L, .05, .04), M['iron'])
        box(((x0 + x1) / 2, y, z + h - .2), (L, .03, .03), M['iron'])
    else:
        box((y, (x0 + x1) / 2, z + h), (.07, L, .05), M['iron']); box((y, (x0 + x1) / 2, z + .1), (.05, L, .04), M['iron'])
        box((y, (x0 + x1) / 2, z + h - .2), (.03, L, .03), M['iron'])
    n = max(2, int(L / pitch)); st = L / n
    for i in range(n + 1):
        t = x0 + i * st; tw = .05 if i % 6 == 0 else .018
        if face == 'y': poly([(t - tw, y, z + .1), (t + tw, y, z + .1), (t + tw, y, z + h), (t - tw, y, z + h)], [(0, 1, 2, 3)], M['iron'], both=True)
        else: poly([(y, t - tw, z + .1), (y, t + tw, z + .1), (y, t + tw, z + h), (y, t - tw, z + h)], [(0, 1, 2, 3)], M['iron'], both=True)
        if i % 3 == 1 and i < n:  # motif en losange dans la frise haute
            tc = t + st / 2; zc = z + h - .1; a = st * .5
            if face == 'y': poly([(tc - a, y, zc), (tc, y, zc - .09), (tc + a, y, zc), (tc, y, zc + .09)], [(0, 1, 2, 3)], M['iron'], both=True)
            else: poly([(y, tc - a, zc), (y, tc, zc - .09), (y, tc + a, zc), (y, tc, zc + .09)], [(0, 1, 2, 3)], M['iron'], both=True)


def bracket(x, y, z, M, depth=.9, face='-y'):
    """console en fer sous balcon : bras horizontal + jambe de force + volute."""
    s = -1
    bar((x, y, z - .05), (x, y + s * depth, z - .05), M['iron'], .06)
    bar((x, y, z - .75), (x, y + s * depth * .9, z - .08), M['iron'], .05)
    lathe((x, y + s * depth * .45, z - .3), [(0, -.08), (.08, 0), (0, .08)], M['iron'], 6)


def balcony(x0, x1, y, z, depth, M, brackets=3, slab_m='trim', rail=True):
    box(((x0 + x1) / 2, y - depth / 2, z - .08), (x1 - x0, depth, .16), M[slab_m])
    box(((x0 + x1) / 2, y - depth / 2, z - .19), (x1 - x0 - .1, depth - .1, .06), M['trim'])
    if rail:
        iron_rail(x0 + .05, x1 - .05, y - depth + .05, z, M)
        iron_rail(y - depth + .05, y, x0 + .05, z, M, face='x'); iron_rail(y - depth + .05, y, x1 - .05, z, M, face='x')
    for i in range(brackets):
        bx = x0 + .25 + i * (x1 - x0 - .5) / max(1, brackets - 1)
        bracket(bx, y, z - .16, M, depth=depth - .1)


def column(x, y, z0, z1, M, r=.22, seg=10, m='trim'):
    """colonne toscane : plinthe, base, fût galbé, chapiteau, abaque."""
    h = z1 - z0
    box((x, y, z0 + .08), (r * 2.6, r * 2.6, .16), M[m])
    lathe((x, y, z0 + .16), [(r * 1.2, 0), (r * 1.2, .08), (r, .14), (r, h * .35), (r * .85, h - .5), (r * .85, h - .42), (r * 1.05, h - .36),
                             (r * 1.2, h - .3), (r * .01, h - .3)], M[m], seg)
    box((x, y, z1 - .2), (r * 2.7, r * 2.7, .16), M[m])


def pilaster(x, y, z0, z1, M, w=.45, d=.12, face='-y'):
    s = -1 if face == '-y' else 1
    box((x, y + s * d / 2, (z0 + z1) / 2), (w, d, z1 - z0), M['trim'])
    box((x, y + s * (d + .03), z1 - .1), (w + .14, d + .06, .2), M['trim'])
    box((x, y + s * (d + .03), z0 + .15), (w + .14, d + .06, .3), M['trim'])


def arcade(xl, xr, nb, pier, zs, ztop, yf, th, M, m='wall'):
    """arcade en plein cintre : piliers + écoinçons (profil extrudé) + archivoltes + imposte."""
    ow = (xr - xl - (nb + 1) * pier) / nb; r = ow / 2; seg = 8
    for i in range(nb + 1):
        px = xl + pier / 2 + i * (pier + ow)
        box((px, yf + th / 2, zs / 2), (pier, th, zs), M[m])
        box((px, yf - .03, zs - .08), (pier + .1, th * .3, .16), M['trim'])            # imposte
        box((px, yf - .02, .25), (pier + .08, .1, .5), M['stone'])                     # socle
    for i in range(nb):
        x0 = xl + pier + i * (pier + ow); xc = x0 + r
        arc = [(xc - r * math.cos(math.pi * k / seg), zs + r * math.sin(math.pi * k / seg)) for k in range(seg + 1)]
        pts = [(x0 - pier / 2, zs), ] + arc + [(x0 + ow + pier / 2, zs), (x0 + ow + pier / 2, ztop), (x0 - pier / 2, ztop)]
        prism_xz(pts, yf, yf + th, M[m])
        # archivolte (bandeau blanc qui suit l'arc)
        ro, ri = r + .16, r
        for k in range(seg):
            a0, a1 = math.pi * k / seg, math.pi * (k + 1) / seg
            q = [(xc - ri * math.cos(a0), zs + ri * math.sin(a0)), (xc - ro * math.cos(a0), zs + ro * math.sin(a0)),
                 (xc - ro * math.cos(a1), zs + ro * math.sin(a1)), (xc - ri * math.cos(a1), zs + ri * math.sin(a1))]
            poly([(x, yf - .04, z) for x, z in q], [(0, 3, 2, 1)], M['trim'])
        box((xc, yf - .06, zs + r + .1), (.24, .08, .3), M['trim'])                     # clé de voûte


def hip(cx, cy, z0, w, d, h, M, ribs=.55, ridge=True):
    """toit à 4 pans en tôle (égout au ras de l'emprise w×d à z0) + sous-face, rives, faîtage, arêtiers, nervures."""
    W, D = w / 2, d / 2; th = .1
    if w >= d: top = [(cx - (w - d) / 2, cy, z0 + h), (cx + (w - d) / 2, cy, z0 + h)]
    else: top = [(cx, cy - (d - w) / 2, z0 + h), (cx, cy + (d - w) / 2, z0 + h)]
    base = [(cx - W, cy - D, z0), (cx + W, cy - D, z0), (cx + W, cy + D, z0), (cx - W, cy + D, z0)]
    if w >= d: faces = [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)]
    else: faces = [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)]
    poly(base + top, faces, M['roof'])
    poly([(x, y, z - th) for x, y, z in base + top], [tuple(reversed(f)) for f in faces], M['trim'])
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
        p0, p1 = Vector(base[a]), Vector(base[b])
        poly([p0, p1, p1 + Vector((0, 0, -th)), p0 + Vector((0, 0, -th))], [(0, 1, 2, 3)], M['trim'], both=True)
    if ridge:
        if (top[1][0] - top[0][0]) + (top[1][1] - top[0][1]) > .1: bar(top[0], top[1], M['metal'], .14)
        for i, b0 in enumerate(base):
            t0 = top[0] if (i in (0, 3) if w >= d else i in (0, 1)) else top[1]
            a = Vector(b0); a = a + (Vector((cx, cy, z0)) - a).normalized() * .1  # arêtier qui reste dans l'emprise
            bar(a, t0, M['metal'], .11)
    if ribs and w >= d:  # nervures de tôle sur les pans avant/arrière
        n = int(w / ribs)
        for sgn in (-1, 1):
            for i in range(1, n):
                x = cx - W + i * w / n; xr = abs(x - cx); lim = max(0.0, xr - (w - d) / 2)
                t = 1 - lim / D
                if t < .08: continue
                a = (x, cy + sgn * D, z0 + .02); b = (x, cy + sgn * D * (1 - t), z0 + h * t + .02)
                bar(a, b, M['roof'], .045)


def gable_x(cx, cy, z0, w, d, h, M, over=.0, ribs=.5):
    """toit à 2 pans, faîtage selon X (pignons sur les côtés)."""
    W, D = w / 2 + over, d / 2 + over; th = .1
    for sgn in (-1, 1):
        v = [(cx - W, cy + sgn * D, z0), (cx + W, cy + sgn * D, z0), (cx + W, cy, z0 + h), (cx - W, cy, z0 + h)]
        if sgn > 0: v = [v[1], v[0], v[3], v[2]]
        poly(v, [(0, 1, 2, 3)], M['roof'])
        poly([(x, y, z - th) for x, y, z in v], [(3, 2, 1, 0)], M['trim'])
        n = int(2 * W / ribs)
        for i in range(1, n):
            x = cx - W + i * 2 * W / n
            bar((x, cy + sgn * D, z0 + .02), (x, cy, z0 + h + .02), M['roof'], .045)
        bar((cx - W, cy + sgn * D, z0 - .05), (cx + W, cy + sgn * D, z0 - .05), M['metal'], .12, 6)  # gouttière
    bar((cx - W, cy, z0 + h + .05), (cx + W, cy, z0 + h + .05), M['metal'], .18)


def gable_y(cx, cy, z0, w, d, h, M, ribs=.5):
    """toit à 2 pans, faîtage selon Y (pignon en façade)."""
    W, D = w / 2, d / 2; th = .1
    for sgn in (-1, 1):
        v = [(cx + sgn * W, cy - D, z0), (cx + sgn * W, cy + D, z0), (cx, cy + D, z0 + h), (cx, cy - D, z0 + h)]
        if sgn > 0: v = [v[1], v[0], v[3], v[2]]
        poly(v, [(0, 1, 2, 3)], M['roof'])
        poly([(x, y, z - th) for x, y, z in v], [(3, 2, 1, 0)], M['trim'])
        n = int(d / ribs)
        for i in range(1, n):
            y = cy - D + i * d / n
            bar((cx + sgn * (W - .03), y, z0 + .03), (cx, y, z0 + h + .02), M['roof'], .045)
    bar((cx, cy - D, z0 + h + .05), (cx, cy + D, z0 + h + .05), M['metal'], .18)


def shell(w, d, h, M, ins=.3, floors=(), plinth=.5, band='trim', cornice=True, recess=None):
    """corps maçonné en retrait de ins, chaînes d'angle, soubassement, bandeaux d'étage, corniche au ras de l'emprise.
    recess=(g, zg) : rez-de-chaussée reculé de g (galerie sous l'étage) jusqu'à la hauteur zg."""
    bw, bd = w - 2 * ins, d - 2 * ins
    if recess:
        g, zg = recess
        box((0, g / 2, zg / 2), (bw, bd - g, zg), M['wall']); box((0, 0, (zg + h) / 2), (bw, bd, h - zg), M['wall'])
        box((0, g / 2, plinth / 2), (bw + .1, bd - g + .1, plinth), M['stone'])
        box((0, -bd / 2 + g / 2, .05), (bw, g, .1), M['stone'])              # sol de galerie
        box((0, -bd / 2 + g / 2, zg - .05), (bw, g, .1), M['trim'])          # plafond de galerie
    else:
        box((0, 0, h / 2), (bw, bd, h), M['wall'])
        box((0, 0, plinth / 2), (bw + .1, bd + .1, plinth), M['stone'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            for k in range(int(h / .55)):  # chaîne d'angle en harpe (pierres alternées)
                L, Ly = (.55, .3) if k % 2 == 0 else (.3, .55)
                if plinth + .5 + k * .55 > h - .5: break
                box((sx * (bw / 2 - L / 2 + .04), sy * (bd / 2 - Ly / 2 + .04), plinth + .3 + k * .55), (L, Ly, .4), M['trim'])
    for z in floors:
        box((0, 0, z), (bw + .16, bd + .16, .22), M[band])
        box((0, 0, z + .14), (bw + .08, bd + .08, .06), M['trim'])
    if cornice:
        box((0, 0, h - .45), (bw + .12, bd + .12, .2), M['trim'])
        box((0, 0, h - .25), (bw + (w - bw) * .5, bd + (d - bd) * .5, .14), M['trim'])
        box((0, 0, h - .09), (w, d, .18), M['trim'])
    return bw, bd


def sign(name, x, y, z, sw, sh, M, frame=True):
    box((x, y - .05, z), (sw, .08, sh), M['sign'])
    if frame:
        box((x, y - .07, z + sh / 2 + .04), (sw + .16, .1, .08), M['trim']); box((x, y - .07, z - sh / 2 - .04), (sw + .16, .1, .08), M['trim'])
        for q in (-1, 1): box((x + q * (sw / 2 + .04), y - .07, z), (.08, .1, sh + .16), M['trim'])
    SIGNS[name] = (round(x, 2), round(y - .09, 2), round(z, 2))


def side_windows(bw, bd, zs, M, n=2, w=1.0, h=1.5, louvre=False, back=True):
    for z in zs:
        for i in range(n):
            yy = -bd / 2 + bd * (i + .5) / n
            window(-bw / 2, yy, z, w, h, M, '-x', louvre=louvre); window(bw / 2, yy, z, w, h, M, '+x', louvre=louvre)
        if back:
            for i in range(n):
                xx = -bw / 2 + bw * (i + .5) / n
                window(xx, bd / 2, z, w, h, M, '+y', louvre=False)


def lantern(x, y, z, M):
    bar((x, y, z), (x, y - .45, z), M['iron'], .04)
    lathe((x, y - .45, z - .45), [(0, 0), (.09, .05), (.13, .3), (.15, .34), (0, .48)], M['lamp'], 6)


def flag(x, y, z, M, hpole=3.0):
    cyl((x, y, z), .04, hpole, M['white'], 6)
    for i, m in enumerate(('blue', 'white', 'red')):
        box((x + .05 + .27 * i + .135, y, z + hpole - .4), (.27, .02, .6), M[m])


# ------------------------------------------------------------------ bâtiments
def banque(M):
    """banque néoclassique : rez à refends, portique à 4 colonnes colossales, fronton, perron, balconnets."""
    w, d, h = 12, 10, 7.5
    bw, bd = shell(w, d, h, M, floors=(3.75,))
    yf = -bd / 2
    for k in range(6):  # refends (bossages) du rez-de-chaussée
        z = .75 + k * .5
        box((0, yf - .02, z), (bw - .2, .04, .05), M['stone'])
    # perron + portique
    box((0, yf - .9, .3), (9.2, 1.8, .6), M['stone'])
    for i in range(3): box((0, yf - 1.8 - .23 * (i + .5), (.45 - i * .15) / 2), (6.0, .23, .45 - i * .15), M['stone'])
    for x in (-3.6, -1.2, 1.2, 3.6): column(x, yf - 1.3, .6, 6.9, M, r=.28)
    box((0, yf - .8, 7.0), (8.8, 1.8, .3), M['trim'])                     # architrave
    box((0, yf - .82, 7.27), (8.9, 1.84, .24), M['wall'])                 # frise
    box((0, yf - .85, 7.45), (9.2, 1.9, .14), M['trim'])                  # corniche
    # fronton triangulaire
    ap = 8.95
    prism_xz([(-4.6, 7.52), (4.6, 7.52), (0, ap)], yf - 1.8, yf + 3.1, M['trim'])
    prism_xz([(-3.9, 7.62), (3.9, 7.62), (0, ap - .25)], yf - 1.84, yf - 1.8, M['wall'])
    cyl((0, yf - 1.84, 8.05), .3, .06, M['trim'], 12, axis='Y')
    for sgn in (-1, 1):  # toit du portique (2 pans)
        v = [(0, yf - 1.9, ap + .06), (sgn * 4.75, yf - 1.9, 7.5), (sgn * 4.75, yf + 3.1, 7.5), (0, yf + 3.1, ap + .06)]
        poly(v, [(0, 1, 2, 3)], M['roof'], both=True)
    hip(0, 0, h, w, d, 2.3, M)
    # façade : porte monumentale, enseigne, fenêtres
    door(0, yf, .6, 2.0, 2.6, M, glass=False)
    sign('banque', 0, yf, 4.15, 3.0, .55, M)
    for x in (-2.4, 2.4): window(x, yf, 1.3, 1.1, 1.9, M, arch=True)
    for x in (-4.9, 4.9): window(x, yf, 1.3, 1.0, 1.9, M, arch=True)
    for x in (-2.4, 0, 2.4):
        window(x, yf, 4.7, 1.1, 1.9, M)
        iron_rail(x - .75, x + .75, yf - .45, 4.6, M, h=.8); box((x, yf - .22, 4.55), (1.7, .5, .12), M['trim'])
    for x in (-4.9, 4.9): window(x, yf, 4.7, 1.0, 1.9, M)
    side_windows(bw, bd, (1.3, 4.7), M, n=3, w=1.0, h=1.9)


def commissariat(M):
    """commissariat : rez en arcades (galerie couverte), bandeau bleu, étage à balcon filant en fer forgé, fronton-enseigne."""
    w, d, h = 10, 10, 6.5
    g = 2.0
    bw, bd = shell(w, d, h, M, floors=(3.25,), band='blue', recess=(g, 3.15))
    yf = -bd / 2
    arcade(-bw / 2, bw / 2, 3, .8, 1.9, 3.15, yf - .05, .45, M)
    box((0, yf - .05, 3.15), (bw + .1, .12, .2), M['blue'])
    door(0, yf + g, 0.0, 1.6, 2.3, M, glass=True, fan=False)
    for x in (-2.9, 2.9): window(x, yf + g, .9, 1.0, 1.4, M)
    # balcon filant + portes-fenêtres
    balcony(-bw / 2 + .1, bw / 2 - .1, yf, 3.4, 1.2, M, brackets=5, slab_m='blue')
    for x in (-2.9, 0, 2.9): door(x, yf, 3.4, 1.1, 2.1, M, fan=False)
    box((0, yf - .02, 2.7), (bw, .02, .02), M['trim'])
    # fronton-acrotère portant l'enseigne + drapeau
    prism_xz([(-2.4, h), (2.4, h), (2.4, h + .9), (1.6, h + 1.2), (-1.6, h + 1.2), (-2.4, h + .9)], -d / 2, -d / 2 + .35, M['wall'])
    box((0, -d / 2 + .17, h + 1.25), (3.4, .45, .1), M['trim'])
    sign('commissariat', 0, -d / 2, h + .6, 3.4, .55, M)
    for x in (-2.0, 2.0): lantern(x, yf - .05, 2.9, M)
    hip(0, 0, h, w, d, 2.0, M)
    flag(0, -d / 2 + .2, h + 1.3, M, 2.4)
    side_windows(bw, bd, (.9, 4.0), M, n=3, w=.9, h=1.5)


def hopital(M):
    """hôpital colonial : longues ailes à arcades et coursive en fer forgé, pavillon central à fronton, croix rouge, marquise."""
    w, d, h = 22, 12, 10.5
    bw, bd = shell(w, d, h, M, floors=(3.5, 7.0))
    yf = -bd / 2; pw = 7.0
    # pavillon central en avant-corps léger (pilastres) + fronton
    for x in (-pw / 2, pw / 2): pilaster(x, yf, .5, h - .5, M, w=.6, d=.2)
    prism_xz([(-pw / 2 - .4, h), (pw / 2 + .4, h), (0, h + 1.7)], yf - .3, yf + 1.0, M['trim'])
    prism_xz([(-pw / 2 + .2, h + .1), (pw / 2 - .2, h + .1), (0, h + 1.4)], yf - .33, yf - .3, M['wall'])
    cyl((0, yf - .36, h + .6), .35, .06, M['trim'], 12, axis='Y')
    # croix rouge sur panneau blanc
    box((0, yf - .06, 8.85), (1.9, .1, 1.9), M['white'])
    box((0, yf - .12, 8.85), (1.4, .06, .45), M['red']); box((0, yf - .12, 8.85), (.45, .06, 1.4), M['red'])
    for x in (-1.9, 1.9): window(x, yf, 8.0, 1.0, 1.7, M)
    for x in (-1.9, 0, 1.9): window(x, yf, 4.4, 1.0, 1.9, M)
    for x in (-1.9, 1.9): window(x, yf, 1.0, 1.0, 1.8, M)
    door(0, yf, .5, 2.0, 2.4, M, glass=True)
    # marquise d'entrée (avancée 2.5 m) : dalle, poteaux en fonte, rampe
    box((0, yf - 1.25, 3.0), (4.4, 2.5, .2), M['trim'])
    box((0, yf - 1.25, 3.14), (4.5, 2.55, .08), M['metal'])
    for x in (-2.0, 2.0):
        cyl((x, yf - 2.3, 0), .08, 2.9, M['iron'], 8)
        bar((x, yf - 2.3, 2.5), (x, yf - 1.6, 2.9), M['iron'], .05)
    box((0, yf - 1.2, .2), (4.0, 2.4, .4), M['stone'])
    box((0, yf - 2.45, .1), (3.6, .1, .2), M['stone'])
    # ailes : galerie en arcades en avant (2.2 m) + coursive à l'étage
    gx0, gx1 = pw / 2 + .5, bw / 2
    for sgn in (-1, 1):
        xl, xr = (gx0, gx1) if sgn > 0 else (-gx1, -gx0)
        box(((xl + xr) / 2, yf - 1.1, .05), (xr - xl, 2.2, .1), M['stone'])     # sol de galerie
        box(((xl + xr) / 2, yf - 1.1, 3.42), (xr - xl, 2.2, .1), M['trim'])     # plafond
        arcade(xl, xr, 3, .55, 1.9, 3.5, yf - 2.2, .4, M)
        box(((xl + xr) / 2, yf - 1.1, 3.55), (xr - xl, 2.2, .14), M['trim'])
        iron_rail(xl + .05, xr - .05, yf - 2.15, 3.62, M)
        iron_rail(yf - 2.15, yf, (xr if sgn > 0 else xl) - sgn * .05, 3.62, M, face='x')
        # auvent de la coursive (tôle) porté par poteaux de fonte
        poly([(xl, yf, 6.7), (xr, yf, 6.7), (xr, yf - 2.3, 6.2), (xl, yf - 2.3, 6.2)], [(0, 1, 2, 3)], M['roof'], both=True)
        for k in range(4):
            px = xl + .15 + k * (xr - xl - .3) / 3
            cyl((px, yf - 2.1, 3.62), .06, 2.6, M['iron'], 6)
        n = 3
        for i in range(n):
            x = xl + (xr - xl) * (i + .5) / n
            door(x, yf, .1, 1.1, 2.3, M, glass=True, fan=False)
            door(x, yf, 3.65, 1.1, 2.3, M, fan=False)
            window(x, yf, 7.7, 1.0, 1.7, M)
    hip(0, 0, h, w, d, 2.8, M, ribs=1.0)
    for x in (-6, 6): lathe((x, 0, h + 1.6), [(.0, 0), (.35, 0), (.35, .9), (.45, 1.0), (.0, 1.25)], M['trim'], 8)  # lanterneaux d'aération
    side_windows(bw, bd, (1.0, 4.4, 8.0), M, n=2, w=1.0, h=1.7, back=False)
    for x in (-7, 0, 7):
        for z in (4.4, 8.0): window(x, bd / 2, z, 1.0, 1.7, M, '+y', louvre=False)


def epicerie(M):
    """épicerie de bourg : portes persiennées ouvertes, auvent rayé festonné, étal de caisses de fruits, enseigne."""
    w, d, h = 10, 8, 4.5
    bw, bd = shell(w, d, h, M, plinth=.35)
    yf = -bd / 2
    for x in (-3.0, 0, 3.0): door(x, yf, .1, 1.6, 2.5, M, open_=True, fan=False)
    # auvent rayé
    z1, z2, dep = 3.25, 2.55, 2.1; n = 16; sw = (bw + .2) / n
    for i in range(n):
        x0 = -bw / 2 - .1 + i * sw
        m = M['awning'] if i % 2 == 0 else M['white']
        poly([(x0, yf, z1), (x0 + sw, yf, z1), (x0 + sw, yf - dep, z2), (x0, yf - dep, z2)], [(0, 1, 2, 3)], m, both=True)
        poly([(x0, yf - dep, z2), (x0 + sw, yf - dep, z2), (x0 + sw / 2, yf - dep, z2 - .32)], [(0, 1, 2)], m, both=True)  # feston
        poly([(x0, yf - dep, z2), (x0 + sw, yf - dep, z2), (x0 + sw, yf - dep, z2 - .18), (x0, yf - dep, z2 - .18)], [(0, 1, 2, 3)], m, both=True)
    bar((-bw / 2 - .1, yf - dep, z2), (bw / 2 + .1, yf - dep, z2), M['iron'], .04)
    for x in (-bw / 2, 0, bw / 2): bar((x, yf, z1 - .5), (x, yf - dep, z2 - .02), M['iron'], .04)
    sign('epicerie', 0, yf, 3.8, 4.2, .6, M)
    # étals : tréteaux + caisses de fruits
    fruits = ('fruitR', 'fruitY', 'fruitG')
    for gi, gx in enumerate((-3.0, 3.0)):
        box((gx, yf - .9, .55), (2.4, .9, .06), M['wood'])
        for q in (-1, 1):
            for qq in (-1, 1): bar((gx + q * 1.1, yf - .9 + qq * .35, 0), (gx + q * 1.1, yf - .9 + qq * .35, .52), M['wood'], .05)
        for k in range(3):
            cx = gx - .8 + k * .8; cy = yf - .9
            box((cx, cy, .68), (.7, .8, .2), M['wood'])
            box((cx, cy, .77), (.6, .7, .04), M[fruits[(k + gi) % 3]])
            for j in range(3): sphere((cx - .18 + j * .18, cy + (-.15 if j % 2 else .15), .82), .09, M[fruits[(k + gi) % 3]])
    for k in range(3):  # caisses empilées au sol
        box((-4.4 + (k % 2) * .05, yf - .5, .17 + k * .33), (.7, .5, .32), M['wood'])
        box((-4.4, yf - .5, .3 + k * .33), (.6, .4, .04), M[fruits[k]])
    for x in (-1.5, 1.5):  # régimes de bananes suspendus
        bar((x, yf - .25, 3.1), (x, yf - .25, 2.6), M['iron'], .02)
        lathe((x, yf - .25, 1.9), [(0, 0), (.15, .1), (.2, .4), (.15, .65), (0, .7)], M['fruitY'], 6)
    hip(0, 0, h, w, d, 1.8, M)
    side_windows(bw, bd, (1.1,), M, n=2, w=1.0, h=1.5)


def tikafe(M):
    """ti-kafé créole : case en bois à bardage, toit à 2 pans, véranda-terrasse à lambrequins, tables."""
    w, d, h = 10, 8, 4.2
    bw, bd = w - .6, d - .6
    yf = -bd / 2
    box((0, 0, .25), (bw + .1, bd + .1, .5), M['stone'])
    box((0, 0, .5 + (h - .5) / 2), (bw, bd, h - .5), M['wall'])
    for face, (a0, a1, c) in (('-y', (-bw / 2, bw / 2, -bd / 2)), ('+y', (-bw / 2, bw / 2, bd / 2))):  # bardage
        z = .75
        while z < h - .1:
            quad((0, c + (-.02 if face == '-y' else .02), z), bw, .07, M['wall'], face, tilt=-.5); z += .26
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * bw / 2, sy * bd / 2, h / 2), (.16, .16, h), M['trim'])
        prism_yz([(-bd / 2, h), (bd / 2, h), (0, h + 2.3)], sx * bw / 2 - .05, sx * bw / 2 + .05, M['wall'])
        box((sx * (bw / 2 + .05), 0, h - .05), (.12, bd + .2, .12), M['trim'])
    gable_x(0, 0, h, bw, bd, 2.3, M, over=.3)
    # véranda : plancher, poteaux tournés, garde-corps bois, toit en appentis, lambrequins
    dep = 2.4; yv = yf - dep
    box((0, yf - dep / 2, .25), (bw, dep, .5), M['stone'])
    box((0, yf - dep / 2, .52), (bw, dep, .06), M['deck'])
    for i in range(6):
        x = -bw / 2 + .15 + i * (bw - .3) / 5
        box((x, yv + .12, .55 + 1.45), (.14, .14, 2.9), M['trim'])
        for q in (-1, 1): bar((x, yv + .12, 3.1), (x + q * .4, yv + .12, 3.4), M['trim'], .06)
    zr0, zr1 = h - .1, 3.45
    poly([(-bw / 2 - .3, yf, zr0), (bw / 2 + .3, yf, zr0), (bw / 2 + .3, yv - .15, zr1), (-bw / 2 - .3, yv - .15, zr1)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
    for i in range(1, 25):
        x = -bw / 2 - .3 + i * (bw + .6) / 25
        bar((x, yf, zr0 + .03), (x, yv - .15, zr1 + .03), M['roof'], .045)
    box((0, yv + .12, 3.35), (bw, .14, .16), M['trim'])
    x0, x1 = -bw / 2 - .3, bw / 2 + .3; pitch = .32; z = zr1 - .02
    box((0, yv - .16, z - .06), (x1 - x0, .04, .14), M['trim'])
    for i in range(int((x1 - x0) / pitch)):
        x = x0 + pitch * (i + .5)
        poly([(x - pitch * .42, yv - .16, z - .12), (x + pitch * .42, yv - .16, z - .12), (x, yv - .16, z - .45)], [(0, 1, 2)], M['trim'], both=True)
    for (a, b) in ((-bw / 2 + .15, -1.0), (1.0, bw / 2 - .15)):  # garde-corps bois croisillons
        box(((a + b) / 2, yv + .12, 1.45), (b - a, .08, .08), M['trim']); box(((a + b) / 2, yv + .12, .7), (b - a, .06, .06), M['trim'])
        nn = int((b - a) / .9)
        for k in range(nn):
            xa = a + k * (b - a) / nn; xb = xa + (b - a) / nn
            bar((xa, yv + .12, .72), (xb, yv + .12, 1.42), M['trim'], .05); bar((xb, yv + .12, .72), (xa, yv + .12, 1.42), M['trim'], .05)
    for i in range(3): box((0, yv - .15 - .3 * i + .15, .4 - .15 * i), (1.8, .3, .17), M['stone'])
    # façade : portes persiennées, fenêtres, enseigne
    door(0, yf, .55, 1.3, 2.3, M, open_=True, fan=False)
    for x in (-3.0, 3.0): window(x, yf, 1.3, 1.1, 1.4, M, open_=True)
    sign('tikafe', 0, yf, 3.55, 2.6, .45, M)
    # tables de terrasse
    for x in (-2.8, 2.8):
        cyl((x, yf - 1.2, .55), .05, .7, M['wood'], 6); cyl((x, yf - 1.2, 1.25), .45, .05, M['wood'], 10)
        for q in (-1, 1): cyl((x + q * .7, yf - 1.2, .55), .18, .45, M['wood'], 8)
    for yy in (-1.6, 1.6):
        window(-bw / 2, yy, 1.3, .9, 1.3, M, '-x', louvre=False); window(bw / 2, yy, 1.3, .9, 1.3, M, '+x', louvre=False)
    cyl((bw / 2 - .5, bd / 2 + .0, 0), .45, 1.2, M['blue'], 10)  # citerne / fût


def mode(M):
    """boutique de mode : vitrines encadrées, porte vitrée, marquise en fer et verre, fronton à volutes, mannequins."""
    w, d, h = 10, 8, 5
    bw, bd = shell(w, d, h, M, plinth=.3)
    yf = -bd / 2
    for x in (-3.0, 3.0):  # vitrines
        box((x, yf - .04, .3), (3.1, .1, .6), M['stone'])
        box((x, yf - .02, 1.85), (2.9, .06, 2.5), M['glass'])
        box((x, yf - .08, 3.15), (3.3, .14, .2), M['trim']); box((x, yf - .08, .62), (3.2, .14, .08), M['trim'])
        for q in (-1, 0, 1): box((x + q * 1.48, yf - .07, 1.85), (.1 if q else .05, .1, 2.6), M['trim'])
        for k in range(2):  # mannequins
            mx = x - .6 + k * 1.2
            cyl((mx, yf + .4, .6), .2, .05, M['dark'], 8); cyl((mx, yf + .4, .65), .03, .5, M['dark'], 6)
            lathe((mx, yf + .4, 1.1), [(0, 0), (.25, .05), (.18, .55), (.15, .85), (.2, 1.0), (.06, 1.1), (0, 1.12)], M['white'], 8)
            sphere((mx, yf + .4, 2.35), .11, M['white'])
            lathe((mx, yf + .4, 1.0), [(.0, 0), (.32, 0), (.22, .4), (.0, .45)], M['red' if k else 'blue'], 8)
    door(0, yf, .3, 1.4, 2.6, M, glass=True)
    # marquise
    dep = 1.4
    poly([(-bw / 2, yf, 3.55), (bw / 2, yf, 3.55), (bw / 2, yf - dep, 3.3), (-bw / 2, yf - dep, 3.3)], [(0, 1, 2, 3)], M['glass'], both=True)
    bar((-bw / 2, yf - dep, 3.3), (bw / 2, yf - dep, 3.3), M['iron'], .06)
    for i in range(6):
        x = -bw / 2 + .2 + i * (bw - .4) / 5
        bar((x, yf, 3.55), (x, yf - dep, 3.3), M['iron'], .04); bar((x, yf, 2.95), (x, yf - dep * .7, 3.36), M['iron'], .04)
    sign('mode', 0, yf, 4.1, 5.2, .6, M)
    # fronton à volutes au-dessus de la corniche
    pts = [(-3.6, h), (3.6, h), (3.6, h + .5)]
    for k in range(9): a = math.pi * k / 8; pts.append((2.6 * math.cos(a), h + .5 + .8 * math.sin(a)))
    pts.append((-3.6, h + .5))
    prism_xz(pts, -d / 2, -d / 2 + .3, M['wall'])
    for k in range(8):
        a0, a1 = math.pi * k / 8, math.pi * (k + 1) / 8
        prism_xz([(2.6 * math.cos(a0), h + .5 + .8 * math.sin(a0)), (2.75 * math.cos(a0), h + .5 + .95 * math.sin(a0)),
                  (2.75 * math.cos(a1), h + .5 + .95 * math.sin(a1)), (2.6 * math.cos(a1), h + .5 + .8 * math.sin(a1))], -d / 2 - .05, -d / 2 + .3, M['trim'])
    cyl((0, -d / 2 - .02, h + .65), .32, .08, M['glass'], 10, axis='Y')
    for x in (-3.6, 3.6): lathe((x, -d / 2 + .15, h + .5), [(0, 0), (.2, 0), (.2, .1), (.12, .2), (.18, .4), (0, .55)], M['trim'], 8)
    hip(0, 0, h, w, d, 1.6, M)
    side_windows(bw, bd, (1.4,), M, n=2, w=1.0, h=1.6)


def agence(M):
    """agence (immobilière) : maison de ville étroite, rez maçonné à vitrine, étage en bois à balcon de fer forgé."""
    w, d, h = 8, 8, 5.5
    bw, bd = w - .6, d - .6; yf = -bd / 2; z1 = 2.75
    box((0, 0, z1 / 2), (bw, bd, z1), M['wall'])
    box((0, 0, .2), (bw + .1, bd + .1, .4), M['stone'])
    box((0, 0, z1 + (h - z1) / 2), (bw - .02, bd - .02, h - z1), M['wall'])
    for face, c in (('-y', -bd / 2), ('+y', bd / 2)):  # étage en bardage
        z = z1 + .3
        while z < h - .3:
            quad((0, c + (-.02 if face == '-y' else .02), z), bw, .07, M['wall'], face, tilt=-.5); z += .25
    for sx in (-1, 1):
        z = z1 + .3
        while z < h - .3:
            quad((sx * (bw / 2 + .02), 0, z), bd, .07, M['wall'], '+x' if sx > 0 else '-x', tilt=-.5); z += .25
        for sy in (-1, 1): box((sx * bw / 2, sy * bd / 2, h / 2), (.18, .18, h), M['trim'])
    box((0, 0, z1), (bw + .2, bd + .2, .2), M['trim'])
    box((0, 0, h - .1), (w, d, .2), M['trim'])
    box((0, 0, h - .3), (bw + .25, bd + .25, .12), M['trim'])
    # rez : vitrine + porte, enseigne
    box((-1.4, yf - .02, 1.4), (3.0, .06, 1.9), M['glass']); box((-1.4, yf - .06, .42), (3.2, .12, .1), M['trim'])
    box((-1.4, yf - .06, 2.4), (3.3, .12, .14), M['trim'])
    for q in (-1, 0, 1): box((-1.4 + q * 1.52, yf - .05, 1.4), (.1, .1, 2.0), M['trim'])
    door(2.2, yf, .4, 1.2, 2.0, M, glass=True, fan=False)
    sign('agence', 0, yf, 2.75 - .35, 3.6, .4, M, frame=False)
    # étage : balcon + portes-fenêtres
    balcony(-bw / 2, bw / 2, yf, z1 + .1, 1.0, M, brackets=4)
    for x in (-1.8, 1.8): door(x, yf, z1 + .1, 1.1, 2.0, M, fan=False)
    for yy in (-1.5, 1.5):
        window(-bw / 2, yy, 1.0, .9, 1.3, M, '-x', louvre=False); window(bw / 2, yy, 1.0, .9, 1.3, M, '+x', louvre=False)
        window(-bw / 2, yy, 3.3, .9, 1.3, M, '-x'); window(bw / 2, yy, 3.3, .9, 1.3, M, '+x')
    hip(0, 0, h, w, d, 2.2, M)
    for x in (-bw / 2 + .2, bw / 2 - .2): lantern(x, yf, 2.3, M)


def garage(M):
    """garage-atelier : pignon maçonné à fronton, grande porte d'atelier (rideau métallique relevé), pneus, pompe à essence."""
    w, d, h = 12, 10, 5.5
    bw, bd = shell(w, d, h, M, plinth=.3, cornice=False)
    yf = -bd / 2
    box((0, 0, h - .1), (w, d, .2), M['trim'])
    gable_y(0, 0, h, w, d, 2.2, M)
    for yy in (-bd / 2 + .3, bd / 2 - .3): prism_xz([(-bw / 2, h), (bw / 2, h), (0, h + 2.2 * bw / w)], yy, yy + .3, M['wall'])  # pignons
    # pignon de façade (fronton à gradins) + enseigne
    prism_xz([(-bw / 2, h), (bw / 2, h), (bw / 2, h + .4), (2.2, h + 1.8), (2.2, h + 2.3), (-2.2, h + 2.3), (-2.2, h + 1.8), (-bw / 2, h + .4)], -d / 2 - .02, -d / 2 + .35, M['wall'])
    box((0, -d / 2 + .15, h + 2.38), (4.7, .5, .16), M['trim'])
    sign('garage', 0, -d / 2 - .02, h + 1.2, 4.0, .7, M)
    # grande porte d'atelier
    dw, dh = 6.0, 3.9
    box((0, yf + .05, dh / 2), (dw, .1, dh), M['dark'])
    box((0, yf - .03, dh - .35), (dw - .1, .08, .7), M['metal'])
    for k in range(4): box((0, yf - .08, dh - .1 - k * .17), (dw - .1, .03, .03), M['metal'])
    for q in (-1, 1): box((q * (dw / 2 + .15), yf - .08, dh / 2), (.3, .16, dh), M['trim'])
    box((0, yf - .1, dh + .15), (dw + .6, .2, .3), M['trim'])
    box((0, yf - .02, 0.02), (dw, 1.0, .04), M['stone'])
    door(-bw / 2 + 1.2, yf, .3, 1.0, 2.2, M, fan=False)
    window(bw / 2 - 1.2, yf, 1.3, 1.0, 1.4, M)
    for x in (-3, 0, 3):  # lucarnes de l'atelier
        for sx in (-1, 1): window(sx * bw / 2, x, 2.3, 1.4, .9, M, '+x' if sx > 0 else '-x', louvre=False)
    # piles de pneus
    for (tx, ty, n) in ((-4.9, yf - .7, 5), (-4.1, yf - .9, 3), (4.7, yf - .8, 4)):
        for k in range(n):
            cyl((tx, ty, k * .23), .36, .22, M['dark'], 12)
            cyl((tx, ty, k * .23 + .21), .18, .02, M['metal'], 8)
    # pompe à essence d'époque
    px, py = 3.5, yf - 1.6
    box((px, py, .1), (.7, .6, .2), M['stone'])
    box((px, py, .9), (.45, .35, 1.4), M['red'])
    box((px, py - .18, 1.1), (.3, .02, .3), M['white'])
    lathe((px, py, 1.6), [(.0, 0), (.2, 0), (.24, .15), (.22, .45), (.0, .5)], M['white'], 8)
    bar((px + .23, py, 1.2), (px + .45, py - .3, .6), M['iron'], .04, 4)
    lantern(-bw / 2 + 1.2, yf, 3.4, M)


def concession(M):
    """concession automobile années 30 : grande façade vitrée à meneaux, pilastres Art déco, acrotère à gradins, toit-terrasse."""
    w, d, h = 10, 10, 5
    bw, bd = shell(w, d, h, M, plinth=.3, cornice=False)
    yf = -bd / 2
    # acrotère + toit-terrasse
    box((0, 0, h + .35), (w, d, .7), M['wall'])
    for sy in (-1, 1): box((0, sy * (d / 2 - .15), h + .72), (w, .3, .06), M['trim'])
    for sx in (-1, 1): box((sx * (w / 2 - .15), 0, h + .72), (.3, d, .06), M['trim'])
    box((0, 0, h + .66), (w - .5, d - .5, .1), M['roof'])
    box((0, 0, h - .1), (w, d, .2), M['trim'])
    prism_xz([(-3.0, h + .7), (3.0, h + .7), (3.0, h + 1.1), (1.8, h + 1.1), (1.8, h + 1.5), (-1.8, h + 1.5), (-1.8, h + 1.1), (-3.0, h + 1.1)], -d / 2 - .02, -d / 2 + .4, M['wall'])
    for k in range(3): box((0, -d / 2 - .04, h + .82 + k * .12), (3.4 - k * .9, .04, .04), M['trim'])
    # grande vitrine : pilastres et meneaux
    gx = bw / 2 - .4
    box((0, yf - .02, 2.05), (2 * gx, .06, 3.5), M['glass'])
    for x in (-gx, -gx / 2, 0, gx / 2, gx):
        box((x, yf - .1, 2.1), (.45 if abs(x) == gx else .3, .2, 3.8), M['wall'])
        for k in range(3): box((x, yf - .21, 3.2 + k * .25), (.32 if abs(x) == gx else .2, .03, .12), M['trim'])  # cannelures déco
    for z in (.32, 2.9, 3.85): box((0, yf - .07, z), (2 * gx, .12, .08 if z == 2.9 else .14), M['metal'])
    for i in range(8):
        x = -gx + (i + .5) * gx / 4
        box((x, yf - .06, 1.6), (.05, .06, 2.6), M['metal'])
        box((x, yf - .06, 3.35), (.04, .06, .9), M['metal'])
    box((0, yf - .02, .17), (2 * gx, .1, .34), M['stone'])
    box((0, yf - .5, 3.9), (2 * gx + .4, 1.0, .12), M['trim'])  # casquette
    sign('concession', 0, yf, 4.45, 6.0, .6, M)
    # porte vitrée centrale = partie de la vitrine ; podium intérieur
    cyl((0, -1.0, 0), 2.0, .2, M['white'], 16)
    for x in (-2.8, 2.8): cyl((x, yf - 1.8, 0), .03, 6.0, M['white'], 6); box((x + .3, yf - 1.8, 5.5), (.55, .02, .8), M['red' if x < 0 else 'blue'])
    side_windows(bw, bd, (1.2,), M, n=3, w=1.0, h=1.8, louvre=False)


# =====================================================================================
BUILDINGS = [('banque', banque), ('commissariat', commissariat), ('hopital', hopital), ('epicerie', epicerie), ('tikafe', tikafe),
             ('mode', mode), ('agence', agence), ('garage', garage), ('concession', concession)]


def build():
    global P
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(BUILDINGS):
        P = []; fn(M); o = join(P, name)
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.name = name; o.location.x = i * 30
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons); total += tris
        print(f'{name:13s} {tris:5d} tris  dims', tuple(round(v, 2) for v in o.dimensions), ' sign', SIGNS.get(name))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'town.glb'), objs)


if __name__ == '__main__':
    build()
