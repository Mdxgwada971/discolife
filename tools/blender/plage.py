# Discolife — la plage selon l'âge de la ville : poste de secours, location nautique du maire, cabines (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/plage.py        → public/models/plage.glb
#           python3 tools/blender/lite.py plage   → public/models/plage_lite.glb (version téléphones)
# Âges : cases = niv. 1–2, colonial = 3–4, moderne = 5–6, or = 7–8.
#   poste de secours (emprise 2.4 × 2.4 m du poste de ville3d.js en (-30, 101), H ≈ 3.3 sans le mât ; guet tourné vers -Y = +z
#     du jeu = la mer, à poser avec rot = 0) : secours_cases (perchoir de guet en bambou, toit de palmes, conque suspendue),
#     secours_col (cabane de bains en bois sur pilotis, rayée rouge et blanc « awning » / « white », toit de tôle),
#     secours_moderne (tour de surveillance blanche et rouge, cabine vitrée, mât et drapeau « flag » teintable — vert / jaune /
#     rouge selon la baignade), secours_or (kiosque blanc et or, chaise de maître-nageur, dôme, lanterne lamp, drapeau « flag ») ;
#   location nautique du maire (cabane 3 × 2.2 m de buildMairie + râtelier à droite ; emprise totale 4.5 × 2.6 m, comptoir
#     côté -Y : rot = π dans le jeu pour le tourner vers la promenade comme la cabane actuelle, enseigne vers -z) :
#     cabane_location_moderne (bardage « paint » teintable, toit blanc, enseigne LOCATION lumineuse lamp, gilets, râtelier
#     métal à 3 planches), cabane_location_or (clins blancs, angles dorés, auvent rayé, plancher de teck, enseigne dorée lamp) ;
#   embarcations (origine = centre de la ligne de flottaison, z = 0 = eau, étrave vers -Y comme les bateaux de loisirs.glb) :
#     jetski (3 × 1.2 m, coque « hull » teintable, selle dark), jetski_or (blanc, liston et guidon dorés, selle bordeaux, feu lamp),
#     bouee (bouée de balisage Ø 0.72 m, corps « buoy » teintable, bande blanche), et pour les âges anciens :
#     pedalo_col (pédalo en bois 2.7 × 1.6 m, flotteurs « paint » teintables, roue à aubes), kayak_bois (kayak en bois 3.2 × 0.62 m,
#     pagaie double) ;
#   cabines : vestiaire_cases (abri de palmes tressées pour se changer, rideau de palmes côté -Y), cabine_bain_col (cabine de
#     bain roulante rayée « awning » / « white », toit en pavillon, marchepied côté -Y).
# Repère (identique à loisirs.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF).
#   Origine = centre de l'emprise au sol (z = 0) ; façade vers -Y de Blender (= +z dans le jeu).
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de loisirs.py (wood…, paint, trim, awning, white,
#   red, yellow, iron, metal, dark, conc, stone, gold, glass, sign, tin, hull, bamboo, thatch, palm, basket, rope, teak, rubber…)
#   + flag (drapeau de baignade), buoy (bouées), conch (conque), seat_or (selle bordeaux) ; lumineux : flame, lamp, light.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
import loisirs as LO
from life import box, cyl, rod, path, ball, lathe, prism_yz
from meteo import prism_xz, text
from port_ages import hip, gable, pignons


def materials():
    M = LO.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(flag=c('flag', '#2f9a52', .8), buoy=c('buoy', '#ec7a2c', .55), conch=c('conch', '#f0bfa6', .5),
             seat_or=c('seat_or', '#8c1d2c', .55))
    return M


# ------------------------------------------------------------------ aides
def xform(start, m4):
    for o in L.P[start:]: o.data.transform(m4)


def ring(c, R, t, M, n=8, cols=('red', 'white'), d=.1):
    """bouée couronne dans le plan XZ (vue depuis -Y) : n segments aux couleurs alternées."""
    for k in range(n):
        a = 2 * math.pi * (k + .5) / n
        box((c[0] + R * math.cos(a), c[1], c[2] + R * math.sin(a)), (t, d, 2 * math.pi * R / n + .02), M[cols[k % 2]], ry=-a)


def flag(M, x, y, z0, h, m_pole='white', w=.75, fh=.5):
    """mât et drapeau de baignade « flag » (flotte vers +X)."""
    cyl((x, y, z0), .035, h, M[m_pole], seg=5)
    box((x + w / 2 + .03, y, z0 + h - fh / 2 - .05), (w, .02, fh), M['flag'])
    ball((x, y, z0 + h + .03), .055, M[m_pole], seg=(5, 3))


def stripes(x0, x1, y, z0, z1, M, n, cols=('awning', 'white'), d=.05, axis='X'):
    """paroi de planches verticales aux couleurs alternées ; axis = X : paroi le long de X à y ; Y : le long de Y à x = y."""
    w = (x1 - x0) / n
    for i in range(n):
        u = x0 + w * (i + .5)
        if axis == 'X': box((u, y, (z0 + z1) / 2), (w, d, z1 - z0), M[cols[i % 2]])
        else: box((y, u, (z0 + z1) / 2), (d, w, z1 - z0), M[cols[i % 2]])


def ladder(M, x, y0, y1, z0, z1, m='wood', n=5, r=.03, half=.25):
    for s in (-1, 1): rod((x + s * half, y0, z0), (x + s * half, y1, z1), r, M[m])
    for k in range(n):
        f = (k + .5) / n
        rod((x - half, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f), (x + half, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f), r * .8, M[m])


def conch(M, c, s=1.0):
    """conque (lambi) : cône spiralé grossier couché selon X, lèvre rose."""
    st = len(L.P)
    lathe((0, 0, 0), [(1e-7, -.16 * s), (.07 * s, -.1 * s), (.1 * s, 0), (.08 * s, .06 * s), (.03 * s, .12 * s), (1e-7, .16 * s)], M['conch'], seg=6)
    for k in range(4): cyl((0, 0, -.06 * s + k * .04 * s), (.1 - k * .02) * s, .015 * s, M['sand'], seg=6)
    box((.07 * s, 0, -.02 * s), (.05 * s, .1 * s, .16 * s), M['conch'], ry=.3)
    xform(st, Matrix.Translation(Vector(c)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))


# =====================================================================================
# Postes de secours (2.4 × 2.4 m, guet tourné vers -Y = la mer)
# =====================================================================================
def secours_cases(M):
    """perchoir de guet en bambou : 4 montants ligaturés, plateforme de lattes à 1.5 m, garde-corps, échelle à l'arrière,
    toit de palmes, conque suspendue pour donner l'alerte, chiffon rouge au bout d'une perche."""
    P = 1.5
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl((sx * .95, sy * .95, 0), .07, 2.8, M['bamboo'], seg=5)
            cyl((sx * .95, sy * .95, P - .08), .1, .12, M['rope'], seg=5)
    for sx in (-1, 1): rod((sx * .95, -.95, .3), (sx * .95, .95, P - .2), .035, M['bamboo'], seg=4)   # croix de contreventement
    rod((-.95, -.95, .3), (.95, -.95, P - .2), .035, M['bamboo'], seg=4)
    for sy in (-1, 1): box((0, sy * .95, P - .06), (2.0, .1, .08), M['bamboo'])
    for i in range(8): box((-.84 + i * .24, 0, P), (.2, 2.0, .05), M['bamboo'])        # lattes
    for sx in (-1, 1): rod((sx * .95, -.95, P + .75), (sx * .95, .95, P + .75), .03, M['bamboo'], seg=4)
    rod((-.95, -.95, P + .75), (.95, -.95, P + .75), .03, M['bamboo'], seg=4)
    rod((-.95, -.95, P + .4), (.95, -.95, P + .4), .025, M['rope'], seg=4)
    ladder(M, .3, 1.2, .97, 0, P, 'bamboo', n=5, r=.03, half=.22)
    hip(0, 0, 2.75, 1.9, 1.9, .65, .25, M['thatch'], M['palm'])                         # toit de palmes
    for i in range(6): box((-1.0 + i * .4, -1.17, 2.62), (.3, .05, .3), M['basket'], rx=.25)   # frange
    box((.35, -.1, P + .03), (.6, .5, .04), M['basket'])                               # natte
    lathe((-.55, .45, P + .02), [(.12, 0), (.15, .18), (.08, .3), (.05, .36)], M['drum'], seg=6)   # canari d'eau
    rod((-.95, -.95, 2.35), (-.95, -1.1, 2.35), .015, M['rope'])
    rod((-.95, -1.1, 2.35), (-.95, -1.1, 2.05), .012, M['rope'])
    conch(M, (-.95, -1.12, 1.95), 1.1)                                                 # conque d'alerte
    rod((.95, -.95, 2.6), (1.05, -1.05, 3.5), .025, M['bamboo'], seg=4)               # perche au chiffon rouge
    box((1.27, -1.05, 3.3), (.42, .02, .3), M['red'], rz=.1)


def secours_col(M):
    """cabane de bains en bois sur pilotis : planches verticales rayées rouge et blanc, porte et guichet vers la mer,
    toit de tôle à deux pans, bouée couronne, cloche, banc, écriteau SECOURS, petit mât à pavillon."""
    z0, h = .4, 1.95; w, d = 2.1, 1.9
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * .95, sy * .85, z0 / 2), (.14, .14, z0), M['wood_dark'])
    box((0, 0, z0 - .04), (2.3, 2.1, .08), M['wood'])                                   # plancher
    for sy in (-1, 1): stripes(-w / 2, w / 2, sy * d / 2, z0, z0 + h, M, 8)
    for sx in (-1, 1): stripes(-d / 2, d / 2, sx * w / 2, z0, z0 + h, M, 7, axis='Y')
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * w / 2, sy * d / 2, z0 + h / 2), (.08, .08, h), M['trim'])
    box((-.45, -d / 2 - .03, z0 + .85), (.7, .03, 1.65), M['wood_dark'])               # porte
    box((-.45, -d / 2 - .05, z0 + .85), (.78, .02, 1.72), M['trim'])
    box((.45, -d / 2 - .03, z0 + 1.35), (.7, .03, .5), M['dark'])                      # guichet de guet
    box((.45, -d / 2 - .18, z0 + 1.08), (.85, .3, .05), M['wood_light'])
    gable(w, d, z0 + h, .55, .15, M['tin'], t=.06, ribs=3, rib_m=M['tin'])
    pignons(w, d, z0 + h, .55, M['white'])
    box((0, -d / 2 - .19, z0 + h + .25), (1.1, .03, .26), M['sign'])                  # écriteau
    text('SECOURS', (0, -d / 2 - .21, z0 + h + .25), .17, M['red'], depth=.01)
    ring((.8, -d / 2 - .06, z0 + .7), .22, .09, M, n=8)              # bouée couronne
    box((-.45, -1.2, .2), (.8, .35, .05), M['wood_light'])                              # marche
    for dx in (-.35, .35): box((-.45 + dx, -1.2, .1), (.06, .3, .2), M['wood_dark'])
    rod((1.05, -.95, z0 + h - .1), (1.25, -.95, z0 + h - .1), .02, M['iron'])          # cloche
    lathe((1.25, -.95, z0 + h - .45), [(.13, 0), (.1, .08), (.07, .3), (1e-7, .34)], M['gold'], seg=6)
    flag(M, -1.12, .95, 0, 3.6, 'wood', w=.6, fh=.4)
    box((1.2, .3, .45), (.3, 1.0, .05), M['wood_light'])                               # banc le long du côté
    for dy in (-.4, .4): box((1.2, .3 + dy, .22), (.25, .06, .44), M['wood_dark'])


def secours_moderne(M):
    """tour de surveillance : piétement blanc contreventé de rouge, plateforme à 1.8 m, cabine vitrée rouge et blanche,
    toit plat débordant, mât et drapeau « flag », rampe d'escalier à l'arrière, croix de secours, bouée, haut-parleur."""
    P = 1.8
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * .95, sy * .95, P / 2), (.14, .14, P), M['white'])
    for sx in (-1, 1): rod((sx * .95, -.95, .2), (sx * .95, .95, P - .15), .035, M['red'])
    rod((-.95, -.95, .2), (.95, -.95, P - .15), .035, M['red']); rod((.95, -.95, .2), (-.95, -.95, P - .15), .035, M['red'])
    for sx in (-1, 1): box((sx * .95, 0, .12), (.2, 2.1, .24), M['conc'])              # longrines au sol
    box((0, 0, P), (2.4, 2.4, .12), M['white'])                                       # plateforme
    box((0, -1.2, P - .02), (2.42, .04, .16), M['red'])
    zc, hc = P + .06, 1.25                                                             # cabine 1.8 × 1.5
    box((0, .2, zc + .45), (1.8, 1.5, .9), M['red'])
    box((0, .2, zc + .9 + .2), (1.8, 1.5, .4), M['white'])
    box((0, -.56, zc + .9 + .18), (1.6, .03, .32), M['glass'])
    for sx in (-1, 1): box((sx * .91, .2, zc + 1.08), (.03, 1.2, .32), M['glass'])
    box((0, .2, zc + hc + .02), (1.8, 1.5, .04), M['white'])
    box((0, .1, zc + hc + .1), (2.5, 2.3, .1), M['white'])                           # toit plat débordant
    box((0, -1.05, zc + hc + .1), (2.5, .04, .14), M['red'])
    box((0, -.57, zc + .5), (.5, .02, .5), M['white'])                                # croix de secours
    box((0, -.58, zc + .5), (.36, .02, .1), M['red']); box((0, -.58, zc + .5), (.1, .02, .36), M['red'])
    text('SECOURS', (0, -.57, zc + .82), .14, M['white'], depth=.01)
    for x in (-1.15, 1.15):                                                            # garde-corps
        for y in (-1.15, -.4): box((x, y, P + .5), (.05, .05, 1.0), M['white'])
    rod((-1.15, -1.15, P + 1.0), (1.15, -1.15, P + 1.0), .03, M['white'], seg=4)
    rod((-1.15, -1.15, P + .55), (1.15, -1.15, P + .55), .025, M['white'], seg=4)
    for sx in (-1, 1): rod((sx * 1.15, -1.15, P + 1.0), (sx * 1.15, -.4, P + 1.0), .03, M['white'], seg=4)
    ring((.75, -1.17, P + .55), .2, .08, M, n=8)
    ladder(M, -.55, 1.2, .9, 0, P, 'metal', n=6, r=.025, half=.25)
    flag(M, .9, .9, zc + hc + .15, 1.4, 'white')
    box((-.75, -.55, zc + hc - .05), (.22, .2, .2), M['dark'], rx=.4)                  # haut-parleur
    lathe((-.75, -.67, zc + hc - .12), [(.06, 0), (.12, .12)], M['dark'], seg=6, rot=0)


def secours_or(M):
    """kiosque de secours blanc et or : socle de pierre blanche liseré d'or, 4 colonnes à chapiteaux dorés, dôme blanc à
    bandeau et épi dorés, mât « flag », chaise de maître-nageur blanche, lanterne lamp, balustrade dorée, bouée couronne."""
    box((0, 0, .15), (2.4, 2.4, .3), M['white'])
    for sy in (-1, 1): box((0, sy * 1.2, .3), (2.44, .05, .05), M['gold']); box((sy * 1.2, 0, .3), (.05, 2.44, .05), M['gold'])
    box((0, -1.32, .08), (1.0, .25, .16), M['white'])                                 # marche
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 1.02, sy * 1.02
            cyl((x, y, .32), .09, 2.2, M['white'], seg=8)
            cyl((x, y, .32), .14, .1, M['gold'], seg=8); cyl((x, y, 2.45), .15, .12, M['gold'], seg=8)
    box((0, 0, 2.62), (2.5, 2.5, .2), M['white'])                                     # entablement
    box((0, 0, 2.5), (2.52, 2.52, .05), M['gold'])
    lathe((0, 0, 2.72), [(1.25, 0), (1.18, .14), (.92, .38), (.5, .56), (1e-7, .62)], M['white'], seg=8, rot=math.pi / 8)
    cyl((0, 0, 2.72), 1.27, .06, M['gold'], seg=8)
    lathe((0, 0, 3.3), [(.07, 0), (.11, .12), (.04, .28), (1e-7, .36)], M['gold'], seg=6)   # épi
    flag(M, 0, 0, 3.6, .9, 'gold', w=.55, fh=.36)
    lathe((0, 0, 2.06), [(1e-7, .4), (.12, .38), (.15, .2), (.1, 0), (1e-7, -.04)], M['lamp'], seg=6)   # lanterne
    rod((0, 0, 2.46), (0, 0, 2.52), .015, M['gold'])
    cyl((0, 0, 2.44), .14, .04, M['gold'], seg=6)
    # chaise de maître-nageur (siège à 1.25 m)
    zs = 1.25
    for sx in (-1, 1):
        rod((sx * .32, -.25, .33), (sx * .28, .05, zs), .03, M['white']); rod((sx * .32, .45, .33), (sx * .28, .25, zs), .03, M['white'])
        rod((sx * .28, .25, zs), (sx * .28, .38, zs + .6), .025, M['white'])
        rod((sx * .28, -.2, zs + .25), (sx * .28, .25, zs + .25), .02, M['gold'])
    for k in range(4): rod((-.31, -.25 + k * .07, .55 + k * .2), (.31, -.25 + k * .07, .55 + k * .2), .02, M['white'])
    box((0, .15, zs), (.6, .45, .06), M['teak'])
    box((0, .33, zs + .32), (.6, .05, .5), M['teak'], rx=-.2)
    for sx in (-1, 1):                                                                 # balustrade sur 3 côtés
        rod((sx * 1.02, -1.02, .95), (sx * 1.02, 1.02, .95), .025, M['gold'])
        for k in range(3): box((sx * 1.02, -.6 + k * .6, .63), (.05, .05, .62), M['white'])
    rod((-1.02, 1.02, .95), (1.02, 1.02, .95), .025, M['gold'])
    for k in range(3): box((-.6 + k * .6, 1.02, .63), (.05, .05, .62), M['white'])
    ring((1.02, -1.1, 1.65), .2, .08, M, n=8)
    box((0, -1.26, 2.62), (1.3, .02, .14), M['gold'])                                 # bandeau d'enseigne
    text('SECOURS', (0, -1.28, 2.62), .11, M['white'], depth=.01)


# =====================================================================================
# Location nautique du maire (cabane 3 × 2.2 m + râtelier ; emprise 4.5 × 2.6 m, comptoir côté -Y)
# =====================================================================================
CX = -.75   # centre de la cabane (le râtelier occupe x = 1.0 … 2.25)


def boards_rack(M, frame, cols, deck=None):
    """râtelier à 3 planches de paddle debout, entre deux chevalets, et pagaies."""
    for x in (1.05, 2.2):
        for y in (-.5, .5): box((x, y, .6), (.06, .06, 1.2), M[frame])
        box((x, 0, 1.15), (.08, 1.1, .08), M[frame]); box((x, 0, .35), (.08, 1.1, .08), M[frame])
    for y in (-.4, .4): rod((1.05, y, 1.15), (2.2, y, 1.15), .03, M[frame])
    for k, cm in enumerate(cols):
        x = 1.28 + k * .34
        box((x, .02, 1.22), (.08, .62, 2.3), M[cm], rx=-.1)
        box((x, .02 - .12, 2.36), (.08, .42, .1), M[cm], rx=-.1)
        box((x, .02 + .015, 1.22), (.09, .06, 2.2), M['white'], rx=-.1)
    for k in range(2):                                                                 # pagaies
        x = 1.15 + k * 1.0
        rod((x, -.75, 0), (x, -.62, 1.9), .02, M['metal'])
        box((x, -.74, .25), (.03, .2, .45), M['dark'])


def cabane_location_moderne(M):
    """cabane de location : bardage « paint » teintable sur socle, comptoir à guichet, toit blanc débordant, enseigne
    LOCATION lumineuse, gilets de sauvetage pendus, tarifs, râtelier métal à 3 planches de paddle et pagaies."""
    w, d, h = 3.0, 2.2, 2.4
    box((CX, 0, .08), (w + .2, d + .2, .16), M['conc'])
    box((CX, 0, .16 + h / 2), (w, d, h), M['paint'])
    for k in range(5): box((CX, -d / 2 - .015, .5 + k * .45), (w, .02, .03), M['white'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((CX + sx * w / 2, sy * d / 2, .16 + h / 2), (.1, .1, h), M['white'])
    box((CX - .3, -d / 2 - .02, 1.45), (1.6, .03, .9), M['dark'])                       # guichet
    box((CX - .3, -d / 2 - .2, .98), (1.9, .4, .06), M['white'])
    box((CX + 1.05, -d / 2 - .02, 1.05), (.55, .03, 1.8), M['white'])                   # porte
    box((CX, .1, h + .26), (w + .5, d + .8, .14), M['white'], rx=.05)                  # toit
    box((CX, -d / 2 - .35, h + .14), (w + .5, .05, .2), M['paint'])
    box((CX, -d / 2 - .41, h - .14), (2.2, .06, .5), M['lamp'])                        # enseigne lumineuse
    text('LOCATION', (CX, -d / 2 - .45, h - .14), .26, M['dark'], depth=.01)
    for k, cm in enumerate(('buoy', 'yellow', 'buoy')):                                  # gilets
        x = CX - w / 2 - .04
        box((x, -.55 + k * .5, 1.55), (.06, .38, .5), M[cm])
        box((x - .02, -.55 + k * .5, 1.82), (.04, .1, .08), M['dark'])
    box((CX - .3, -d / 2 - .03, .58), (1.1, .02, .55), M['sign'])                       # tarifs
    for k in range(3): box((CX - .3, -d / 2 - .045, .72 - k * .14), (.85, .01, .05), M['dark'])
    ring((CX + 1.05, -d / 2 - .06, 2.1), .18, .07, M, n=8, cols=('buoy', 'white'))
    boards_rack(M, 'metal', ('yellow', 'red', 'blue'))


def cabane_location_or(M):
    """location chic : plancher de teck, clins blancs à angles dorés, auvent rayé au-dessus du comptoir, toit à 4 pans
    blanc à épi doré, enseigne dorée aux lettres lumineuses lamp, râtelier de teck à ferrures dorées, planches teck et blanc."""
    w, d, h = 3.0, 2.2, 2.4
    box((0, 0, .1), (4.5, 2.6, .2), M['teak'])
    box((0, 0, .02), (4.56, 2.66, .04), M['gold'])
    box((CX, 0, .2 + h / 2), (w, d, h), M['white'])
    for k in range(7): box((CX, -d / 2 - .015, .45 + k * .32), (w, .02, .025), M['trim'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((CX + sx * w / 2, sy * d / 2, .2 + h / 2), (.12, .12, h), M['gold'])
    box((CX - .3, -d / 2 - .02, 1.5), (1.6, .03, .85), M['dark'])
    box((CX - .3, -d / 2 - .2, 1.05), (1.9, .4, .06), M['teak'])
    box((CX - .3, -d / 2 - .41, 1.03), (1.9, .02, .06), M['gold'])
    box((CX + 1.05, -d / 2 - .02, 1.1), (.55, .03, 1.8), M['teak'])
    L.stripes_awning(CX - 1.2, CX + .6, -d / 2 - .8, -d / 2, 2.05, 2.45, M, n=6)
    hip(CX, 0, .2 + h, w + .1, d + .1, .8, .25, M['white'], M['gold'])
    lathe((CX, 0, .2 + h + .75), [(.06, 0), (.1, .12), (1e-7, .4)], M['gold'], seg=6)
    box((CX, -d / 2 - .32, 2.72), (1.9, .05, .36), M['gold'])                           # enseigne
    text('LOCATION', (CX, -d / 2 - .36, 2.72), .22, M['lamp'], depth=.01)
    for sx in (-1, 1):                                                                 # appliques
        lathe((CX + sx * 1.35, -d / 2 - .1, 1.85), [(.05, 0), (.08, .06), (.07, .22), (1e-7, .28)], M['lamp'], seg=6)
    ring((CX + 1.05, -d / 2 - .06, 2.15), .17, .07, M, n=8, cols=('white', 'gold'))
    boards_rack(M, 'teak', ('white', 'teak', 'white'))
    for x in (1.05, 2.2):
        for y in (-.5, .5): cyl((x, y, 1.2), .05, .06, M['gold'], seg=6)


# =====================================================================================
# Embarcations (origine = flottaison, étrave vers -Y)
# =====================================================================================
def jet_hull(M, bottom, top, deck):
    Lg, B = 2.95, 1.2
    S = LO.hull_secs(Lg, B, .38, -.22, LO.CHINE, n=10, sheer=.12, rise=.22, bow=.35, rake=.45,
                     wfn=lambda t: B / 2 * max(.05, math.sin(min(1, t / .55) * math.pi / 2)) ** .55)
    LO.loft(S, M, bottom, top, deck, transom='dark', wl=.0)
    return S


def jet_top(M, body, seat, bar):
    box((0, -.75, .5), (.7, .9, .22), M[body], rx=.18)                                # capot avant
    box((0, -.38, .62), (.5, .2, .18), M['dark'], rx=-.5)                              # tableau de bord
    cyl((0, -.28, .5), .06, .3, M['dark'], seg=6)                                      # colonne
    rod((-.36, -.24, .82), (.36, -.24, .82), .025, M[bar], seg=6)                      # guidon
    for sx in (-1, 1): cyl((sx * .36, -.24, .82), .035, .12, M['dark'], seg=6, axis='X')
    box((0, .3, .55), (.42, 1.05, .2), M[seat])                                        # selle
    box((0, .3, .66), (.38, .95, .06), M[seat])
    box((0, .95, .52), (.55, .18, .14), M[body])                                       # poupe
    rod((-.18, 1.02, .66), (.18, 1.02, .66), .02, M[bar])                              # poignée arrière
    for sx in (-1, 1): box((sx * .36, .35, .4), (.24, 1.0, .04), M['dark'])           # repose-pieds
    cyl((0, 1.5, .02), .08, .18, M['iron'], seg=6, axis='Y')                           # tuyère


def jetski(M):
    """scooter des mers 3 × 1.2 m : carène blanche, bordé et capot « hull » teintables, selle et guidon sombres, tuyère."""
    jet_hull(M, 'white', 'hull', 'white')
    jet_top(M, 'hull', 'dark', 'iron')
    for sx in (-1, 1): box((sx * .5, .1, .3), (.02, 1.3, .06), M['dark'])              # bande latérale


def jetski_or(M):
    """jet-ski de l'âge d'or : coque et capot blancs, plancher de teck, liston doré, guidon et poignée dorés,
    selle bordeaux, feu de navigation lamp à l'étrave."""
    S = jet_hull(M, 'white', 'white', 'teak')
    for j in (0, -1):                                                                  # listons dorés le long du plat-bord
        path([Vector((s[j].x * 1.01, s[j].y, s[j].z - .05)) for s in S[2:]], .02, M['gold'])
    jet_top(M, 'white', 'seat_or', 'gold')
    box((0, -.48, .63), (.6, .03, .06), M['gold'])
    lathe((0, -1.12, .55), [(.05, 0), (.06, .04), (1e-7, .1)], M['lamp'], seg=6)


def bouee(M):
    """bouée de balisage (zone de baignade) : corps « buoy » teintable, bande blanche, anneau d'amarrage."""
    lathe((0, 0, 0), [(1e-7, -.26), (.26, -.18), (.36, -.02), (.33, .14), (.18, .3), (1e-7, .34)], M['buoy'], seg=10)
    lathe((0, 0, -.02), [(.365, 0), (.365, .1)], M['white'], seg=10)
    cyl((0, 0, .32), .05, .06, M['iron'], seg=6)
    rod((0, -.05, .42), (0, .05, .42), .015, M['iron']); rod((0, -.05, .38), (0, -.05, .42), .015, M['iron'])
    rod((0, .05, .38), (0, .05, .42), .015, M['iron'])
    rod((0, 0, -.26), (0, 0, -.4), .015, M['rope'])                                   # départ de la chaîne


def pedalo_col(M):
    """pédalo en bois : deux flotteurs « paint » teintables, pont de lattes, banquette à dossier pour deux, pédaliers,
    roue à aubes entre les flotteurs sous un carter, petit fanion."""
    for sx in (-1, 1):
        st = len(L.P)
        S = LO.hull_secs(2.7, .46, .22, -.16, LO.ROUND, n=8, sheer=.12, rise=.12, bow=.3, rake=.2,
                         wfn=lambda t: .23 * max(.08, math.sin(min(1, t / .4) * math.pi / 2)) ** .7)
        LO.loft(S, M, 'wood_dark', 'paint', 'wood_light', transom='paint', wl=.0)
        xform(st, Matrix.Translation((sx * .58, 0, 0)))
    for i in range(9): box((0, -.85 + i * .22, .27), (1.6, .16, .04), M['wood_light'])  # lattes du pont
    for sx in (-1, 1): box((sx * .58, .05, .26), (.12, 2.1, .06), M['wood'])
    box((0, .35, .55), (1.2, .45, .06), M['wood'])                                     # banquette
    for sx in (-1, 1): box((sx * .5, .35, .41), (.06, .4, .28), M['wood_dark'])
    box((0, .6, .85), (1.2, .06, .55), M['wood'], rx=.2)
    for k in range(3): box((0, .63, .65 + k * .17), (1.15, .07, .05), M['wood_light'], rx=.2)
    for sx in (-1, 1):                                                                 # pédaliers
        cyl((sx * .3, -.45, .42), .03, .3, M['iron'], seg=6, axis='X')
        for s2 in (-1, 1): box((sx * .3 + s2 * .12, -.45 + s2 * .08, .42 - s2 * .06), (.08, .14, .03), M['iron'])
        box((sx * .3, -.45, .33), (.05, .05, .18), M['iron'])
    cyl((0, 1.0, .25), .34, .36, M['wood'], seg=8, axis='X')                          # roue à aubes
    for k in range(4): box((0, 1.0, .25), (.34, .05, .76), M['wood_dark'], ry=0, rx=k * math.pi / 4)
    box((0, 1.0, .58), (.46, .8, .06), M['paint'])                                    # carter
    for sx in (-1, 1): box((sx * .23, 1.0, .42), (.03, .8, .3), M['paint'])
    cyl((-.58, -1.05, .28), .015, .9, M['wood_dark'], seg=4)                           # fanion
    prism_xz([(-.58, 1.18), (-.3, 1.08), (-.58, .98)], -1.06, -1.04, M['awning'])


def kayak_bois(M):
    """kayak en lattes de bois : coque effilée aux deux bouts, pont vernis à listons, hiloire et siège, pagaie double posée."""
    Lg, B = 3.2, .62
    S = LO.hull_secs(Lg, B, .2, -.14, LO.ROUND, n=12, sheer=.1, rise=.05, bow=.2, rake=0,
                     wfn=lambda t: B / 2 * max(.03, math.sin(t * math.pi)) ** .7)
    for i, s in enumerate(S):                                                          # relevé de poupe
        t = i / (len(S) - 1)
        if t > .7:
            for v in s:
                if v.z > .1: v.z += .1 * ((t - .7) / .3) ** 2
    LO.loft(S, M, 'wood_dark', 'wood', 'wood_light', transom='wood', wl=.0)
    for x in (-.12, .12): box((x, 0, .215), (.015, 2.6, .01), M['wood_dark'])          # joints de lattes
    st = len(L.P)                                                                      # hiloire ovale
    for k in range(8):
        a = 2 * math.pi * (k + .5) / 8
        box((.24 * math.cos(a), .42 * math.sin(a), .25), (.06, .22, .07), M['wood_dark'], rz=a)
    xform(st, Matrix.Translation((0, .15, 0)))
    box((0, .2, .12), (.38, .55, .05), M['dark'])                                      # siège (fond du cockpit)
    rod((-.3, -.75, .28), (.3, 1.05, .28), .022, M['wood'], seg=5)                   # pagaie double
    for e in (-1, 1):
        p = Vector((0, .15, .28)) + e * Vector((.3, .9, 0)) * 1.08
        box(p, (.15, .4, .02), M['wood_light'], rz=-math.atan2(.3, .9))
    box((0, -1.4, .22), (.04, .2, .02), M['rope'])                                    # poignée d'étrave


# =====================================================================================
# Cabines pour se changer
# =====================================================================================
def vestiaire_cases(M):
    """abri de palmes pour se changer : 4 poteaux, parois de palmes tressées, rideau de palmes à l'entrée (côté -Y),
    toit de chaume à deux pans, banc de planches, crochet et serviette, pierres plates au sol."""
    w, d, h = 1.7, 1.3, 1.95
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * w / 2, sy * d / 2, 0), .06, h + .1, M['wood_dark'], seg=5)
    box((0, d / 2, .1 + 1.75 / 2), (w, .06, 1.75), M['basket'])
    for sx in (-1, 1): box((sx * w / 2, 0, .1 + 1.75 / 2), (.06, d, 1.75), M['basket'])
    for k in range(5): box((0, d / 2 + .04, .35 + k * .35), (w, .03, .04), M['palm'])   # brins tressés
    for sx in (-1, 1):
        for k in range(4): box((sx * (w / 2 + .04), 0, .35 + k * .42), (.03, d, .04), M['palm'])
    for sx in (-1, 1): box((sx * .62, -d / 2, .1 + 1.75 / 2), (.46, .06, 1.75), M['basket'])   # jouées de l'entrée
    rod((-.4, -d / 2 - .04, 1.88), (.4, -d / 2 - .04, 1.88), .025, M['bamboo'], seg=4)
    for i in range(7):                                                                 # rideau de palmes
        x = -.33 + i * .11
        box((x, -d / 2 - .05, 1.15), (.1, .02, 1.45), M['palm'], ry=(i % 3 - 1) * .05)
    gable(w, d, h + .05, .6, .25, M['thatch'], t=.1)
    pignons(w, d, h + .05, .6, M['basket'])
    box((0, d / 2 + .3, h + .62), (.12, .1, .12), M['palm'])
    box((0, .38, .42), (1.3, .32, .05), M['wood_light'])                               # banc
    for dx in (-.5, .5): box((dx, .38, .2), (.06, .26, .4), M['wood_dark'])
    rod((.55, d / 2 - .04, 1.55), (.55, d / 2 - .2, 1.55), .015, M['wood_dark'])     # crochet et serviette
    box((.55, d / 2 - .22, 1.25), (.32, .02, .6), M['awning'])
    for k, (x, y) in enumerate(((-.3, -.9), (.15, -1.1), (.5, -.85))): ball((x, y, .02), .17, M['stone'], seg=(5, 3), sc=(1, .8, .25))


def cabine_bain_col(M):
    """cabine de bain roulante 1.4 × 1.4 m : planches verticales rayées rouge et blanc, porte à numéro côté -Y,
    toit en pavillon rouge à épi, lambrequin, 4 roues de bois cerclées de fer, marchepied, patère."""
    w = 1.4; z0, h = .45, 1.9
    box((0, 0, z0 - .05), (w + .1, w + .1, .1), M['wood_dark'])
    for sy in (-1, 1): box((0, sy * .5, z0 - .14), (w, .1, .1), M['wood_dark'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl((sx * (w / 2 + .03), sy * .5, .3), .3, .06, M['wood'], seg=10, axis='X')
            cyl((sx * (w / 2 + .03), sy * .5, .3), .31, .02, M['iron'], seg=10, axis='X')
            cyl((sx * (w / 2 + .07), sy * .5, .3), .06, .06, M['iron'], seg=6, axis='X')
    for sy in (-1, 1): stripes(-w / 2, w / 2, sy * w / 2, z0, z0 + h, M, 7)
    for sx in (-1, 1): stripes(-w / 2, w / 2, sx * w / 2, z0, z0 + h, M, 7, axis='Y')
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * w / 2, sy * w / 2, z0 + h / 2), (.07, .07, h), M['trim'])
    box((0, -w / 2 - .03, z0 + .82), (.7, .03, 1.6), M['white'])                        # porte
    box((0, -w / 2 - .045, z0 + .82), (.6, .02, 1.5), M['awning'])
    box((0, -w / 2 - .06, z0 + 1.4), (.24, .01, .24), M['white'])
    text('7', (0, -w / 2 - .07, z0 + 1.4), .18, M['dark'], depth=.01)
    box((.22, -w / 2 - .07, z0 + .85), (.04, .04, .1), M['gold'])                       # poignée
    hip(0, 0, z0 + h, w, w, .7, .12, M['awning'], M['trim'])
    for k in range(7):                                                                 # lambrequin
        for sy in (-1, 1): box((-.7 + k * .233, sy * (w / 2 + .13), z0 + h - .17), (.15, .02, .14), M['trim'])
    lathe((0, 0, z0 + h + .66), [(.04, 0), (.07, .1), (1e-7, .3)], M['trim'], seg=6)
    box((0, -w / 2 - .25, .3), (.6, .3, .04), M['wood_light'])                          # marchepied
    for dx in (-.27, .27): rod((dx, -w / 2 - .4, .3), (dx, -w / 2, z0 - .05), .02, M['iron'])
    rod((.7, -.2, z0 + 1.4), (.85, -.2, z0 + 1.4), .015, M['iron'])                   # patère et serviette
    box((.86, -.2, z0 + 1.15), (.02, .3, .5), M['white'])


# =====================================================================================
ITEMS = [('secours_cases', secours_cases), ('secours_col', secours_col), ('secours_moderne', secours_moderne), ('secours_or', secours_or),
         ('cabane_location_moderne', cabane_location_moderne), ('cabane_location_or', cabane_location_or),
         ('jetski', jetski), ('jetski_or', jetski_or), ('bouee', bouee), ('pedalo_col', pedalo_col), ('kayak_bois', kayak_bois),
         ('vestiaire_cases', vestiaire_cases), ('cabine_bain_col', cabine_bain_col)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 4) * 12.0, (i // 4) * 12.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        zmin = min(v.co.z for v in me.vertices)
        print('%-24s %5d tris  dims %s  zmin %.2f' % (name, tris, tuple(round(v, 2) for v in o.dimensions), zmin))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'plage.glb'), objs)


if __name__ == '__main__':
    build()
