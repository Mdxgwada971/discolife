# Discolife — monuments de la ville (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/landmarks.py   → public/models/landmarks.glb
# Objets : roue_base, roue_spin, kiosque, statue, piscine, phare.
# Repère : 1 unité = 1 m, Z haut dans Blender (Y haut dans le jeu), façade vers -Y de Blender.
# Origine = centre de l'emprise au sol (z=0), SAUF roue_spin : origine exactement au centre de l'axe
# (hauteur AXLE ci-dessous), l'axe de rotation est l'axe Y local de Blender (= axe Z du jeu après export Y-up).
# roue_spin est exportée avec location (0, 0, AXLE) : placer roue_spin à la même position que roue_base + AXLE en hauteur.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, join, set_origin, export, OUT

AXLE = 14.5      # hauteur de l'axe de la grande roue (m)
R_OUT = 12.0     # rayon extérieur de la jante
R_IN = 11.2      # rayon intérieur de la jante
R_PIV = 11.6     # rayon des pivots des nacelles
RIM_Y = 1.2      # demi-largeur de la roue (les deux flasques à y = ±RIM_Y)
N_CAB = 16


def materials():
    M = dict(
        steel=mat('steel', hexc('#e9ecef'), .35, .7), paint=mat('paint', hexc('#c8323a'), .5, .3), iron=mat('iron', hexc('#24443a'), .45, .6),
        dark=mat('dark', hexc('#2c2a28'), .8), conc=mat('conc', hexc('#cfcac0'), .95), stone=mat('stone', hexc('#b9ad98'), .95),
        stone2=mat('stone2', hexc('#8e8576'), .95), wood=mat('wood', hexc('#9a6a3e'), .85), white=mat('white', hexc('#f6f5f0'), .6),
        red=mat('red', hexc('#c62a2a'), .55), blue=mat('blue', hexc('#2f6fb3'), .5), yellow=mat('yellow', hexc('#f3c623'), .6),
        gold=mat('gold', hexc('#e2b13c'), .28, 1.0), tile=mat('tile', hexc('#eeeae0'), .5), pooltile=mat('pooltile', hexc('#3fb7c9'), .3),
        water=mat('water', hexc('#2fc4d6'), .05, .1), roof=mat('roof', hexc('#3d7a5c'), .45, .55), canvas=mat('canvas', hexc('#f08a24'), .9),
        cab1=mat('cab1', hexc('#e63946'), .45, .2), cab2=mat('cab2', hexc('#2a9df4'), .45, .2), cab3=mat('cab3', hexc('#ffd23f'), .45, .2),
        light=mat('light', hexc('#fff3c4'), .3, 0, emit=hexc('#ffe9a0')), lamp=mat('lamp', hexc('#fff6d0'), .2, 0, emit=hexc('#fff2b0')),
        glass=mat('glass', hexc('#bfe3ef'), .05, .2),
    )
    g = M['glass'].node_tree.nodes['Principled BSDF']; g.inputs['Alpha'].default_value = .35
    try: M['glass'].surface_render_method = 'BLENDED'
    except Exception: pass
    w = M['water'].node_tree.nodes['Principled BSDF']; w.inputs['Alpha'].default_value = .85
    try: M['water'].surface_render_method = 'BLENDED'
    except Exception: pass
    return M


P = []


def _add(bm, m, smooth=False):
    P.append(obj_from_bm('p', bm, m, smooth=smooth))


def box(c, s, m, rz=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if rz: bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c); _add(bm, m)


def cyl(c, r, h, m, seg=12, r2=None, smooth=True):
    """cylindre / tronc de cône vertical, base en c."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(c[0], c[1], c[2] + h / 2)); _add(bm, m, smooth)


def rod(a, b, r, m, seg=6, square=False):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length
    bm = bmesh.new()
    if square:
        bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(2 * r, 2 * r, L), verts=bm.verts)
    else:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=L)
    up = 'Y' if abs(d.normalized().y) < .99 else 'X'
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ d.normalized().to_track_quat('Z', up).to_matrix().to_4x4(), verts=bm.verts)
    _add(bm, m, smooth=not square)


def ball(c, r, m, seg=(12, 8), sc=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * sc[0], v.co.y * sc[1], v.co.z * sc[2])) + Vector(c)
    _add(bm, m, True)


def ring(center, R, r, m, axis='Y', segs=48, rseg=6, square=False):
    """tore : axe 'Y' → cercle dans le plan XZ ; axe 'Z' → cercle horizontal."""
    cx, cy, cz = center; bm = bmesh.new(); rows = []
    ax = Vector((0, 1, 0)) if axis == 'Y' else Vector((0, 0, 1))
    rs = 4 if square else rseg
    for i in range(segs):
        a = 2 * math.pi * i / segs
        rad = Vector((math.cos(a), 0, math.sin(a))) if axis == 'Y' else Vector((math.cos(a), math.sin(a), 0))
        ctr = Vector(center) + rad * R; row = []
        for j in range(rs):
            b = 2 * math.pi * j / rs + (math.pi / 4 if square else 0)
            row.append(bm.verts.new(ctr + (rad * math.cos(b) + ax * math.sin(b)) * r))
        rows.append(row)
    for i in range(segs):
        r0, r1 = rows[i], rows[(i + 1) % segs]
        for j in range(rs):
            bm.faces.new((r0[j], r1[j], r1[(j + 1) % rs], r0[(j + 1) % rs]))
    bm.normal_update(); _add(bm, m, not square)


def lathe(profile, m, seg=16, rot=0.0, smooth=False, c=(0, 0, 0)):
    """révolution d'un profil [(r, z)...] autour de Z ; r=0 → pointe."""
    bm = bmesh.new(); rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((c[0], c[1], c[2] + z))])
        else:
            rings.append([bm.verts.new((c[0] + r * math.cos(rot + 2 * math.pi * i / seg), c[1] + r * math.sin(rot + 2 * math.pi * i / seg), c[2] + z)) for i in range(seg)])
    for k in range(len(rings) - 1):
        A, B = rings[k], rings[k + 1]
        for i in range(seg):
            i2 = (i + 1) % seg
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: bm.faces.new((A[0], B[i], B[i2]))
            elif len(B) == 1: bm.faces.new((A[i], A[i2], B[0]))
            else: bm.faces.new((A[i], A[i2], B[i2], B[i]))
    for R_ in (rings[0], rings[-1]):  # bouchons
        if len(R_) > 2:
            try: bm.faces.new(R_)
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); _add(bm, m, smooth)


def finish(name, origin=None):
    global P
    o = join(P, name); P = []
    if origin is not None: set_origin(o, origin)
    me = o.data; me.name = name
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
    return o


# =====================================================================================
# Grande roue
# =====================================================================================
def roue_base(M):
    # pieds en A (de chaque côté de la roue), en treillis
    for sy in (-1, 1):
        top = Vector((0, sy * 1.75, AXLE))
        feet = [Vector((-5.6, sy * 3.0, 0)), Vector((5.6, sy * 3.0, 0))]
        for f in feet:
            rod(f, top, .22, M['steel'], seg=8)
            box((f.x, f.y, .15), (1.0, 1.0, .3), M['conc'])  # massif béton
        # traverses horizontales + croisillons entre les deux jambes
        prev = None
        for k, t in enumerate((.12, .3, .48, .66, .82)):
            a = feet[0].lerp(top, t); b = feet[1].lerp(top, t)
            rod(a, b, .09, M['steel'], seg=6)
            if prev is not None:
                rod(prev[0], b, .06, M['steel'], seg=6); rod(prev[1], a, .06, M['steel'], seg=6)
            prev = (a, b)
        # palier de l'axe
        box((0, sy * 1.75, AXLE), (.9, .7, .9), M['paint'])
    # entretoises reliant les deux A (derrière la roue seulement en bas, pour ne pas toucher les nacelles)
    for sx in (-1, 1):
        rod((sx * 5.6, -3.0, .6), (sx * 5.6, 3.0, .6), .1, M['steel'])
    # axe fixe
    rod((0, -2.15, AXLE), (0, 2.15, AXLE), .32, M['dark'], seg=12)
    # plate-forme d'embarquement
    box((0, 0, .25), (7.0, 4.6, .5), M['wood'])
    box((0, 0, .05), (7.3, 4.9, .1), M['conc'])
    for i in range(3):  # escalier vers l'avant (-Y)
        box((0, -2.3 - .3 * (i + 1) + .15, .5 - .17 * (i + 1) + .085), (2.4, .3, .17), M['wood'])
    # garde-corps rouge et blanc autour de la plate-forme (ouverture devant)
    pts = [(-3.5, -2.3), (-3.5, 2.3), (3.5, 2.3), (3.5, -2.3)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        rod((x0, y0, 1.45), (x1, y1, 1.45), .04, M['paint'])
        rod((x0, y0, 1.0), (x1, y1, 1.0), .03, M['white'])
    for x0 in (-3.5, 3.5):
        rod((x0, -2.3, 1.45), (x0 / abs(x0) * 1.3, -2.3, 1.45), .04, M['paint'])
    for x, y in [(-3.5, -2.3), (-3.5, 0), (-3.5, 2.3), (0, 2.3), (3.5, 2.3), (3.5, 0), (3.5, -2.3), (-1.3, -2.3), (1.3, -2.3)]:
        cyl((x, y, .5), .05, 1.0, M['white'], 6)
    # guichet (cabine à tickets) rayé à l'avant gauche
    bx, by = -5.2, -4.2
    box((bx, by, 1.25), (1.8, 1.5, 2.5), M['white'])
    for k in range(4):
        box((bx - .68 + k * .45, by - .76, 1.25), (.2, .04, 2.5), M['red'])
    box((bx, by - .77, 1.45), (1.1, .05, .6), M['glass'])
    box((bx, by - .9, 1.05), (1.3, .35, .06), M['wood'])  # comptoir
    box((bx, by, 2.6), (2.2, 1.9, .14), M['paint'])
    cyl((bx, by, 2.67), 1.25, .55, M['red'], 4, r2=.05, smooth=False)
    box((bx, by - .97, 2.25), (1.6, .06, .45), M['yellow'])  # enseigne « TICKETS »
    # lampadaires
    for x in (-3.3, 3.3):
        cyl((x, -2.9, 0), .06, 3.2, M['iron'], 6); ball((x, -2.9, 3.3), .2, M['light'], (8, 6))


def roue_spin(M):
    C = Vector((0, 0, AXLE))
    # moyeu
    rod(C + Vector((0, -1.1, 0)), C + Vector((0, 1.1, 0)), .85, M['paint'], seg=16)
    for sy in (-1, 1):
        rod(C + Vector((0, sy * 1.1, 0)), C + Vector((0, sy * 1.3, 0)), .55, M['steel'], seg=16)
    for sy in (-1, 1):
        y = sy * RIM_Y
        ring((0, y, AXLE), R_OUT, .13, M['steel'], segs=64, rseg=6)
        ring((0, y, AXLE), R_IN, .1, M['steel'], segs=64, rseg=6)
        ring((0, y, AXLE), 5.0, .07, M['steel'], segs=32, rseg=5)
        for i in range(N_CAB):
            a = 2 * math.pi * i / N_CAB; a2 = 2 * math.pi * (i + .5) / N_CAB
            d = Vector((math.cos(a), 0, math.sin(a))); d2 = Vector((math.cos(a2), 0, math.sin(a2)))
            # rayons (câbles/tubes) depuis le moyeu, légèrement croisés
            rod(C + Vector((0, sy * .95, 0)) + d * .8, C + Vector((0, y, 0)) + d2 * R_IN, .045, M['steel'], seg=5)
            rod(C + Vector((0, sy * .95, 0)) + d2 * .8, C + Vector((0, y, 0)) + d * R_IN, .045, M['steel'], seg=5)
            # treillis en zigzag entre jante intérieure et extérieure
            rod(C + Vector((0, y, 0)) + d * R_IN, C + Vector((0, y, 0)) + d2 * R_OUT, .05, M['steel'], seg=4)
            rod(C + Vector((0, y, 0)) + d2 * R_OUT, C + Vector((0, y, 0)) + Vector((math.cos(a + 2 * math.pi / N_CAB), 0, math.sin(a + 2 * math.pi / N_CAB))) * R_IN, .05, M['steel'], seg=4)
        # ampoules sur la jante extérieure
        for k in range(48):
            a = 2 * math.pi * (k + .25) / 48
            p = C + Vector((math.cos(a) * (R_OUT + .17), y, math.sin(a) * (R_OUT + .17)))
            box(p, (.14, .14, .14), M['light'])
    # nacelles
    for i in range(N_CAB):
        a = 2 * math.pi * i / N_CAB
        pv = C + Vector((math.cos(a), 0, math.sin(a))) * R_PIV
        rod(pv + Vector((0, -RIM_Y, 0)), pv + Vector((0, RIM_Y, 0)), .07, M['steel'], seg=6)  # barre de pivot
        cm = M[('cab1', 'cab2', 'cab3')[i % 3]]
        x, y, z = pv
        for sy in (-1, 1):
            rod((x, sy * .55, z), (x, sy * .55, z - .5), .035, M['steel'], seg=4)  # suspentes
        cyl((x, y, z - .62), 1.0, .4, cm, 8, r2=.12, smooth=False)                # toit pyramidal
        box((x, y, z - .66), (1.7, 1.7, .1), M['white'])                          # avant-toit
        for px in (-.75, .75):
            for py in (-.75, .75):
                cyl((x + px, y + py, z - 1.55), .035, .9, M['white'], 4)          # montants
        box((x, y, z - 1.85), (1.6, 1.6, .7), cm)                                 # caisse
        box((x, y, z - 2.22), (1.65, 1.65, .06), M['dark'])                       # plancher
        box((x, y - .82, z - 1.55), (1.62, .04, .08), M['white'])                 # liseré
        box((x, y + .45, z - 1.75), (1.3, .4, .12), M['wood'])                    # banquette


# =====================================================================================
# Kiosque à musique
# =====================================================================================
def kiosque(M):
    rot = math.pi / 8  # côté plat face à -Y
    lathe([(4.0, 0), (4.0, .85), (4.15, .85), (4.15, 1.0), (0, 1.0)], M['stone'], 8, rot)  # soubassement
    lathe([(4.05, .0), (4.05, .12), (0, .12)], M['stone2'], 8, rot)
    # escalier avant (5 marches)
    apo = 4.0
    for k in range(4):
        h = .8 - .2 * k
        box((0, -apo - .3 * k - .15, h / 2), (2.2, .3, h), M['stone'])
    for sx in (-1, 1):  # murets de l'escalier
        box((sx * 1.25, -apo - .75, .45), (.3, 1.5, .9), M['stone2'])
        ball((sx * 1.25, -apo - 1.45, 1.0), .14, M['iron'], (8, 6))
    # colonnes en fonte (8) avec chapiteau et base
    Rc = 3.55
    cols = []
    for i in range(8):
        a = rot + 2 * math.pi * i / 8  # colonnes aux angles de l'octogone
        p = (Rc / math.cos(math.pi / 8) * math.cos(a), Rc / math.cos(math.pi / 8) * math.sin(a))
        cols.append(p)
        cyl((p[0], p[1], 1.0), .14, .2, M['iron'], 8)
        cyl((p[0], p[1], 1.2), .075, 3.0, M['iron'], 8)
        cyl((p[0], p[1], 4.05), .08, .25, M['iron'], 8, r2=.17)
    for i in range(8):
        p0, p1 = Vector((*cols[i], 0)), Vector((*cols[(i + 1) % 8], 0))
        mid = (p0 + p1) / 2
        front = mid.y < -3 and abs(mid.x) < 1
        # architrave + frise blanche
        rod(p0 + Vector((0, 0, 4.3)), p1 + Vector((0, 0, 4.3)), .09, M['iron'], square=True)
        rod(p0 + Vector((0, 0, 4.05)), p1 + Vector((0, 0, 4.05)), .04, M['iron'], square=True)
        n = 9
        for k in range(1, n):  # arcs de frise : petits barreaux en éventail
            q = p0.lerp(p1, k / n)
            hgt = .25 * (1 - abs(k / n - .5) * 2) ** .5
            rod(q + Vector((0, 0, 4.3)), q + Vector((0, 0, 4.3 - .08 - hgt)), .018, M['iron'], square=True)
        for t in (.12, .88):  # consoles d'angle
            q = p0.lerp(p1, t); e = p0 if t < .5 else p1
            rod(e + Vector((0, 0, 3.7)), q + Vector((0, 0, 4.28)), .025, M['iron'], square=True)
        if front: continue
        # garde-corps en fonte
        rod(p0 + Vector((0, 0, 2.05)), p1 + Vector((0, 0, 2.05)), .05, M['iron'], square=True)
        rod(p0 + Vector((0, 0, 1.15)), p1 + Vector((0, 0, 1.15)), .035, M['iron'], square=True)
        L = (p1 - p0).length; nb = int(L / .17)
        for k in range(1, nb):
            q = p0.lerp(p1, k / nb)
            rod(q + Vector((0, 0, 1.15)), q + Vector((0, 0, 2.05)), .014 if k % 2 else .022, M['iron'], square=True)
    # plancher bois
    lathe([(3.85, 1.0), (3.85, 1.04), (0, 1.04)], M['wood'], 8, rot)
    # toit pagode : pan concave en tôle, tambour, dôme bulbeux, épi doré
    prof = [(0, 4.38), (4.55, 4.38)]
    for k in range(7):
        t = k / 6
        prof.append((4.55 - 3.35 * (1 - (1 - t) ** 1.8), 4.48 + 1.55 * t))
    lathe([(4.55, 4.38), (0, 4.38)], M['white'], 8, rot + 0)  # sous-face
    lathe([(4.55, 4.38), (4.6, 4.48)] + prof[3:] + [(0, 6.03)], M['roof'], 8, rot)
    lathe([(4.6, 4.3), (4.6, 4.5), (4.5, 4.5), (4.5, 4.3)], M['white'], 8, rot)  # bandeau de rive
    lathe([(1.05, 5.9), (1.05, 6.35), (1.25, 6.35), (1.25, 6.45)], M['white'], 8, rot)  # tambour/lanterneau
    for i in range(8):
        a = rot + 2 * math.pi * (i + .5) / 8
        box((1.02 * math.cos(a), 1.02 * math.sin(a), 6.12), (.08, .08, .45), M['iron'])
    dome = [(1.25, 6.45)]
    for k in range(1, 8):
        t = k / 8
        dome.append((1.25 * math.sin(math.pi * (1 - t) * .62 + .2) * (1 - t ** 3) + .02, 6.45 + .85 * t))
    dome.append((0, 7.3))
    lathe(dome, M['roof'], 8, rot)
    ball((0, 0, 7.35), .1, M['gold'], (8, 6))
    cyl((0, 0, 7.4), .03, .4, M['gold'], 6, r2=.005)


# =====================================================================================
# Statue dorée
# =====================================================================================
def statue(M):
    # socle à degrés
    box((0, 0, .175), (3.0, 3.0, .35), M['stone2'])
    box((0, 0, .5), (2.5, 2.5, .3), M['stone'])
    box((0, 0, .75), (1.95, 1.95, .2), M['stone'])
    box((0, 0, 1.5), (1.6, 1.6, 1.3), M['stone'])
    box((0, 0, 2.22), (1.95, 1.95, .14), M['stone'])
    box((0, 0, 2.36), (1.75, 1.75, .14), M['stone2'])
    box((0, -.81, 1.55), (.9, .03, .5), M['gold'])  # plaque
    z0 = 2.43
    G = M['gold']
    box((0, .05, z0 + .06), (1.1, .9, .12), G)  # terrasse de bronze
    # jambes (pied gauche en avant)
    for sx, fy in ((-1, -.18), (1, .1)):
        x = sx * .17
        rod((x, fy, z0 + .15), (x * .9, fy * .5, z0 + .85), .13, G, seg=10)   # tibia
        rod((x * .9, fy * .5, z0 + .85), (x * .8, 0, z0 + 1.45), .16, G, seg=10)  # cuisse
        box((x, fy - .1, z0 + .17), (.18, .36, .1), G)                          # pied
    ball((0, 0, z0 + 1.5), .3, G, (12, 8), (1.1, .75, .55))                    # bassin
    # torse (taille fine, épaules larges)
    lathe([(.0, z0 + 1.45), (.27, z0 + 1.5), (.25, z0 + 1.75), (.32, z0 + 2.05), (.38, z0 + 2.25), (.3, z0 + 2.4), (0, z0 + 2.44)], G, 12, smooth=True)
    ball((0, 0, z0 + 2.48), .08, G, (8, 6), (1, 1, 1.4))                       # cou
    ball((0, -.01, z0 + 2.68), .15, G, (12, 8), (.9, 1.0, 1.15))               # tête
    # bras droit le long du corps, poing serré
    rod((.38, 0, z0 + 2.28), (.45, .03, z0 + 1.86), .075, G, seg=8)
    rod((.45, .03, z0 + 1.86), (.47, -.05, z0 + 1.5), .065, G, seg=8)
    ball((.47, -.06, z0 + 1.43), .08, G, (8, 6))
    # bras gauche levé vers le ciel, poing fermé
    rod((-.38, 0, z0 + 2.3), (-.5, -.04, z0 + 2.72), .08, G, seg=8)
    rod((-.5, -.04, z0 + 2.72), (-.52, -.08, z0 + 3.2), .068, G, seg=8)
    ball((-.52, -.08, z0 + 3.3), .095, G, (8, 6), (1, 1, 1.15))
    # épaules
    for sx in (-1, 1): ball((sx * .36, 0, z0 + 2.29), .11, G, (8, 6))
    # chaîne brisée pendant au poignet levé (maillons)
    for k in range(3):
        ring((-.52 + .04 * k, -.08, z0 + 3.12 - .1 * k), .045, .012, G, axis='Y' if k % 2 else 'Z', segs=8, rseg=4)
    # drapé (pagne) autour de la taille
    lathe([(.31, z0 + 1.62), (.36, z0 + 1.4), (.34, z0 + 1.25), (0, z0 + 1.25)], G, 12, smooth=True)


# =====================================================================================
# Piscine municipale
# =====================================================================================
def piscine(M):
    W, D = 22.0, 12.0
    px0, px1, py0, py1 = -8.0, 8.0, -3.5, 2.5   # bassin 16 × 6 m
    dz = .2
    # plage carrelée (4 bandes autour du bassin)
    box(((-W / 2 + px0) / 2, 0, dz / 2), (px0 + W / 2, D, dz), M['tile'])
    box(((W / 2 + px1) / 2, 0, dz / 2), (W / 2 - px1, D, dz), M['tile'])
    box((0, (-D / 2 + py0) / 2, dz / 2), (px1 - px0, py0 + D / 2, dz), M['tile'])
    box((0, (D / 2 + py1) / 2, dz / 2), (px1 - px0, D / 2 - py1, dz), M['tile'])
    # margelle blanche
    for (c, s) in [((0, py0 - .15, .22), (px1 - px0 + .6, .3, .04)), ((0, py1 + .15, .22), (px1 - px0 + .6, .3, .04)),
                   ((px0 - .15, (py0 + py1) / 2, .22), (.3, py1 - py0, .04)), ((px1 + .15, (py0 + py1) / 2, .22), (.3, py1 - py0, .04))]:
        box(c, s, M['white'])
    # parois du bassin (faïence) et eau
    cx, cy = (px0 + px1) / 2, (py0 + py1) / 2
    box((cx, cy, .05), (px1 - px0, py1 - py0, .1), M['pooltile'])  # fond (visible sous l'eau)
    for (c, s) in [((cx, py0 + .01, .15), (px1 - px0, .02, .1)), ((cx, py1 - .01, .15), (px1 - px0, .02, .1)),
                   ((px0 + .01, cy, .15), (.02, py1 - py0, .1)), ((px1 - .01, cy, .15), (.02, py1 - py0, .1))]:
        box(c, s, M['pooltile'])
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in [(px0, py0, .15), (px1, py0, .15), (px1, py1, .15), (px0, py1, .15)]]
    bm.faces.new(v); _add(bm, M['water'])
    # lignes d'eau (bouées rouges et blanches)
    for ly in (py0 + 2, py0 + 4):
        n = 32
        for k in range(n):
            a = px0 + (px1 - px0) * k / n; b = px0 + (px1 - px0) * (k + 1) / n
            rod((a + .02, ly, .17), (b - .02, ly, .17), .07, M['red' if (k // 2) % 2 else 'white'], seg=6)
        for x in (px0 - .1, px1 + .1): cyl((x, ly, .2), .05, .1, M['steel'], 6)
    # échelles (deux mains courantes inox recourbées)
    for (lx, edge, sg) in ((-6.0, py1, 1), (6.0, py0, -1)):
        for dx in (-.28, .28):
            pts = [(lx + dx, edge + sg * .55, .2), (lx + dx, edge + sg * .45, .95), (lx + dx, edge + sg * .2, 1.12),
                   (lx + dx, edge - sg * .05, 1.0), (lx + dx, edge - sg * .12, .6), (lx + dx, edge - sg * .12, .1)]
            for a, b in zip(pts, pts[1:]): rod(a, b, .025, M['steel'], seg=6)
        box((lx, edge - sg * .12, .12), (.56, .08, .03), M['steel'])
    # plongeoir (petit tremplin d'1 m) en bout de bassin, côté +X
    box((10.0, -.5, .55), (.8, .8, .7), M['blue'])
    box((10.3, -.5, .95), (.3, .6, .1), M['blue'])
    box((8.9, -.5, .93), (3.2, .5, .06), M['white'])
    box((7.33, -.5, .93), (.06, .5, .06), M['red'])
    for sy in (-1, 1): rod((10.4, -.5 + sy * .35, .2), (10.4, -.5 + sy * .35, 1.5), .03, M['steel'])
    # chaise de maître-nageur, côté -X
    lx, ly = -9.6, -.5
    for ax in (-.35, .35):
        for ay in (-.3, .3): rod((lx + ax, ly + ay, .2), (lx + ax * .6, ly + ay * .6, 2.0), .04, M['white'])
    box((lx, ly, 2.02), (.6, .55, .06), M['red']); box((lx, ly + .3, 2.35), (.6, .06, .6), M['red'])
    cyl((lx + .7, ly - .3, .2), .02, 2.1, M['steel'], 6); ball((lx + .7, ly - .3, 2.3), .25, M['red'], (8, 6), (1, .3, 1))
    # transats sur la plage arrière + parasols
    for i, x in enumerate((-7.5, -5.5, -2.0, 0.0, 3.5, 5.5)):
        y = 4.4; z = .2
        box((x, y - .15, z + .3), (.65, 1.4, .06), M['white'])
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(.65, .7, .06), verts=bm.verts)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-.75, 3, 'X'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y + .8, z + .53)); _add(bm, M['white'])
        box((x, y - .15, z + .34), (.55, 1.3, .03), M['blue' if i % 2 else 'yellow'])
        for ly_ in (-.75, .65):
            for sx in (-.28, .28): box((x + sx, y + ly_, z + .14), (.05, .05, .28), M['white'])
    for x in (-3.75, 1.75, 7.3):
        cyl((x, 4.6, .2), .04, 2.4, M['white'], 6)
        cyl((x, 4.6, 2.35), 1.5, .45, M['canvas'], 8, r2=.06, smooth=False)
    # douche de plage
    cyl((-9.6, 4.5, .2), .05, 2.2, M['steel'], 6); rod((-9.6, 4.5, 2.4), (-9.6, 4.1, 2.4), .04, M['steel']); cyl((-9.6, 4.1, 2.28), .1, .08, M['steel'], 8)
    # clôture basse (portail ouvert au milieu de l'avant)
    hw, hd = W / 2 - .1, D / 2 - .1
    segs = [((-hw, -hd), (-1.3, -hd)), ((1.3, -hd), (hw, -hd)), ((hw, -hd), (hw, hd)), ((hw, hd), (-hw, hd)), ((-hw, hd), (-hw, -hd))]
    for (a, b) in segs:
        A, B = Vector((*a, 0)), Vector((*b, 0))
        for zz in (.6, 1.1): rod(A + Vector((0, 0, zz)), B + Vector((0, 0, zz)), .025, M['white'], seg=5)
        n = max(1, int((B - A).length / 2.0))
        for k in range(n + 1):
            q = A.lerp(B, k / n); box((q.x, q.y, .2 + .475), (.07, .07, .95), M['white'])
    # panneau d'entrée
    for sx in (-1.3, 1.3): cyl((sx, -hd, .2), .06, 2.6, M['blue'], 8)
    box((0, -hd, 2.6), (2.8, .08, .45), M['blue'])


# =====================================================================================
# Phare
# =====================================================================================
def phare(M):
    seg = 16
    lathe([(2.65, 0), (2.65, .5), (2.5, .5), (2.5, .6), (0, .6)], M['stone'], 8, math.pi / 8)  # socle
    H = 14.0; rb, rt = 2.3, 1.55
    bands = [(.6, 3.3, 'white'), (3.3, 5.6, 'red'), (5.6, 8.0, 'white'), (8.0, 10.4, 'red'), (10.4, 12.8, 'white'), (12.8, H, 'red')]
    rz = lambda z: rb + (rt - rb) * (z - .6) / (H - .6)
    for z0, z1, m in bands:
        lathe([(rz(z0), z0), (rz(z1), z1)], M[m], seg, smooth=True)
    # porte et fenêtres (face -Y)
    box((0, -rz(1.6) + .02, 1.7), (1.0, .2, 2.0), M['dark'])
    box((0, -rz(2.8) - .05, 2.8), (1.3, .35, .12), M['white'])
    for z in (5.0, 9.0, 12.0):
        box((0, -rz(z) + .02, z), (.45, .14, .8), M['dark'])
        box((0, -rz(z) - .04, z - .45), (.6, .14, .08), M['white'])
    # corniche + consoles sous la galerie
    lathe([(rt, H - .3), (2.25, H - .05), (2.3, H), (2.3, H + .2), (0, H + .2)], M['white'], seg)
    for i in range(12):
        a = 2 * math.pi * i / 12
        box((math.cos(a) * 1.75, math.sin(a) * 1.75, H - .45), (.12, .12, .6), M['white'], rz=a)
    # garde-corps de la galerie
    ring((0, 0, H + 1.15), 2.2, .035, M['iron'], axis='Z', segs=24, rseg=5)
    ring((0, 0, H + .65), 2.2, .02, M['iron'], axis='Z', segs=24, rseg=4)
    for i in range(20):
        a = 2 * math.pi * i / 20
        cyl((math.cos(a) * 2.2, math.sin(a) * 2.2, H + .2), .025, .95, M['iron'], 4)
    # lanterne : parapet métallique, vitrage, montants, coupole rouge, boule de ventilation, paratonnerre
    lathe([(1.25, H + .2), (1.25, H + .85), (0, H + .85)], M['red'], 12)
    lathe([(1.18, H + .85), (1.18, H + 2.25)], M['glass'], 12)
    for i in range(12):
        a = 2 * math.pi * (i + .5) / 12
        box((math.cos(a) * 1.16, math.sin(a) * 1.16, H + 1.55), (.06, .06, 1.4), M['iron'], rz=a)
    ring((0, 0, H + 1.55), 1.17, .025, M['iron'], axis='Z', segs=12, rseg=4)
    lathe([(1.35, H + 2.2), (1.35, H + 2.35), (1.1, H + 2.7), (.6, H + 3.15), (.2, H + 3.35), (0, H + 3.35)], M['red'], 12, smooth=True)
    ball((0, 0, H + 3.5), .2, M['iron'], (10, 6))
    cyl((0, 0, H + 3.6), .03, .45, M['iron'], 6, r2=.005)
    # optique (lampe) au centre
    cyl((0, 0, H + .85), .2, .45, M['iron'], 8)
    ball((0, 0, H + 1.55), .45, M['lamp'], (12, 8), (1, 1, 1.25))


def tris(o):
    o.data.calc_loop_triangles(); return len(o.data.loop_triangles)


def build():
    reset(); M = materials(); objs = []
    roue_base(M); objs.append(finish('roue_base'))
    roue_spin(M); o = finish('roue_spin', origin=(0, 0, AXLE)); objs.append(o)
    for name, fn in (('kiosque', kiosque), ('statue', statue), ('piscine', piscine), ('phare', phare)):
        fn(M); objs.append(finish(name))
    tot = 0
    for o in objs:
        t = tris(o); tot += t
        print('%-10s %6d tris  dims %s  loc %s' % (o.name, t, tuple(round(d, 2) for d in o.dimensions), tuple(o.location)))
    print('total', tot, 'tris')
    export(os.path.join(OUT, 'landmarks.glb'), objs)


if __name__ == '__main__':
    build()
