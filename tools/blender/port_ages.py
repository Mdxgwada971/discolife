# Discolife — le port à travers les âges (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/port_ages.py        → public/models/port_ages.glb
#           python3 tools/blender/lite.py port_ages   → public/models/port_ages_lite.glb (version téléphones)
# Une variante par âge pour chaque élément du port (cases 1–2, colonial 3–4, moderne 5–6, âge d'or 7–8), aux mêmes emprises
# que les modèles de port.glb pour être posées au même endroit :
#   entrepôt (11 × 12 m, comme « entrepot ») : entrepot_cases (hangar ouvert bambou + palmes, sacs, canne, tonneaux),
#     entrepot_colonial (magasin de pierre, tôle rouge, portes en arc, volets, palan de pignon), entrepot_moderne (hangar
#     de tôle ondulée, rideau métallique, quai de chargement), entrepot_or (entrepôt rénové, verrière, enseigne dorée) ;
#   levage (rails 8 × 4.6 m comme « grue », bras tendu vers -Y = vers l'eau) : levage_cases (palan sur trépied + cabestan),
#     levage_colonial (grue à bras en bois, poulies, roue de treuil), levage_moderne (grue portuaire métal à portique),
#     levage_or (grue moderne peinte, éclairée) ;
#   quai (18 × 34 m, comme la dalle du quai de ville3d.js ; bord de mer côté +X) : quai_cases (ponton de planches sur pilotis),
#     quai_colonial (quai de pierre, bollards en fonte), quai_moderne (béton, bande jaune, défenses), quai_or (quai pavé,
#     bornes lumineuses, bancs, palmiers en bac) ;
#   bureau du port (8 × 6 m, comme « capitainerie ») : bureau_cases (case du pêcheur, filets), bureau_colonial (maison du port
#     à galerie), bureau_or (capitainerie blanche à tour d'horloge) — la « capitainerie » de port.glb sert pour l'âge moderne ;
#   marchandises (lot 7.8 × 6.2 m = une rangée de 3 conteneurs du port) : cargo_cases (paniers, régimes de bananes, nasses),
#     cargo_colonial (tonneaux de rhum, caisses, sacs), cargo_moderne (conteneurs), cargo_or (conteneurs peints + caisses premium).
# Repère (identique à life.py / meteo.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF).
#   Origine = centre de l'emprise au sol (z = 0) ; façade vers -Y de Blender (= +z dans le jeu).
#   quai_* : origine = centre du DESSUS du quai (z = 0) ; le corps descend à z = -.75 (pieux plus bas) : poser avec py = .15
#     pour remplacer la dalle actuelle (box(95, -.6, -20, 18, .75, 34)). Le bord côté mer est à +X (x = +9).
#   levage_* : rails selon X, bras vers -Y comme « grue » (dans le jeu : rot = π/2 → bras vers +x, la mer).
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de life.py / meteo.py (wood, wood_light, wood_dark,
#   thatch, palm, basket, rope, paint, trim, awning, white, red, yellow, green, blue, iron, metal, dark, conc, stone, gold, glass,
#   sign, fruitY, fruitG, drum, water, tin, bamboo…) + wall (murs teintables de l'entrepôt moderne / or, comme « entrepot »),
#   jute (sacs), earth (terre battue), stone2 (pierre sombre, joints), tile (tuile), steel (acier peint jaune), roofg (toit vert
#   d'eau de l'âge d'or), shut (volets) ; lumineux : flame (flambeau), lamp (lanternes, bornes, projecteurs).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
import meteo as MT
from life import box, cyl, rod, ball, lathe, prism_yz
from meteo import prism_xz, text


def materials():
    M = MT.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(wall=c('wall', '#c9b48a', .85), jute=c('jute', '#b8935c', .95), earth=c('earth', '#a5835a', .95),
             stone2=c('stone2', '#8e826f', .95), tile=c('tile', '#b5502f', .8), steel=c('steel', '#e8a21c', .55, .3),
             roofg=c('roofg', '#3f6e62', .5, .3), shut=c('shut', '#2f7d8c', .8), cane=c('cane', '#b9b45a', .8))
    return M


def poly(verts, faces, m):
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in verts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); L.add(bm, m)


def rev(c, prof, m, seg=8, axis='Z'):
    """solide de révolution (profil [(r, z)…], z de 0 à h) ; axe X/Y : couché et centré en c."""
    bm = bmesh.new(); rings = []
    for r, z in prof: rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for A, B in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    if axis != 'Z':
        h = prof[-1][1] - prof[0][1]; bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -prof[0][1] - h / 2))
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y' if axis == 'X' else 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); L.add(bm, m, True)


def gable(w, d, ze, h, over, m, t=.1, ribs=0, rib_m=None):
    """toit à deux pans, faîtage selon Y à z = ze + h, débord « over » ; ribs = nervures (tôle) par pan."""
    W = w / 2 + over; a = math.atan2(h, w / 2); Ls = W / math.cos(a); zl = ze + h - W * math.tan(a); D = d + 2 * over
    for s in (-1, 1):
        box((s * W / 2, 0, (ze + h + zl) / 2 + t / 2), (Ls, D, t), m, ry=s * a)
        for i in range(ribs):
            y = -D / 2 + (i + .5) * D / ribs
            rod((s * W, y, zl + t + .01), (0, y, ze + h + t + .01), .025, rib_m or m)
    return W, zl


def pignons(w, d, ze, h, m, t=.08):
    for y in (-d / 2, d / 2): prism_xz([(-w / 2, ze), (w / 2, ze), (0, ze + h)], y - t / 2, y + t / 2, m)


def hip(cx, cy, z0, w, d, h, over, m, under):
    W, D = w / 2 + over, d / 2 + over; k = h / (min(w, d) / 2 + over); r = max(0, (w - d) / 2)
    ze = z0 - 0  # bord à z0, le toit monte de h
    b = [(cx - W, cy - D, ze), (cx + W, cy - D, ze), (cx + W, cy + D, ze), (cx - W, cy + D, ze)]
    t = [(cx - r, cy, z0 + h), (cx + r, cy, z0 + h)]
    poly(b + t, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (3, 2, 1, 0)], m)
    box((cx, cy, z0 - .06), (2 * W - .02, 2 * D - .02, .12), under)  # sous-face / bandeau


def sack(c, m, r=.32, rz=0.0):
    ball(c, r, m, seg=(6, 3), sc=(1.35, .85, .55))


def barrel(c, M, r=.32, h=.9, axis='Z', hoops=True):
    rev(c, [(r * .86, 0), (r, h * .5), (r * .86, h)], M['drum'], seg=8, axis=axis)
    if not hoops: return
    for f in (.15, .85):
        if axis == 'Z': cyl((c[0], c[1], c[2] + h * f - .03), r * .93 + .015, .06, M['iron'], seg=8)
        else:
            off = (f - .5) * h; p = (c[0] + (off if axis == 'X' else 0), c[1] + (off if axis == 'Y' else 0), c[2])
            cyl(p, r * .93 + .015, .06, M['iron'], seg=8, axis=axis)


def crate(c, s, M, m='wood_light', band='wood_dark'):
    box((c[0], c[1], c[2] + s[2] / 2), s, M[m])
    for sx in (-1, 1): box((c[0] + sx * (s[0] / 2 - .04), c[1] - s[1] / 2 - .01, c[2] + s[2] / 2), (.08, .03, s[2]), M[band])
    box((c[0], c[1] - s[1] / 2 - .015, c[2] + s[2] / 2), (s[0] - .1, .02, .07), M[band], ry=math.atan2(s[2], s[0]))


def shutters(x, y, z, w, h, M, side=-1, m='shut', axis='Y'):
    """fenêtre + 2 volets ouverts, sur une façade de normale -Y (axis='Y') ou ±X (axis='X')."""
    if axis == 'Y':
        box((x, y + side * .02, z), (w, .05, h), M['dark'])
        for s in (-1, 1): box((x + s * (w / 2 + w / 4 + .02), y + side * .04, z), (w / 2, .04, h), M[m])
        box((x, y + side * .07, z - h / 2 - .04), (w + .2, .12, .07), M['trim'])
    else:
        box((x + side * .02, y, z), (.05, w, h), M['dark'])
        for s in (-1, 1): box((x + side * .04, y + s * (w / 2 + w / 4 + .02), z), (.04, w / 2, h), M[m])
        box((x + side * .07, y, z - h / 2 - .04), (.12, w + .2, .07), M['trim'])


# =====================================================================================
# Entrepôts (11 × 12 m)
# =====================================================================================
W_E, D_E = 11.0, 12.0


def entrepot_cases(M):
    """hangar ouvert : poteaux de bois, toit de palmes à deux pans, paroi arrière en bambou tressé, sacs, canne, tonneaux."""
    w, d, ze, h = W_E, D_E, 3.0, 2.4
    box((0, 0, .04), (w, d, .08), M['earth'])                                   # terre battue
    for x in (-w / 2 + .3, 0, w / 2 - .3):                                     # poteaux
        for y in (-d / 2 + .3, -d / 6, d / 6, d / 2 - .3):
            if x == 0 and abs(y) < 3: continue
            hh = ze + (h if x == 0 else 0)
            cyl((x, y, 0), .11, hh, M['wood_dark'], seg=6, r2=.09)
    for x in (-w / 2 + .3, w / 2 - .3): rod((x, -d / 2, ze), (x, d / 2, ze), .08, M['wood'])   # sablières
    rod((0, -d / 2 - .5, ze + h - .05), (0, d / 2 + .5, ze + h - .05), .1, M['wood_dark'], seg=6)  # faîtage
    for y in (-d / 2 + .3, -d / 6, d / 6, d / 2 - .3): rod((-w / 2, y, ze), (w / 2, y, ze), .06, M['wood'])  # entraits
    Wr, zl = gable(w, d, ze, h, .7, M['thatch'], t=.14)
    a = math.atan2(h, w / 2); Ls = Wr / math.cos(a)
    for s in (-1, 1):
        for r, t in enumerate((.12, .34, .56, .78)):                            # rangs de palmes sèches en gradins
            x, z = s * Wr * (1 - t), zl + (ze + h - zl) * t
            box((x + s * .1, 0, z + .16), (Ls * .2, d + 1.32, .1), M['basket'] if r % 2 else M['wood_light'], ry=s * a)
        for i in range(12):                                                     # frange qui pend
            y = -d / 2 - .5 + i * (d + 1) / 11
            box((s * (Wr + .02), y, zl - .15), (.04, .55, .5), M['basket'], rx=.15 * (1 if i % 2 else -1), ry=s * .35)
    prism_xz([(-.4, ze + h - .1), (.4, ze + h - .1), (0, ze + h + .3)], -d / 2 - .7, d / 2 + .7, M['palm'])   # faîtage vert
    # paroi arrière et demi-paroi gauche en bambou tressé
    box((0, d / 2 - .25, 1.4), (w - .6, .08, 2.8), M['basket'])
    for k in range(8): cyl((-w / 2 + .9 + k * (w - 1.8) / 7, d / 2 - .32, 0), .05, 2.9, M['bamboo'], seg=5)
    box((-w / 2 + .25, d / 4, .7), (.08, d / 2, 1.4), M['basket'])
    for k in range(3): cyl((-w / 2 + .2, k * 1.4 + .6, .35 + k * 0), .045, 1.0, M['bamboo'], seg=5)
    # marchandises : sacs de café empilés, fagots de canne, tonneaux
    for i in range(4):
        for j in range(2): sack((2.2 + i * .85, 3.6 + j * .75, .25), M['jute'])
    for i in range(3): sack((2.6 + i * .85, 3.95, .7), M['jute'])
    sack((3.0, 3.95, 1.1), M['jute'])
    for k in range(2):                                                           # fagots de canne à sucre couchés
        x0 = -2.8 + k * 1.3
        for (dx, dz) in ((-.18, .12), (.0, .12), (.18, .12), (-.09, .3), (.09, .3)):
            cyl((x0 + dx, 2.8, dz + .02), .07, 4.0, M['cane'], seg=5, axis='Y')
        cyl((x0, 2.8, .2), .3, .06, M['rope'], seg=6, axis='Y')
    for (x, y) in ((-3.8, -1.0), (-3.1, -1.4), (-3.75, -1.8)): barrel((x, y, .08), M, .3, .8)
    box((1.0, -2.5, .5), (1.4, .7, .06), M['wood_light'])                       # table du peseur et balance
    for sx in (-1, 1): box((1.0 + sx * .6, -2.5, .25), (.08, .6, .5), M['wood_dark'])
    rod((1.0, -2.5, .53), (1.0, -2.5, 1.2), .02, M['wood_dark']); rod((.7, -2.5, 1.2), (1.3, -2.5, 1.2), .015, M['iron'])
    for sx in (-1, 1): cyl((1.0 + sx * .3, -2.5, .85), .12, .03, M['metal'], seg=6)
    rod((-w / 2 + .3, -d / 2 + .3, 2.2), (-w / 2 + .3, -d / 2 - .1, 2.2), .02, M['wood'])  # flambeau à l'entrée
    lathe((-w / 2 + .3, -d / 2 - .15, 2.1), [(.04, 0), (.07, .18), (1e-7, .22)], M['flame'], seg=5)


def entrepot_colonial(M):
    """magasin de pierre : chaînes d'angle, corniche, toit de tôle rouge, deux portes en arc, volets, palan de pignon."""
    w, d, ze, h = W_E, D_E, 5.4, 2.0
    box((0, 0, .15), (w + .3, d + .3, .3), M['stone2'])                           # soubassement
    box((0, 0, ze / 2), (w, d, ze), M['stone'])
    for sx in (-1, 1):                                                            # chaînes d'angle en pierre de taille
        for sy in (-1, 1):
            for k in range(5): box((sx * (w / 2 - .25), sy * (d / 2 - .25), .65 + k * 1.05), (.58 + .1 * (k % 2), .58 + .1 * ((k + 1) % 2), .5), M['trim'])
    box((0, 0, ze - .1), (w + .2, d + .2, .2), M['trim'])                        # corniche
    pignons(w, d, ze, h, M['stone'])
    gable(w, d, ze, h, .45, M['tin'], t=.08, ribs=9, rib_m=M['tin'])
    for y in (-d / 2 - .45, d / 2 + .45): rod((-w / 2 - .45, y, ze - .05), (w / 2 + .45, y, ze - .05), .04, M['trim'])  # rives
    yf = -d / 2
    for x in (-2.6, 2.6):                                                         # portes cochères en arc
        box((x, yf - .02, 1.5), (2.4, .06, 2.6), M['dark'])
        cyl((x, yf - .02, 2.8), 1.2, .06, M['dark'], seg=12, axis='Y')
        cyl((x, yf - .005, 2.8), 1.45, .04, M['trim'], seg=12, axis='Y')
        for s in (-1, 1): box((x + s * 1.33, yf - .02, 1.4), (.26, .05, 2.8), M['trim'])
        box((x, yf - .05, 4.2), (.35, .08, .4), M['trim'])                        # clé d'arc
        for s in (-1, 1):                                                         # vantaux ouverts vers l'extérieur
            box((x + s * (1.2 + .5 * math.cos(1.1)), yf - .55 * math.sin(1.1) - .05, 1.45), (1.15, .08, 2.6), M['paint'], rz=s * -1.1)
    shutters(0, yf, 3.0, .9, 1.3, M)
    cyl((0, yf - .03, ze + .7), .4, .05, M['dark'], seg=10, axis='Y')            # oculus du pignon
    rod((0, yf + .4, ze + 1.35), (0, yf - 1.6, ze + 1.35), .12, M['wood_dark'])  # poutre du palan de pignon
    cyl((0, yf - 1.4, ze + 1.05), .14, .1, M['wood'], seg=8, axis='X')
    rod((0, yf - 1.4, ze + 1.0), (0, yf - 1.4, 2.6), .015, M['rope'])
    sack((0, yf - 1.4, 2.4), M['jute'], .35)
    for sx in (-1, 1):                                                            # volets des longs pans
        for y in (-3.5, 0, 3.5): shutters(sx * w / 2, y, 3.0, .9, 1.4, M, side=sx, axis='X')
    for (x, y) in ((-4.8, -6.9), (-4.15, -7.05)): barrel((x, y, 0), M, .32, .9)
    barrel((-4.45, -6.95, .9), M, .3, .8)
    crate((4.6, -6.8, 0), (.9, .7, .7), M)
    cyl((4.4, yf - .03, 2.6), .1, .2, M['iron'], seg=6, axis='Y'); lathe((4.4, yf - .25, 2.25), [(.06, 0), (.12, .1), (.1, .3), (1e-7, .36)], M['lamp'], seg=6)


def entrepot_moderne(M):
    """hangar de tôle ondulée : bardage nervuré teintable, toit peu pentu, rideau métallique, quai de chargement, projecteurs."""
    w, d, ze, h = W_E, D_E, 6.2, 1.2
    box((0, 0, .2), (w + .3, d + .3, .4), M['conc'])
    box((0, 0, ze / 2), (w, d, ze), M['wall'])
    pignons(w, d, ze, h, M['wall'])
    for k in range(11):                                                           # nervures de bardage
        x = -w / 2 + .5 + k * (w - 1) / 10
        if abs(x) > 2.9: box((x, -d / 2 - .03, ze / 2 + .2), (.12, .06, ze - .4), M['wall'])
        box((x, d / 2 + .03, ze / 2 + .2), (.12, .06, ze - .4), M['wall'])
    for k in range(9):
        y = -d / 2 + .7 + k * (d - 1.4) / 8
        for sx in (-1, 1): box((sx * (w / 2 + .03), y, ze / 2 + .2), (.06, .12, ze - .4), M['wall'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * w / 2, sy * d / 2, ze / 2), (.25, .25, ze), M['metal'])
    gable(w, d, ze, h, .35, M['metal'], t=.08, ribs=10, rib_m=M['metal'])
    for y in (-2, 2): box((0, y, ze + h + .02), (.8, 1.6, .25), M['glass'], ry=0)  # lanterneaux
    yf = -d / 2
    box((0, yf - .02, 2.5), (5.2, .06, 4.6), M['metal'])                         # rideau métallique
    for k in range(7): box((0, yf - .05, .6 + k * .6), (5.1, .03, .05), M['dark'])
    box((0, yf - .1, 4.95), (5.6, .25, .4), M['dark'])                            # coffre
    for sx in (-1, 1): box((sx * 2.75, yf - .05, 2.5), (.18, .1, 4.9), M['yellow'])
    box((4.2, yf - .03, 1.2), (1.0, .06, 2.2), M['blue'])                         # porte de service
    box((4.2, yf - .06, 2.6), (1.6, .9, .06), M['metal'], rx=.15)                # auvent
    box((0, yf - 1.0, .55), (7.0, 2.0, 1.1), M['conc'])                          # quai de chargement
    box((0, yf - 2.02, .55), (7.0, .06, .18), M['yellow'])
    for x in (-2.2, 2.2): box((x, yf - 2.05, .5), (.5, .15, .5), M['dark'])     # butoirs
    for x in (-4.0, 4.0):                                                         # fenêtres hautes + projecteurs
        box((x, yf - .03, 5.1), (1.4, .05, .6), M['glass'])
        rod((x, yf, 4.4), (x, yf - .5, 4.5), .04, M['dark']); box((x, yf - .55, 4.4), (.4, .2, .25), M['lamp'], rx=.4)
    for sx in (-1, 1):
        for y in (-3, 3): box((sx * (w / 2 + .04), y, 5.1), (.05, 2.0, .6), M['glass'])
    box((-2.0, yf - 1.1, 1.17), (1.2, 1.0, .14), M['wood_light'])                 # palette + carton filmé
    box((-2.0, yf - 1.1, 1.6), (1.0, .9, .75), M['paper'])


def entrepot_or(M):
    """entrepôt rénové : murs enduits teintables, pilastres blancs, baies vitrées en arc, verrière de faîtage, enseigne dorée."""
    w, d, ze, h = W_E, D_E, 5.8, 2.0
    box((0, 0, .15), (w + .4, d + .4, .3), M['stone'])
    box((0, 0, ze / 2), (w, d, ze), M['wall'])
    pignons(w, d, ze, h, M['wall'])
    for x in (-w / 2 + .2, -1.85, 1.85, w / 2 - .2):
        box((x, -d / 2 - .06, ze / 2), (.4, .14, ze), M['white'])
        box((x, d / 2 + .06, ze / 2), (.4, .14, ze), M['white'])
    for sx in (-1, 1):
        for y in (-d / 2 + .2, -2, 2, d / 2 - .2): box((sx * (w / 2 + .06), y, ze / 2), (.14, .4, ze), M['white'])
    box((0, 0, ze - .12), (w + .3, d + .3, .24), M['white'])                     # corniche
    box((0, 0, .9), (w + .05, d + .05, .12), M['white'])                          # bandeau de soubassement
    yf = -d / 2
    for x, ww in ((0, 3.0), (-3.6, 2.0), (3.6, 2.0)):                             # baies vitrées en arc
        hh = 3.6 if x == 0 else 2.6
        box((x, yf - .02, .3 + hh / 2), (ww, .05, hh), M['glass'])
        cyl((x, yf - .02, .3 + hh), ww / 2, .05, M['glass'], seg=12, axis='Y')
        cyl((x, yf - .01, .3 + hh), ww / 2 + .15, .03, M['white'], seg=12, axis='Y')
        for k in (-1, 1): rod((x + k * ww / 6, yf - .06, .3), (x + k * ww / 6, yf - .06, .3 + hh + ww / 2 * .9), .02, M['iron'])
        rod((x - ww / 2, yf - .06, .3 + hh), (x + ww / 2, yf - .06, .3 + hh), .02, M['iron'])
    for sx in (-1, 1):
        for y in (-4, 0, 4):
            box((sx * (w / 2 + .02), y, 2.4), (.05, 1.6, 2.6), M['glass'])
            cyl((sx * (w / 2 + .02), y, 3.7), .8, .05, M['glass'], seg=10, axis='X')
    # toit : deux pans vert d'eau + verrière continue au faîtage
    a = math.atan2(h, w / 2); W2 = w / 2 + .4; Lt = W2 / math.cos(a)
    zl = ze + h - W2 * math.tan(a)
    for s in (-1, 1):
        fr = .62                                                                  # part basse en toiture pleine
        box((s * W2 * (1 - fr / 2), 0, zl + (ze + h - zl) * fr / 2 + .05), (Lt * fr, d + .8, .1), M['roofg'], ry=s * a)
        box((s * W2 * (1 - fr) / 2, 0, ze + h - (ze + h - zl) * (1 - fr) / 2 + .05), (Lt * (1 - fr), d + .8, .06), M['glass'], ry=s * a)
        for k in range(7):
            y = -d / 2 - .4 + k * (d + .8) / 6
            rod((s * W2 * (1 - fr), y, zl + (ze + h - zl) * fr + .1), (0, y, ze + h + .1), .03, M['iron'])
    rod((0, -d / 2 - .4, ze + h + .12), (0, d / 2 + .4, ze + h + .12), .06, M['iron'])
    # enseigne dorée sur le pignon et appliques lumineuses
    box((0, yf - .1, ze + .55), (4.6, .1, .8), M['dark'])
    box((0, yf - .13, ze + .55), (4.4, .04, .62), M['gold'])
    text('ENTREPÔT', (0, yf - .17, ze + .55), .5, M['dark'], depth=.03)
    for x in (-1.85, 1.85):
        rod((x, yf - .1, 4.2), (x, yf - .45, 4.2), .03, M['gold'])
        lathe((x, yf - .5, 3.95), [(.07, 0), (.13, .12), (.11, .38), (1e-7, .44)], M['lamp'], seg=6)
    # terrasse : bacs à palmiers et bancs
    for x in (-4.6, 4.6):
        box((x, yf - 1.0, .3), (.8, .8, .6), M['white'])
        ball((x, yf - 1.0, 1.15), .55, M['palm'], seg=(6, 4), sc=(1, 1, 1.2))
        box((x * .62, yf - 1.1, .42), (1.6, .45, .08), M['wood_light'])
        for dx in (-.6, .6): box((x * .62 + dx, yf - 1.1, .2), (.08, .4, .4), M['iron'])


# =====================================================================================
# Levage (rails 8 × 4.6 m ; bras vers -Y)
# =====================================================================================
def levage_cases(M):
    """palan en bois sur trépied incliné vers l'eau, poulie, cordage, filet de sacs suspendu, cabestan à bras."""
    apex = Vector((0, -1.2, 5.2))
    for a in (90, 210, 330):
        p = Vector((1.9 * math.cos(math.radians(a)), 1.9 * math.sin(math.radians(a)) + .6, 0))
        rod(p, apex + (apex - p).normalized() * .3, .1, M['wood_dark'], seg=6)
        cyl((p.x, p.y, 0), .22, .2, M['stone'], seg=6)                         # pierre de calage
    for dz in (0, .15): cyl((apex.x, apex.y, apex.z - .25 + dz), .2, .08, M['rope'], seg=6)  # ligature
    box((0, -1.2, 4.75), (.18, .12, .4), M['wood'])                              # moufle
    cyl((0, -1.2, 4.7), .16, .06, M['wood_light'], seg=8, axis='X')
    rod((0, -1.2, 4.6), (0, -1.2, 2.0), .018, M['rope'])                         # charge suspendue
    for k in range(4): rod((0, -1.2, 2.0), (.35 * math.cos(k * 1.57), -1.2 + .35 * math.sin(k * 1.57), 1.4), .012, M['rope'])
    ball((0, -1.2, 1.15), .45, M['rope'], seg=(6, 4), sc=(1, 1, .75))
    rod((0, -1.1, 4.6), (0, 1.6, .75), .016, M['rope'])                          # cordage vers le cabestan
    for sx in (-1, 1): box((sx * .45, 1.7, .4), (.12, .5, .8), M['wood_dark'])   # cabestan à bras
    cyl((0, 1.7, .75), .22, .8, M['wood'], seg=8, axis='X')
    for k in range(4): rod((-.55, 1.7 + .5 * math.cos(k * 1.57), .75 + .5 * math.sin(k * 1.57)), (-.55, 1.7 - .5 * math.cos(k * 1.57), .75 - .5 * math.sin(k * 1.57)), .03, M['wood_light'])
    for (x, y) in ((1.6, -.2), (2.2, .4), (1.9, .1)): sack((x, y, .22), M['jute'])
    lathe((-1.8, 0, 0), [(.0001, 0), (.35, 0), (.35, .1), (.15, .12)], M['rope'], seg=8)   # glène


def levage_colonial(M):
    """grue à bras en bois : mât sur croisillon, bras incliné vers l'eau, hauban, poulies, roue de treuil, charge de tonneaux."""
    box((0, 0, .08), (4.2, 4.2, .16), M['stone'])                                # socle maçonné
    for a in (0, math.pi / 2): box((0, 0, .3), (4.0, .3, .3), M['wood_dark'], rz=a)  # croisillon
    for k in range(4):                                                            # contrefiches
        ang = k * math.pi / 2; p = (1.8 * math.cos(ang), 1.8 * math.sin(ang), .45)
        rod(p, (.15 * math.cos(ang), .15 * math.sin(ang), 3.0), .09, M['wood'])
        cyl((p[0], p[1], .44), .07, .06, M['iron'], seg=6)
    box((0, 0, 4.5), (.4, .4, 9.0), M['wood_dark'])                              # mât
    for z in (1.5, 3.0, 6.0): box((0, 0, z), (.46, .46, .1), M['iron'])
    cyl((0, 0, 9.0), .3, .15, M['iron'], seg=8)
    foot, tip = Vector((0, -.25, 1.2)), Vector((0, -7.4, 6.8))                  # bras
    for sx in (-1, 1): rod(foot + Vector((sx * .22, 0, 0)), tip + Vector((sx * .12, 0, 0)), .13, M['wood_dark'])
    for t in (.15, .6): p = foot.lerp(tip, t); box((p.x, p.y, p.z), (.62, .3, .3), M['iron'])
    for t in (.25, .5, .75):
        p = foot.lerp(tip, t); rod(p + Vector((-.25, 0, 0)), p + Vector((.25, 0, 0)), .04, M['wood_dark'])
    for sx in (-1, 1): rod((sx * .12, 0, 8.9), tip + Vector((sx * .1, 0, .1)), .02, M['rope'])   # haubans
    cyl((tip.x, tip.y, tip.z - .05), .28, .12, M['wood_light'], seg=10, axis='X')  # poulie de bout
    cyl((0, -.3, 8.7), .22, .12, M['wood_light'], seg=10, axis='X')
    rod((0, tip.y - .25, tip.z - .1), (0, tip.y - .25, 2.6), .02, M['rope'])     # câble et charge
    box((0, tip.y - .25, 2.55), (.9, .06, .06), M['wood_dark'])
    for sx in (-1, 1): rod((0, tip.y - .25, 2.55), (sx * .4, tip.y - .25, 2.1), .012, M['rope'])
    barrel((0, tip.y - .25, 1.7), M, .3, .9, axis='X')
    rod((0, -.3, 8.6), (0, 1.25, 1.6), .02, M['rope'])                          # brin vers le treuil
    # treuil à roue (côté terre, +Y)
    for sx in (-1, 1): box((sx * .55, 1.7, .75), (.14, .9, 1.5), M['wood_dark'])
    cyl((0, 1.7, 1.3), .22, 1.0, M['wood'], seg=8, axis='X')
    cyl((.75, 1.7, 1.3), 1.0, .08, M['wood_light'], seg=12, axis='X')
    for k in range(4): rod((.75, 1.7 + .9 * math.cos(k * .785), 1.3 + .9 * math.sin(k * .785)), (.75, 1.7 - .9 * math.cos(k * .785), 1.3 - .9 * math.sin(k * .785)), .035, M['wood_dark'])
    for (x, y) in ((-1.7, 1.5), (-1.7, 2.2)): barrel((x, y, 0), M, .3, .85)


def lattice(foot, head, w0, w1, M, m, n=6, s=.12):
    """flèche en treillis à 4 membrures, section se resserrant de w0 à w1 ; z vers le haut."""
    ax = (head - foot).normalized(); side = Vector((1, 0, 0)); nrm = ax.cross(side).normalized()
    if nrm.z < 0: nrm = -nrm
    ch = []
    for sx in (-1, 1):
        for sn in (0, 1):
            a = foot + side * sx * w0 + nrm * sn * w0 * 1.2; b = head + side * sx * w1 + nrm * sn * w1 * 1.2
            ch.append((a, b)); rod(a, b, s / 2, m)
    for i in range(1, n + 1):
        t = i / n; p = [a.lerp(b, t) for a, b in ch]; q = [a.lerp(b, (i - 1) / n) for a, b in ch]
        rod(p[0], p[2], s * .3, m); rod(p[1], p[3], s * .3, m)
        rod(q[0], p[1], s * .25, m); rod(q[2], p[3], s * .25, m)


def portal(M, S, H=6.0, spread=2.0, top=1.6):
    for y in (-2.0, 2.0): box((0, y, .06), (8.0, .3, .12), M['metal'])            # rails sur longrine
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((sx * spread, sy * 2.0, .45), (1.2, .45, .5), M['dark'])
            rod((sx * spread, sy * 2.0, .7), (sx * top, sy * top, H), .2, S)
    for sy in (-1, 1):
        rod((-spread, sy * 2.0, .85), (spread, sy * 2.0, .85), .13, S); rod((-top, sy * top, H), (top, sy * top, H), .2, S)
    for sx in (-1, 1):
        rod((sx * spread, -2.0, .85), (sx * spread, 2.0, .85), .13, S); rod((sx * top, -top, H), (sx * top, top, H), .2, S)
    box((0, 0, H + .3), (2 * top + .4, 2 * top + .4, .3), S)


def levage_moderne(M):
    """grue portuaire métallique à portique (années 70) : tourelle, cabine, mât en A, flèche en treillis relevable."""
    S = M['steel']
    portal(M, S)
    cyl((0, 0, 6.45), 1.4, .3, M['dark'], seg=8)
    box((0, .6, 7.8), (2.6, 3.2, 2.4), S)
    box((0, .6, 9.05), (2.7, 3.3, .1), M['white'])
    box((0, 2.75, 7.0), (2.2, 1.1, 1.1), M['conc'])                               # contrepoids
    cx, cy, cz = -1.0, -1.5, 7.0                                                  # cabine vitrée
    box((cx, cy, cz + 1.0), (1.4, 1.5, 2.0), S)
    box((cx, cy - .76, cz + 1.15), (1.2, .04, 1.1), M['glass'])
    box((cx - .71, cy, cz + 1.15), (.04, 1.2, 1.0), M['glass'])
    top = Vector((0, 1.0, 15.0))
    for sx in (-1, 1):
        rod((sx * 1.1, 2.1, 9.1), top + Vector((sx * .2, 0, 0)), .12, S); rod((sx * 1.1, -.6, 9.1), top + Vector((sx * .2, 0, 0)), .12, S)
    box(top + Vector((0, 0, .15)), (.7, .45, .3), S); cyl(top + Vector((0, 0, .3)), .1, .18, M['red'], seg=6)
    foot, head = Vector((0, -1.2, 9.2)), Vector((0, -11.5, 13.0))
    lattice(foot, head, .5, .2, M, S, n=4, s=.16)
    cyl(head + Vector((0, -.1, -.25)), .3, .2, M['dark'], seg=6, axis='X')
    for sx in (-1, 1): rod(top + Vector((sx * .15, 0, 0)), head + Vector((sx * .15, 0, .3)), .02, M['dark'])
    hp = head + Vector((0, -.2, -.3))
    rod(hp, (hp.x, hp.y, 4.9), .03, M['dark']); box((hp.x, hp.y, 4.8), (.45, .28, .28), S)
    box((hp.x, hp.y, 4.4), (.12, .12, .5), M['dark'])                             # crochet


def levage_or(M):
    """grue moderne peinte (teinte « paint ») et blanche : portique haut, flèche-caisson horizontale, cabine, projecteurs."""
    P_, Wt = M['paint'], M['white']
    for y in (-2.0, 2.0):
        box((0, y, .06), (8.0, .16, .12), M['metal'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((sx * 2.4, sy * 2.0, .4), (1.4, .5, .5), M['dark'])
            box((sx * 2.4, sy * 2.0, 6.3), (.5, .5, 11.8), P_)                   # jambes verticales
            box((sx * 2.4, sy * 2.0, .9), (.6, .6, .3), M['yellow'])
        box((sx * 2.4, 0, 6.0), (.35, 4.0, .4), Wt); box((sx * 2.4, 0, 11.9), (.5, 4.5, .6), Wt)
        rod((sx * 2.4, -1.8, 1.4), (sx * 2.4, 1.8, 5.7), .1, Wt); rod((sx * 2.4, 1.8, 6.4), (sx * 2.4, -1.8, 11.5), .1, Wt)
    for sy in (-1, 1): box((0, sy * 2.0, 12.4), (5.4, .5, .5), P_)
    # flèche-caisson vers -Y (mer) et contre-flèche +Y
    box((0, -4.5, 13.0), (1.2, 17.0, .9), Wt)
    for sx in (-1, 1): box((sx * .65, -4.5, 13.0), (.06, 17.0, .35), P_)
    box((0, 5.0, 13.0), (1.6, 2.2, 1.5), M['conc'])                              # contrepoids
    for sy in (-1, 1): box((0, sy * 1.6, 15.2), (.3, .3, 4.0), P_)              # mât en A (vu de profil)
    box((0, 0, 17.2), (.9, 3.6, .3), P_)
    rod((0, 1.6, 17.1), (0, 5.0, 13.6), .05, M['dark']); rod((0, -1.6, 17.1), (0, -12.5, 13.4), .05, M['dark'])
    rod((0, -1.6, 16.5), (0, -6.5, 13.4), .04, M['dark'])
    box((0, -2.0, 12.2), (1.6, 1.6, .5), M['dark'])                              # chariot
    cx, cy, cz = 0, -2.0, 11.0                                                    # cabine vitrée sous le chariot
    box((cx, cy, cz), (1.4, 1.6, 1.3), Wt)
    box((cx, cy - .81, cz + .1), (1.2, .04, .9), M['glass']); box((cx, cy, cz - .66), (1.2, 1.4, .04), M['glass'])
    rod((0, -12.0, 12.5), (0, -12.0, 5.5), .02, M['dark'])                      # câbles + palonnier
    box((0, -12.0, 5.3), (2.2, .6, .25), M['yellow'])
    # projecteurs et feux de balisage
    for y in (-12.8, -7.0, 4.0): box((0, y, 12.45), (.5, .3, .2), M['lamp'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * 2.4, sy * 2.0 - sy * .3, 12.0), (.35, .1, .25), M['lamp'])
    cyl((0, 0, 17.35), .12, .2, M['red'], seg=6); cyl((0, -12.9, 13.45), .1, .16, M['red'], seg=6)
    box((-1.2, 2.25, 6.0), (.04, .5, 10), M['yellow'])                           # échelle (bande)


# =====================================================================================
# Quais (18 × 34 m ; origine au DESSUS du quai ; mer côté +X)
# =====================================================================================
QX, QY = 18.0, 34.0


def quai_cases(M):
    """ponton de planches sur pilotis : lattes sur longerons, rangées de pieux, pieux d'amarrage, échelle, cordages."""
    n = 44
    for i in range(n):                                                            # lattes dans le sens X
        y = -QY / 2 + (i + .5) * QY / n
        box((0, y, -.05), (QX - (.2 if i % 3 else 0), QY / n - .06, .1), M['wood_light'] if i % 4 else M['wood'])
    for x in (-8.4, -2.8, 2.8, 8.4): box((x, 0, -.22), (.22, QY, .24), M['wood_dark'])   # longerons
    for k in range(9):
        y = -QY / 2 + .4 + k * (QY - .8) / 8
        box((0, y, -.4), (QX, .2, .16), M['wood_dark'])                          # chapeaux de pieux
        for x in (-8.6, 0, 8.6): cyl((x, y, -2.6), .16, 2.6 + (.95 if x > 8 and k % 2 == 0 else 0), M['wood'], seg=6)
    for y in (-12, -4, 4, 12): rod((8.75, y, .3), (9.6, y + .6, -.6), .015, M['rope'])   # amarres vers l'eau
    for y in (-8, 8): lathe((7.6, y, 0), [(.0001, 0), (.3, 0), (.3, .1), (.12, .12)], M['rope'], seg=8)
    for dz in range(5): rod((9.15, -1.7, -dz * .35 - .1), (9.15, -2.3, -dz * .35 - .1), .03, M['wood_dark'])   # échelle
    for y in (-1.7, -2.3): rod((9.15, y, .4), (9.15, y, -1.8), .04, M['wood'])
    barrel((-5, 13.5, 0), M, .3, .8); sack((-4.3, 13.8, .2), M['jute']); lathe((5.0, -14, 0), [(.25, 0), (.3, .35), (.1, .4)], M['basket'], seg=8)


def bollard_fonte(c, M, m='iron', s=1.0):
    x, y, z = c
    lathe((x, y, z), [(r * s, zz * s) for r, zz in ((.2, 0), (.17, .06), (.13, .32), (.14, .44), (.22, .5), (.22, .58), (.15, .62), (1e-7, .64))], M[m], seg=8)


def quai_colonial(M):
    """quai de pierre : massif maçonné, couronnement en pierre de taille, bollards en fonte, anneaux, escalier, caniveau pavé."""
    box((0, 0, -.4), (QX, QY, .7), M['stone'])
    for k in range(17):                                                           # pierres de couronnement côté mer
        y = -QY / 2 + (k + .5) * QY / 17
        box((QX / 2 - .45, y, -.02), (.9, QY / 17 - .05, .1), M['trim'] if k % 2 else M['stone'])
    for z in (-.3, -.55): box((QX / 2 + .01, 0, z), (.04, QY, .04), M['stone2'])    # assises
    for k in range(7):                                                            # bandes de pavés plus sombres
        y = -QY / 2 + 2.5 + k * (QY - 5) / 6
        box((-.5, y, .0), (QX - 2.0, .5, .03), M['stone2'])
    for x in (-5.0, -1.0, 3.0): box((x, 0, .0), (.25, QY - 1, .025), M['stone2'])   # joints longitudinaux
    box((-QX / 2 + 1.0, 0, .0), (.6, QY, .03), M['stone2'])                     # caniveau côté ville
    for k in range(5): box((-QX / 2 + .25, -14 + k * 7, -.05), (.5, 3.0, .1), M['trim'])   # bordure côté ville
    for k in range(6): bollard_fonte((QX / 2 - .6, -14 + k * 5.6, 0), M)
    for y in (-11.2, -.0, 11.2):                                                  # anneaux d'amarrage sur la face
        cyl((QX / 2 + .06, y, -.35), .14, .04, M['iron'], seg=8, axis='X')
    for k in range(4): box((QX / 2 + .35 + k * .35, 6.8, -.18 - k * .2), (.35, 1.6, .2), M['stone'])
    for y in (5.9, 7.7): box((QX / 2 + .8, y, -.35), (1.3, .2, .6), M['stone2'])
    box((-6.0, -14.0, .3), (1.6, .9, .6), M['wood_light']); barrel((-4.6, -14.2, 0), M, .32, .9)   # marchandises


def quai_moderne(M):
    """quai de béton : dalle, bord jaune de sécurité, défenses en caoutchouc, bollards d'acier, marquages au sol."""
    box((0, 0, -.375), (QX, QY, .75), M['conc'])
    box((QX / 2 - .3, 0, .01), (.5, QY, .03), M['yellow'])
    for k in range(9): box((QX / 2 + .1, -15 + k * 3.75, -.4), (.25, 1.0, .55), M['dark'])   # défenses
    for k in range(6):
        x, y = QX / 2 - .9, -14 + k * 5.6
        box((x, y, .04), (.45, .45, .08), M['dark']); lathe((x, y, .08), [(.15, 0), (.12, .32), (.2, .38), (.2, .45), (1e-7, .48)], M['dark'], seg=8)
    for k in range(8): box((2.5, -15.5 + k * 4.4, .01), (.12, 2.4, .02), M['white'])   # voie de circulation (tirets)
    for x in (-6, -3, 0): box((x, 0, .01), (.1, QY - 3, .02), M['white'])
    for y in (-16.8, 16.8): box((0, y, .01), (QX - 1, .1, .02), M['white'])
    for y in (-10, 10):                                                           # mâts d'éclairage
        cyl((-8.0, y, 0), .12, 8.0, M['metal'], seg=6, r2=.08)
        box((-7.6, y, 8.0), (1.0, .5, .2), M['dark']); box((-7.6, y, 7.88), (.8, .4, .04), M['lamp'])


def quai_or(M):
    """quai pavé : dallage en deux tons, couronnement de granit, bornes lumineuses, bollards peints, bancs, palmiers en bac."""
    box((0, 0, -.375), (QX, QY, .75), M['stone'])
    for i in range(8):                                                            # dallage en damier par grandes bandes
        for j in range(4):
            if (i + j) % 2: box((-1.0 + (j - 1.5) * 3.6, -QY / 2 + 2.1 + i * 4.25, .0), (3.5, 4.15, .03), M['sand'])
    box((QX / 2 - .5, 0, .02), (1.0, QY, .06), M['trim'])
    box((QX / 2 + .02, 0, -.35), (.04, QY, .5), M['stone2'])
    for k in range(8):                                                            # bornes lumineuses
        y = -15.5 + k * 4.4
        cyl((QX / 2 - 1.6, y, 0), .12, .85, M['dark'], seg=8); cyl((QX / 2 - 1.6, y, .85), .13, .2, M['lamp'], seg=8)
        cyl((QX / 2 - 1.6, y, 1.05), .15, .05, M['dark'], seg=8)
    for k in range(6): bollard_fonte((QX / 2 - .6, -13.2 + k * 5.6, .05), M, 'roofg')
    for y in (-9, 9):                                                             # palmiers en bac + bancs
        box((-6.5, y, .35), (1.2, 1.2, .7), M['white'])
        cyl((-6.5, y, .7), .14, 4.2, M['wood'], seg=6, r2=.1)
        for k in range(6):
            a = k * math.pi / 3; box((-6.5 + .9 * math.cos(a), y + .9 * math.sin(a), 4.75), (1.9, .45, .05), M['palm'], rz=a, ry=.35)
        box((-6.5, y + 2.2, .45), (2.0, .5, .08), M['wood_light']); box((-6.5, y + 2.42, .7), (2.0, .06, .4), M['wood_light'])
        for dx in (-.85, .85): box((-6.5 + dx, y + 2.2, .22), (.1, .5, .44), M['iron'])
    for y in (-15.5, 15.5):                                                       # réverbères de style
        cyl((-8.2, y, 0), .1, 4.0, M['roofg'], seg=6, r2=.06)
        lathe((-8.2, y, 3.9), [(.1, 0), (.2, .2), (.16, .55), (1e-7, .7)], M['lamp'], seg=6)


# =====================================================================================
# Bureau du port (8 × 6 m)
# =====================================================================================
def bureau_cases(M):
    """case du pêcheur : murs de planches, toit de palmes, galerie couverte, filets à sécher, nasses, rames, flotteurs."""
    w, d, ze, h = 5.0, 3.6, 2.5, 1.7; yb = .9
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * (w / 2 - .1), yb + sy * (d / 2 - .1), 0), .12, .45, M['stone'], seg=6)   # roches de pied
    box((0, yb, .5), (w, d, .1), M['wood_dark'])
    box((0, yb, .55 + (ze - .55) / 2), (w - .1, d - .1, ze - .55), M['wood_light'])
    for k in range(5): box((0, yb - d / 2 + .02, .8 + k * .4), (w, .04, .03), M['wood'])   # clins
    for sx in (-1, 1): box((sx * w / 2, yb, .55 + (ze - .55) / 2), (.08, d + .02, ze - .55), M['wood'])
    box((-.9, yb - d / 2 - .02, 1.4), (.85, .05, 1.7), M['paint'])                # porte bleue
    box((1.3, yb - d / 2 - .02, 1.6), (.7, .05, .65), M['dark'])
    box((1.3 + .5, yb - d / 2 - .45, 1.7), (.6, .04, .7), M['paint'], rx=1.2)    # volet relevé
    # toit de palmes : faîtage selon X
    a = math.atan2(h, d / 2); ov = .55; Dd = d / 2 + ov; Ls = Dd / math.cos(a)
    for s in (-1, 1):
        box((0, yb + s * Dd / 2, ze + h - Dd * math.tan(a) / 2 + .07), (w + 1.0, Ls, .14), M['thatch'], rx=-s * a)
        box((0, yb + s * Dd * .45, ze + h - Dd * .45 * math.tan(a) + .17), (w + .96, Ls * .2, .05), M['basket'], rx=-s * a)
    prism_yz([(yb - d / 2, ze), (yb + d / 2, ze), (yb, ze + h)], -w / 2 - .04, -w / 2 + .04, M['thatch'])
    prism_yz([(yb - d / 2, ze), (yb + d / 2, ze), (yb, ze + h)], w / 2 - .04, w / 2 + .04, M['thatch'])
    prism_yz([(yb - .3, ze + h - .1), (yb + .3, ze + h - .1), (yb, ze + h + .25)], -w / 2 - .5, w / 2 + .5, M['palm'])
    # galerie : 3 poteaux et auvent de palmes, banc
    for x in (-2.3, 0, 2.3): cyl((x, -2.6, 0), .07, 2.1, M['wood_dark'], seg=6)
    box((0, -1.75, 2.05), (5.2, 2.0, .1), M['thatch'], rx=-.17)
    box((-1.8, -1.8, .45), (1.4, .4, .06), M['wood'])
    # filets de pêche tendus entre deux perches + flotteurs, nasses, rames
    for y in (-2.7, 2.7): cyl((3.65, y, 0), .05, 2.6, M['wood'], seg=5)        # filets tendus sur le côté droit
    for k in range(3):
        box((3.65 + k * .05, 0, 2.3 - k * .4), (.02, 5.4, .35), M['rope'], ry=.2 * k)
    for k in range(6): ball((3.6, -2.2 + k * .88, 2.5), .07, M['red'] if k % 2 else M['yellow'], seg=(6, 3))
    for (x, y) in ((-3.2, -.4), (-3.4, .5)): lathe((x, y, 0), [(.45, 0), (.4, .5), (.2, .65), (1e-7, .62)], M['basket'], seg=8)
    rev((-3.3, 1.8, .2), [(.32, 0), (.42, .5), (.3, 1.0), (.12, 1.1)], M['basket'], seg=8, axis='X')
    for k in range(2): rod((2.62 + k * .15, -.5, .1), (2.75 + k * .15, -.2, 2.2), .03, M['wood_light'])   # rames
    for k in range(2): box((2.75 + k * .15, -.22, 2.0), (.12, .03, .45), M['wood_light'], rx=-.1)
    lathe((-2.6, -2.5, 0), [(.25, 0), (.3, .3), (.2, .5), (.1, .55)], M['drum'], seg=8)   # canari (jarre)


def bureau_colonial(M):
    """maison du port en bois : soubassement de pierre, murs à clins teintables, toit à 4 pans de tôle rouge, galerie, cloche."""
    w, d, h, ph = 7.4, 4.0, 3.1, .6; yb = 1.0
    box((0, 0, ph / 2), (w + .4, 6.0, ph), M['stone'])
    box((0, yb, ph + h / 2), (w, d, h), M['wall'])
    for k in range(8): box((0, yb - d / 2 - .02, ph + .3 + k * .38), (w, .04, .04), M['trim'])
    for sx in (-1, 1): box((sx * w / 2, yb, ph + h / 2), (.12, d + .1, h), M['trim'])
    for x in (-2.4, 2.4): shutters(x, yb - d / 2, ph + 1.6, .9, 1.5, M)
    box((0, yb - d / 2 - .03, ph + 1.15), (1.2, .06, 2.3), M['shut'])            # porte
    box((0, yb - d / 2 - .05, ph + 2.4), (1.5, .08, .12), M['trim'])
    box((0, yb - d / 2 - .06, ph + 2.75), (2.2, .05, .4), M['sign'])             # écriteau « Bureau du port »
    box((0, yb - d / 2 - .09, ph + 2.75), (1.8, .02, .08), M['dark'])
    for sx in (-1, 1): shutters(sx * w / 2, yb, ph + 1.6, .8, 1.4, M, side=sx, axis='X')
    # galerie
    vy = -2.75
    box((0, (vy + yb - d / 2) / 2, ph + .03), (w + .2, yb - d / 2 - vy + .3, .06), M['wood_light'])
    for x in (-3.6, -1.2, 1.2, 3.6): box((x, vy, ph + h / 2), (.16, .16, h), M['trim'])
    for x0, x1 in ((-3.6, -1.2), (1.2, 3.6)):
        box(((x0 + x1) / 2, vy, ph + .9), (x1 - x0, .07, .07), M['trim'])
        for k in range(1, 7): box((x0 + k * (x1 - x0) / 7, vy, ph + .48), (.05, .05, .8), M['trim'])
    for k in range(3): box((0, vy - .25 - k * .3, ph - (k + 1) * .17 + .08), (1.6, .3, .17), M['stone'])
    hip(0, (vy - .2 + yb + d / 2) / 2, ph + h, w + .2, yb + d / 2 - vy + .2, 1.5, .35, M['tin'], M['trim'])
    for k in range(6): box((-w / 2 - .2 + (k + .5) * (w + .9) / 6, vy - .55, ph + h - .1), (.5, .04, .16), M['trim'])   # lambrequin
    # cloche du port sur potence, mât
    rod((3.6, vy - .05, ph + 2.6), (3.6, vy - .7, ph + 2.6), .04, M['iron'])
    lathe((3.6, vy - .7, ph + 2.0), [(.22, 0), (.18, .2), (.12, .45), (1e-7, .5)], M['gold'], seg=8)
    cyl((-4.6, -2.4, 0), .06, 6.0, M['white'], seg=6, r2=.04)
    box((-4.6, -2.95, 5.55), (.02, 1.0, .65), M['red'])


def bureau_or(M):
    """capitainerie blanche à tour d'horloge : corps à arcades, terrasse à balustres, tour carrée, horloge, dôme, lanternes."""
    w, d, h = 8.0, 5.0, 3.8; yb = .5
    box((0, 0, .15), (w + .4, 6.0, .3), M['stone'])
    box((0, yb, .3 + h / 2), (w, d, h), M['white'])
    box((0, yb, .3 + h), (w + .3, d + .3, .25), M['trim'])                        # corniche
    for x in (-3.0, -1.5, 1.5, 3.0):                                              # arcades vitrées
        box((x, yb - d / 2 - .02, 1.5), (1.0, .05, 2.0), M['glass'])
        cyl((x, yb - d / 2 - .02, 2.5), .5, .05, M['glass'], seg=10, axis='Y')
        cyl((x, yb - d / 2 - .01, 2.5), .62, .03, M['trim'], seg=10, axis='Y')
    for sx in (-1, 1):
        for y in (-.6, 1.6):
            box((sx * (w / 2 + .02), y, 1.7), (.05, .9, 1.8), M['glass'])
            box((sx * (w / 2 + .04), y, 2.7), (.08, 1.1, .12), M['trim'])
    for x in (-w / 2 + .3, -w / 2 + 3.0, w / 2 - 3.0, w / 2 - .3):              # balustrade de terrasse
        box((x, yb - d / 2 + .05, 4.55), (.25, .25, .5), M['white'])
    box((0, yb - d / 2 + .05, 4.85), (w, .2, .1), M['white'])
    for k in range(14): cyl((-w / 2 + .6 + k * (w - 1.2) / 13, yb - d / 2 + .05, 4.3), .06, .5, M['white'], seg=6)
    for sx in (-1, 1): box((sx * (w / 2 - .05), yb, 4.65), (.15, d, .5), M['white'])
    # tour d'horloge au centre-arrière
    tx, ty = 0, yb + .6
    box((tx, ty, 6.0), (2.2, 2.2, 3.6), M['white'])
    box((tx, ty, 7.85), (2.5, 2.5, .2), M['trim'])
    for s, axis in ((-1, 'Y'), (1, 'X'), (-1, 'X')):                              # cadrans (devant, côtés)
        if axis == 'Y':
            cyl((tx, ty - 1.12, 6.9), .62, .05, M['gold'], seg=14, axis='Y'); cyl((tx, ty - 1.15, 6.9), .52, .04, M['sign'], seg=14, axis='Y')
            rod((tx, ty - 1.19, 6.9), (tx, ty - 1.19, 7.3), .025, M['dark']); rod((tx, ty - 1.19, 6.9), (tx + .3, ty - 1.19, 6.85), .025, M['dark'])
        else:
            cyl((tx + s * 1.12, ty, 6.9), .55, .05, M['sign'], seg=12, axis='X')
            rod((tx + s * 1.16, ty, 6.9), (tx + s * 1.16, ty, 7.25), .02, M['dark'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((tx + sx * .9, ty + sy * .9, 8.45), (.22, .22, 1.0), M['white'])   # lanternon ouvert
    box((tx, ty, 8.55), (.6, .6, .6), M['gold'])                                  # cloche
    box((tx, ty, 9.0), (2.4, 2.4, .15), M['trim'])
    lathe((tx, ty, 9.05), [(1.05, 0), (1.0, .35), (.7, .8), (.25, 1.15), (1e-7, 1.2)], M['roofg'], seg=12)
    rod((tx, ty, 10.2), (tx, ty, 11.0), .03, M['gold']); ball((tx, ty, 10.35), .1, M['gold'], seg=(6, 4))
    # entrée : marches, lanternes, enseigne et mât
    for k in range(2): box((0, yb - d / 2 - .3 - k * .3, .25 - k * .12), (2.2, .3, .12), M['stone'])
    for x in (-.85, .85):
        rod((x, yb - d / 2, 2.3), (x, yb - d / 2 - .35, 2.3), .025, M['gold'])
        lathe((x, yb - d / 2 - .4, 2.05), [(.07, 0), (.12, .1), (.1, .34), (1e-7, .4)], M['lamp'], seg=6)
    box((0, yb - d / 2 - .04, 3.55), (2.6, .05, .35), M['roofg'])
    text('CAPITAINERIE', (0, yb - d / 2 - .08, 3.55), .24, M['gold'], depth=.02)
    cyl((w / 2 - .3, yb, 4.55), .05, 4.0, M['white'], seg=6, r2=.035)
    for i, c in enumerate(('blue', 'white', 'red')): box((w / 2 - .3, yb - .3 - i * .4, 8.2), (.02, .4, .6), M[c])


# =====================================================================================
# Marchandises (lot 7.8 × 6.2 m)
# =====================================================================================
def cargo_cases(M):
    """paniers de fruits, régimes de bananes, nasses, nattes de palmes, coprah, calebasses."""
    for x in (-2.4, 0.0, 2.4): box((x, 0, .015), (2.2, 5.6, .03), M['palm'] if x else M['basket'])   # nattes
    for (x, y) in ((-2.6, -1.8), (-2.0, -1.1), (-2.7, -.4)):                    # paniers de fruits
        lathe((x, y, 0), [(.2, 0), (.32, .3), (.34, .38), (1e-7, .38)], M['basket'], seg=8)
        for k in range(3): ball((x + .12 * math.cos(k * 2.1), y + .12 * math.sin(k * 2.1), .42), .11, M['fruitY' if k % 2 else 'fruitR'], seg=(6, 3))
    for (x, y, r) in ((-.4, -1.6, 0), (.5, -1.4, .7), (0, -.4, 1.4), (.6, .6, .3), (-.5, .8, 2.0)):   # régimes de bananes
        lathe((x, y, 0), [(.22, 0), (.3, .25), (.26, .6), (.14, .8), (.03, 1.0)], M['fruitG'], seg=6)
        cyl((x, y, 1.0), .03, .25, M['wood_dark'], seg=4)
    for (x, y) in ((2.3, -1.6), (2.7, -.3), (2.0, .9)):                          # nasses (casiers en bambou tressé)
        rev((x, y, .45), [(.25, 0), (.5, .3), (.48, .6), (.2, .85)], M['bamboo'], seg=6, axis='Y')
    for (x, y) in ((-2.3, 1.6), (-1.7, 2.1), (-2.5, 2.4)): sack((x, y, .25), M['jute'])
    for k in range(5): ball((.2 + .35 * k, 2.4 - .1 * (k % 2), .17), .17, M['wood'], seg=(6, 3))   # cocos
    lathe((2.3, 2.3, 0), [(.15, 0), (.25, .2), (.2, .38), (.06, .45)], M['drum'], seg=8)


def cargo_colonial(M):
    """tonneaux de rhum couchés en pyramide, tonneaux debout, caisses de bois cerclées, sacs de sucre et de café."""
    for k in range(3): barrel((-2.4 + k * .7, -1.8, .35), M, .33, 1.0, axis='Y')
    for k in range(2): barrel((-2.05 + k * .7, -1.8, .95), M, .33, 1.0, axis='Y')
    for k in range(2): cyl((-2.4 + k * 1.4, -1.8, 0), .1, .08, M['wood_dark'], seg=4)   # cales
    for (x, y) in ((-2.6, .5), (-1.9, .7), (-2.3, 1.2)): barrel((x, y, 0), M, .33, .95)
    for (x, y, z, s) in ((.6, -1.6, 0, 1.0), (1.7, -1.6, 0, 1.0), (1.15, -1.6, .9, .9), (2.8, -1.0, 0, .8)):   # caisses
        crate((x, y, z), (s, .9 * s, .9 * s), M)
        for sy in (-1, 1): box((x, y + sy * .2 * s, z + .9 * s - .02), (s + .02, .04, .03), M['iron'])
    for i in range(3):
        for j in range(2): sack((.7 + i * .8, .9 + j * .6, .25), M['jute'] if (i + j) % 2 else M['paper'])
    for i in range(2): sack((1.1 + i * .8, 1.2, .65), M['jute'])
    box((-.2, 2.4, .08), (1.4, 1.0, .16), M['wood'])                              # diable / brouette de quai
    for sx in (-1, 1): cyl((-.2 + sx * .55, 2.0, .2), .2, .06, M['wood_dark'], seg=8, axis='X')
    box((-.2, 2.9, .5), (1.2, .06, .7), M['wood'])


def container(c, M, m, rz=0.0, ribs=6, stripe=None):
    x, y, z = c; w, d, h = 2.4, 6.0, 2.5
    cs, sn = math.cos(rz), math.sin(rz)
    P = lambda dx, dy, dz: (x + dx * cs - dy * sn, y + dx * sn + dy * cs, z + dz)
    box(P(0, 0, h / 2), (w, d, h), M[m], rz=rz)
    for k in range(ribs):
        dy = -d / 2 + .5 + k * (d - 1) / (ribs - 1)
        for sx in (-1, 1): box(P(sx * (w / 2 + .02), dy, h / 2), (.05, .14, h - .2), M[m], rz=rz)
    for sx in (-1, 1):
        for sy in (-1, 1): box(P(sx * (w / 2 - .06), sy * (d / 2 - .06), h / 2), (.16, .16, h + .02), M['dark'], rz=rz)
    for sx in (-.42, .42): box(P(sx, -d / 2 - .03, h / 2), (.05, .05, h - .25), M['metal'], rz=rz)   # barres de fermeture
    box(P(0, -d / 2 - .01, h / 2), (.03, .03, h - .2), M['dark'], rz=rz)
    if stripe: box(P(0, 0, h * .78), (w + .06, d - .4, .3), M[stripe], rz=rz)


def cargo_moderne(M):
    """trois conteneurs de 20 pieds côte à côte, un quatrième gerbé, palettes filmées."""
    for i, m in enumerate(('red', 'blue', 'yellow')): container((-2.7 + i * 2.7, 0, 0), M, m)
    container((-1.35, 0, 2.52), M, 'green')
    box((3.0, -2.6, .07), (1.1, .9, .14), M['wood_light']); box((3.0, -2.6, .55), (1.0, .8, .8), M['paper'])


def cargo_or(M):
    """conteneurs fraîchement peints (bandes blanches et dorées), caisses de bois verni « premium », rubalise."""
    container((-2.7, 0, 0), M, 'paint', stripe='white')
    container((0, 0, 0), M, 'roofg', stripe='gold')
    container((-2.7, 0, 2.52), M, 'red', stripe='white')
    for (x, y, z) in ((2.5, -1.9, 0), (3.2, -1.9, 0), (2.85, -1.9, .65)):        # caisses premium
        box((x, y, z + .07), (.66, .66, .14), M['wood_dark'])
        box((x, y, z + .39), (.6, .6, .5), M['wood_light'])
        for sx in (-1, 1):
            for sy in (-1, 1): box((x + sx * .28, y + sy * .28, z + .39), (.06, .06, .52), M['gold'])
        box((x, y - .31, z + .42), (.32, .02, .2), M['sign'])
    for (x, y) in ((2.6, 1.4), (3.3, 2.2)):                                     # plots et cordon
        cyl((x, y, 0), .18, .05, M['dark'], seg=8); cyl((x, y, 0), .05, .9, M['gold'], seg=6)
    rod((2.6, 1.4, .85), (3.3, 2.2, .85), .025, M['red'], seg=4)


# =====================================================================================
ITEMS = [('entrepot_cases', entrepot_cases), ('entrepot_colonial', entrepot_colonial), ('entrepot_moderne', entrepot_moderne), ('entrepot_or', entrepot_or),
         ('levage_cases', levage_cases), ('levage_colonial', levage_colonial), ('levage_moderne', levage_moderne), ('levage_or', levage_or),
         ('quai_cases', quai_cases), ('quai_colonial', quai_colonial), ('quai_moderne', quai_moderne), ('quai_or', quai_or),
         ('bureau_cases', bureau_cases), ('bureau_colonial', bureau_colonial), ('bureau_or', bureau_or),
         ('cargo_cases', cargo_cases), ('cargo_colonial', cargo_colonial), ('cargo_moderne', cargo_moderne), ('cargo_or', cargo_or)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 4) * 40.0, (i // 4) * 45.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        print('%-18s %5d tris  dims %s' % (name, tris, tuple(round(v, 2) for v in o.dimensions)))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'port_ages.glb'), objs)


if __name__ == '__main__':
    build()
