# Discolife — maisons antillaises de la ville (Blender, bpy 5.3).
# Lancer :  python tools/blender/houses.py   → public/models/houses.glb
# Un seul fichier, un objet nommé par niveau de maison (case3, case4, maison5, villa6, villa7, villa8).
# Repère : façade (porte, galerie) vers -Y de Blender = +z dans le jeu. Origine = centre du corps de la maison, au sol.
# Matériaux nommés pour que le jeu les teinte : wall (couleur du mur), roof (tôle), shut (volets), trim (blanc), wood, stone, glass, metal, deck.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, join, export, OUT


def materials():
    return dict(wall=mat('wall', hexc('#f3d9a4'), .9), roof=mat('roof', hexc('#b8423a'), .6, .3), shut=mat('shut', hexc('#2f7d8c'), .8),
                trim=mat('trim', hexc('#f4f2ec'), .8), wood=mat('wood', hexc('#8a5a32'), .85), stone=mat('stone', hexc('#8c847a'), .95),
                glass=mat('glass', hexc('#5d8196'), .12, .5), glassL=mat('glassL', hexc('#9fc0cf'), .1, .3), metal=mat('metal', hexc('#5c6168'), .5, .6), deck=mat('deck', hexc('#a8794a'), .85),
                conc=mat('conc', hexc('#f2f0ea'), .9), dark=mat('dark', hexc('#3a3634'), .9), gutter=mat('gutter', hexc('#d8dade'), .6, .4))


P = []  # pièces de la maison en cours


def box(c, s, m, rz=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if rz: bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    P.append(obj_from_bm('p', bm, m, smooth=False))


def cyl(c, r, h, m, seg=8):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(c[0], c[1], c[2] + h / 2))
    P.append(obj_from_bm('p', bm, m, smooth=True))


def poly(verts, faces, m, smooth=False):
    bm = bmesh.new()
    for f in faces: bm.faces.new([bm.verts.new(verts[i]) for i in f])  # sommets propres à chaque face (recto/verso possibles)
    bm.normal_update(); P.append(obj_from_bm('p', bm, m, smooth=smooth))


def quad(c, su, sz, m, face, tilt=0.0):
    """plaque à une seule face tournée vers l'extérieur (lames de persienne, planches) : 2 triangles au lieu de 12."""
    x, y, z = c; hu, hz = su / 2, sz / 2; tz = math.sin(tilt) * hz; ty = math.cos(tilt) * hz
    if face == '-y': v = [(x - hu, y + tz, z - ty), (x + hu, y + tz, z - ty), (x + hu, y - tz, z + ty), (x - hu, y - tz, z + ty)]
    elif face == '+y': v = [(x + hu, y - tz, z - ty), (x - hu, y - tz, z - ty), (x - hu, y + tz, z + ty), (x + hu, y + tz, z + ty)]
    elif face == '-x': v = [(x + tz, y + hu, z - ty), (x + tz, y - hu, z - ty), (x - tz, y - hu, z + ty), (x - tz, y + hu, z + ty)]
    else: v = [(x - tz, y - hu, z - ty), (x - tz, y + hu, z - ty), (x + tz, y + hu, z + ty), (x + tz, y - hu, z + ty)]
    poly(v, [(0, 1, 2, 3)], m)


def hip_roof(cx, cy, z0, w, d, h, M, over=.55, th=.12, ridge=True, tin=True):
    """toit à 4 pans en tôle : débord, épaisseur, faîtage, nervures de tôle ondulée, gouttière."""
    W, D = w / 2 + over, d / 2 + over
    k = h / (min(w, d) / 2); ze = z0 - over * k  # le débord descend dans la pente
    r = max(0.0, (w - d) / 2) if w >= d else 0.0; rd = max(0.0, (d - w) / 2) if d > w else 0.0
    top = [(cx - r, cy - rd, z0 + h), (cx + r, cy + rd, z0 + h)] if w >= d else [(cx, cy - rd, z0 + h), (cx, cy + rd, z0 + h)]
    base = [(cx - W, cy - D, ze), (cx + W, cy - D, ze), (cx + W, cy + D, ze), (cx - W, cy + D, ze)]
    for dz, mm in ((0, M['roof']), (-th, M['trim'])):  # dessus en tôle, dessous (sous-face) clair
        b = [(x, y, z + dz) for x, y, z in base]; t = [(x, y, z + dz) for x, y, z in top]
        if w >= d: faces = [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)]
        else: faces = [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)]
        if dz: faces = [tuple(reversed(f)) for f in faces]
        poly(b + t, faces, mm)
    # bandeau de rive (épaisseur visible)
    for (a, b2) in ((0, 1), (1, 2), (2, 3), (3, 0)):
        p0, p1 = Vector(base[a]), Vector(base[b2])
        poly([p0, p1, p1 + Vector((0, 0, -th)), p0 + Vector((0, 0, -th))], [(0, 1, 2, 3), (3, 2, 1, 0)], M['trim'])
    if ridge:  # faîtière + arêtiers
        if w >= d: box(((top[0][0] + top[1][0]) / 2, cy, z0 + h + .04), (max(.2, top[1][0] - top[0][0]) + .2, .22, .1), M['metal'])
        for b0 in base:
            t0 = top[0] if (b0[0] <= cx if w >= d else b0[1] <= cy) else top[1]
            a, bb = Vector(b0), Vector(t0); c = (a + bb) / 2; L = (bb - a).length; dvec = (bb - a).normalized()
            bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(.16, .16, L), verts=bm.verts)
            bmesh.ops.transform(bm, matrix=Matrix.Translation(c + Vector((0, 0, .05))) @ dvec.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts)
            P.append(obj_from_bm('p', bm, M['metal'], smooth=False))
    if tin:  # nervures de tôle sur les pans long (avant/arrière) et les côtés
        step = .42
        for sgn in (-1, 1):
            n = int(2 * W / step)
            for i in range(1, n):
                x = cx - W + i * step
                # ligne de pente : de l'égout (y = ±D) vers le faîtage, coupée par les arêtiers
                y0 = cy + sgn * D; xr = min(abs(x - cx), W)
                if w >= d:
                    lim = max(0.0, xr - r); t = 1 - lim / (W - r) if W - r > 0 else 0
                    if t <= .02: continue
                    a = Vector((x, y0, ze)); bb = Vector((x, cy + sgn * D * (1 - t), ze + (z0 + h - ze) * t))
                else:
                    continue
                c = (a + bb) / 2; L = (bb - a).length; dvec = (bb - a).normalized()
                bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(.05, .05, L), verts=bm.verts)
                bmesh.ops.transform(bm, matrix=Matrix.Translation(c + Vector((0, 0, .03))) @ dvec.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts)
                P.append(obj_from_bm('p', bm, M['roof'], smooth=False))
    # gouttière en façade
    box((cx, cy - D - .06, ze - .05), (2 * W, .14, .12), M['gutter'])


def rib(a, b, m, s=.05):
    a, b = Vector(a), Vector(b); c = (a + b) / 2; L = (b - a).length; d = (b - a).normalized()
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(s, s, L), verts=bm.verts)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts)
    P.append(obj_from_bm('p', bm, m, smooth=False))


def lambrequin(x0, x1, y, z, M, pitch=.3, depth=.3):
    """frise de bois découpé sous le débord de toit (lambrequins) : planche + pointes."""
    box(((x0 + x1) / 2, y, z - .06), (x1 - x0, .04, .14), M['trim'])
    n = int((x1 - x0) / pitch)
    for i in range(n):
        x = x0 + pitch * (i + .5)
        poly([(x - pitch * .42, y, z - .12), (x + pitch * .42, y, z - .12), (x, y, z - .12 - depth)], [(0, 1, 2), (2, 1, 0)], M['trim'])


def lambrequin_side(y0, y1, x, z, M, pitch=.3, depth=.3):
    box((x, (y0 + y1) / 2, z - .06), (.04, y1 - y0, .14), M['trim'])
    n = int((y1 - y0) / pitch)
    for i in range(n):
        y = y0 + pitch * (i + .5)
        poly([(x, y - pitch * .42, z - .12), (x, y + pitch * .42, z - .12), (x, y, z - .12 - depth)], [(0, 1, 2), (2, 1, 0)], M['trim'])


def window(x, y, z, w, h, M, face='-y', shut=True, louvre=True, open_=0.0):
    """fenêtre antillaise : encadrement blanc, vitre, appui, volets à persiennes (lames)."""
    ax = face in ('-y', '+y'); s = -1 if face in ('-y', '-x') else 1
    def B(u, v, dz, su, sv, sz, m):  # u le long du mur, v vers l'extérieur
        if ax: box((x + u, y + s * v, z + dz), (su, sv, sz), m)
        else: box((x + s * v, y + u, z + dz), (sv, su, sz), m)
    B(0, .02, h / 2, w, .04, h, M['glass'])
    B(0, .06, h + .06, w + .3, .1, .12, M['trim']); B(0, .09, -.06, w + .36, .18, .1, M['trim'])
    for q in (-1, 1): B(q * (w / 2 + .05), .06, h / 2, .1, .1, h + .1, M['trim'])
    B(0, .06, h / 2, .06, .06, h, M['trim'])  # meneau
    if shut:
        sw = w / 2
        for q in (-1, 1):
            u = q * (w / 2 + .05 + sw / 2) if open_ else q * sw / 2
            B(u, .1, h / 2, sw, .05, h, M['shut'])
            if louvre:
                for k in range(int(h / .16)):
                    zz = z + .12 + k * .16
                    if ax: quad((x + u, y + s * .14, zz), sw - .12, .09, M['shut'], face, tilt=-.6)
                    else: quad((x + s * .14, y + u, zz), sw - .12, .09, M['shut'], face, tilt=-.6)


def door(x, y, z, w, h, M, face='-y', glass=False):
    ax = face in ('-y', '+y'); s = -1 if face in ('-y', '-x') else 1
    def B(u, v, dz, su, sv, sz, m):
        if ax: box((x + u, y + s * v, z + dz), (su, sv, sz), m)
        else: box((x + s * v, y + u, z + dz), (sv, su, sz), m)
    B(0, .03, h / 2, w, .06, h, M['glass'] if glass else M['shut'])
    if not glass:
        for k in range(int(h / .16)):
            zz = z + .15 + k * .16
            if ax: quad((x, y + s * .07, zz), w - .16, .09, M['shut'], face, tilt=-.6)
            else: quad((x + s * .07, y, zz), w - .16, .09, M['shut'], face, tilt=-.6)
    B(0, .07, h + .07, w + .3, .1, .14, M['trim'])
    for q in (-1, 1): B(q * (w / 2 + .06), .07, h / 2, .12, .1, h + .1, M['trim'])


def planks(x0, x1, y, z0, z1, M, face='-y', step=.26):
    """bardage horizontal en bois (les lignes d'ombre des planches)."""
    ax = face in ('-y', '+y'); s = -1 if face in ('-y', '-x') else 1
    z = z0 + step
    while z < z1 - .05:
        if ax: quad(((x0 + x1) / 2, y + s * .02, z), x1 - x0, .06, M['wall'], face, tilt=-.5)
        else: quad((y + s * .02, (x0 + x1) / 2, z), x1 - x0, .06, M['wall'], face, tilt=-.5)
        z += step


def body(w, d, z0, h, M, mat_='wall', plank=True):
    box((0, 0, z0 + h / 2), (w, d, h), M[mat_])
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * (w / 2), sy * (d / 2), z0 + h / 2), (.16, .16, h), M['trim'])  # chaînes d'angle
    if plank:
        planks(-w / 2, w / 2, -d / 2, z0, z0 + h, M, '-y'); planks(-w / 2, w / 2, d / 2, z0, z0 + h, M, '+y')
        planks(-d / 2, d / 2, -w / 2, z0, z0 + h, M, '-x'); planks(-d / 2, d / 2, w / 2, z0, z0 + h, M, '+x')


def plinth(w, d, h, M):
    box((0, 0, h / 2), (w + .2, d + .2, h), M['stone'])


def steps(x, y, n, w, M, rise=.15, run=.3, top=.45, face='-y'):
    s = -1 if face == '-y' else 1
    for i in range(n):
        hh = top - i * rise
        box((x, y + s * (run * (i + .5)), hh / 2), (w, run, hh), M['stone'])


def balustrade(x0, x1, y, z, M, h=.9, step=.16, gap=None, face='y'):
    L = x1 - x0
    if face == 'y':
        box(((x0 + x1) / 2, y, z + h), (L, .1, .07), M['trim']); box(((x0 + x1) / 2, y, z + .1), (L, .08, .05), M['trim'])
    else:
        box((y, (x0 + x1) / 2, z + h), (.1, L, .07), M['trim']); box((y, (x0 + x1) / 2, z + .1), (.08, L, .05), M['trim'])
    t = x0 + step / 2
    while t < x1:
        if not (gap and gap[0] < t < gap[1]):
            if face == 'y': box((t, y, z + h / 2 + .05), (.05, .05, h - .1), M['trim'])
            else: box((y, t, z + h / 2 + .05), (.05, .05, h - .1), M['trim'])
        t += step


def gallery(w, y0, depth, z, h, M, posts=4, gap=1.4):
    """galerie (véranda) en façade : plancher, poteaux, balustrade, frise."""
    yc = y0 - depth / 2
    box((0, yc, z - .05), (w, depth, .12), M['deck'])
    for i in range(posts):
        x = -w / 2 + .15 + i * (w - .3) / (posts - 1)
        box((x, y0 - depth + .15, z + h / 2), (.16, .16, h), M['trim'])
        for q in (-1, 1): box((x + q * .25, y0 - depth + .15, z + h - .2), (.4, .06, .06), M['trim'], rz=0)
    balustrade(-w / 2 + .15, w / 2 - .15, y0 - depth + .15, z, M, gap=(-gap / 2, gap / 2))
    balustrade(y0 - depth + .15, y0, -w / 2 + .15, z, M, face='x'); balustrade(y0 - depth + .15, y0, w / 2 - .15, z, M, face='x')
    box((0, y0 - depth + .15, z + h - .1), (w, .2, .2), M['trim'])  # sablière


# ------------------------------------------------------------------ modèles
def case3(M):
    """petite case créole : soubassement de pierre, bardage, toit 4 pans, persiennes, lambrequins, escalier."""
    w, d, pz, h = 6.2, 5.0, .45, 2.7
    plinth(w, d, pz, M); body(w, d, pz, h, M)
    hip_roof(0, 0, pz + h, w, d, 1.9, M, over=.5)
    door(0, -d / 2, pz, 1.0, 2.1, M); steps(0, -d / 2 - .02, 3, 1.4, M, top=pz)
    for x in (-1.9, 1.9): window(x, -d / 2, pz + .8, 1.0, 1.25, M)
    for x in (-1.6, 1.6): window(x, d / 2, pz + .8, .9, 1.2, M, '+y')
    for yy in (-1.1, 1.1):
        window(-w / 2, yy, pz + .8, .9, 1.2, M, '-x'); window(w / 2, yy, pz + .8, .9, 1.2, M, '+x')
    lambrequin(-w / 2 - .5, w / 2 + .5, -d / 2 - .52, pz + h - .2, M)


def case4(M):
    """case créole à galerie : véranda couverte sur toute la façade, toit à coyau qui la prolonge."""
    w, d, pz, h, gd = 7.6, 5.4, .45, 2.9, 2.0
    plinth(w, d, pz, M); body(w, d, pz, h, M)
    box((0, -d / 2 - gd / 2, pz / 2), (w + .2, gd, pz), M['stone'])
    gallery(w, -d / 2, gd, pz, 2.5, M, posts=4)
    hip_roof(0, 0, pz + h, w, d, 2.0, M, over=.45)
    # auvent de la galerie (pente plus douce, en tôle)
    z1, z2 = pz + h + .05, pz + 2.5
    poly([(-w / 2 - .3, -d / 2, z1), (w / 2 + .3, -d / 2, z1), (w / 2 + .3, -d / 2 - gd - .4, z2), (-w / 2 - .3, -d / 2 - gd - .4, z2)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
    for i in range(1, int((w + .6) / .42)):
        x = -w / 2 - .3 + i * .42; rib((x, -d / 2, z1 + .03), (x, -d / 2 - gd - .4, z2 + .03), M['roof'])
    lambrequin(-w / 2 - .3, w / 2 + .3, -d / 2 - gd - .42, z2, M)
    door(0, -d / 2, pz, 1.1, 2.2, M); steps(0, -d / 2 - gd, 3, 1.4, M, top=pz)
    for x in (-2.5, 2.5): door(x, -d / 2, pz, 1.0, 2.2, M)  # portes-fenêtres à persiennes sur la galerie
    for x in (-2.2, 0, 2.2): window(x, d / 2, pz + .8, .9, 1.2, M, '+y')
    for yy in (-1.2, 1.2):
        window(-w / 2, yy, pz + .8, .9, 1.25, M, '-x'); window(w / 2, yy, pz + .8, .9, 1.25, M, '+x')
    box((w / 2 + .35, d / 2 - .4, pz), (.5, .5, 1.2), M['metal'])  # citerne d'eau / compteur


def maison5(M):
    """maison créole à étage : rez en maçonnerie, étage en bois avec balcon-galerie, toit 4 pans avec chien-assis."""
    w, d, pz = 8.6, 6.6, .3
    h1, h2 = 3.0, 2.8
    plinth(w, d, pz, M)
    body(w, d, pz, h1, M, 'wall', plank=False)
    box((0, 0, pz + h1 + .08), (w + .3, d + .3, .16), M['trim'])  # bandeau d'étage
    body(w, d, pz + h1 + .16, h2, M)
    zt = pz + h1 + .16 + h2
    hip_roof(0, 0, zt, w, d, 2.3, M, over=.55)
    # chien-assis (lucarne) sur le pan avant
    bx, by, bz = 0, -d / 2 + 1.3, zt + .55
    box((bx, by, bz + .5), (1.4, 1.0, 1.0), M['wall']); window(bx, by - .5, bz + .15, .8, .75, M, shut=False)
    poly([(bx - .9, by - .65, bz + 1.0), (bx + .9, by - .65, bz + 1.0), (bx, by - .65, bz + 1.6), (bx - .9, by + .6, bz + 1.0), (bx + .9, by + .6, bz + 1.0), (bx, by + .6, bz + 1.6)],
         [(0, 1, 2), (0, 2, 5, 3), (1, 4, 5, 2), (2, 1, 0), (3, 5, 2, 0), (2, 5, 4, 1)], M['roof'])
    # balcon-galerie de l'étage
    yb = -d / 2
    box((0, yb - .8, pz + h1 + .1), (w - .4, 1.6, .16), M['deck'])
    for i in range(5):
        x = -w / 2 + .4 + i * (w - .8) / 4; box((x, yb - 1.5, pz + h1 + .18 + 1.25), (.14, .14, 2.5), M['trim'])
        box((x, yb - 1.5, pz + h1 / 2), (.22, .22, h1), M['trim'])  # poteaux du rez (portique)
    balustrade(-w / 2 + .3, w / 2 - .3, yb - 1.5, pz + h1 + .18, M)
    poly([(-w / 2, yb, zt - .1), (w / 2, yb, zt - .1), (w / 2, yb - 1.9, zt - .7), (-w / 2, yb - 1.9, zt - .7)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
    lambrequin(-w / 2, w / 2, yb - 1.92, zt - .7, M)
    lambrequin(-w / 2 - .55, w / 2 + .55, -d / 2 - .57, zt - .2 - .55 * 2.3 / 3.3, M, depth=.22)
    for x in (-2.8, 0, 2.8): door(x, -d / 2, pz + h1 + .16, 1.0, 2.2, M)
    door(1.2, -d / 2, pz, 1.1, 2.3, M, glass=True)
    for x in (-2.6, 3.2): window(x, -d / 2, pz + .9, 1.1, 1.35, M)
    for x in (-2.6, 0, 2.6):
        window(x, d / 2, pz + .9, 1.0, 1.3, M, '+y'); window(x, d / 2, pz + h1 + .9, 1.0, 1.2, M, '+y')
    for yy in (-1.6, 1.6):
        for zz in (pz + .9, pz + h1 + .9):
            window(-w / 2, yy, zz, .95, 1.25, M, '-x'); window(w / 2, yy, zz, .95, 1.25, M, '+x')
    steps(1.2, -d / 2 - 1.6, 2, 1.6, M, top=pz)


def villa(M, big=False, pergola=True):
    """villa antillaise contemporaine : béton blanc, grandes baies vitrées, terrasse couverte, toit 4 pans à grand débord."""
    w, d = (10.6, 6.4) if big else (9.0, 6.0)
    pz, h = .35, 3.1
    box((0, -.5, pz / 2), (w + 1.2, d + 1.4, pz), M['conc'])  # dalle + terrasse
    box((0, 0, pz + h / 2), (w, d, h), M['conc'])
    for sx in (-1, 1): box((sx * (w / 2 - .02), 0, pz + h / 2), (.06, d + .02, h), M['conc'])
    # baie vitrée coulissante en façade + aluminium
    box((-w * .12, -d / 2 - .02, pz + 1.25), (w * .55, .05, 2.5), M['glass'])
    for k in range(5): box((-w * .12 - w * .275 + k * w * .1375, -d / 2 - .05, pz + 1.25), (.06, .06, 2.5), M['metal'])
    box((-w * .12, -d / 2 - .05, pz + 2.52), (w * .55 + .1, .08, .08), M['metal'])
    door(w * .3, -d / 2, pz, 1.1, 2.3, M, glass=False)
    # claustras (brise-soleil verticaux) à côté de la porte
    for k in range(6): box((w * .42 - k * .14, -d / 2 - .25, pz + 1.5), (.06, .3, 3.0), M['wood'])
    # fenêtres sur les autres façades (allèges, volets roulants clairs)
    for x in (-w * .3, 0, w * .3):
        box((x, d / 2 + .02, pz + 1.6), (1.3, .05, 1.2), M['glass']); box((x, d / 2 + .06, pz + 2.3), (1.4, .1, .22), M['trim'])
    for yy in (-d * .25, d * .25):
        for sx in (-1, 1): box((sx * (w / 2 + .02), yy, pz + 1.6), (.05, 1.2, 1.2), M['glass']); box((sx * (w / 2 + .06), yy, pz + 2.3), (.1, 1.3, .22), M['trim'])
    zt = pz + h
    if big:  # étage en retrait avec balcon vitré
        w2, d2 = w * .62, d * .8
        box((-1.2, .2, zt + .1), (w + .4, d + .4, .2), M['trim'])
        box((-1.2, .4, zt + .2 + 1.45), (w2, d2, 2.9), M['wall'])
        box((-1.2, .4 - d2 / 2 - .02, zt + 1.5), (w2 * .8, .05, 2.3), M['glass'])
        for k in range(int(w2 * .8 / .9) + 1): box((-1.2 - w2 * .4 + k * .9, .4 - d2 / 2 - .05, zt + 1.5), (.05, .05, 2.3), M['metal'])
        box((-1.2, -d / 2 - .1, zt + .75), (w2 + 1, .04, 1.0), M['glassL']); box((-1.2, -d / 2 - .1, zt + 1.27), (w2 + 1, .08, .06), M['metal'])
        for yy in (-.6, 1.2):
            for sx in (-1, 1): box((-1.2 + sx * (w2 / 2 + .02), yy, zt + 1.7), (.05, 1.0, 1.1), M['glass'])
        hip_roof(-1.2, .4, zt + 3.1, w2, d2, 1.5, M, over=.7)
        # toit-terrasse de la partie basse : acrotère + garde-corps
        box((w / 2 - (w - w2) / 2 + .1, 0, zt + .45), (.15, d, .5), M['conc'])
    else:
        hip_roof(0, 0, zt, w, d, 1.7, M, over=.6)
    # terrasse couverte (pergola bois) côté avant gauche
    tw = w * .55
    if pergola:
     for x in (-w / 2 + .2, -w / 2 + tw):
        box((x, -d / 2 - 2.0, pz + 1.4), (.18, .18, 2.8), M['wood'])
     box((-w / 2 + tw / 2 + .1, -d / 2 - 2.0, pz + 2.85), (tw + .4, .2, .2), M['wood'])
     for k in range(int(tw / .5) + 1): box((-w / 2 + .2 + k * .5, -d / 2 - 1.0, pz + 3.0), (.08, 2.3, .14), M['wood'])
    # jardinières et lampes murales
    for x in (w * .3 - 1.2, w * .3 + 1.2): box((x, -d / 2 - .5, pz + .25), (.6, .6, .5), M['dark']); box((x, -d / 2 - .03, pz + 2.2), (.15, .08, .25), M['metal'])


def gable_roof(cx, cy, z0, w, d, h, M, over=.4, th=.1, tin=True):
    """toit à deux pans (faîtage le long de x) en tôle, pignons fermés couleur mur."""
    W, D = w / 2 + over, d / 2 + over; k = h / (d / 2); ze = z0 - over * k
    for dz, mm, rev in ((0, M['roof'], False), (-th, M['trim'], True)):
        for sg in (-1, 1):
            f = [(cx - W, cy + sg * D, ze + dz), (cx + W, cy + sg * D, ze + dz), (cx + W, cy, z0 + h + dz), (cx - W, cy, z0 + h + dz)]
            if (sg < 0) == rev: f = list(reversed(f))
            poly(f, [(0, 1, 2, 3)], mm)
    for sx in (-1, 1):  # pignons
        poly([(cx + sx * w / 2, cy - d / 2, z0), (cx + sx * w / 2, cy + d / 2, z0), (cx + sx * w / 2, cy, z0 + h)], [(0, 1, 2), (2, 1, 0)], M['wall'])
        box((cx + sx * (W - .02), cy, (ze + z0 + h) / 2), (.06, .12, .12), M['trim'])  # planche de rive (simplifiée)
    box((cx, cy, z0 + h + .05), (2 * W, .2, .1), M['metal'])
    if tin:
        for sg in (-1, 1):
            n = int(2 * W / .42)
            for i in range(1, n):
                x = cx - W + i * .42; rib((x, cy + sg * D, ze + .03), (x, cy, z0 + h + .03), M['roof'])
    box((cx, cy - D - .06, ze - .05), (2 * W, .14, .12), M['gutter'])


def ticase1(M):
    """ti-case : toute petite case en bois sur plots de pierre, toit à deux pans, appentis cuisine, une porte et une fenêtre."""
    w, d, pz, h = 4.6, 3.4, .5, 2.4
    for sx in (-1, 0, 1):
        for sy in (-1, 1): box((sx * (w / 2 - .25), sy * (d / 2 - .25), pz / 2), (.35, .35, pz), M['stone'])
    box((0, 0, pz - .06), (w + .1, d + .1, .12), M['wood'])
    body(w, d, pz, h, M)
    gable_roof(0, 0, pz + h, w, d, 1.3, M, over=.35)
    door(-.8, -d / 2, pz, .9, 2.0, M); steps(-.8, -d / 2 - .02, 3, 1.1, M, top=pz)
    window(1.1, -d / 2, pz + .8, .9, 1.0, M); window(0, d / 2, pz + .8, .9, 1.0, M, '+y'); window(-w / 2, 0, pz + .8, .8, 1.0, M, '-x')
    # appentis (petite cuisine) côté est, toit en tôle à une pente
    box((w / 2 + .9, .3, pz + 1.0), (1.8, 2.2, 2.0), M['wall']); planks(-.8, 1.4, w / 2 + 1.8, pz, pz + 2.0, M, '+x')
    poly([(w / 2, -.9, pz + 2.35), (w / 2 + 2.0, -.9, pz + 2.0), (w / 2 + 2.0, 1.5, pz + 2.0), (w / 2, 1.5, pz + 2.35)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
    window(w / 2 + 1.8, .3, pz + .9, .7, .8, M, '+x', shut=True)
    box((w / 2 + .5, -d / 2 - .4, .5), (.7, .7, 1.0), M['metal'])  # fût / citerne d'eau de pluie
    cyl((-w / 2 - .5, d / 2 - .4, 0), .45, 1.1, M['shut'], 10)


def bungalow2(M):
    """petit bungalow créole peint, toit à deux pans, auvent en façade sur poteaux, persiennes."""
    w, d, pz, h = 6.4, 4.8, .45, 2.6
    plinth(w, d, pz, M); body(w, d, pz, h, M)
    gable_roof(0, 0, pz + h, w, d, 1.6, M, over=.45)
    # auvent de l'entrée
    box((0, -d / 2 - .9, pz / 2), (2.8, 1.8, pz), M['stone'])
    for x in (-1.25, 1.25): box((x, -d / 2 - 1.65, pz + 1.15), (.14, .14, 2.3), M['trim'])
    poly([(-1.6, -d / 2, pz + 2.55), (1.6, -d / 2, pz + 2.55), (1.6, -d / 2 - 1.9, pz + 2.25), (-1.6, -d / 2 - 1.9, pz + 2.25)], [(0, 1, 2, 3), (3, 2, 1, 0)], M['roof'])
    lambrequin(-1.6, 1.6, -d / 2 - 1.92, pz + 2.25, M, depth=.22)
    door(0, -d / 2, pz, 1.0, 2.1, M); steps(0, -d / 2 - 1.8, 2, 1.4, M, top=pz)
    for x in (-2.1, 2.1): window(x, -d / 2, pz + .8, .95, 1.15, M)
    for x in (-1.6, 1.6): window(x, d / 2, pz + .8, .9, 1.1, M, '+y')
    for sx, f in ((-1, '-x'), (1, '+x')): window(sx * w / 2, 0, pz + .8, .9, 1.1, M, f)
    box((w / 2 + .3, d / 2 - .5, pz), (.4, .4, .9), M['metal'])


def stilts(w, d, h, M, deck=None):
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * (w / 2 - .2), sy * (d / 2 - .2), 0), .13, h, M['wood'], 8)
    if deck:
        dw, dd, dy = deck
        for sx in (-1, 1):
            for sy in (-1, 1): cyl((sx * (dw / 2 - .15), dy + sy * (dd / 2 - .15), 0), .11, h, M['wood'], 8)
        box((0, dy, h - .06), (dw, dd, .12), M['deck'])


def cabane_b1(M):
    """cabane de plage sur pilotis : bois brut, toit 4 pans en tôle, échelle-escalier, petite terrasse."""
    w, d, ph, h = 3.4, 3.0, .9, 2.2
    stilts(w, d, ph, M, deck=(3.8, 4.6, -.5))
    box((0, .2, ph + h / 2), (w, d, h), M['wood'])
    planks(-w / 2, w / 2, .2 - d / 2, ph, ph + h, M, '-y'); planks(-w / 2, w / 2, .2 + d / 2, ph, ph + h, M, '+y')
    hip_roof(0, .2, ph + h, w, d, 1.2, M, over=.4)
    door(-.6, .2 - d / 2, ph, .8, 1.9, M); window(.8, .2 - d / 2, ph + .8, .7, .7, M)
    window(0, .2 + d / 2, ph + .8, .7, .7, M, '+y')
    balustrade(-1.9, 1.9, -2.75, ph, M, h=.8, step=.3, gap=(-1.2, .0))
    steps(-.6, -2.8, 3, .9, M, rise=.25, run=.32, top=ph)


def bungalow_b2(M):
    """bungalow de plage sur pilotis avec grande terrasse et garde-corps blanc, toit à deux pans."""
    w, d, ph, h = 5.8, 4.0, .8, 2.6
    stilts(w, d, ph, M, deck=(7.2, 6.4, -.9))
    body(w, d, ph, h, M)
    box((0, 0, ph + h / 2), (w - .02, d - .02, h), M['wall'])
    gable_roof(0, 0, ph + h, w, d, 1.5, M, over=.5)
    door(0, -d / 2, ph, 1.0, 2.1, M, glass=True)
    for x in (-1.9, 1.9): window(x, -d / 2, ph + .8, 1.1, 1.0, M)
    for x in (-1.6, 1.6): window(x, d / 2, ph + .8, .9, 1.0, M, '+y')
    balustrade(-3.5, 3.5, -4.0, ph, M, h=.85, step=.3, gap=(-.6, .6))
    balustrade(-4.0, -d / 2, -3.5, ph, M, h=.85, step=.3, face='x'); balustrade(-4.0, -d / 2, 3.5, ph, M, h=.85, step=.3, face='x')
    steps(0, -4.05, 3, 1.2, M, rise=.24, run=.32, top=ph)
    # parasol + transat sur la terrasse
    cyl((2.4, -3.0, ph), .04, 2.0, M['trim'], 6)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=1.1, radius2=.05, depth=.45); bmesh.ops.translate(bm, verts=bm.verts, vec=(2.4, -3.0, ph + 2.1)); P.append(obj_from_bm('p', bm, M['shut'], smooth=False))


def build():
    reset(); M = materials(); objs = []; global P
    for i, (name, fn) in enumerate([('ticase1', ticase1), ('bungalow2', bungalow2), ('cabane_b1', cabane_b1), ('bungalow_b2', bungalow_b2), ('case3', case3), ('case4', case4), ('maison5', maison5), ('villa6', lambda m: villa(m)), ('villa7', lambda m: villa(m, pergola=False)), ('villa8', lambda m: villa(m, big=True, pergola=False))]):
        P = []; fn(M); o = join(P, name); o.location.x = i * 16
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        print(name, len(o.data.polygons), 'faces')
        objs.append(o)
    export(os.path.join(OUT, 'houses.glb'), objs)


if __name__ == '__main__':
    build()
