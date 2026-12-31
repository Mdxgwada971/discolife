# Discolife — loisirs selon l'âge de la ville : stade, circuit, plage, bateaux de plaisance, ponton (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/loisirs.py        → public/models/loisirs.glb
#           python3 tools/blender/lite.py loisirs   → public/models/loisirs_lite.glb (version téléphones)
# Âges : cases = niv. 1–2, colonial = 3–4, moderne = 5–6, or = 7–8.
#   stade (emprise 27 × 27 m du stade de ville3d.js, centre (60, 20) ; terrain 25 × 17 m, lignes 24 × 16, buts à x = ±11.7 ;
#     tribune du côté -Y de Blender = +z du jeu, spectateurs tournés vers le terrain) :
#     stade_cases (terre battue, cages en bambou, bancs de planches, ajoupa de palmes), stade_col (pelouse, buts en bois peint,
#     petite tribune de bois couverte de tôle), stade_moderne (tribune béton à sièges teintables « seat », 4 mâts de
#     projecteurs light), stade_or (pelouse rayée, tribune blanche et dorée couverte d'un auvent, lampes lamp, projecteurs light) ;
#   circuit (niveau 8) : tribune_circuit (26 × 5 m, H 3.5 : gradins métal, toit « paint »), stand_circuit (box 14 × 5 m,
#     H 3.25 : 4 rideaux, lampes light), portique_depart (14 m de large selon X, H 7.4 : feux de départ light) ;
#     tribune et stand sont tournés vers -Y (= +z du jeu) : les poser avec rot = π pour regarder la piste (-z) ;
#     le portique enjambe X : rot = π/2 pour enjamber la piste selon z ;
#   plage : paillote_cases (abri de palmes), paillote_col (kiosque à glaces en bois peint), paillote_or (bar de plage chic doré)
#     — emprise 6.5 × 4.5 m comme la paillote du maire, comptoir côté -Y (rot = π dans le jeu pour le tourner vers la route) ;
#     transat_bois (chaise longue 0.75 × 1.9 m, dossier côté +Y = -z du jeu comme lounger() ; toile « awning » teintable) ;
#   bateaux (origine = centre de la ligne de flottaison, z = 0 = eau, étrave vers -Y comme « saintoise » : poser avec py = -.3) :
#     vedette (6.6 m, console centrale + T-top, coque « hull » teintable, hors-bord), goelette (voilier de cabotage 13.5 m,
#     2 mâts, voiles roulées, coque « hull » teintable), yacht_or (10 m, blanc, liseré et rambardes dorés, feux lamp) ;
#   ponton (comme « ponton » de port.glb : 24 × 5 m selon X, dessus du platelage à z = +.5, pieux jusqu'à z = -2.5 ; côté
#     terre à -X, échelle à +X ; poser avec py = -.45) : ponton_moderne (pieux et longrines béton, platelage bois, lampadaires
#     LED light aux mêmes places que les lampadaires en fonte, x = ±7.5), ponton_or (teck, bornes lumineuses dorées lamp,
#     bollards dorés, main courante de cordage).
# Repère (identique à life.py / meteo.py / port_ages.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF).
#   Origine = centre de l'emprise au sol (z = 0) ; façade vers -Y de Blender (= +z dans le jeu).
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de port_ages.py (wood…, paint, trim, awning, white,
#   red, yellow, iron, metal, dark, conc, stone, gold, glass, sign, tin, hull, sail, bamboo, sand, earth, roofg, steel, jute…)
#   + grass / grass2 (pelouse, deux tons), seat (sièges des tribunes), net (filets), teak (teck), rubber (pneus, défenses),
#   antif (antifouling des carènes) ; lumineux : flame, lamp (lampes, bornes, hublots), light (projecteurs, LED, feux de départ).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
import meteo as MT
import port_ages as PA
from life import box, cyl, rod, path, ball, lathe, prism_yz
from meteo import prism_xz, text, add_multi
from port_ages import hip, barrel, crate, sack


def materials():
    M = PA.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(grass=c('grass', '#4f9a3f', .95), grass2=c('grass2', '#5fad4a', .95), seat=c('seat', '#2f6fb3', .6),
             net=c('net', '#e9e9e4', .9), teak=c('teak', '#9c6a3a', .8), rubber=c('rubber', '#1a1a1a', .9),
             antif=c('antif', '#7a2a24', .8))
    return M


# ------------------------------------------------------------------ aides
def xform(start, m4):
    for o in L.P[start:]: o.data.transform(m4)


def lines_pitch(M, z=.065, w=.12, m='trim'):
    """lignes blanches d'un terrain 24 × 16 : contour, médiane, rond central, surfaces de réparation."""
    for y in (-8, 8): box((0, y, z), (24 + w, w, .01), M[m])
    for x in (-12, 0, 12): box((x, 0, z), (w, 16, .01), M[m])
    n = 16
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n; box((2.2 * math.cos(a), 2.2 * math.sin(a), z), (w, 2 * math.pi * 2.2 / n + .02, .01), M[m], rz=a)
    for s in (-1, 1):
        box((s * 9.5, 0, z), (w, 7, .01), M[m])
        for y in (-3.5, 3.5): box((s * 10.75, y, z), (2.5, w, .01), M[m])


def goal(M, x, s, m='white', r=.07, net=True, bamboo=False):
    """but de 3.6 × 2.4 m à x, ouvert vers le centre (s = -1 : but de droite, ouvert vers -X)."""
    for y in (-1.8, 1.8):
        if bamboo: cyl((x, y, 0), r, 2.35, M[m], seg=5)
        else: box((x, y, 1.2), (2 * r, 2 * r, 2.4), M[m])
    if bamboo:
        rod((x, -1.9, 2.3), (x, 1.9, 2.3), r * .9, M[m], seg=5)
        for y in (-1.8, 1.8): cyl((x, y, 2.2), r * 1.6, .14, M['rope'], seg=5)
        for y in (-1.8, 1.8): rod((x, y, 2.2), (x - s * 1.1, y, 0), .04, M[m])   # jambes de force
        return
    rod((x, -1.8 - r, 2.4 - r), (x, 1.8 + r, 2.4 - r), r, M[m])
    if net:
        xb = x - s * 1.3
        for y in (-1.8, 1.8):
            rod((x, y, 2.33), (xb, y, 1.4), .025, M['metal']); rod((xb, y, 1.4), (xb, y, 0), .025, M['metal'])
            prism_xz([(x, 0), (x, 2.33), (xb, 1.4), (xb, 0)], y - .01, y + .01, M['net'])
        box(((x + xb) / 2, 0, 1.9), (abs(x - xb) * 1.04, 3.6, .02), M['net'], ry=s * math.atan2(.93, 1.3))
        box((xb, 0, .7), (.02, 3.6, 1.4), M['net'])


def corner_flags(M, m='red'):
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl((sx * 12, sy * 8, 0), .02, 1.5, M['white'], seg=4)
            box((sx * 12 + .17, sy * 8, 1.37), (.32, .01, .22), M[m])


def bench(x, y, M, l=4.0, z=.45, m='wood_light'):
    box((x, y, z), (l, .34, .06), M[m])
    for dx in (-l / 2 + .3, 0, l / 2 - .3): cyl((x + dx, y, 0), .06, z - .03, M['wood_dark'], seg=5)


def mast_light(M, x, y, h=13.0, m='metal', collar=None):
    """mât de projecteurs tourné vers le centre du terrain."""
    cyl((x, y, 0), .55, .3, M['conc'], seg=6)
    cyl((x, y, .3), .2, h - .3, M[m], seg=6, r2=.12)
    if collar: cyl((x, y, h - 1.2), .2, .25, M[collar], seg=6)
    d = Vector((-x, -y, 0)).normalized(); rz = math.atan2(-d.x, d.y)
    hp = Vector((x, y, h + .5)) + d * .25
    box(hp, (2.4, .3, 1.5), M['dark'], rz=rz)
    for k in (-1, 1):
        for j in (-1, 1):
            q = hp + d * .16 + Vector((-d.y, d.x, 0)) * k * .58 + Vector((0, 0, j * .36))
            box(q, (1.0, .04, .6), M['light'], rz=rz)


def loft(secs, M, bottom, top, deck, transom=None, wl=0.0, start=None):
    """coque : sections (listes de points de bâbord à tribord via la quille) de l'étrave à l'arrière.
    faces sous la flottaison wl → bottom, au-dessus → top ; pont plat entre les plats-bords → deck ; tableau → transom."""
    bm = bmesh.new(); mats = [M[bottom], M[top], M[deck], M[transom or top]]
    V = [[bm.verts.new(p) for p in s] for s in secs]; k = len(secs[0])
    for i in range(len(V) - 1):
        for j in range(k - 1):
            f = bm.faces.new((V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]))
            f.material_index = 0 if sum(v.co.z for v in f.verts) / 4 < wl else 1
        f = bm.faces.new((V[i][0], V[i + 1][0], V[i + 1][k - 1], V[i][k - 1])); f.material_index = 2
    f = bm.faces.new(V[0][::-1]); f.material_index = 1
    f = bm.faces.new(V[-1]); f.material_index = 3
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add_multi(bm, mats, smooth=False)


def hull_secs(Lg, B, zt, zk, prof, n=12, wfn=None, sheer=.3, rise=.5, bow=.3, rake=0.0):
    """sections d'une coque, étrave à -Y : largeur wfn(t), plat-bord zt + sheer (relevé d'étrave), quille zk relevée à l'avant,
    étrave inclinée : les points bas reculent de rake (m) à l'étrave."""
    out = []
    for i in range(n + 1):
        t = i / n; y = -Lg / 2 + Lg * t
        w = wfn(t) if wfn else B / 2 * max(.02, math.sin(min(1, t / .45) * math.pi / 2)) ** .75
        w = max(w, .02)
        top = zt + sheer * (1 - t) ** 2
        kb = zk + (rise * (1 - t / bow) ** 2 if t < bow else 0)
        out.append([Vector((w * fx, y + rake * (1 - fz) * (1 - t) ** 3, kb + (top - kb) * fz)) for fx, fz in prof])
    return out


CHINE = [(-1, 1), (-.97, .52), (-.72, .3), (0, 0), (.72, .3), (.97, .52), (1, 1)]
ROUND = [(-1, 1), (-.99, .62), (-.88, .3), (-.52, .08), (0, 0), (.52, .08), (.88, .3), (.99, .62), (1, 1)]


# =====================================================================================
# Stades (27 × 27 m ; terrain au centre, tribune côté -Y)
# =====================================================================================
def stade_cases(M):
    """terre battue, cages en bambou ligaturées, bancs de planches sur piquets, ajoupa de palmes, pierres de bornage."""
    box((0, 0, .025), (25, 17, .05), M['earth'])
    for y in (-8, 8): box((0, y, .055), (24, .1, .01), M['sand'])                     # traits tracés au sable
    box((0, 0, .055), (.1, 16, .01), M['sand'])
    for x in (-12, 12): box((x, 0, .055), (.1, 16, .01), M['sand'])
    goal(M, -11.7, 1, 'bamboo', r=.075, bamboo=True); goal(M, 11.7, -1, 'bamboo', r=.075, bamboo=True)
    for sx in (-1, 1):
        for sy in (-1, 1): ball((sx * 12.3, sy * 8.3, .1), .22, M['stone'], seg=(5, 3), sc=(1, 1, .6))
    for x in (-8.5, -4.2, 4.2, 8.5): bench(x, -9.6, M, 3.6)                          # bancs du premier rang
    for x in (-6.4, 6.4): bench(x, -10.9, M, 3.6, z=.7, m='wood')                    # second rang, plus haut
    # ajoupa de palmes au milieu (ombre pour les anciens)
    for x in (-2.2, 2.2):
        for y in (-9.4, -12.0): cyl((x, y, 0), .08, 2.5 if y < -10 else 2.8, M['wood_dark'], seg=5)
    box((0, -10.7, 2.75), (5.6, 3.4, .14), M['thatch'], rx=-.1)
    for i in range(8): box((-2.6 + i * .74, -9.0, 2.62), (.5, .06, .4), M['basket'], rx=.2)   # frange de palmes
    box((0, -10.7, 2.9), (5.2, .5, .1), M['palm'])
    bench(0, -10.6, M, 3.4, z=.45, m='wood')
    lathe((3.2, -9.3, 0), [(.18, 0), (.24, .25), (.16, .42), (.07, .48)], M['drum'], seg=7)   # canari d'eau
    ball((1.5, 1.0, .17), .12, M['wood_light'], seg=(6, 4))                          # ballon (de cuir usé)
    for x in (-12.6, 12.6):                                                           # haie de bambou aux deux bouts
        for k in range(5): cyl((x, -6 + k * 3, 0), .05, 1.1, M['bamboo'], seg=4)
        rod((x, -6, .9), (x, 6, .9), .03, M['bamboo'], seg=4)


def stade_col(M):
    """pelouse, buts en bois peint, petite tribune de bois à gradins couverte de tôle rouge, lambrequin, barrière de piquets."""
    box((0, 0, .025), (25, 17, .05), M['grass'])
    lines_pitch(M); corner_flags(M, 'yellow')
    goal(M, -11.7, 1, 'trim', r=.07, net=False); goal(M, 11.7, -1, 'trim', r=.07, net=False)
    # tribune 12 × 3 m centrée en y = -11.5, 3 gradins de planches montant vers -Y
    y0, y1 = -10.0, -13.0
    for k in range(3):
        yf = y0 - k * .9; zt = .45 + k * .45
        box((0, yf - .45, zt - .03), (12, .9, .06), M['wood_light'])                  # assise
        box((0, yf, zt / 2), (12, .05, zt), M['wood'])                                # contremarche
    box((0, y1 + .05, 1.6), (12.2, .08, 3.2), M['wood'])                              # paroi arrière
    for k in range(6): box((0, y1, .3 + k * .5), (12.2, .04, .04), M['wood_dark'])
    for sx in (-1, 1): box((sx * 6.05, (y0 + y1) / 2, .8), (.06, 3, 1.6), M['wood'])
    for x in (-6, -2, 2, 6):
        box((x, y0 + .1, 1.55), (.14, .14, 3.1), M['trim']); box((x, y1 + .15, 1.7), (.14, .14, 3.4), M['trim'])
        rod((x, y0 + .1, 2.9), (x, y0 - .5, 3.1), .04, M['trim'])
    box((0, (y0 + y1) / 2 - .05, 3.3), (12.8, 3.9, .08), M['tin'], rx=-.07)          # toit en appentis
    for k in range(10): rod((-6.4 + k * 1.42, y0 + .85, 3.16), (-6.4 + k * 1.42, y1 - .9, 3.43), .02, M['tin'])
    for k in range(16): box((-6.2 + k * .827, y0 + .9, 3.0), (.5, .03, .22), M['trim'])   # lambrequin
    box((0, y0 + .9, 3.13), (12.8, .04, .08), M['trim'])
    box((0, y0 + .95, 2.75), (2.6, .04, .4), M['sign'])                              # écriteau du club
    box((0, y0 + .98, 2.75), (2.2, .02, .08), M['dark'])
    for xa, xb in ((-12.5, -6.5), (6.5, 12.5)):
        rod((xa, -9.2, .7), (xb, -9.2, .7), .03, M['trim']); rod((xa, -9.2, .35), (xb, -9.2, .35), .03, M['trim'])
        for k in range(7): box((xa + k * (xb - xa) / 6, -9.2, .45), (.07, .07, .9), M['trim'])
    bench(-9.5, -10.3, M, 3.6); bench(9.5, -10.3, M, 3.6)
    cyl((-12.8, -12.8, 0), .06, 6.5, M['trim'], seg=6, r2=.04)                      # mât du club
    box((-12.8, -12.2, 6.1), (.02, 1.1, .7), M['paint'])


def tiers(M, n, x0, x1, y0, dy, dz, z0, step_m, seat_m, back=True):
    """gradins massifs montant vers -Y : n marches de profondeur dy, contremarche dz, sièges en bande avec dossier."""
    for k in range(n):
        yf = y0 - k * dy; zt = z0 + (k + 1) * dz
        box(((x0 + x1) / 2, yf - dy / 2 - (n - k - 1) * dy / 2, zt / 2), (x1 - x0, dy * (n - k), zt), M[step_m])
        box(((x0 + x1) / 2, yf - dy * .55, zt + .2), (x1 - x0 - .4, .4, .08), M[seat_m])
        if back: box(((x0 + x1) / 2, yf - dy * .78, zt + .38), (x1 - x0 - .4, .05, .36), M[seat_m])


def stade_moderne(M):
    """pelouse, lignes, buts métalliques à filets, tribune béton (4 gradins, sièges teintables), 4 mâts de projecteurs light."""
    box((0, 0, .025), (25, 17, .05), M['grass'])
    lines_pitch(M); corner_flags(M, 'yellow')
    goal(M, -11.7, 1); goal(M, 11.7, -1)
    tiers(M, 4, -12, 12, -10.2, .75, .45, 0, 'conc', 'seat')
    box((0, -13.25, 1.3), (24, .3, 2.6), M['conc'])                                  # mur de fond
    for x in (-4, 4):                                                                 # escaliers (bandes jaunes)
        for k in range(4): box((x, -10.2 - k * .75 - .1, .45 * (k + 1) + .01), (1.0, .2, .02), M['yellow'])
    for x in (-12, -6, 0, 6, 12): box((x, -10.05, .55), (.05, .05, 1.1), M['metal'])  # garde-corps
    rod((-12, -10.05, 1.1), (12, -10.05, 1.1), .03, M['metal'], seg=4)
    box((0, -13.25, 3.2), (5, .3, 1.4), M['dark']); box((0, -13.42, 3.2), (4.4, .04, .9), M['light'])   # tableau d'affichage
    for sx in (-1, 1): box((sx * 1.6, -13.25, 2.5), (.2, .2, .6), M['metal'])
    for sx in (-1, 1):                                                                # abris de touche
        x = sx * 3.2
        box((x, 9.6, 1.0), (2.6, .06, 2.0), M['glass']); box((x, 9.25, 2.02), (2.7, .8, .06), M['white'])
        for s2 in (-1, 1): box((x + s2 * 1.3, 9.25, 1.0), (.05, .75, 2.0), M['glass'])
        box((x, 9.4, .45), (2.4, .4, .08), M['seat'])
    for sx in (-1, 1):
        for sy in (-1, 1): mast_light(M, sx * 13.0, sy * 12.8 if sy < 0 else 12.6, 13.0)


def stade_or(M):
    """pelouse rayée, tribune blanche à sièges bordeaux sous un auvent blanc frangé d'or, colonnes et fronton dorés, lampes."""
    for i in range(10): box((-12.5 + (i + .5) * 2.5, 0, .025), (2.5, 17, .05), M['grass' if i % 2 else 'grass2'])
    lines_pitch(M); corner_flags(M, 'gold')
    goal(M, -11.7, 1); goal(M, 11.7, -1)
    M['seat_or'] = M.get('seat_or') or mat('seat_or', hexc('#8c1d2c'), .55)
    tiers(M, 5, -11, 11, -9.6, .7, .42, .15, 'white', 'seat_or')
    box((0, -9.6 + .1, .08), (22.4, .3, .16), M['gold'])                            # bordure dorée du premier rang
    box((0, -13.2, 1.6), (22.4, .25, 3.2), M['white'])                                # mur de fond
    for sx in (-1, 1):                                                                # joues latérales à volute
        prism_yz([(-9.5, 0), (-13.3, 0), (-13.3, 3.4), (-12.4, 3.0), (-9.5, .5)], sx * 11 - .15, sx * 11 + .15, M['white'])
        cyl((sx * 11, -9.5, .5), .3, .3, M['gold'], seg=8, axis='X')
    for x in (-10.8, -5.4, 0, 5.4, 10.8):                                             # colonnes dorées
        cyl((x, -13.0, 0), .16, 5.6, M['gold'], seg=8)
        cyl((x, -13.0, 0), .26, .3, M['white'], seg=8)
    for x in (-10.8, 10.8): cyl((x, -9.8, 0), .1, 5.0, M['gold'], seg=6)
    box((0, -11.3, 5.62), (23.6, 4.6, .16), M['white'], rx=.06)                       # auvent
    box((0, -8.98, 5.5), (23.6, .08, .45), M['gold'])                                 # bandeau doré
    for k in range(20): box((-11.3 + k * 1.19, -8.95, 5.18), (.55, .03, .22), M['gold'])  # franges
    for x in (-8, -4, 0, 4, 8): box((x, -10.0, 5.32), (1.6, .2, .06), M['lamp'])       # lampes sous l'auvent
    prism_xz([(-3.2, 5.7), (3.2, 5.7), (0, 7.1)], -9.2, -8.9, M['white'])           # fronton
    prism_xz([(-2.7, 5.85), (2.7, 5.85), (0, 6.85)], -9.25, -9.2, M['gold'])
    ball((0, -9.1, 7.35), .28, M['gold'], seg=(8, 4))
    cyl((0, -9.1, 7.6), .03, .9, M['gold'], seg=4); box((0, -9.1, 8.25), (.02, .7, .4), M['paint'])
    for sx in (-1, 1):                                                                # deux lanternes dorées aux escaliers
        cyl((sx * 4.0, -9.3, 0), .07, 2.2, M['gold'], seg=6)
        lathe((sx * 4.0, -9.3, 2.2), [(.1, 0), (.17, .14), (.14, .45), (1e-7, .55)], M['lamp'], seg=6)
    for sx in (-1, 1):
        for sy in (-1, 1): mast_light(M, sx * 13.0, sy * 12.6, 12.0, m='white', collar='gold')


# =====================================================================================
# Circuit (niveau 8)
# =====================================================================================
def tribune_circuit(M):
    """tribune métallique 26 × 5 m, 4 gradins montant vers +Y (spectateurs tournés vers -Y), toit « paint » sur poteaux."""
    W2 = 13.0
    for k in range(4):
        yf = -2.5 + k * 1.2; zt = .5 + k * .55
        box((0, yf + .6, zt - .04), (26, 1.2, .08), M['metal'])                       # marche
        box((0, yf, zt / 2), (26, .04, zt), M['iron'])                               # contremarche
        box((0, yf + .55, zt + .22), (25.4, .38, .08), M['seat' if k % 2 else 'white'])
        box((0, yf + .76, zt + .4), (25.4, .05, .34), M['seat' if k % 2 else 'white'])
    for x in (-12.9, -6.45, 0, 6.45, 12.9):                                           # charpente en acier
        rod((x, -2.45, .08), (x, 2.4, 2.15), .06, M['iron'])
        box((x, 2.4, 1.65), (.2, .2, 3.3), M['iron'])
        rod((x, -2.45, .5), (x, -2.45, 0), .05, M['iron'])
    box((0, 2.45, 1.4), (26, .05, 2.6), M['metal'])                                   # bardage du fond
    for k in range(14): box((-12.6 + k * 1.94, 2.5, 1.4), (.08, .05, 2.6), M['iron'])
    for sx in (-1, 1): prism_yz([(-2.5, 0), (2.5, 0), (2.5, 2.2), (-2.5, .5)], sx * W2 - .03, sx * W2 + .03, M['metal'])
    for x in (-12.9, 0, 12.9): rod((x, 2.4, 3.3), (x, -2.3, 3.3), .07, M['iron'])    # consoles du toit
    box((0, -.1, 3.4), (27, 5.4, .2), M['paint'], rx=-.04)                           # toit
    box((0, -2.78, 3.25), (27, .06, .5), M['yellow'])                                 # bandeau
    for x in (-9, 0, 9): box((x, -2.82, 3.25), (5, .02, .3), M['dark'])
    rod((-13, -2.4, 1.0), (13, -2.4, 1.0), .03, M['metal'], seg=4)                    # garde-corps
    for x in range(-13, 14, 3): box((x, -2.4, .75), (.05, .05, .5), M['metal'])
    for x in (-9, 0, 9): box((x, -2.6, 3.0), (.5, .2, .15), M['light'])               # projecteurs sous l'avant-toit


def stand_circuit(M):
    """box des stands 14 × 5 m : murs blancs, bandeau teintable, 4 rideaux (un levé, outils), toit débordant, lampes light."""
    w, d, h = 14.0, 5.0, 3.0
    box((0, 0, h / 2), (w, d, h), M['white'])
    box((0, 0, h + .125), (14.6, 5.6, .25), M['dark'])                               # dalle de toit
    box((0, -2.81, h + .12), (14.6, .02, .2), M['paint'])
    box((0, -2.52, 2.72), (w, .06, .5), M['paint'])                                  # bandeau d'enseigne
    for k in range(4):
        x = -5.5 + k * 3.6
        if k == 1:                                                                    # box ouvert
            box((x, -2.49, 1.2), (2.8, .02, 2.4), M['dark'])
            cyl((x, -2.62, 2.32), .14, 2.8, M['metal'], seg=8, axis='X')
            box((x - .8, -1.9, .5), (.9, .5, 1.0), M['red']); box((x - .8, -2.16, .5), (.8, .02, .7), M['metal'])
            for j in range(3): cyl((x + .7, -1.6, j * .3), .36, .28, M['rubber'], seg=10)
        else:
            box((x, -2.52, 1.2), (2.8, .04, 2.4), M['metal'])
            for j in range(6): box((x, -2.55, .3 + j * .38), (2.76, .02, .04), M['iron'])
        box((x, -2.6, 2.45), (2.9, .12, .1), M['iron'])
        box((x, -2.58, 2.72), (.6, .04, .36), M['yellow'])                           # numéro du box
        box((x, -2.85, 3.0), (.8, .25, .08), M['light'])                              # lampe
    for (x, y) in ((6.8, -3.0), (-6.8, -3.0)):                                       # piles de pneus
        for j in range(3): cyl((x, y, j * .3), .36, .28, M['rubber'], seg=10)
    box((6.95, -1.0, 1.0), (.04, .8, 2.0), M['glass'])                               # porte latérale vitrée


def portique_depart(M):
    """portique de départ enjambant X sur 14 m : 2 pylônes « paint », poutre en caisson, 5 colonnes de feux light (2 faces)."""
    for sx in (-1, 1):
        x = sx * 6.6
        box((x, 0, .2), (1.0, 1.0, .4), M['conc'])
        box((x, 0, 3.3), (.5, .5, 5.8), M['paint'])
        for k in range(5): box((x, 0, .9 + k * 1.1), (.54, .54, .06), M['white'])
    box((0, 0, 6.8), (14, .6, 1.2), M['dark'])                                       # poutre (le jeu y pose les panneaux)
    for sy in (-1, 1): box((0, sy * .31, 6.2), (14, .02, .06), M['yellow'])
    box((0, 0, 5.9), (4.4, .5, .6), M['dark'])                                       # boîtier des feux
    for i in range(5):
        x = -1.76 + i * .88
        for sy in (-1, 1):
            for z in (5.75, 6.05): cyl((x, sy * .26, z), .13, .04, M['light'], seg=8, axis='Y')
            box((x, sy * .3, 6.22), (.34, .1, .03), M['dark'])                       # visières
    for sx in (-1, 1): box((sx * 6.6, -.27, 6.0), (.3, .06, .3), M['lamp'])          # feux de balisage
    cyl((0, 0, 7.4), .03, .5, M['metal'], seg=4)


# =====================================================================================
# Plage
# =====================================================================================
def paillote_cases(M):
    """abri de palmes simple : 4 poteaux de bois brut, toit à quatre pans de palmes à frange, banc de rondin, cocos, régime."""
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * 2.2, sy * 1.5, 0), .1, 2.6, M['wood_dark'], seg=5, r2=.08)
    for sy in (-1, 1): rod((-2.4, sy * 1.5, 2.55), (2.4, sy * 1.5, 2.55), .07, M['wood'], seg=5)
    hip(0, 0, 2.55, 4.4, 3.0, 1.7, .75, M['thatch'], M['basket'])
    for s in (-1, 1):
        for i in range(10): box((-2.9 + i * .64, s * 2.27, 2.4), (.5, .05, .5), M['basket'], rx=s * .3)
        for i in range(6): box((s * 2.97, -1.8 + i * .72, 2.4), (.05, .55, .5), M['basket'], ry=-s * .3)
    rod((0, -.2, 4.25), (0, .2, 4.25), .12, M['palm'], seg=5)
    cyl((-1.0, -1.1, .25), .2, 2.4, M['wood'], seg=6, axis='X')                     # banc-rondin
    for sx in (-1.6, -.4): cyl((sx, -1.1, 0), .08, .2, M['wood_dark'], seg=5)
    box((1.4, 0, .45), (1.4, .7, .08), M['wood_light'])                              # étal de planches
    for sx in (-1, 1): box((1.4 + sx * .6, 0, .22), (.1, .6, .44), M['wood_dark'])
    for k in range(4): ball((1.0 + k * .28, .05, .62), .15, M['wood'], seg=(6, 3))  # cocos
    lathe((1.6, .1, 2.0), [(.03, 0), (.2, .2), (.24, .45), (.16, .7), (.05, .8)], M['fruitG'], seg=6)   # régime pendu
    rod((1.6, .1, 2.8), (1.6, .1, 2.5), .02, M['rope'])
    for k in range(3): lathe((-1.6 + k * .35, .9, 0), [(.12, 0), (.16, .12), (.1, .2)], M['basket'], seg=6)  # calebasses


def paillote_col(M):
    """kiosque à glaces en bois peint (« paint » teintable) : comptoir à guichet, auvent rayé, toit de tôle à 4 pans, épi,
    sorbetière en bois à manivelle, enseigne GLACES, lanternes."""
    w, d, h = 3.6, 2.6, 2.5; yb = .4
    box((0, yb, .1), (w + .3, d + .3, .2), M['stone'])
    box((0, yb, .2 + h / 2), (w, d, h), M['paint'])
    for k in range(6): box((0, yb - d / 2 - .02, .45 + k * .38), (w, .03, .03), M['trim'])   # clins
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * w / 2, yb + sy * d / 2, .2 + h / 2), (.14, .14, h), M['trim'])
    box((0, yb - d / 2 - .03, 1.75), (2.4, .05, 1.0), M['dark'])                     # guichet
    box((0, yb - d / 2 - .25, 1.18), (2.8, .5, .08), M['wood_light'])                 # tablette
    for sx in (-1, 1): rod((sx * 1.1, yb - d / 2, 1.0), (sx * 1.1, yb - d / 2 - .42, 1.16), .03, M['trim'])
    L.stripes_awning(-1.6, 1.6, yb - d / 2, yb - d / 2 - 1.1, 2.45, 2.0, M, n=8)
    hip(0, yb, .2 + h, w + .1, d + .1, 1.1, .3, M['tin'], M['trim'])
    lathe((0, yb, .2 + h + 1.05), [(.08, 0), (.12, .15), (1e-7, .55)], M['trim'], seg=6)
    box((0, yb - d / 2 - .07, 2.98), (2.0, .04, .38), M['sign'])                    # enseigne
    text('GLACES', (0, yb - d / 2 - .1, 2.98), .26, M['awning'], depth=.02)
    for sx in (-1, 1):
        rod((sx * 1.95, yb - d / 2, 2.4), (sx * 1.95, yb - d / 2 - .3, 2.4), .02, M['iron'])
        lathe((sx * 1.95, yb - d / 2 - .32, 2.1), [(.06, 0), (.1, .08), (.08, .26), (1e-7, .32)], M['lamp'], seg=6)
    # sorbetière (seau de bois cerclé dans la glace, manivelle)
    x, y = 1.6, -1.6
    lathe((x, y, 0), [(.32, 0), (.36, .55), (.34, .6)], M['wood'], seg=8)
    for z in (.12, .45): cyl((x, y, z), .36, .04, M['iron'], seg=8)
    cyl((x, y, .6), .16, .25, M['metal'], seg=8)
    rod((x, y, .85), (x + .3, y, .85), .02, M['iron']); rod((x + .3, y, .85), (x + .3, y, 1.05), .02, M['iron'])
    box((-1.4, -1.5, .3), (.7, .5, .6), M['wood_light'])                              # caisse de coupes
    for k in range(3): lathe((-1.6 + k * .2, -1.5, .6), [(.04, 0), (.08, .12)], M['paper'], seg=5)


def paillote_or(M):
    """bar de plage chic : plancher de teck, 4 colonnes blanches à chapiteaux dorés, toit de palmes à couronne dorée,
    comptoir blanc à dessus doré, étagère à bouteilles, 3 tabourets dorés, guirlande d'ampoules lamp, enseigne BAR."""
    box((0, 0, .1), (6.4, 4.4, .2), M['teak'])
    box((0, 0, .02), (6.5, 4.5, .04), M['gold'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 2.85, sy * 1.85
            cyl((x, y, .2), .14, 2.6, M['white'], seg=8)
            cyl((x, y, 2.7), .2, .14, M['gold'], seg=8); cyl((x, y, .2), .2, .12, M['gold'], seg=8)
    hip(0, 0, 2.95, 5.7, 3.7, 1.6, .55, M['thatch'], M['white'])
    box((0, 0, 2.86), (6.0, 4.0, .1), M['gold'])                                     # bandeau doré
    lathe((0, 0, 4.4), [(.3, 0), (.22, .25), (.1, .4), (1e-7, .75)], M['gold'], seg=8)
    box((0, -.9, .75), (4.4, .6, 1.1), M['white'])                                    # comptoir
    box((0, -.95, 1.33), (4.6, .75, .06), M['gold'])
    for sx in (-1.4, 0, 1.4): box((sx, -1.21, .75), (.9, .02, .7), M['teak'])
    box((0, 1.6, 1.2), (3.6, .3, 2.0), M['teak'])                                     # étagère du fond
    for z in (1.0, 1.6):
        box((0, 1.42, z), (3.4, .1, .03), M['gold'])
        for k in range(8): lathe((-1.5 + k * .43, 1.44, z + .02), [(.05, 0), (.05, .22), (.02, .3), (.015, .36)], M['glass' if k % 2 else 'fruitG'], seg=5)
    for k in range(3):                                                                # tabourets
        x = -1.5 + k * 1.5
        cyl((x, -1.75, 0), .2, .05, M['gold'], seg=8); cyl((x, -1.75, .05), .04, .72, M['gold'], seg=6)
        cyl((x, -1.75, .77), .2, .08, M['white'], seg=8)
    for s in (-1, 1):                                                                 # guirlande d'ampoules
        for k in range(7):
            ball((-2.7 + k * .9, s * 2.05, 2.62 - .1 * math.sin(k * math.pi / 6)), .06, M['lamp'], seg=(5, 3))
    box((0, -2.27, 3.1), (1.6, .05, .45), M['white'])
    text('BAR', (0, -2.31, 3.1), .32, M['gold'], depth=.03)
    lathe((2.4, -1.0, 1.36), [(.12, 0), (.14, .05), (.06, .1), (.08, .3)], M['glass'], seg=6)   # seau à champagne
    box((-2.4, -1.0, 1.42), (.5, .3, .12), M['sign'])


def transat_bois(M):
    """chaise longue en bois : cadre et lattes, dossier relevé côté +Y, coussin « awning » teintable, petites roues."""
    for sx in (-1, 1):
        box((sx * .34, -.15, .3), (.06, 1.55, .08), M['wood'])
        for y in (-.85, .4): box((sx * .34, y, .15), (.06, .06, .3), M['wood_dark'])
    for i in range(7): box((0, -.85 + i * .19, .35), (.66, .12, .025), M['wood_light'])
    for sx in (-1, 1): rod((sx * .34, .62, .34), (sx * .34, .62 + .7 * math.cos(1.0), .34 + .7 * math.sin(1.0) * .9), .03, M['wood'])
    box((0, .62 + .3 * math.cos(1.0), .36 + .3 * math.sin(1.0)), (.66, .04, .66), M['wood_light'], rx=-(math.pi / 2 - 1.0))
    box((0, -.25, .4), (.6, 1.2, .06), M['awning'])
    box((0, .62 + .3 * math.cos(1.0) - .04, .38 + .3 * math.sin(1.0)), (.6, .05, .6), M['awning'], rx=-(math.pi / 2 - 1.0))
    rod((0, .62, .34), (0, .55, .1), .025, M['wood_dark'])
    for sx in (-1, 1): cyl((sx * .37, .78, .1), .1, .04, M['wood_dark'], seg=8, axis='X')


# =====================================================================================
# Bateaux (origine = flottaison, étrave vers -Y)
# =====================================================================================
def vedette(M):
    """bateau à moteur open de 6.6 m : carène en V (antifouling), bordé « hull » teintable, pont, console centrale à pare-brise,
    T-top et feux, banquettes, hors-bord à l'arrière."""
    Lg, B = 6.6, 2.4
    S = hull_secs(Lg, B, .75, -.42, CHINE, n=12, sheer=.25, rise=.6, bow=.35, rake=1.1,
                  wfn=lambda t: B / 2 * max(.03, math.sin(min(1, t / .5) * math.pi / 2)) ** .6)
    loft(S, M, 'antif', 'hull', 'white', transom='white', wl=.02)
    box((0, .2, .76), (1.9, 4.4, .02), M['teak'])                                     # plancher de cockpit
    for sx in (-1, 1): box((sx * 1.15, .7, .82), (.08, 4.6, .06), M['white'])        # liston
    box((0, -.1, 1.25), (.9, 1.0, 1.0), M['white'])                                    # console
    box((0, -.62, 1.85), (.86, .04, .42), M['glass'], rx=-.4)
    cyl((0, -.35, 1.75), .16, .03, M['dark'], seg=8, axis='Y')
    box((0, .85, 1.15), (1.0, .55, .8), M['white']); box((0, .8, 1.58), (1.0, .6, .1), M['seat'])   # siège pilote
    for sx in (-1, 1):                                                                 # T-top
        rod((sx * .45, -.3, .78), (sx * .45, .1, 2.55), .03, M['metal'], seg=6)
        rod((sx * .45, 1.2, .78), (sx * .45, .9, 2.55), .03, M['metal'], seg=6)
    box((0, .5, 2.58), (1.4, 1.8, .06), M['white'])
    cyl((0, .2, 2.62), .06, .35, M['metal'], seg=5); ball((0, .2, 2.98), .07, M['lamp'], seg=(5, 3))
    box((0, -2.1, .95), (1.0, .9, .35), M['white']); box((0, -2.1, 1.13), (1.0, .9, .04), M['seat'])  # banquette avant
    box((0, 2.75, 1.0), (1.8, .5, .5), M['white']); box((0, 2.65, 1.27), (1.8, .5, .06), M['seat'])  # banquette arrière
    for sx in (-1, 1): rod((sx * .95, -2.6, 1.0), (sx * .25, -3.2, 1.0), .015, M['metal'], seg=4)    # balcon avant
    box((0, 3.45, .45), (.5, .45, .7), M['dark'])                                     # hors-bord
    box((0, 3.5, .95), (.55, .55, .45), M['white'])
    box((0, 3.6, -.25), (.12, .22, .7), M['dark'])
    for sx in (-1, 1): box((sx * 1.05, -1.0, .88), (.06, .2, .06), M['lamp'])         # feux de position


def goelette(M):
    """goélette de cabotage 13.5 m : coque bois « hull » teintable, préceinte, pont, beaupré, 2 mâts, bômes et cornes aux
    voiles roulées, haubans, rouf, tonneaux et caisses en pontée, barre."""
    Lg, B = 12.5, 3.5
    S = hull_secs(Lg, B, 1.15, -1.2, ROUND, n=14, sheer=.55, rise=.9, bow=.3, rake=.9,
                  wfn=lambda t: B / 2 * max(.04, math.sin(min(1, t / .45) * math.pi / 2)) ** .55 * (1 - .25 * max(0, t - .8) / .2))
    loft(S, M, 'antif', 'hull', 'wood_light', transom='hull', wl=.05)
    for j in (0, -1):                                                                  # préceinte et pavois le long du plat-bord
        G = [s[j] for s in S[2:]]
        path([(p.x * 1.01, p.y, p.z - .18) for p in G], .05, M['trim'])
        path([(p.x * .97, p.y, p.z + .35) for p in G], .04, M['wood'])
        for p in G[::2]: box((p.x * .97, p.y, p.z + .17), (.08, .08, .36), M['wood_dark'])
    rod((0, -6.0, 1.6), (0, -8.2, 2.2), .1, M['wood'], seg=6)                       # beaupré
    for (y, hm) in ((-2.4, 9.8), (1.5, 11.0)):                                        # mâts
        cyl((0, y, 1.1), .14, hm, M['wood'], seg=8, r2=.09)
        cyl((0, y, 1.1 + hm * .75), .16, .12, M['wood_dark'], seg=6)
        for sx in (-1, 1):
            rod((0, y, 1.1 + hm * .75), (sx * 1.65, y + .6, 1.3), .015, M['rope'])
            rod((0, y, 1.1 + hm * .75), (sx * 1.65, y - .4, 1.3), .015, M['rope'])
        bl = 3.6 if y < 0 else 5.0
        rod((0, y, 2.4), (0, y + bl, 2.6), .07, M['wood_dark'], seg=6)                # bôme
        rod((0, y + .3, 2.72), (0, y + bl - .1, 2.9), .19, M['sail'], seg=6)
        rod((0, y + .1, 1.1 + hm * .55), (0, y + bl * .8, 1.1 + hm * .72), .06, M['wood_dark'], seg=6)   # corne
        rod((0, y + .3, 1.1 + hm * .55), (0, y + bl * .75, 1.1 + hm * .70), .12, M['sail'], seg=6)
    rod((0, -2.4, 1.1 + 9.8 * .97), (0, -8.2, 2.2), .015, M['rope'])                 # étai
    rod((0, -2.4, 1.1 + 9.8 * .97), (0, 1.5, 1.1 + 11.0 * .95), .015, M['rope'])
    rod((0, -5.6, 1.95), (0, -7.9, 2.25), .13, M['sail'], seg=6)                       # foc roulé
    box((0, 3.6, 1.55), (1.6, 1.8, .8), M['wood']); box((0, 3.6, 2.0), (1.8, 2.0, .1), M['hull'])   # rouf
    for k in range(2): box((.81, 3.2 + k * .8, 1.6), (.02, .35, .3), M['lamp'])
    box((0, -1.1, 1.28), (1.6, 1.4, .3), M['wood_dark'])                              # écoutille
    for (x, y) in ((-.9, -.4), (-.3, -.3), (.6, -.5)): barrel((x, y, 1.15), M, .3, .8)
    crate((.6, -4.3, 1.15), (.8, .7, .6), M); crate((-.5, -4.6, 1.15), (.7, .7, .55), M)
    sack((-.7, .3, 1.3), M['jute']); sack((.0, .4, 1.3), M['jute'])
    rod((0, 6.05, 1.35), (0, 4.8, 1.65), .04, M['wood_dark'])                         # barre franche
    box((0, 6.25, -.2), (.1, .5, 1.6), M['wood_dark'])                                # gouvernail
    box((0, 1.8, 12.0), (.02, .55, .35), M['red'])                                    # flamme


def yacht_or(M):
    """petit yacht à moteur de 10 m : coque blanche à liseré doré, superstructure à vitrages, fly à rambarde dorée, arceau
    doré, pont de teck, plateforme de bain, hublots et feux lamp."""
    Lg, B = 10.0, 3.3
    S = hull_secs(Lg, B, 1.25, -.55, CHINE, n=12, sheer=.4, rise=.75, bow=.4, rake=1.5,
                  wfn=lambda t: B / 2 * max(.03, math.sin(min(1, t / .5) * math.pi / 2)) ** .6)
    loft(S, M, 'antif', 'white', 'teak', transom='white', wl=.02)
    for sx in (-1, 1):
        rod((sx * 1.66, -2.5, .95), (sx * 1.66, 5.0, .95), .05, M['gold'])             # liseré doré
        rod((sx * 1.4, -4.2, 1.45), (sx * 1.62, 3.0, 1.85), .02, M['gold'], seg=4)    # main courante
        for k in range(6): cyl((sx * (1.42 + k * .04), -4.0 + k * 1.4, 1.25), .015, .45 + k * .05, M['gold'], seg=4)
        for k in range(4): cyl((sx * 1.67, -2.0 + k * 1.1, .55), .07, .02, M['lamp'], seg=6, axis='X')   # hublots
    box((0, .8, 1.9), (2.7, 4.6, 1.3), M['white'])                                    # roof / salon
    for sx in (-1, 1): box((sx * 1.36, .8, 2.0), (.02, 4.2, .55), M['glass'])
    box((0, -1.55, 2.1), (2.4, .04, .7), M['glass'], rx=-.45)
    box((0, 1.2, 2.6), (2.6, 3.6, .12), M['white'])                                   # fly
    for sx in (-1, 1): rod((sx * 1.25, -.4, 3.25), (sx * 1.25, 2.9, 3.25), .025, M['gold'], seg=4)
    rod((-1.25, -.4, 3.25), (1.25, -.4, 3.25), .025, M['gold'], seg=4)
    for (x, y) in ((-1.25, -.4), (1.25, -.4), (-1.25, 2.9), (1.25, 2.9), (0, -.4)): cyl((x, y, 2.66), .02, .6, M['gold'], seg=4)
    box((0, .2, 2.95), (.9, .5, .55), M['white']); box((0, .0, 3.25), (.8, .04, .3), M['glass'], rx=-.4)
    box((0, 1.4, 2.88), (1.6, .6, .4), M['seat'])
    for sx in (-1, 1): rod((sx * .9, 2.0, 2.66), (0, 1.8, 4.1), .05, M['gold'], seg=6)   # arceau
    box((0, 1.8, 4.12), (.5, .3, .1), M['white']); ball((0, 1.8, 4.3), .1, M['lamp'], seg=(5, 3))
    box((0, 3.6, 1.6), (2.4, 1.4, .7), M['white']); box((0, 3.75, 2.0), (2.2, 1.0, .1), M['seat'])   # banquette de poupe
    box((0, 5.35, .35), (2.8, .7, .1), M['teak'])                                     # plateforme de bain
    for sx in (-1, 1): box((sx * .6, 5.0, .68), (.04, .04, .6), M['gold'])
    cyl((0, -4.7, 1.62), .03, .9, M['gold'], seg=4); box((0, -4.7, 2.4), (.02, .5, .3), M['paint'])  # pavillon d'étrave
    for sx in (-1, 1): box((sx * 1.6, -2.4, 1.35), (.06, .25, .1), M['lamp'])


# =====================================================================================
# Pontons (24 × 5 m selon X ; dessus à z = .5)
# =====================================================================================
LX, WY, TOP = 24.0, 5.0, .5


def ponton_moderne(M):
    """ponton béton et bois : pieux et longrines de béton, platelage de lames, bordure béton, taquets inox, défenses,
    lampadaires LED (light) à x = ±7.5, échelle inox, banc, bouée."""
    n = 48
    for i in range(n):
        x = -LX / 2 + (i + .5) * LX / n
        box((x, 0, TOP - .03), (LX / n - .04, WY - .7, .06), M['wood_light'] if i % 5 else M['teak'])
    for sy in (-1, 1):
        box((0, sy * (WY / 2 - .2), TOP - .1), (LX, .4, .2), M['conc'])                  # bordures
        box((0, sy * (WY / 2 - .2), TOP - .42), (LX, .5, .45), M['conc'])                # longrines
    for i in range(7):
        x = -LX / 2 + .5 + i * (LX - 1) / 6
        box((x, 0, TOP - .4), (.5, WY, .4), M['conc'])                                  # chevêtres
        for sy in (-1, 1): box((x, sy * 2.2, -1.5), (.4, .4, 2.0), M['conc'])           # pieux carrés
    for k in range(6):
        for sy in (-1, 1): box((-10 + k * 4, sy * (WY / 2 + .06), TOP - .35), (.6, .12, .5), M['rubber'])   # défenses
    for x in (-9, -3, 3, 9):
        for sy in (-1, 1):
            box((x, sy * 2.25, TOP + .05), (.35, .08, .06), M['metal']); box((x, sy * 2.25, TOP + .02), (.1, .08, .06), M['metal'])
    for x in (-7.5, 7.5):                                                              # lampadaires LED
        y = -2.1
        box((x, y, TOP + .05), (.3, .3, .1), M['metal'])
        cyl((x, y, TOP + .1), .06, 3.9, M['metal'], seg=6, r2=.045)
        box((x, y + .3, TOP + 4.0), (.16, .9, .08), M['dark'])
        box((x, y + .45, TOP + 3.955), (.12, .5, .01), M['light'])
    for y in (-.3, .3): rod((LX / 2 + .15, y, TOP + .6), (LX / 2 + .15, y, -1.5), .04, M['metal'], seg=6)   # échelle
    for k in range(5): rod((LX / 2 + .15, -.3, TOP - .1 - k * .38), (LX / 2 + .15, .3, TOP - .1 - k * .38), .03, M['metal'], seg=4)
    box((2.0, 1.6, TOP + .45), (1.8, .4, .06), M['teak'])                             # banc
    for dx in (-.75, .75): box((2.0 + dx, 1.6, TOP + .21), (.08, .38, .42), M['metal'])
    box((-4.0, 2.2, TOP + .8), (.08, .08, 1.6), M['metal'])                           # bouée sur poteau
    for k in range(8):
        a = k * math.pi / 4; box((-4.0 + .28 * math.cos(a), 2.15, TOP + 1.3 + .28 * math.sin(a)), (.14, .1, .14), M['orange' if k % 2 else 'white'], ry=-a)


def ponton_or(M):
    """ponton de teck : lames de teck à joints, liston blanc, pieux gainés de blanc, bollards dorés, bornes lumineuses
    dorées (lamp) de part et d'autre, main courante de cordage sur chandeliers dorés, banc, palmiers en bac à l'entrée."""
    n = 40
    for i in range(n):
        x = -LX / 2 + (i + .5) * LX / n
        box((x, 0, TOP - .03), (LX / n - .03, WY, .06), M['teak'])
    for sy in (-1, 1): box((0, sy * (WY / 2 + .04), TOP - .1), (LX + .1, .1, .22), M['white'])   # liston
    for y in (-1.6, 0, 1.6): box((0, y, TOP - .18), (LX, .16, .2), M['wood_dark'])
    for i in range(7):
        x = -LX / 2 + .5 + i * (LX - 1) / 6
        box((x, 0, TOP - .33), (.25, WY, .16), M['wood_dark'])
        for sy in (-1, 1):
            cyl((x, sy * 2.35, -2.5), .15, 2.0, M['wood'], seg=6)
            cyl((x, sy * 2.35, -.5), .16, .78, M['white'], seg=6)                     # gaine blanche au-dessus de l'eau
    for x in (-9, -3, 3, 9):
        for sy in (-1, 1): lathe((x, sy * 2.15, TOP), [(.16, 0), (.1, .28), (.17, .4), (1e-7, .48)], M['gold'], seg=6)
    for x in (-6, 0, 6, 11.4):                                                         # bornes lumineuses dorées
        for sy in (-1, 1):
            cyl((x, sy * 2.2, TOP), .1, .55, M['gold'], seg=6)
            lathe((x, sy * 2.2, TOP + .55), [(.11, 0), (.12, .14), (1e-7, .2)], M['lamp'], seg=6, smooth=False)
    for sy in (-1, 1):                                                                 # main courante de cordage (entrée)
        for k in range(4): cyl((-11.8 + k * 1.2, sy * 2.42, TOP), .025, .9, M['gold'], seg=4)
        path([(-11.8 + k * 1.2, sy * 2.42, TOP + .85 - (.12 if k % 2 else 0)) for k in range(4)], .025, M['rope'], seg=4)
    for y in (-.3, .3): rod((LX / 2 + .15, y, TOP + .6), (LX / 2 + .15, y, -1.5), .04, M['gold'], seg=6)   # échelle dorée
    for k in range(5): rod((LX / 2 + .15, -.3, TOP - .1 - k * .38), (LX / 2 + .15, .3, TOP - .1 - k * .38), .03, M['gold'], seg=4)
    box((2.0, 1.6, TOP + .45), (1.8, .45, .06), M['teak'])                            # banc
    box((2.0, 1.82, TOP + .7), (1.8, .05, .4), M['teak'])
    for dx in (-.75, .75): box((2.0 + dx, 1.6, TOP + .21), (.08, .4, .42), M['gold'])
    for sy in (-1, 1):                                                                 # palmiers en bac à l'entrée
        x, y = -11.2, sy * 1.6
        box((x, y, TOP + .3), (.7, .7, .6), M['white']); box((x, y, TOP + .62), (.74, .74, .05), M['gold'])
        cyl((x, y, TOP + .6), .09, 2.4, M['wood'], seg=5, r2=.06)
        for k in range(6):
            a = k * math.pi / 3 + sy * .3; box((x + .55 * math.cos(a), y + .55 * math.sin(a), TOP + 3.0), (1.2, .3, .04), M['palm'], rz=a, ry=.4)


# =====================================================================================
ITEMS = [('stade_cases', stade_cases), ('stade_col', stade_col), ('stade_moderne', stade_moderne), ('stade_or', stade_or),
         ('tribune_circuit', tribune_circuit), ('stand_circuit', stand_circuit), ('portique_depart', portique_depart),
         ('paillote_cases', paillote_cases), ('paillote_col', paillote_col), ('paillote_or', paillote_or), ('transat_bois', transat_bois),
         ('vedette', vedette), ('goelette', goelette), ('yacht_or', yacht_or),
         ('ponton_moderne', ponton_moderne), ('ponton_or', ponton_or)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 4) * 40.0, (i // 4) * 40.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        zmin = min(v.co.z for v in me.vertices)
        print('%-16s %5d tris  dims %s  zmin %.2f' % (name, tris, tuple(round(v, 2) for v in o.dimensions), zmin))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'loisirs.glb'), objs)


if __name__ == '__main__':
    build()
