# Discolife — bâtiments et mobilier civiques à travers les âges (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/civique.py        → public/models/civique.glb
#           python3 tools/blender/lite.py civique   → public/models/civique_lite.glb (version téléphones)
# Une variante par âge (cases 1–2, colonial 3–4, moderne 5–6, âge d'or 7–8), aux emprises actuelles de public/ville3d.js :
#   mairie (corps 20 × 12 m centré sur l'origine, comme « mairie_m » de modern.glb ; perron jusqu'à y = -9 ; à poser en (-20, -24)) :
#     mairie_col (hôtel de ville colonial : soubassement de pierre, portique à 6 colonnes colossales, fronton, galeries de fonte
#     à balcon sur les ailes, volets, toit 4 pans de tôle rouge, campanile à horloge, drapeau, « MAIRIE » sur l'entablement),
#     mairie_or (hôtel de ville monumental blanc et or : grand escalier, loggia à 6 colonnes dorées, fronton, pavillons, dôme doré
#     sur tambour, lanternon, balustrade, projecteurs au pied de la façade) ;
#     l'âge des cases garde « case_commune » (village.glb) et l'âge moderne « mairie_m » (modern.glb) ;
#   fontaine (Ø ≤ 6,8 m comme la fontaine de la place (-20, -8) ; aussi au parc (20, 20), Ø 6) :
#     fontaine_cases (source / puits en pierres sèches, fourche et calebasse puisoir, canari, pierre à laver ; emprise 3,2 × 3,2,
#     comme le puits), fontaine_col (bassin octogonal de pierre, fontaine en fonte à deux vasques, mascarons, bornes),
#     fontaine_moderne (bassin carré de béton, margelle-banc, 9 jets, spots immergés), fontaine_or (bassin à 3 niveaux de
#     marbre, vasques et sphère dorées, jets, anneau lumineux, 4 bornes dorées) ;
#   marché couvert (21 × 4,4 m centré sur (-61, -10) : couvre les 3 étals des stands à x = -68, -61, -54 → x local -7, 0, +7,
#     comptoirs 5 × 2 au centre (y = 0) comme aujourd'hui ; clients côté -Y = +z du jeu) :
#     marche_cases (abri de palmes sur poteaux, nattes, paniers, régimes, calebasses), marche_col (halle de fonte et tôle à
#     arcades façon marché Saint-Antoine de Pointe-à-Pitre, lanterneau d'aération, « MARCHÉ »), marche_moderne (halle légère :
#     poteaux d'acier, toit-papillon de béton, bandeaux LED, comptoirs inox), marche_or (halle restaurée : fonte blanche et
#     verte, verrière de faîtage, lanternes dorées, « MARCHÉ » doré).
# Repère (identique à port_ages.py / fetes.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF) ; origine = centre
#   de l'emprise au sol (z = 0) ; façade / clients vers -Y de Blender (= +z dans le jeu).
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de port_ages.py (wall = murs teintables, crème ici,
#   tin = tôle rouge, shut = volets, stone2, roofg…) + fonte (fonte peinte vert sombre), marble (marbre blanc), calebasse ;
#   lumineux : flame (flambeaux), lamp (lanternes, projecteurs), light (spots et bandeaux LED froids).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
import port_ages as PA
from life import box, cyl, rod, path, ball, lathe, prism_yz
from meteo import prism_xz
from port_ages import hip, shutters, barrel, crate


def materials():
    M = PA.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(wall=c('wall', '#f2e9d6', .85), fonte=c('fonte', '#2f4a3d', .5, .5), marble=c('marble', '#f4f1ea', .35),
             calebasse=c('calebasse', '#9a8a3c', .7))
    return M


def ring(c, prof, m, seg=8, rot=0.0):
    """anneau de révolution SANS bouchons (margelles, lèvres de vasques) : profil [(r, z)…] autour de Z."""
    bm = bmesh.new()
    rings = [[bm.verts.new((c[0] + r * math.cos(rot + 2 * math.pi * i / seg), c[1] + r * math.sin(rot + 2 * math.pi * i / seg), c[2] + z))
              for i in range(seg)] for r, z in prof]
    for A, B in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); L.add(bm, m)


def arch(x0, x1, y, zs, rise, r, m, n=6):
    """arc surbaissé (demi-ellipse) de x0 à x1 dans le plan XZ à y, naissance à zs."""
    pts = [((x0 + x1) / 2 - (x1 - x0) / 2 * math.cos(math.pi * k / n), y, zs + rise * math.sin(math.pi * k / n)) for k in range(n + 1)]
    path(pts, r, m)


# =====================================================================================
# Mairies (corps 20 × 12)
# =====================================================================================
def mairie_col(M):
    """hôtel de ville colonial : portique à colonnes, fronton, galeries de fonte, volets, tôle rouge, campanile à horloge, drapeau."""
    w, d, zt = 20.0, 12.0, 8.4; yf = -d / 2
    box((0, 0, .3), (w + .4, d + .4, .6), M['stone2'])                          # soubassement
    box((0, 0, .6 + (zt - .6) / 2), (w, d, zt - .6), M['wall'])
    box((0, 0, 4.5), (w + .12, d + .12, .18), M['trim'])                         # bandeau d'étage
    box((0, 0, zt - .15), (w + .4, d + .4, .3), M['trim'])                       # corniche
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * (w / 2 - .2), sy * (d / 2 - .2), 4.2), (.55, .55, 7.6), M['trim'])   # chaînes d'angle
    hip(0, 0, zt, w, d, 2.4, .35, M['tin'], M['trim'])                           # toit 4 pans de tôle rouge
    # portique central : stylobate, 2 marches, 6 colonnes colossales, entablement, fronton
    box((0, -7.2, .45), (12.0, 2.4, .9), M['stone'])
    for k in range(2): box((0, -8.52 - k * .25, (.6 - k * .3) / 2), (8.0, .26, .6 - k * .3), M['stone'])
    for i in range(6):
        x = -5.0 + i * 2.0
        box((x, -7.9, 1.02), (.78, .78, .24), M['trim'])
        cyl((x, -7.9, 1.14), .33, 6.36, M['white'], seg=8, r2=.28)
        box((x, -7.9, 7.62), (.8, .8, .24), M['trim'])
    box((0, -7.15, 8.05), (11.6, 2.3, .62), M['trim'])                           # entablement
    box((0, -8.31, 8.05), (4.2, .03, .46), M['sign'])                            # cartouche de l'enseigne « MAIRIE »
    prism_xz([(-5.9, 8.36), (5.9, 8.36), (0, 10.5)], -8.3, -6.0, M['wall'])     # fronton
    rod((-6.1, -8.36, 8.3), (0, -8.36, 10.62), .1, M['trim']); rod((6.1, -8.36, 8.3), (0, -8.36, 10.62), .1, M['trim'])
    cyl((0, -8.33, 9.15), .42, .05, M['gold'], seg=10, axis='Y')                 # médaillon RF
    # porte d'honneur, imposte, lanternes
    box((0, yf - .03, 2.25), (2.2, .06, 2.7), M['trim'])
    box((0, yf - .06, 2.15), (1.8, .04, 2.5), M['shut'])
    cyl((0, yf - .04, 3.6), .9, .04, M['glass'], seg=10, axis='Y')
    for x in (-1.5, 1.5): lathe((x, yf - .25, 2.7), [(.07, 0), (.13, .1), (.11, .38), (1e-7, .44)], M['lamp'], seg=6)
    for x in (-2.2, 2.2): box((x, yf - .03, 6.2), (.9, .05, 1.5), M['dark'])    # fenêtres d'étage derrière les colonnes
    # ailes : fenêtres à volets sur 2 niveaux, galerie de fonte au rez, balcon et auvent à l'étage
    for sx in (-1, 1):
        for x in (6.5, 8.4):
            shutters(sx * x, yf, 2.4, .9, 1.7, M)
            shutters(sx * x, yf, 6.2, .9, 1.5, M)
        cx = sx * 7.65
        for x in (5.85, 7.65, 9.45):
            cyl((sx * x, -7.75, .6), .07, 7.0, M['fonte'], seg=6)
            box((sx * x, -7.75, 4.0), (.5, .08, .5), M['fonte'], ry=.785)        # console de fonte
        box((cx, -6.9, 4.5), (4.0, 1.9, .14), M['wood'])                          # plancher du balcon
        box((cx, -7.8, 5.45), (3.9, .08, .08), M['fonte'])                        # garde-corps
        box((cx, -7.8, 4.95), (3.9, .03, .8), M['fonte'])
        box((cx, -6.95, 7.75), (4.4, 2.2, .07), M['tin'], rx=.18)                 # auvent de tôle
    # côtés et arrière
    for sx in (-1, 1):
        for y in (-2.5, 2.5):
            shutters(sx * w / 2, y, 2.4, .9, 1.7, M, side=sx, axis='X')
            shutters(sx * w / 2, y, 6.2, .9, 1.5, M, side=sx, axis='X')
    for x in (-6, -2, 2, 6):
        box((x, d / 2 + .02, 2.4), (.9, .05, 1.7), M['dark']); box((x, d / 2 + .02, 6.2), (.9, .05, 1.5), M['dark'])
    # campanile à horloge sur le faîtage, drapeau
    box((0, 0, 11.4), (1.8, 1.8, 1.9), M['wall'])
    box((0, 0, 12.4), (2.1, 2.1, .14), M['trim'])
    lathe((0, 0, 12.47), [(1.1, 0), (1e-7, 1.0)], M['tin'], seg=4, smooth=False, rot=math.pi / 4)
    cyl((0, -.92, 11.5), .62, .05, M['dark'], seg=12, axis='Y')
    cyl((0, -.95, 11.5), .54, .04, M['sign'], seg=12, axis='Y')
    rod((0, -.99, 11.5), (0, -.99, 11.9), .025, M['dark']); rod((0, -.99, 11.5), (.28, -.99, 11.42), .025, M['dark'])
    cyl((0, 0, 13.4), .05, 3.6, M['white'], seg=6, r2=.035)
    for i, m in enumerate(('blue', 'white', 'red')): box((.05 + .27 * i + .135, 0, 16.55), (.27, .02, .6), M[m])


def mairie_or(M):
    """hôtel de ville monumental blanc et or : grand escalier, loggia dorée, fronton, pavillons, dôme doré, projecteurs."""
    w, d, zt = 20.0, 12.0, 10.0
    yl = -3.6                                                                     # fond de la loggia
    box((0, 0, .45), (w + .4, d + .4, .9), M['marble'])                          # podium
    for sx in (-1, 1): box((sx * 8.7, 0, .9 + (zt - .9) / 2), (2.6, d, zt - .9), M['white'])   # pavillons d'angle
    box((0, (yl + d / 2) / 2, .9 + (zt - .9) / 2), (14.8, d / 2 - yl, zt - .9), M['white'])   # corps central en retrait
    for sx in (-1, 1): box((sx * 8.7, 0, 5.3), (2.7, d + .1, .2), M['gold'])          # bandeaux dorés (pas dans la loggia)
    box((0, (yl + d / 2) / 2, 5.3), (14.9, d / 2 - yl + .1, .2), M['gold'])
    box((0, 0, zt - .2), (w + .5, d + .5, .4), M['marble'])                     # corniche
    box((0, 0, zt + .03), (w + .3, d + .3, .06), M['stone'])                      # terrasse
    for sx in (-1, 1): box((sx * (w / 2 + .2), 0, zt + .05), (.1, d + .5, .1), M['gold'])
    for sy in (-1, 1): box((0, sy * (d / 2 + .2), zt + .05), (w + .5, .1, .1), M['gold'])
    for sx in (-1, 1):                                                           # balustrade de la terrasse
        box((sx * (w / 2 + .1), 0, zt + .45), (.25, d + .4, .7), M['white'])
    for sy in (-1, 1): box((0, sy * (d / 2 + .1), zt + .45), (w + .4, .25, .7), M['white'])
    for sx in (-1, 1):
        for sy in (-1, 1): ball((sx * (w / 2 + .1), sy * (d / 2 + .1), zt + 1.0), .22, M['gold'], seg=(6, 3))
    # pavillons : grande baie cintrée par niveau, pilastres dorés
    for sx in (-1, 1):
        x = sx * 8.7
        for z0, hh in ((1.4, 2.8), (6.0, 2.5)):
            box((x, -d / 2 - .02, z0 + hh / 2), (1.3, .05, hh), M['glass'])
            cyl((x, -d / 2 - .02, z0 + hh), .65, .05, M['glass'], seg=10, axis='Y')
            cyl((x, -d / 2 - .01, z0 + hh), .8, .03, M['gold'], seg=10, axis='Y')
        for dx in (-1.2, 1.2): box((x + dx, -d / 2 - .06, 5.4), (.22, .1, 8.9), M['gold'])
        for y in (-3.5, 0, 3.5):                                                  # baies latérales
            box((sx * (w / 2 + .02), y, 5.3), (.05, 1.1, 8.0), M['glass'])
    for x in (-6, -2, 2, 6): box((x, d / 2 + .02, 5.3), (1.1, .05, 8.0), M['glass'])
    # loggia : stylobate, 6 colonnes blanches à chapiteaux dorés, entablement, fronton, grandes portes vitrées
    box((0, (yl - 6.4) / 2, .75), (14.8, 6.4 + yl, 1.5), M['marble'])
    for k in range(5):                                                            # grand escalier
        box((0, -6.4 - .25 - k * .5, (1.5 - .3 * (k + 1)) / 2 + .0001), (12.4 - k * .0, .5, 1.5 - .3 * (k + 1)), M['marble'])
    for sx in (-1, 1): prism_yz([(-6.4, 1.5), (-8.9, 0), (-6.4, 0)], sx * 6.2 - .3, sx * 6.2 + .3, M['marble'])  # murs d'échiffre
    for i in range(6):
        x = -5.0 + i * 2.0
        cyl((x, -6.0, 1.5), .4, .2, M['gold'], seg=8)
        cyl((x, -6.0, 1.7), .36, 7.3, M['white'], seg=8, r2=.31)
        cyl((x, -6.0, 9.0), .32, .4, M['gold'], seg=8, r2=.52)
    box((0, -4.9, 9.7), (14.8, 2.8, .6), M['marble'])                           # entablement
    box((0, -6.32, 9.55), (12.6, .04, .22), M['gold'])
    box((0, -6.35, 9.8), (4.2, .03, .42), M['roofg'])                           # cartouche de l'enseigne « MAIRIE »
    prism_xz([(-7.4, 10.0), (7.4, 10.0), (0, 12.3)], -6.3, -3.6, M['white'])  # fronton
    rod((-7.6, -6.36, 9.95), (0, -6.36, 12.42), .1, M['gold']); rod((7.6, -6.36, 9.95), (0, -6.36, 12.42), .1, M['gold'])
    ball((0, -6.35, 10.9), .5, M['gold'], seg=(8, 4), sc=(1, .2, 1))             # médaillon
    for x in (-4, 0, 4):                                                          # portes vitrées de la loggia
        box((x, yl - .03, 3.4), (1.6, .05, 3.6), M['glass'])
        cyl((x, yl - .03, 5.2), .8, .05, M['glass'], seg=10, axis='Y')
        cyl((x, yl - .02, 5.2), .95, .03, M['gold'], seg=10, axis='Y')
        box((x, yl - .03, 7.8), (1.3, .05, 1.6), M['glass'])
    # dôme doré sur tambour, lanternon, drapeau
    cyl((0, 1.2, zt), 3.2, 1.8, M['white'], seg=14)
    for k in range(6):
        a = 2 * math.pi * (k + .5) / 6
        box((3.15 * math.cos(a), 1.2 + 3.15 * math.sin(a), zt + .9), (.18, .7, 1.1), M['glass'], rz=a)
    cyl((0, 1.2, zt + 1.8), 3.35, .2, M['gold'], seg=14)
    lathe((0, 1.2, zt + 2.0), [(3.15, 0), (2.85, 1.2), (2.0, 2.4), (.9, 3.0), (1e-7, 3.15)], M['gold'], seg=14)
    cyl((0, 1.2, zt + 5.0), .55, 1.1, M['white'], seg=8)
    cyl((0, 1.2, zt + 5.3), .45, .5, M['lamp'], seg=8)
    lathe((0, 1.2, zt + 6.1), [(.7, 0), (1e-7, .7)], M['gold'], seg=8)
    rod((0, 1.2, zt + 6.7), (0, 1.2, zt + 9.0), .04, M['gold'], seg=6)
    for i, m in enumerate(('blue', 'white', 'red')): box((.05 + .27 * i + .135, 1.2, zt + 8.6), (.27, .02, .6), M[m])
    # projecteurs au pied de la façade (faisceau vers le haut) et lampadaires dorés du perron
    for x in (-8.7, -6.6, 6.6, 8.7):
        box((x, -d / 2 - .45, 1.05), (.5, .4, .3), M['dark']); box((x, -d / 2 - .45, 1.22), (.42, .32, .05), M['lamp'])
    for sx in (-1, 1):
        x = sx * 6.2
        cyl((x, -8.5, 0), .16, 3.2, M['gold'], seg=8, r2=.08)
        ball((x, -8.5, 3.45), .32, M['lamp'], seg=(8, 4))
        lathe((x, -8.5, 3.7), [(.2, 0), (1e-7, .3)], M['gold'], seg=8)


# =====================================================================================
# Fontaines (Ø ≤ 6,8)
# =====================================================================================
def fontaine_cases(M):
    """source captée en pierres sèches : margelle de galets, eau, fourche et calebasse puisoir, canari, pierre à laver."""
    import random; R = random.Random(7)
    cyl((0, 0, 0), 1.05, .04, M['water'], seg=12)
    for ring, (rr, z, n, s) in enumerate(((1.25, .26, 11, .34), (1.22, .52, 10, .31), (1.3, .74, 9, .28))):
        for k in range(n):
            a = 2 * math.pi * (k + .5 * ring) / n + R.uniform(-.08, .08)
            ball((rr * math.cos(a), rr * math.sin(a), z), s * R.uniform(.9, 1.15), M['stone'] if (k + ring) % 3 else M['stone2'],
                 seg=(5, 3), sc=(1.25, 1.0, .75))
    box((.5, -1.6, .14), (1.1, .6, .28), M['stone2'], rz=.15)                    # pierre plate à laver
    box((.5, -1.6, .3), (.95, .5, .06), M['stone'], rz=.15)
    for sx in (-1, 1): rod((sx * 1.35, .5, 0), (sx * 1.3, .5, 2.0), .06, M['wood_dark'], seg=5)   # fourches
    for sx in (-1, 1): rod((sx * 1.3, .5, 1.85), (sx * 1.45, .5, 2.2), .04, M['wood_dark'])
    rod((-1.5, .5, 2.05), (1.5, .5, 2.05), .05, M['wood'], seg=5)                 # traverse
    rod((.2, .5, 2.0), (.2, .5, 1.2), .012, M['rope'])                            # calebasse puisoir suspendue
    ball((.2, .5, 1.0), .22, M['calebasse'], seg=(8, 4), sc=(1, 1, .85))
    rod((.2, .5, 1.12), (.2, .5, 1.35), .025, M['calebasse'])
    lathe((-1.25, -1.45, 0), [(.22, 0), (.33, .25), (.3, .45), (.14, .55), (.16, .62)], M['drum'], seg=8)   # canari (jarre)
    ball((-.55, -1.7, .1), .2, M['calebasse'], seg=(8, 4), sc=(1, 1, .5))       # demi-calebasse posée
    for (x, y, r) in ((1.55, .95, .2), (-1.55, .95, .18), (1.5, -1.0, .15)): ball((x, y, .08), r, M['stone2'], seg=(6, 3), sc=(1.2, 1, .6))


def fontaine_col(M):
    """bassin octogonal en pierre de taille, fontaine en fonte à deux vasques, mascarons, quatre bornes."""
    rot = math.pi / 8
    lathe((0, 0, 0), [(3.4, 0), (3.4, .62), (3.0, .62), (3.0, .3), (1e-7, .3)], M['stone'], seg=8, smooth=False, rot=rot)  # bassin
    ring((0, 0, .62), [(2.96, 0), (3.42, 0), (3.42, .1), (2.96, .1), (2.96, 0)], M['trim'], seg=8, rot=rot)          # margelle
    cyl((0, 0, .3), 3.0, .22, M['water'], seg=16)
    lathe((0, 0, .3), [(.6, 0), (.55, .25), (.32, .45), (.26, 1.1), (.4, 1.25), (1.5, 1.45), (1.6, 1.6), (1.35, 1.6),
                       (.3, 1.5), (.18, 1.9), (.22, 2.05), (.8, 2.2), (.85, 2.3), (.7, 2.3), (.14, 2.25), (.1, 2.55),
                       (.16, 2.62), (1e-7, 2.75)], M['fonte'], seg=12)
    cyl((0, 0, 1.75), 1.36, .05, M['water'], seg=12)
    cyl((0, 0, 2.5), .7, .04, M['water'], seg=10)
    for k in range(8):                                                            # filets d'eau qui tombent des vasques
        a = 2 * math.pi * k / 8
        rod((1.58 * math.cos(a), 1.58 * math.sin(a), 1.88), (1.75 * math.cos(a), 1.75 * math.sin(a), .55), .025, M['water'])
    for k in range(4):
        a = 2 * math.pi * k / 4 + rot
        rod((.82 * math.cos(a), .82 * math.sin(a), 2.55), (1.0 * math.cos(a), 1.0 * math.sin(a), 1.8), .02, M['water'])
        cyl((.3 * math.cos(a), .3 * math.sin(a), 1.0), .13, .08, M['gold'], seg=6, axis='X' if k % 2 else 'Y')  # mascarons
    ball((0, 0, 2.85), .13, M['gold'], seg=(6, 4))
    for k in range(4):                                                            # bornes de fonte
        a = 2 * math.pi * k / 4 + math.pi / 4
        lathe((3.15 * math.cos(a) * 1.0, 3.15 * math.sin(a), .72), [(.13, 0), (.1, .3), (.13, .38), (1e-7, .46)], M['fonte'], seg=6)


def fontaine_moderne(M):
    """bassin carré de béton à margelle-banc, eau peu profonde, 9 jets verticaux, spots immergés."""
    s = 6.6
    box((0, 0, .03), (s - .6, s - .6, .06), M['dark'])                            # fond
    box((0, 0, .28), (s - .6, s - .6, .04), M['water'])
    for sx in (-1, 1):                                                            # margelle-banc (assise à .45)
        box((sx * (s / 2 - .15), 0, .23), (.3, s, .46), M['conc'])
        box((0, sx * (s / 2 - .15), .23), (s - .6, .3, .46), M['conc'])
        box((sx * (s / 2 - .15), 0, .47), (.42, s + .04, .04), M['wood_light'])
        box((0, sx * (s / 2 - .15), .47), (s - .8, .42, .04), M['wood_light'])
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            x, y = i * 1.6, j * 1.6; hh = 2.4 if i == j == 0 else (1.5 if i == 0 or j == 0 else 1.0)
            cyl((x, y, .25), .08, .08, M['metal'], seg=6)
            cyl((x, y, .3), .07, hh, M['water'], seg=6, r2=.03)                    # colonne d'eau
            ball((x, y, .3 + hh), .16, M['water'], seg=(6, 3), sc=(1, 1, .6))
            cyl((x + .35, y + .35, .26), .1, .03, M['light'], seg=6)              # spot immergé
    for sx in (-1, 1): box((sx * 1.6, -s / 2 - .01, .3), (.8, .02, .12), M['light'])   # bandeau LED de la margelle


def fontaine_or(M):
    """bassin de marbre à trois niveaux, vasques et sphère dorées, jets, anneau lumineux, quatre bornes dorées."""
    rot = math.pi / 16
    lathe((0, 0, 0), [(3.4, 0), (3.4, .55), (3.05, .55), (3.05, .3), (1e-7, .3)], M['marble'], seg=16, smooth=False, rot=rot)
    ring((0, 0, .55), [(3.0, 0), (3.44, 0), (3.44, .07), (3.0, .07), (3.0, 0)], M['gold'], seg=16, rot=rot)
    cyl((0, 0, .3), 3.02, .2, M['water'], seg=16)
    cyl((0, 0, .28), 2.75, .05, M['light'], seg=16, r2=2.75)                      # anneau lumineux immergé
    cyl((0, 0, .3), 2.6, .22, M['water'], seg=16)
    lathe((0, 0, .3), [(1.9, 0), (1.9, .7), (1.65, .7), (1.65, .6), (.5, .6), (.36, 1.4), (.6, 1.5), (1.25, 1.7), (1.3, 1.8),
                       (1.1, 1.8), (.25, 1.75), (.2, 2.6), (.55, 2.75), (.58, 2.85), (.15, 2.85), (.14, 3.1)], M['marble'], seg=12)
    cyl((0, 0, .9), 1.64, .06, M['water'], seg=12)
    ring((0, 0, 1.98), [(1.31, 0), (1.31, .12), (1.08, .12)], M['gold'], seg=12)   # lèvre dorée
    ring((0, 0, 2.94), [(.6, 0), (.6, .1), (.4, .1)], M['gold'], seg=10)
    ball((0, 0, 3.75), .62, M['gold'], seg=(12, 6))                               # sphère dorée
    rod((0, 0, 4.3), (0, 0, 4.9), .03, M['gold'], seg=6); ball((0, 0, 4.95), .09, M['gold'], seg=(6, 4))
    for k in range(8):
        a = 2 * math.pi * k / 8
        rod((1.3 * math.cos(a), 1.3 * math.sin(a), 2.05), (1.62 * math.cos(a), 1.62 * math.sin(a), 1.0), .025, M['water'])
        x, y = 2.35 * math.cos(a + rot), 2.35 * math.sin(a + rot)                 # jets en arc vers le centre
        path([(x, y, .45), (x * .82, y * .82, 1.5), (x * .62, y * .62, 1.15)], .03, M['water'])
        cyl((x, y, .4), .09, .1, M['gold'], seg=6)
    for k in range(4):                                                            # bornes dorées lumineuses
        a = 2 * math.pi * k / 4 + math.pi / 4
        x, y = 3.7 * math.cos(a) * .86, 3.7 * math.sin(a) * .86
        cyl((x, y, .62), .12, .55, M['gold'], seg=8); ball((x, y, 1.27), .15, M['lamp'], seg=(8, 4))


# =====================================================================================
# Marchés couverts (21 × 4,4 ; trois comptoirs centrés en x = -7, 0, 7)
# =====================================================================================
MW, MD = 21.0, 4.4
BAYS = (-7.0, 0.0, 7.0)


def produce(x, M, kind):
    """étalage d'un comptoir (5 × 2 en x) : fruits, légumes, épices selon kind."""
    if kind == 0:
        for k in range(4): lathe((x - 1.8 + k * 1.2, -.3, .92), [(.18, 0), (.3, .18), (.32, .22)], M['basket'], seg=6, smooth=False)
        for k in range(4): ball((x - 1.8 + k * 1.2, -.3, 1.08), .26, M[('fruitR', 'fruitY', 'fruitG', 'orange')[k]], seg=(6, 3), sc=(1, 1, .5))
    elif kind == 1:
        for k in range(3): lathe((x - 1.6 + k * 1.6, -.25, .9), [(.22, 0), (.3, .55), (.2, .78), (.04, .9)], M['fruitG'], seg=6)
        box((x + .8, .45, 1.0), (1.2, .5, .2), M['wood_light'])
    else:
        for k in range(5): cyl((x - 2 + k * 1.0, -.3, .9), .22, .2, M['basket'], seg=6)
        for k in range(5): cyl((x - 2 + k * 1.0, -.3, 1.08), .2, .06, M[('orange', 'yellow', 'red', 'fruitG', 'drum')[k]], seg=6)


def counter(x, M, top, body, z=.9):
    box((x, 0, z / 2), (5.0, 2.0, z), M[body])
    box((x, 0, z + .02), (5.1, 2.08, .04), M[top])


def marche_cases(M):
    """abri de palmes sur poteaux : trois travées, bancs-comptoirs de bambou, nattes, paniers, régimes, calebasses."""
    ze, h = 2.4, 1.8
    box((0, 0, .03), (MW, MD, .06), M['earth'])
    for x in (-10.3, -3.5, 3.5, 10.3):
        for y in (-2.05, 2.05): cyl((x, y, 0), .1, ze, M['wood_dark'], seg=6, r2=.08)
        cyl((x, 0, 0), .1, ze + h, M['wood_dark'], seg=6, r2=.08)
    for y in (-2.05, 2.05): rod((-10.6, y, ze), (10.6, y, ze), .07, M['wood'])  # sablières
    rod((-10.8, 0, ze + h - .05), (10.8, 0, ze + h - .05), .09, M['wood_dark'])
    a = math.atan2(h, MD / 2); ov = .6; Dd = MD / 2 + ov; Ls = Dd / math.cos(a)
    for s in (-1, 1):                                                             # toit de palmes (faîtage selon X)
        box((0, s * Dd / 2, ze + h - Dd * math.tan(a) / 2 + .07), (MW + .8, Ls, .14), M['thatch'], rx=-s * a)
        box((0, s * Dd * .5, ze + h - Dd * .5 * math.tan(a) + .17), (MW + .76, Ls * .22, .06), M['basket'], rx=-s * a)
        for i in range(14):                                                       # frange qui pend
            box((-MW / 2 + .4 + i * (MW - .8) / 13, s * (Dd + .02), ze + h - Dd * math.tan(a) - .12), (1.3, .04, .4), M['palm'],
                rx=s * .3, rz=.1 * (1 if i % 2 else -1))
    prism_yz([(-.35, ze + h - .08), (.35, ze + h - .08), (0, ze + h + .28)], -MW / 2 - .4, MW / 2 + .4, M['palm'])
    for i, x in enumerate(BAYS):                                                  # comptoirs : planches sur tréteaux de bambou
        for sx in (-1, 1):
            for sy in (-1, 1): cyl((x + sx * 2.2, sy * .8, 0), .05, .78, M['bamboo'], seg=5)
        box((x, 0, .8), (5.0, 2.0, .06), M['wood_light'])
        box((x, -.98, .62), (5.0, .04, .32), M['basket'])                         # devant en vannerie
        box((x, 0, .84), (4.6, 1.6, .02), M['palm'])                              # natte
        if i == 0:
            for k in range(4): lathe((x - 1.8 + k * 1.2, -.3, .84), [(.16, 0), (.28, .18), (.3, .22)], M['basket'], seg=6, smooth=False)
            for k in range(4): ball((x - 1.8 + k * 1.2, -.3, 1.0), .24, M[('fruitR', 'fruitY', 'fruitG', 'orange')[k]], seg=(6, 3), sc=(1, 1, .5))
        elif i == 1:
            for k in range(3): ball((x - 1.6 + k * 1.6, -.2, 1.0), .26, M['calebasse'], seg=(6, 3), sc=(1, 1, .75))
            for k in range(2): lathe((x - .8 + k * 1.6, .4, .84), [(.2, 0), (.3, .3), (.2, .5), (.1, .55)], M['drum'], seg=6)
        else:
            for k in range(5): ball((x - 2 + k, -.3, .95), .17, M['wood'], seg=(6, 3))   # cocos
            ball((x + .5, .45, 1.0), .3, M['fruitG'], seg=(6, 3), sc=(1.4, 1, .6))
        for k in range(3): ball((x - 1.4 + k * 1.4, 1.2, .2), .22, M['jute'], seg=(6, 3), sc=(1.3, .9, .9))   # sacs derrière
    for x in (-3.5, 3.5):                                                         # régimes de bananes pendus aux poteaux avant
        lathe((x + .25, -2.05, 1.2), [(.03, 0), (.14, .2), (.22, .5), (.18, .8), (.03, 1.0)], M['fruitG'], seg=6)
        rod((x + .1, -2.05, 2.25), (x + .25, -2.05, 2.2), .02, M['rope'])
    for x in (-10.3, 10.3):                                                       # flambeaux aux angles
        lathe((x, -2.25, 1.9), [(.04, 0), (.07, .18), (1e-7, .24)], M['flame'], seg=5)
        rod((x, -2.05, 1.8), (x, -2.25, 1.95), .02, M['wood'])


def marche_col(M):
    """halle de fonte et tôle à arcades : colonnes de fonte, arcs, frise, toit de tôle rouge à lanterneau, comptoirs de bois."""
    zc, rise, ze = 3.6, 1.0, 4.9
    box((0, 0, .06), (MW, MD, .12), M['stone'])                                 # dallage
    xs = (-10.3, -3.5, 3.5, 10.3)
    for x in xs:
        for y in (-2.0, 2.0):
            box((x, y, .2), (.45, .45, .4), M['stone2'])                         # dé de pierre
            cyl((x, y, .4), .13, zc - .4, M['fonte'], seg=8)
            box((x, y, zc + .05), (.4, .4, .14), M['fonte'])                     # chapiteau
            rod((x, y, zc + .12), (x, y, ze - .1), .08, M['fonte'])
    for y in (-2.0, 2.0):
        for a, b in zip(xs, xs[1:]): arch(a + .2, b - .2, y, zc + .05, rise, .09, M['fonte'], n=5)
        box((0, y, ze - .15), (MW, .12, .3), M['fonte'])                         # sablière de fonte
        box((0, y * 1.03, ze - .45), (MW - .2, .03, .3), M['yellow'] if y < 0 else M['fonte'])   # frise peinte
    for x in (-10.3, 10.3):                                                       # arcs des pignons
        pts = [(x, -1.85 + 3.7 * k / 4, zc + .05 + rise * .8 * math.sin(math.pi * k / 4)) for k in range(5)]; path(pts, .05, M['fonte'])
    # toit de tôle rouge à deux pans (faîtage selon X) + lanterneau d'aération
    h = 1.4; a = math.atan2(h, MD / 2); ov = .55; Dd = MD / 2 + ov; Ls = Dd / math.cos(a)
    for s in (-1, 1):
        box((0, s * Dd / 2, ze + h - Dd * math.tan(a) / 2 + .04), (MW + .8, Ls, .08), M['tin'], rx=-s * a)
        for k in range(6):
            x = -MW / 2 + (k + .5) * MW / 6
            rod((x, s * Dd, ze + h - Dd * math.tan(a) + .1), (x, s * .5, ze + h - .5 * math.tan(a) + .1), .025, M['tin'])
    for sx in (-1, 1): prism_yz([(-MD / 2, ze), (MD / 2, ze), (0, ze + h)], sx * MW / 2 - .05, sx * MW / 2 + .05, M['fonte'])
    for sx in (-1, 1): cyl((sx * (MW / 2 + .06), 0, ze + .5), .38, .05, M['wall'], seg=10, axis='X')   # oculus des pignons
    for s in (-1, 1): box((0, s * .55, ze + h + .25), (MW * .8, .04, .5), M['fonte'])   # persiennes du lanterneau
    for s in (-1, 1): box((0, s * .42, ze + h + .62), (MW * .8 + .3, 1.1, .06), M['tin'], rx=-s * .5)
    box((0, -2.08, zc + rise + .25), (3.4, .06, .55), M['sign'])                 # enseigne au-dessus de l'arc central
    for i, x in enumerate(BAYS):
        counter(x, M, 'wood_light', 'wood')
        box((x, -1.02, .45), (4.6, .04, .7), M['paint'])                          # devant peint
        produce(x, M, i)
        lathe((x, 0, zc + rise - .4), [(.08, 0), (.14, .12), (.11, .38), (1e-7, .44)], M['lamp'], seg=6)   # lanterne pendue
        rod((x, 0, zc + rise + .04), (x, 0, ze + .3), .01, M['iron'])
    barrel((-9.4, 1.4, .12), M, .3, .8, hoops=False)
    crate((9.4, .4, .12), (.7, .6, .5), M)


def marche_moderne(M):
    """halle légère : poteaux d'acier, toit-papillon en béton, poutres IPN, bandeaux LED, comptoirs inox, panneaux colorés."""
    box((0, 0, .05), (MW, MD, .1), M['conc'])
    for x in (-10.0, -3.5, 3.5, 10.0):
        for y in (-1.95, 1.95):
            box((x, y, .1 + 1.95), (.2, .2, 3.9), M['metal'])
        box((x, 0, 4.05), (.22, MD + .2, .3), M['dark'])                         # poutre transversale
    for s in (-1, 1):                                                             # toit-papillon (deux pans qui remontent vers l'extérieur)
        box((0, s * 1.2, 4.42), (MW + .6, 2.7, .16), M['white'], rx=s * .14)
        box((0, s * 2.53, 4.6), (MW + .6, .08, .3), M['white'])
        box((0, s * 2.0, 4.18), (MW, .06, .05), M['light'])                      # bandeau LED sous le toit
    box((0, 0, 4.28), (MW + .6, .3, .12), M['metal'])                             # chéneau central
    for sx in (-1, 1): cyl((sx * (MW / 2 + .2), 0, .1), .07, 4.2, M['metal'], seg=6)   # descentes d'eau
    cols = ('green', 'yellow', 'blue')
    for i, x in enumerate(BAYS):
        counter(x, M, 'metal', 'white')
        box((x, -1.02, .5), (4.6, .04, .6), M[cols[i]])                           # panneau coloré
        produce(x, M, i)
        box((x, 1.6, 2.6), (4.6, .06, .8), M[cols[i]])                            # panneau haut (fond de stand)
        for dx in (-2.0, 2.0): rod((x + dx, 1.6, 3.0), (x + dx, 1.6, 4.05), .02, M['metal'])
    for x in (-10.0, 10.0): box((x, -2.06, 2.0), (.5, .03, 1.2), M['light'])     # totems lumineux aux angles


def marche_or(M):
    """halle restaurée : colonnes de fonte blanches, arcs dorés, toit vert d'eau à verrière de faîtage, lanternes dorées."""
    zc, rise, ze = 3.8, 1.0, 5.1
    box((0, 0, .06), (MW, MD, .12), M['marble'])
    xs = (-10.3, -3.5, 3.5, 10.3)
    for x in xs:
        for y in (-2.0, 2.0):
            box((x, y, .2), (.5, .5, .4), M['marble'])
            cyl((x, y, .4), .14, zc - .4, M['white'], seg=8)
            cyl((x, y, zc - .1), .14, .3, M['gold'], seg=6, r2=.26)                # chapiteau doré
            rod((x, y, zc + .2), (x, y, ze - .1), .08, M['white'])
    for y in (-2.0, 2.0):
        for a, b in zip(xs, xs[1:]): arch(a + .2, b - .2, y, zc + .1, rise, .08, M['gold'], n=5)
        box((0, y, ze - .15), (MW, .14, .3), M['white'])
        box((0, y * 1.03, ze - .42), (MW - .2, .03, .24), M['roofg'])
    for x in (-10.3, 10.3):
        pts = [(x, -1.85 + 3.7 * k / 4, zc + .1 + rise * .8 * math.sin(math.pi * k / 4)) for k in range(5)]; path(pts, .05, M['gold'])
    # toit vert d'eau, verrière continue au faîtage
    h = 1.5; a = math.atan2(h, MD / 2); ov = .5; Dd = MD / 2 + ov; Ls = Dd / math.cos(a); fr = .55
    for s in (-1, 1):
        box((0, s * Dd * (1 - fr / 2), ze + h - Dd * (1 - fr / 2) * math.tan(a) + .04), (MW + .8, Ls * fr, .08), M['roofg'], rx=-s * a)
        box((0, s * Dd * (1 - fr) / 2, ze + h - Dd * (1 - fr) / 2 * math.tan(a) + .04), (MW + .8, Ls * (1 - fr), .05), M['glass'], rx=-s * a)
        for k in range(5):
            x = -MW / 2 - .4 + k * (MW + .8) / 4
            rod((x, s * Dd * (1 - fr), ze + h - Dd * (1 - fr) * math.tan(a) + .1), (x, 0, ze + h + .1), .025, M['white'])
    rod((-MW / 2 - .4, 0, ze + h + .1), (MW / 2 + .4, 0, ze + h + .1), .05, M['white'])
    for sx in (-1, 1):
        prism_yz([(-MD / 2, ze), (MD / 2, ze), (0, ze + h)], sx * MW / 2 - .05, sx * MW / 2 + .05, M['white'])
        cyl((sx * (MW / 2 + .06), 0, ze + .55), .42, .05, M['glass'], seg=10, axis='X')
        lathe((sx * (MW / 2 + .1), 0, ze + h - .05), [(.12, 0), (1e-7, .5)], M['gold'], seg=6)   # épis de faîtage
    box((0, -2.1, zc + rise + .3), (3.6, .06, .6), M['roofg'])
    for i, x in enumerate(BAYS):
        counter(x, M, 'marble', 'wood_dark')
        box((x, -1.02, .5), (4.6, .04, .5), M['roofg'])
        box((x, -1.04, .5), (4.4, .02, .08), M['gold'])
        produce(x, M, i)
        for dx in (0,):                                                           # lanterne dorée suspendue
            rod((x + dx, 0, zc + .8), (x + dx, 0, ze + .4), .01, M['gold'])
            lathe((x + dx, 0, zc + .2), [(.06, 0), (.16, .12), (.14, .45), (.2, .52), (1e-7, .62)], M['gold'], seg=6, smooth=False)
            cyl((x + dx, 0, zc + .3), .1, .26, M['lamp'], seg=6)
    for x in (-10.3, 10.3):                                                       # palmiers en bac aux angles
        box((x, -2.6, .3), (.7, .7, .6), M['white'])
        ball((x, -2.6, 1.0), .5, M['palm'], seg=(6, 4), sc=(1, 1, 1.2))


# =====================================================================================
ITEMS = [('mairie_col', mairie_col), ('mairie_or', mairie_or),
         ('fontaine_cases', fontaine_cases), ('fontaine_col', fontaine_col), ('fontaine_moderne', fontaine_moderne), ('fontaine_or', fontaine_or),
         ('marche_cases', marche_cases), ('marche_col', marche_col), ('marche_moderne', marche_moderne), ('marche_or', marche_or)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 4) * 40.0, (i // 4) * 40.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
        print('%-18s %5d tris  dims %s  x[%.2f %.2f] y[%.2f %.2f] z[%.2f %.2f]' % (name, tris, tuple(round(v, 2) for v in o.dimensions),
              min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'civique.glb'), objs)


if __name__ == '__main__':
    build()
