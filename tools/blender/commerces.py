# Discolife — commerces et maisons de prestige qui manquaient à certains âges (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/commerces.py        → public/models/commerces.glb
#           python3 tools/blender/lite.py commerces   → public/models/commerces_lite.glb (version téléphones)
# Âge des cases (niveaux 1–2), à l'emprise des bâtiments de town.py (le jeu y pose aujourd'hui la case2 générique) :
#   epicerie_cases (10 × 8, à poser en (-66, -25)) : boutique créole en planches et chaume, grand volet relevé sur le comptoir,
#     auvent de palmes, étal de paniers, régime de bananes, sacs de jute, tonneau, planche-enseigne ;
#   kafe_cases (10 × 8, en (-53, -25)) : case-buvette, guichet-comptoir et tabourets, auvent de palmes sur bambous,
#     deux tables à bancs, tonneaux de rhum, calebasses à huile (flame), planche-enseigne.
#   (le poste de garde « poste_garde » et la tente médicale « tente » de village.glb restent ceux de l'âge des cases)
# Âge d'or (niveaux 7–8), même emprise que les versions *_m de modern.glb (façade blanche et or, enseignes à cadre doré,
#   verrières à ossature dorée, lanternes lamp) :
#   banque_or (12 × 10), commissariat_or (10 × 10), epicerie_or (10 × 8), tikafe_or (10 × 8), mode_or (10 × 8),
#   agence_or (8 × 8), garage_or (12 × 10), concession_or (10 × 10), hopital_or (22 × 12).
#   Le corps tient dans l'emprise L × P ; perrons, marquises et terrasses dépassent vers l'avant (-Y) comme les *_m.
#   SIGNS (imprimé à la fin) : centre de la face avant de chaque enseigne vierge, au format SIGN_COL / SIGN_MOD de ville3d.js
#   ([x, y, z] repère Blender ; le jeu y peint le texte sur un plan de 3 × 0,55 m).
# Maisons des joueurs, étapes 6–8 quand la ville est à l'âge colonial (levelOf de src/ville.js) — mêmes conventions que
#   houses.glb (houseModel : posé à y = .16, matériaux wall / roof / shut teintables), même emprise que villa6/7/8 :
#   habitation_col_6 (« Maison de maître » : 2 niveaux, galerie et balcon, toit 4 pans, lucarnes ; 9,4 × 6,4 + perron),
#   habitation_col_7 (« Maison de maître avec bassin » : maison basse à galerie sur 3 côtés, haut toit, bassin de pierre
#     à vasque de fonte à l'emplacement de la piscine codée de l'étape 7 : centre (-3,1 ; -6,7), 4,6 × 2,6),
#   habitation_col_8 (« Habitation créole » : rez de pierre à arcades, étage de bois à galerie, grand toit à lanternon,
#     lucarnes, bassin de 5,2 × 2,6 au même endroit que la piscine de l'étape 8).
# Repère (identique à civique.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF) ; origine = centre de
#   l'emprise au sol (z = 0) ; façade vers -Y de Blender (= +z dans le jeu).
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de civique.py (wall = murs teintables,
#   tin, shut, stone2, roofg, fonte, marble, calebasse…) + roof (toit teintable des maisons, tôle rouge) ;
#   lumineux : flame (calebasses, flambeaux), lamp (lanternes, appliques), light (bandeaux et gyrophare froids).
import bpy, bmesh, math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
import civique as CV
from life import box, cyl, rod, ball, lathe, prism_yz
from meteo import prism_xz
from port_ages import hip, shutters, barrel, sack

SIGNS = {}


def materials():
    M = CV.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(roof=c('roof', '#b8452f', .6, .2), wall=c('wall', '#f6f1e4', .85))
    return M


# ------------------------------------------------------------------ aides
def gable_x(w, d, ze, h, over, m, cx=0.0, cy=0.0, t=.12, gab=None):
    """toit à deux pans, faîtage selon X (pans vers -Y / +Y) ; gab = matériau des pignons."""
    a = math.atan2(h, d / 2); D = d / 2 + over; Ls = D / math.cos(a)
    for s in (-1, 1):
        box((cx, cy + s * D / 2, ze + h - D * math.tan(a) / 2 + t / 2), (w + 2 * over, Ls, t), m, rx=-s * a)
    if gab is not None:
        for sx in (-1, 1): prism_yz([(cy - d / 2, ze), (cy + d / 2, ze), (cy, ze + h)], cx + sx * w / 2 - .05, cx + sx * w / 2 + .05, gab)


def signp(name, x, y, z, sw, sh, M, frame='gold'):
    """enseigne vierge à cadre (le jeu y peint le texte) ; y = plan du support, l'enseigne sort vers -Y."""
    if frame: box((x, y - .04, z), (sw + .16, .08, sh + .16), M[frame])
    box((x, y - .11, z), (sw, .06, sh), M['sign'])
    SIGNS[name] = (round(x, 2), round(y - .14, 2), round(z, 2))


def arched(x, y, z0, w, h, M, m='glass', rim='gold'):
    """baie cintrée sur une façade -Y : rectangle w × h depuis z0 + demi-cercle, cadre doré, appui."""
    box((x, y - .03, z0 + h / 2), (w, .05, h), M[m])
    cyl((x, y - .03, z0 + h), w / 2, .05, M[m], seg=10, axis='Y')
    if rim:
        box((x, y - .015, z0 + h / 2), (w + .2, .03, h), M[rim])
        cyl((x, y - .015, z0 + h), w / 2 + .1, .03, M[rim], seg=10, axis='Y')
    box((x, y - .1, z0 - .05), (w + .3, .2, .1), M['marble'])


def sidewin(x, y, z0, w, h, M, side=1, m='glass'):
    """fenêtre sur une façade ±X (side = signe de la normale)."""
    box((x + side * .03, y, z0 + h / 2), (.05, w, h), M[m])
    box((x + side * .02, y, z0 + h + .08), (.04, w + .2, .14), M['gold'])


def lantern(x, y, z, M, out=.4):
    """applique dorée sur une façade -Y : potence, lanterne (lamp) et chapeau doré."""
    rod((x, y, z + .45), (x, y - out, z + .45), .025, M['gold'])
    cyl((x, y - out, z - .2), .07, .08, M['gold'], seg=6)
    cyl((x, y - out, z - .12), .11, .36, M['lamp'], seg=6)
    lathe((x, y - out, z + .24), [(.16, 0), (1e-7, .2)], M['gold'], seg=6, smooth=False)


def post_lamp(x, y, M, h=3.2):
    """lampadaire doré à boule (lamp)."""
    cyl((x, y, 0), .14, .3, M['marble'], seg=8)
    cyl((x, y, .3), .07, h - .3, M['gold'], seg=8, r2=.05)
    ball((x, y, h + .2), .24, M['lamp'], seg=(8, 4))
    lathe((x, y, h + .38), [(.16, 0), (1e-7, .2)], M['gold'], seg=8, smooth=False)


def column(x, y, z0, z1, M, r=.2, m='white'):
    cyl((x, y, z0), r * 1.25, .16, M['gold'], seg=8)
    cyl((x, y, z0 + .16), r, z1 - z0 - .36, M[m], seg=8, r2=r * .88)
    cyl((x, y, z1 - .2), r * .9, .2, M['gold'], seg=8, r2=r * 1.4)


def cornice(w, d, z, M, cy=0.0):
    box((0, cy, z), (w + .36, d + .36, .3), M['marble'])
    box((0, cy, z - .24), (w + .1, d + .1, .12), M['gold'])


def balustrade(w, d, z, M, cy=0.0, h=.6, balls=True):
    """garde-corps de terrasse blanc à lisse dorée, boules dorées aux angles."""
    for sx in (-1, 1): box((sx * (w / 2 - .1), cy, z + h / 2), (.2, d, h), M['white'])
    for sy in (-1, 1): box((0, cy + sy * (d / 2 - .1), z + h / 2), (w, .2, h), M['white'])
    for sx in (-1, 1): box((sx * (w / 2 - .1), cy, z + h + .03), (.26, d + .06, .06), M['gold'])
    for sy in (-1, 1): box((0, cy + sy * (d / 2 - .1), z + h + .03), (w + .06, .26, .06), M['gold'])
    if balls:
        for sx in (-1, 1):
            for sy in (-1, 1): ball((sx * (w / 2 - .1), cy + sy * (d / 2 - .1), z + h + .25), .18, M['gold'], seg=(6, 3))


def verriere(x0, x1, y0, y1, z0, z1, M, n=4):
    """marquise vitrée inclinée (de y0, contre le mur, à z0 jusqu'à y1 à z1), ossature dorée, consoles."""
    a = math.atan2(z0 - z1, y0 - y1); Ls = math.hypot(y0 - y1, z0 - z1)
    box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, Ls, .05), M['glass'], rx=-a)
    rod((x0, y1, z1), (x1, y1, z1), .05, M['gold'])
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        rod((x, y0, z0), (x, y1, z1), .035, M['gold'])
    for x in (x0 + .25, x1 - .25):
        rod((x, y0, z0 - 1.0), (x, y1 + .1, z1 - .02), .03, M['gold'])                 # console en écharpe


def palm_pot(x, y, M, s=1.0):
    lathe((x, y, 0), [(.3 * s, 0), (.38 * s, .55 * s), (.42 * s, .6 * s)], M['marble'], seg=8, smooth=False)
    box((x, y, .6 * s), (.74 * s, .74 * s, .04), M['gold'])
    cyl((x, y, .6 * s), .06, 1.2 * s, M['wood'], seg=5)
    ball((x, y, 1.95 * s), .55 * s, M['palm'], seg=(6, 3), sc=(1, 1, .6))


def railing(x0, x1, y, z, M, h=.9, n=0, m='fonte', axis='X'):
    """garde-corps : main courante, lisse basse, panneau ajouré figuré par un voile fin, poteaux."""
    Lg = x1 - x0; cx = (x0 + x1) / 2
    if axis == 'X':
        box((cx, y, z + h), (Lg, .08, .07), M[m]); box((cx, y, z + .12), (Lg, .06, .05), M[m])
        box((cx, y, z + h / 2 + .06), (Lg, .015, h - .2), M['fonte' if m == 'gold' else m])
        for k in range(n + 1): box((x0 + Lg * k / max(n, 1), y, z + h / 2), (.07, .07, h), M[m])
    else:
        box((y, cx, z + h), (.08, Lg, .07), M[m]); box((y, cx, z + .12), (.06, Lg, .05), M[m])
        box((y, cx, z + h / 2 + .06), (.015, Lg, h - .2), M['fonte' if m == 'gold' else m])
        for k in range(n + 1): box((y, x0 + Lg * k / max(n, 1), z + h / 2), (.07, .07, h), M[m])


def planks(x0, x1, y, z0, z1, M, step=.9, m='wood_dark'):
    """couvre-joints verticaux d'une façade en planches (face -Y si y < 0)."""
    n = max(1, int((x1 - x0) / step))
    for k in range(n + 1): box((x0 + (x1 - x0) * k / n, y, (z0 + z1) / 2), (.07, .04, z1 - z0), M[m])


# =====================================================================================
# Âge des cases
# =====================================================================================
def epicerie_cases(M):
    """boutique créole en planches : grand volet relevé sur le comptoir, auvent de palmes, étals, sacs, tonneau, enseigne."""
    w, d, yc, ze = 8.6, 5.6, .9, 2.9                                              # corps y[-1.9, 3.7]
    yf = yc - d / 2
    box((0, yc, .18), (w + .4, d + .4, .36), M['stone2'])                        # solage de pierres
    box((0, yc, .36 + (ze - .36) / 2), (w, d, ze - .36), M['wood_light'])
    planks(-w / 2, w / 2, yf - .02, .36, ze, M)
    for sx in (-1, 1): box((sx * w / 2, yf, (ze + .36) / 2), (.18, .18, ze - .36), M['wood_dark'])
    gable_x(w, d, ze, 2.0, .55, M['thatch'], cy=yc, gab=M['wood'])
    rod((-w / 2 - .6, yc, ze + 2.02), (w / 2 + .6, yc, ze + 2.02), .1, M['wood_dark'])
    # baie de vente : ouverture sombre, volet relevé sur béquilles, comptoir de planches
    box((-1.2, yf - .02, 1.75), (3.6, .05, 1.25), M['dark'])
    box((-1.2, yf - .45, 2.62), (3.7, .07, .95), M['wood'], rx=-1.1)
    for x in (-2.9, .5): rod((x, yf - .02, 1.15), (x, yf - .82, 2.48), .03, M['wood_dark'])
    box((-1.2, yf - .38, .55), (3.8, .7, 1.1), M['wood'])
    box((-1.2, yf - .4, 1.13), (4.0, .82, .06), M['wood_light'])
    for k in range(4): lathe((-2.6 + k * .9, yf - .4, 1.16), [(.1, 0), (.17, .16), (.14, .3), (.07, .36), (.08, .42)], M['drum'], seg=6)   # canaris
    for k in range(3): cyl((-.4 + k * .3, yf - .25, 1.16), .05, .3, M['glass'], seg=6)   # bouteilles
    box((2.7, yf - .03, 1.25), (1.0, .06, 2.0), M['wood_dark'])                  # porte
    box((3.6, yf - .03, 1.75), (.6, .05, .6), M['dark'])
    # auvent de palmes sur deux poteaux, enseigne posée sur la poutre de rive
    yb = -4.55
    for x in (-4.0, 4.0): cyl((x, yb, 0), .09, 2.15, M['wood_dark'], seg=6)
    rod((-4.3, yb, 2.1), (4.3, yb, 2.1), .08, M['wood'])
    a = math.atan2(2.75 - 2.1, yf - yb); Ls = math.hypot(yf - yb, .65)
    box((0, (yf + yb) / 2 - .1, (2.75 + 2.1) / 2 + .1), (w + .4, Ls + .3, .1), M['palm'], rx=-a)
    for i in range(9): box((-4.2 + i * 1.05, yb - .12, 1.98), (1.0, .04, .3), M['thatch'], rx=.25, rz=.08 * (1 if i % 2 else -1))
    box((0, yb - .02, 2.45), (3.5, .1, .82), M['wood_dark'])
    signp('epicerie_cases', 0, yb - .06, 2.45, 3.3, .66, M, frame=None)
    # étal de paniers à gauche, régime de bananes, sacs et tonneau à droite
    for sx in (-1, 1): box((-3.2 + sx * .8, -3.35, .3), (.12, .6, .6), M['wood_dark'])
    box((-3.2, -3.35, .64), (2.2, .8, .07), M['wood_light'])
    for k, f in enumerate(('fruitR', 'fruitY', 'orange')):
        x = -3.9 + k * .7
        lathe((x, -3.35, .68), [(.14, 0), (.25, .15), (.28, .19)], M['basket'], seg=6, smooth=False)
        ball((x, -3.35, .82), .22, M[f], seg=(6, 3), sc=(1, 1, .5))
    rod((-3.0, yb, 2.08), (-3.0, yb, 1.75), .015, M['rope'])
    lathe((-3.0, yb, .95), [(.03, 0), (.14, .2), (.22, .45), (.17, .7), (.03, .82)], M['fruitG'], seg=6)
    for k, (x, y, z) in enumerate(((2.4, -3.2, .2), (3.05, -3.25, .2), (2.7, -3.75, .2), (2.72, -3.3, .52), (3.6, -3.7, .2))):
        sack((x, y, z), M['jute'], r=.33)
    barrel((4.0, -2.75, 0), M, .3, .85)
    lathe((1.9, yf - .15, 1.95), [(.03, 0), (.08, .1), (1e-7, .2)], M['flame'], seg=5)   # calebasse à huile près de la porte
    rod((1.9, yf - .02, 1.95), (1.9, yf - .15, 1.95), .02, M['wood_dark'])
    # côtés et arrière : petites fenêtres à volets de bois
    for sx in (-1, 1): box((sx * (w / 2 + .03), yc, 1.7), (.05, .8, .7), M['dark'])
    box((-2, yc + d / 2 + .03, 1.7), (.8, .05, .7), M['dark']); box((2, yc + d / 2 + .03, 1.7), (.8, .05, .7), M['dark'])


def kafe_cases(M):
    """case-buvette : guichet-comptoir, tabourets, auvent de palmes sur bambous, tables à bancs, tonneaux de rhum, calebasses."""
    w, d, yc, ze = 8.0, 3.6, 2.2, 2.7                                             # case y[0.4, 4.0]
    yf = yc - d / 2
    box((0, yc, .15), (w + .3, d + .3, .3), M['stone2'])
    box((0, yc, .3 + (ze - .3) / 2), (w, d, ze - .3), M['wood_light'])
    planks(-w / 2, w / 2, yf - .02, .3, ze, M)
    gable_x(w, d, ze, 1.7, .5, M['thatch'], cy=yc, gab=M['wood'])
    # guichet du comptoir, volet relevé, comptoir, bouteilles, tabourets ; porte
    box((-1.4, yf - .02, 1.65), (3.6, .05, 1.1), M['dark'])
    box((-1.4, yf - .3, .55), (3.9, .55, 1.1), M['wood_dark'])
    box((-1.4, yf - .32, 1.13), (4.1, .7, .06), M['wood'])
    for k in range(5): cyl((-2.8 + k * .5, yf - .35, 1.16), .05, .3, M['glass'] if k % 2 else M['drum'], seg=6)
    lathe((.2, yf - .35, 1.16), [(.15, 0), (.2, .15), (.1, .3)], M['calebasse'], seg=6)
    for x in (-2.8, -1.4, 0):
        cyl((x, yf - 1.05, 0), .2, .7, M['bamboo'], seg=6); cyl((x, yf - 1.05, .7), .24, .06, M['wood'], seg=6)
    box((2.6, yf - .03, 1.2), (1.0, .06, 1.9), M['wood_dark'])
    # auvent de palmes sur bambous : de la case (z 2.6) au-devant (z 2.15, y -4.1)
    yb = -4.1
    for x in (-4.2, 0, 4.2): cyl((x, yb, 0), .08, 2.2, M['bamboo'], seg=6)
    for x in (-4.2, 4.2): cyl((x, -1.6, 0), .08, 2.4, M['bamboo'], seg=6)
    rod((-4.5, yb, 2.15), (4.5, yb, 2.15), .07, M['bamboo'], seg=5)
    a = math.atan2(2.62 - 2.15, yf - yb); Ls = math.hypot(yf - yb, .47)
    box((0, (yf + yb) / 2 - .12, (2.62 + 2.15) / 2 + .1), (w + .6, Ls + .3, .1), M['palm'], rx=-a)
    for i in range(10): box((-4.3 + i * .95, yb - .14, 2.04), (.95, .04, .3), M['thatch'], rx=.25, rz=.08 * (1 if i % 2 else -1))
    box((0, yb - .02, 2.5), (3.5, .1, .8), M['wood_dark'])
    signp('kafe_cases', 0, yb - .06, 2.5, 3.3, .64, M, frame=None)
    # deux tables à bancs (planches sur piquets)
    for tx in (-2.3, 2.3):
        for sx in (-1, 1):
            for sy in (-1, 1): box((tx + sx * .9, -2.6 + sy * .25, .36), (.08, .08, .72), M['wood_dark'])
        box((tx, -2.6, .75), (2.2, .8, .06), M['wood'])
        for sy in (-1, 1):
            for sx in (-1, 1): box((tx + sx * .9, -2.6 + sy * .85, .2), (.12, .3, .4), M['wood_dark'])
            box((tx, -2.6 + sy * .85, .43), (2.3, .32, .06), M['wood_light'])
        lathe((tx - .4, -2.6, .78), [(.1, 0), (.14, .12), (.07, .22)], M['calebasse'], seg=6)
        cyl((tx + .4, -2.6, .78), .05, .26, M['glass'], seg=6)
    # tonneaux de rhum, calebasses à huile pendues à l'auvent
    barrel((3.6, -.3, 0), M, .32, .9); barrel((3.6, .4, .3), M, .3, .8, axis='Y')
    for x in (-3.1, 0, 3.1):
        rod((x, yb + .35, 2.18), (x, yb + .35, 1.85), .012, M['rope'])
        ball((x, yb + .35, 1.75), .13, M['calebasse'], seg=(6, 3))
        lathe((x, yb + .35, 1.85), [(.04, 0), (.06, .08), (1e-7, .2)], M['flame'], seg=5)
    for sx in (-1, 1): box((sx * (w / 2 + .03), yc, 1.6), (.05, .8, .7), M['dark'])
    box((0, yc + d / 2 + .03, 1.6), (.8, .05, .7), M['dark'])


# =====================================================================================
# Âge d'or (façades blanc et or)
# =====================================================================================
def shopfront(w, d, h, M, cy=0.0, plinth=.4):
    """corps commun : soubassement de marbre, murs, pilastres d'angle dorés, corniche."""
    box((0, cy, plinth / 2), (w + .2, d + .2, plinth), M['marble'])
    box((0, cy, plinth + (h - plinth) / 2), (w, d, h - plinth), M['wall'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((sx * (w / 2 - .18), cy + sy * (d / 2 - .18), h / 2), (.46, .46, h), M['white'])
            box((sx * (w / 2 - .18), cy + sy * (d / 2 - .18), h - .45), (.56, .56, .14), M['gold'])
    cornice(w, d, h, M, cy)


def epicerie_or(M):
    """épicerie fine : trois arcades (2 vitrines, porte), marquise vitrée, étals à plateaux de marbre, lanternes, balustrade."""
    w, d, h = 10.0, 8.0, 5.2; yf = -d / 2
    shopfront(w, d, h, M)
    balustrade(w, d, h + .15, M)
    box((0, yf - .05, 3.0), (w, .1, .14), M['gold'])                             # bandeau doré
    for x in (-1.55, 1.55): box((x, yf - .08, 2.6), (.4, .16, 5.0), M['white'])
    arched(0, yf, .4, 1.8, 2.3, M)                                                # porte vitrée
    box((0, yf - .06, 1.55), (.04, .04, 2.3), M['gold'])
    for x in (-3.2, 3.2): arched(x, yf, .9, 2.4, 1.6, M)                         # vitrines
    signp('epicerie_or', 0, yf - .05, 4.3, 3.3, .7, M)
    verriere(-4.8, 4.8, yf - .1, yf - 1.75, 3.45, 3.15, M, n=6)
    for x in (-1.1, 1.1): lantern(x, yf - .05, 2.75, M, out=.3)
    for x in (-3.2, 3.2):                                                         # étals à plateau de marbre
        box((x, yf - 1.05, .4), (2.0, .7, .8), M['wood_dark'])
        box((x, yf - 1.05, .82), (2.1, .78, .05), M['marble'])
        box((x, yf - 1.41, .45), (1.9, .02, .06), M['gold'])
        for k, f in enumerate(('fruitR', 'fruitY', 'orange', 'fruitG')):
            lathe((x - .75 + k * .5, yf - 1.05, .85), [(.12, 0), (.2, .12), (.22, .15)], M['basket'], seg=6, smooth=False)
            ball((x - .75 + k * .5, yf - 1.05, .96), .18, M[f], seg=(6, 3), sc=(1, 1, .5))
    for x in (-4.8, 4.8): palm_pot(x, yf - .6, M, .8)
    for sx in (-1, 1):
        for y in (-1.8, 1.8): sidewin(sx * w / 2, y, 1.2, 1.0, 2.0, M, side=sx)
    box((2, d / 2 + .03, 1.2), (1.2, .05, 2.2), M['dark'])
    box((-2.5, d / 2 + .03, 2.2), (1.4, .05, 1.2), M['glass'])


def tikafe_or(M):
    """café-terrasse Belle Époque : salon à baies cintrées, terrasse de marbre sous verrière à colonnes dorées, guéridons."""
    w = 10.0; ys, ye, h = -.6, 4.0, 4.6                                           # salon y[-0.6, 4]
    dd = ye - ys; cy = (ys + ye) / 2
    shopfront(w, dd, h, M, cy=cy)
    balustrade(w, dd, h + .15, M, cy=cy)
    for x in (-3.0, 0, 3.0): arched(x, ys, .4, 1.8, 2.3, M)
    for x in (-1.5, 1.5): lantern(x, ys - .05, 2.9, M, out=.25)
    box((0, -2.6, .08), (w, 4.0, .16), M['marble'])                              # terrasse y[-4.6, -0.6]
    yb = -4.5
    for x in (-4.7, -1.6, 1.6, 4.7): column(x, yb, .16, 3.25, M, r=.14)
    box((0, yb, 3.38), (w + .2, .3, .3), M['white'])
    box((0, yb - .16, 3.38), (w + .2, .03, .12), M['gold'])
    verriere(-5.0, 5.0, ys - .05, yb + .05, 4.15, 3.55, M, n=5)
    box((0, yb - .02, 3.95), (3.9, .22, .95), M['white'])                        # fronton de l'enseigne sur la poutre de rive
    lathe((0, yb, 4.42), [(.5, 0), (1e-7, .35)], M['gold'], seg=4, smooth=False, rot=math.pi / 4)
    signp('tikafe_or', 0, yb - .13, 3.95, 3.3, .68, M)
    # comptoir de marbre, guéridons, chaises
    box((3.0, -1.2, .16 + .5), (2.6, .6, 1.0), M['wood_dark'])
    box((3.0, -1.2, 1.18), (2.8, .72, .06), M['marble']); box((3.0, -1.51, .75), (2.5, .02, .08), M['gold'])
    for tx, ty in ((-3.2, -2.3), (-.8, -3.4), (-3.0, -3.7), (1.2, -2.2)):
        cyl((tx, ty, .16), .22, .04, M['gold'], seg=6); cyl((tx, ty, .2), .04, .55, M['gold'], seg=6)
        cyl((tx, ty, .75), .42, .05, M['marble'], seg=10)
        for s in (-1, 1):
            box((tx + s * .7, ty, .6), (.42, .42, .06), M['fonte'])
            box((tx + s * .9, ty, .9), (.05, .4, .55), M['fonte'])
    for x in (-3.0, 0, 3.0):                                                      # lanternes suspendues sous la verrière
        rod((x, -2.6, 3.85), (x, -2.6, 3.35), .012, M['gold'])
        cyl((x, -2.6, 2.95), .13, .4, M['lamp'], seg=6)
        lathe((x, -2.6, 3.33), [(.18, 0), (1e-7, .18)], M['gold'], seg=6, smooth=False)
    for x in (-5.0, 5.0): palm_pot(x, -5.1, M, .75)
    for sx in (-1, 1): sidewin(sx * w / 2, 1.8, 1.2, 1.2, 2.0, M, side=sx)
    box((-2, ye + .03, 1.2), (1.2, .05, 2.2), M['dark'])


def banque_or(M):
    """banque à portique : perron de marbre, 4 colonnes à chapiteaux dorés, fronton, porte de bronze, dôme doré, lanternes."""
    w, d, h = 12.0, 10.0, 7.8; yf = -d / 2
    shopfront(w, d, h, M, plinth=.6)
    balustrade(w, d, h + .15, M)
    box((0, -5.6, .3), (8.8, 1.2, .6), M['marble'])                              # stylobate
    for k in range(2): box((0, -6.35 - k * .3, (.4 - .2 * k) / 2), (7.6, .32, .4 - .2 * k), M['marble'])            # marches
    for x in (-3.3, -1.1, 1.1, 3.3): column(x, -5.7, .6, 7.0, M, r=.3)
    box((0, -5.4, 7.35), (8.6, 1.5, .7), M['marble'])                            # entablement
    box((0, -6.16, 7.08), (8.4, .02, .1), M['gold'])
    signp('banque_or', 0, -6.12, 7.42, 3.4, .5, M)
    prism_xz([(-4.4, 7.7), (4.4, 7.7), (0, 9.1)], -6.05, -4.7, M['white'])        # fronton
    rod((-4.55, -6.08, 7.68), (0, -6.08, 9.2), .08, M['gold']); rod((4.55, -6.08, 7.68), (0, -6.08, 9.2), .08, M['gold'])
    ball((0, -6.07, 8.25), .35, M['gold'], seg=(8, 4), sc=(1, .2, 1))
    box((0, yf - .04, 2.1), (2.0, .06, 3.0), M['gold'])                          # porte de bronze doré
    box((0, yf - .07, 2.1), (1.7, .04, 2.8), M['drum'])
    box((0, yf - .09, 2.1), (.04, .03, 2.8), M['gold'])
    cyl((0, yf - .04, 4.1), .95, .05, M['glass'], seg=10, axis='Y'); cyl((0, yf - .03, 4.1), 1.05, .03, M['gold'], seg=10, axis='Y')
    for x in (-4.9, 4.9):
        arched(x, yf, 1.2, 1.1, 1.8, M)
        arched(x, yf, 4.5, 1.1, 1.6, M)
    for sx in (-1, 1):
        for y in (-2.5, 0, 2.5):
            sidewin(sx * w / 2, y, 1.2, 1.0, 1.9, M, side=sx); sidewin(sx * w / 2, y, 4.5, 1.0, 1.7, M, side=sx)
    for x in (-3.5, 0, 3.5): box((x, d / 2 + .03, 3.3), (1.0, .05, 4.0), M['glass'])
    # dôme doré sur tambour
    cyl((0, 1.0, h), 2.2, 1.2, M['white'], seg=12)
    cyl((0, 1.0, h + 1.2), 2.35, .16, M['gold'], seg=12)
    lathe((0, 1.0, h + 1.36), [(2.2, 0), (1.9, .9), (1.2, 1.7), (1e-7, 2.0)], M['gold'], seg=12)
    cyl((0, 1.0, h + 3.3), .3, .5, M['lamp'], seg=6); lathe((0, 1.0, h + 3.8), [(.4, 0), (1e-7, .5)], M['gold'], seg=6)
    for x in (-4.4, 4.4): post_lamp(x, -6.3, M, 2.6)


def commissariat_or(M):
    """hôtel de police restauré : bandeau bleu et or, marquise vitrée sur colonnes dorées, tour d'horloge, drapeau, feux bleus."""
    w, d, h = 10.0, 10.0, 7.2; yf = -d / 2
    shopfront(w, d, h, M)
    balustrade(w, d, h + .15, M)
    box((0, yf - .06, 4.35), (w, .12, 1.0), M['blue'])                            # bandeau bleu de l'enseigne
    for z in (3.82, 4.88): box((0, yf - .12, z), (w, .04, .07), M['gold'])
    signp('commissariat_or', 0, yf - .12, 4.35, 3.3, .66, M)
    arched(0, yf, .4, 2.0, 2.2, M)
    for x in (-3.3, 3.3):
        arched(x, yf, 1.0, 1.2, 1.7, M)
        shutters(x, yf, 6.0, 1.1, 1.6, M)
    for x in (-1.2, 1.2): shutters(x, yf, 6.0, 1.0, 1.6, M)
    verriere(-2.6, 2.6, yf - .1, -6.9, 3.6, 3.3, M, n=4)
    for x in (-2.4, 2.4): column(x, -6.8, 0, 3.3, M, r=.14)
    for x in (-1.6, 1.6):                                                         # feux bleus de part et d'autre de la porte
        rod((x, yf, 3.0), (x, yf - .35, 3.0), .025, M['gold']); cyl((x, yf - .35, 2.6), .12, .38, M['light'], seg=6)
        lathe((x, yf - .35, 2.98), [(.16, 0), (1e-7, .18)], M['gold'], seg=6, smooth=False)
    for sx in (-1, 1):
        for y in (-2.5, 2.5):
            sidewin(sx * w / 2, y, 1.2, 1.0, 1.9, M, side=sx); sidewin(sx * w / 2, y, 5.2, 1.0, 1.7, M, side=sx)
    for x in (-3, 0, 3): box((x, d / 2 + .03, 2.2), (1.0, .05, 1.6), M['glass']); box((x, d / 2 + .03, 5.9), (1.0, .05, 1.5), M['glass'])
    # tour d'horloge en façade, campanile doré, drapeau
    ty = -3.2
    box((0, ty, h + 1.4), (2.6, 2.6, 2.8), M['white'])
    box((0, ty, h + 2.85), (2.9, 2.9, .16), M['gold'])
    cyl((0, ty - 1.32, h + 1.6), .8, .05, M['gold'], seg=12, axis='Y'); cyl((0, ty - 1.35, h + 1.6), .7, .04, M['sign'], seg=12, axis='Y')
    rod((0, ty - 1.39, h + 1.6), (0, ty - 1.39, h + 2.1), .03, M['dark']); rod((0, ty - 1.39, h + 1.6), (.35, ty - 1.39, h + 1.5), .03, M['dark'])
    lathe((0, ty, h + 2.93), [(1.3, 0), (1.1, .5), (.5, 1.1), (1e-7, 1.35)], M['gold'], seg=8)
    rod((0, ty, h + 4.25), (0, ty, h + 6.4), .04, M['gold'], seg=6)
    for i, m in enumerate(('blue', 'white', 'red')): box((.05 + .27 * i + .135, ty, h + 6.0), (.27, .02, .6), M[m])
    for x in (-4.6, 4.6): palm_pot(x, yf - .6, M, .8)


def mode_or(M):
    """boutique de luxe : trois hautes arcades vitrées à stores verts et dorés, balcon doré, attique de l'enseigne, lanternes."""
    w, d, h = 10.0, 8.0, 7.0; yf = -d / 2
    shopfront(w, d, h, M)
    balustrade(w, d, h + .15, M, balls=False)
    box((0, yf - .02, h + .7), (4.4, .3, 1.1), M['white'])                       # attique de l'enseigne
    box((0, yf - .05, h + 1.28), (4.6, .36, .1), M['gold'])
    for sx in (-1, 1): ball((sx * 2.3, yf - .02, h + 1.45), .2, M['gold'], seg=(6, 3))
    signp('mode_or', 0, yf - .17, h + .7, 3.6, .72, M)
    for x in (-3.2, 0, 3.2):
        arched(x, yf, .4, 2.2, 2.0, M)
        box((x, yf - .45, 2.65), (2.5, .9, .05), M['roofg'], rx=.45)              # store
        box((x, yf - .86, 2.42), (2.5, .03, .2), M['gold'])
    for x in (-3.2, 3.2):                                                         # mannequins en vitrine
        cyl((x, yf + .35, .4), .18, 1.2, M['white'], seg=6, r2=.12); ball((x, yf + .35, 1.75), .13, M['white'], seg=(6, 3))
    box((0, -4.65, 3.65), (w, 1.3, .14), M['marble'])                            # balcon d'étage
    box((0, -5.3, 3.56), (w, .04, .1), M['gold'])
    railing(-5.0, 5.0, -5.28, 3.72, M, h=.85, n=5, m='gold')
    for sx in (-1, 1): railing(-5.25, -4.0, sx * 4.98, 3.72, M, h=.85, m='gold', axis='Y')
    for x in (-3.2, 0, 3.2): shutters(x, yf, 5.2, 1.2, 2.0, M)
    for x in (-1.6, 1.6): lantern(x, yf - .05, 3.0, M, out=.3)
    for sx in (-1, 1):
        for y in (-1.8, 1.8):
            sidewin(sx * w / 2, y, 1.2, 1.0, 2.0, M, side=sx); sidewin(sx * w / 2, y, 4.6, 1.0, 1.8, M, side=sx)
    box((2.5, d / 2 + .03, 1.2), (1.2, .05, 2.2), M['dark'])


def agence_or(M):
    """agence immobilière de prestige : vitrines d'annonces à cadres dorés, marquise vitrée, balcon doré, toit vert d'eau."""
    w, d, h = 8.0, 8.0, 6.4; yf = -d / 2
    shopfront(w, d, h, M)
    hip(0, 0, h + .15, w, d, 1.9, .35, M['roofg'], M['marble'])
    lathe((0, 0, h + 2.05), [(.12, 0), (1e-7, .6)], M['gold'], seg=6)
    box((0, yf - .05, 3.55), (w, .1, .9), M['white'])
    signp('agence_or', 0, yf - .1, 3.6, 3.4, .66, M)
    arched(0, yf, .4, 1.6, 2.2, M)
    for x in (-2.6, 2.6):
        box((x, yf - .03, 1.65), (2.0, .05, 1.9), M['glass'])
        box((x, yf - .015, 1.65), (2.2, .03, 2.1), M['gold'])
        for k in range(3): box((x - .6 + k * .6, yf - .07, 1.75), (.45, .02, .6), M['paper'])   # annonces
    verriere(-3.9, 3.9, yf - .1, yf - 1.5, 3.05, 2.8, M, n=4)
    box((0, -4.55, 4.0), (5.2, 1.0, .12), M['marble'])
    railing(-2.6, 2.6, -5.02, 4.06, M, h=.8, n=4, m='gold')
    for x in (-1.6, 1.6): shutters(x, yf, 5.1, 1.0, 1.7, M)
    for x in (-3.3, 3.3): shutters(x, yf, 5.1, .7, 1.4, M)
    for x in (-1.15, 1.15): lantern(x, yf - .05, 2.55, M, out=.25)
    for x in (-3.9, 3.9): palm_pot(x, yf - 1.1, M, .75)
    for sx in (-1, 1):
        for y in (-1.6, 1.6):
            sidewin(sx * w / 2, y, 1.2, .9, 1.8, M, side=sx); sidewin(sx * w / 2, y, 4.4, .9, 1.5, M, side=sx)
    box((0, d / 2 + .03, 1.2), (1.2, .05, 2.2), M['dark'])


def garage_or(M):
    """atelier de carrosserie de prestige : deux grandes portes cintrées vitrées, toit en sheds vitrés, lampadaires dorés."""
    w, d, h = 12.0, 10.0, 6.0; yf = -d / 2
    shopfront(w, d, h, M)
    for x in (-3.0, 1.8):
        box((x, yf - .03, 2.0), (3.4, .06, 3.2), M['glass'])
        cyl((x, yf - .03, 3.6), 1.7, .06, M['glass'], seg=12, axis='Y')
        box((x, yf - .015, 2.0), (3.65, .04, 3.2), M['gold']); cyl((x, yf - .015, 3.6), 1.82, .04, M['gold'], seg=12, axis='Y')
        for k in (-1, 0, 1): box((x + k * 1.13, yf - .07, 1.95), (.05, .04, 3.1), M['gold'])
        box((x, yf - .07, 2.3), (3.4, .04, .05), M['gold'])
    box((0, yf - .05, .04), (12.0, 2.2, .08), M['marble'])                       # aire de réception de marbre
    for x in (-5.2, 5.2): box((x, -6.4, .5), (.35, .35, 1.0), M['white']); ball((x, -6.4, 1.15), .2, M['gold'], seg=(6, 3))
    box((4.6, yf - .03, 1.2), (1.2, .05, 2.3), M['glass']); box((4.6, yf - .015, 1.2), (1.36, .03, 2.45), M['gold'])
    lantern(4.6, yf - .05, 2.85, M, out=.3)
    box((0, yf - .08, 5.25), (w, .16, .9), M['white'])
    signp('garage_or', 0, yf - .16, 5.25, 3.4, .66, M)
    for x in (-5.6, 5.6): post_lamp(x, -6.9, M, 3.0)
    # toit en sheds vitrés (3 dents de scie, vitrage vers +Y)
    for k in range(3):
        y0 = -d / 2 + .4 + k * 3.1; y1 = y0 + 3.0
        prism_yz([(y0, h), (y1, h), (y1, h + 1.4)], -w / 2 + .4, w / 2 - .4, M['white'])
        box((0, y1 + .03, h + .7), (w - .8, .05, 1.3), M['glass'])
        box((0, y1 + .05, h + 1.4), (w - .7, .1, .08), M['gold'])
    for sx in (-1, 1):
        for y in (-2.5, 0, 2.5): sidewin(sx * w / 2, y, 1.4, 1.2, 1.8, M, side=sx)
    box((0, d / 2 + .03, 1.6), (3.0, .08, 3.0), M['metal'])


def concession_or(M):
    """showroom de l'âge d'or : pavillon de verre à ossature dorée, auvent porté, plateau tournant, totem doré, bandeaux lumineux."""
    w, d, h = 10.0, 10.0, 5.6; yf = -d / 2
    box((0, 0, .15), (w + .2, d + .2, .3), M['marble'])
    box((0, 2.75, .3 + (h - .3) / 2), (w, 4.5, h - .3), M['wall'])               # atelier et bureaux à l'arrière y[0.5, 5]
    box((0, -2.25, .3 + (h - .3) / 2), (w - .1, 5.5, h - .3), M['glass'])        # salle d'exposition vitrée y[-5, 0.5]
    for x in (-4.95, -2.5, 0, 2.5, 4.95): box((x, yf, h / 2), (.16, .16, h), M['gold'])
    for y in (-2.5, .5):
        for sx in (-1, 1): box((sx * 4.95, y, h / 2), (.16, .16, h), M['gold'])
    box((0, yf, 2.9), (w, .1, .1), M['gold'])
    box((0, 0, h + .2), (w + .3, d + .3, .4), M['white'])                         # toiture-terrasse
    box((0, -.2, h + .45), (w + .1, d - .2, .1), M['marble'])
    box((0, -6.1, h - .1), (w + .4, 2.5, .3), M['white'])                        # auvent en porte-à-faux y[-7.35, -4.85]
    box((0, -7.36, h - .1), (w + .4, .05, .34), M['gold'])
    box((0, -7.0, h - .27), (w - .2, .08, .04), M['lamp'])                       # bandeau lumineux sous l'auvent
    for x in (-4.8, 4.8): column(x, -7.0, 0, h - .25, M, r=.13, m='white')
    box((0, yf - .1, 4.95), (5.0, .2, .9), M['white'])
    signp('concession_or', 0, yf - .2, 4.95, 3.4, .66, M)
    cyl((0, -2.4, .3), 2.4, .12, M['marble'], seg=16)                             # plateau tournant
    cyl((0, -2.4, .3), 2.5, .06, M['gold'], seg=16)
    for k in range(4): cyl((-1.8 + k * 1.2, -2.4, .42), .05, .02, M['lamp'], seg=6)
    box((4.2, -6.9, 3.0), (.7, .35, 6.0), M['gold'])                             # totem doré
    box((4.2, -7.08, 4.9), (.5, .02, .7), M['sign'])
    box((-2.6, d / 2 + .03, 1.6), (3.0, .08, 3.0), M['metal'])
    for sx in (-1, 1):
        for y in (2.0, 3.8): sidewin(sx * w / 2, y, 1.4, 1.0, 1.6, M, side=sx)


def hopital_or(M):
    """hôpital de l'âge d'or : ailes blanches à bandeaux vitrés dorés, pavillon central à atrium de verre et pyramide vitrée,
    croix rouge à cadre doré, marquise des urgences, lanternes."""
    w, d, h = 22.0, 12.0, 10.4; yf = -d / 2
    shopfront(w, d, h, M)
    balustrade(w, d, h + .15, M, balls=False)
    for z0 in (1.0, 4.4, 7.7):                                                   # bandeaux vitrés des ailes
        for sx in (-1, 1):
            box((sx * 7.6, yf - .03, z0 + .8), (6.0, .05, 1.6), M['glass'])
            box((sx * 7.6, yf - .05, z0 - .05), (6.3, .08, .1), M['gold'])
            for k in range(5): box((sx * 7.6 - 2.4 + k * 1.2, yf - .06, z0 + .8), (.06, .03, 1.6), M['gold'])
            box((sx * w / 2 + sx * .03, 0, z0 + .8), (.05, 9.0, 1.6), M['glass'])
            box((sx * 7.6, d / 2 + .03, z0 + .8), (6.0, .05, 1.6), M['glass'])
    # pavillon central en avant-corps y[-7, -6], atrium de verre, pyramide vitrée
    box((0, -6.5, .25), (7.2, 1.0, .5), M['marble'])
    for sx in (-1, 1): box((sx * 3.4, -6.5, 6.0), (.5, 1.0, 12.0), M['white'])
    box((0, -6.6, 6.4), (6.3, .08, 11.0), M['glass'])
    for k in range(1, 5): box((-3.15 + k * 1.26, -6.68, 6.4), (.07, .04, 11.0), M['gold'])
    for z in (4.4, 7.8): box((0, -6.68, z), (6.3, .04, .08), M['gold'])
    box((0, -6.5, 12.1), (7.4, 1.4, .3), M['marble'])
    box((0, -7.2, 11.4), (6.4, .12, 1.05), M['white'])
    signp('hopital_or', 0, -7.26, 11.4, 3.6, .7, M)
    lathe((0, 0, h + .2), [(2.8, 0), (1e-7, 2.2)], M['glass'], seg=4, smooth=False, rot=math.pi / 4)   # pyramide vitrée
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        rod((2.8 * math.cos(a), 2.8 * math.sin(a), h + .2), (0, 0, h + 2.4), .05, M['gold'])
    ball((0, 0, h + 2.5), .2, M['gold'], seg=(6, 3))
    # croix rouge à cadre doré sur l'aile gauche
    box((-7.6, yf - .1, h - .9), (1.9, .1, 1.9), M['gold'])
    box((-7.6, yf - .17, h - .9), (1.6, .06, .5), M['red']); box((-7.6, yf - .17, h - .9), (.5, .06, 1.6), M['red'])
    # marquise des urgences (verrière sur colonnes dorées), lanternes
    verriere(-4.6, 4.6, -7.0, -8.25, 3.7, 3.45, M, n=5)
    for x in (-4.4, 4.4): column(x, -8.1, 0, 3.45, M, r=.15)
    for x in (-2.0, 2.0): cyl((x, -7.05, 2.6), .12, .4, M['lamp'], seg=6)
    for x in (-10.4, 10.4): palm_pot(x, yf - .7, M, .9)
    for x in (-6, 6): post_lamp(x, -8.0, M, 3.0)


# =====================================================================================
# Maisons des joueurs : habitations coloniales de prestige (étapes 6–8 avant l'âge moderne)
# =====================================================================================
def gallery_posts(xs, y, z0, z1, M, m='trim', r=.09):
    for x in xs:
        box((x, y, (z0 + z1) / 2), (r * 2, r * 2, z1 - z0), M[m])
        box((x, y, z1 - .12), (r * 3, r * 3, .1), M[m])


def lambrequin(x0, x1, y, z, M, n=10):
    """dentelle de rive (lambrequin) figurée : bandeau + pointes."""
    box(((x0 + x1) / 2, y, z), (x1 - x0, .04, .22), M['trim'])
    for k in range(n):
        x = x0 + (x1 - x0) * (k + .5) / n
        box((x, y, z - .18), (.12, .03, .16), M['trim'], ry=.785)


def bassin(cx, cy, w, d, M):
    """bassin de jardin en pierre de taille : margelle, eau, vasque de fonte au centre, quatre pots à feu de pierre."""
    t = .3
    for sx in (-1, 1): box((cx + sx * (w / 2 - t / 2), cy, .25), (t, d, .5), M['stone'])
    for sy in (-1, 1): box((cx, cy + sy * (d / 2 - t / 2), .25), (w - 2 * t, t, .5), M['stone'])
    box((cx, cy, .2), (w - 2 * t, d - 2 * t, .05), M['water'])
    box((cx, cy, .52), (w + .04, d + .04, .04), M['stone2'])
    lathe((cx, cy, .2), [(.3, 0), (.18, .2), (.12, .7), (.6, .85), (.65, .95), (.5, .95), (.08, 1.0), (.06, 1.3), (1e-7, 1.4)], M['fonte'], seg=8)
    cyl((cx, cy, .92), .55, .03, M['water'], seg=8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lathe((cx + sx * (w / 2 - .15), cy + sy * (d / 2 - .15), .54), [(.12, 0), (.2, .2), (.14, .38), (1e-7, .4)], M['stone'], seg=6)


def habitation_col_6(M):
    """maison de maître : rez et étage, galerie à poteaux et balcon à garde-corps, toit 4 pans de tôle, lucarnes, perron."""
    w, d, yc = 8.8, 5.4, .55                                                      # corps y[-2.15, 3.25]
    yf = yc - d / 2; yg = -4.0
    box((0, yc - .9, .4), (9.4, d + 1.8 + .2, .8), M['stone2'])                  # soubassement y[-3.35… ] sous corps et galerie
    box((0, yc, .8 + 2.9), (w, d, 5.8), M['wall'])
    box((0, yc, 3.8), (w + .1, d + .1, .14), M['trim'])                           # bandeau d'étage
    box((0, (yf + yg) / 2, .86), (w + .4, yf - yg, .12), M['wood_light'])         # plancher de galerie
    box((0, (yf + yg) / 2, 3.86), (w + .4, yf - yg, .14), M['wood'])              # plancher du balcon
    xs = (-4.4, -2.2, 0, 2.2, 4.4)
    gallery_posts(xs, yg + .1, .92, 3.8, M)
    gallery_posts(xs, yg + .1, 3.93, 6.55, M, r=.07)
    railing(-4.4, 4.4, yg + .1, 3.93, M, h=.85, n=0, m='trim')
    for sx in (-1, 1): railing(yg + .1, yf, sx * 4.4, 3.93, M, h=.85, m='trim', axis='Y')
    hip(0, (yg + yc + d / 2) / 2 - .1, 6.6, 9.0, yc + d / 2 - yg + .2, 2.3, .4, M['roof'], M['trim'])
    lambrequin(-4.8, 4.8, yg - .35, 6.42, M, n=12)
    for x in (-2.4, 2.4):                                                         # lucarnes
        box((x, -2.3, 7.35), (1.1, .9, 1.0), M['wall'])
        box((x, -2.77, 7.3), (.6, .04, .6), M['dark'])
        prism_xz([(x - .7, 7.85), (x + .7, 7.85), (x, 8.4)], -2.85, -1.8, M['roof'])
    box((0, yf - .03, 2.0), (1.3, .06, 2.3), M['shut'])                           # porte d'entrée et vantaux
    box((0, yf - .05, 3.3), (1.5, .04, .4), M['glass'])
    for x in (-3.0, -1.6, 1.6, 3.0): shutters(x, yf, 2.1, .9, 1.7, M)
    for x in (-3.0, -1.0, 1.0, 3.0): shutters(x, yf, 5.2, .9, 1.9, M)
    for k in range(3): box((0, yg - .2 - k * .32, .7 - k * .25), (2.2, .34, .2), M['stone'])   # perron
    for x in (-1.25, 1.25): lantern(x, yf - .02, 2.7, M, out=.25)
    for sx in (-1, 1):
        for y in (-.7, 1.8):
            shutters(sx * w / 2, y, 2.1, .9, 1.7, M, side=sx, axis='X'); shutters(sx * w / 2, y, 5.2, .9, 1.7, M, side=sx, axis='X')
    for x in (-2.5, 0, 2.5): box((x, yc + d / 2 + .03, 2.1), (.9, .05, 1.6), M['dark']); box((x, yc + d / 2 + .03, 5.2), (.9, .05, 1.6), M['dark'])


def habitation_col_7(M):
    """maison de maître avec bassin : maison haute sur soubassement, galerie sur trois côtés sous un auvent, haut toit
    à 4 pans, 3 lucarnes, perron, bassin de pierre à vasque de fonte (à la place de la piscine de l'étape 7)."""
    w, d, yc = 7.4, 5.0, 1.1                                                      # corps y[-1.4, 3.6]
    yf = yc - d / 2; yg = -3.3; xg = 4.95
    box((0, (yg + yc + d / 2) / 2, .45), (2 * xg + .2, yc + d / 2 - yg + .1, .9), M['stone2'])
    box((0, yc, .9 + 2.0), (w, d, 4.0), M['wall'])
    box((0, (yg + yc + d / 2) / 2, .95), (2 * xg, yc + d / 2 - yg, .1), M['wood_light'])
    # poteaux de galerie (avant et côtés), auvent de tôle en pente douce
    gallery_posts((-4.8, -2.4, 0, 2.4, 4.8), yg + .12, 1.0, 3.75, M)
    for sx in (-1, 1): gallery_posts((sx * 4.8,), 1.1, 1.0, 3.75, M); gallery_posts((sx * 4.8,), 3.4, 1.0, 3.75, M)
    if True:
        a = math.atan2(.6, yf - yg); Ls = math.hypot(yf - yg + .5, .6)
        box((0, (yf + yg) / 2 - .25, 3.95 + .3), (2 * xg + .5, Ls, .08), M['roof'], rx=-a)
    for sx in (-1, 1):
        a = math.atan2(.6, xg - w / 2); Ls = math.hypot(xg - w / 2 + .4, .6)
        box((sx * (w / 2 + (xg - w / 2) / 2 + .2), (yf + yc + d / 2) / 2 + .6, 4.25), (Ls, yc + d / 2 - yf - 1.2, .08), M['roof'], ry=sx * a)
    railing(-4.8, -1.2, yg + .12, 1.0, M, h=.8, m='trim'); railing(1.2, 4.8, yg + .12, 1.0, M, h=.8, m='trim')
    lambrequin(-5.2, 5.2, yg - .25, 3.85, M, n=12)
    hip(0, yc, 4.9, w, d, 3.0, .3, M['roof'], M['trim'])
    for x in (-2.2, 0, 2.2):
        box((x, yf + .2, 5.65), (.9, .8, .95), M['wall'])
        box((x, yf - .22, 5.6), (.5, .04, .55), M['dark'])
        prism_xz([(x - .6, 6.12), (x + .6, 6.12), (x, 6.6)], yf - .3, yf + .7, M['roof'])
    box((0, yf - .03, 2.15), (1.4, .06, 2.4), M['shut'])
    for x in (-2.4, 2.4): shutters(x, yf, 2.3, 1.0, 2.0, M)
    for k in range(3): box((0, yg - .15 - k * .3, .75 - k * .28), (2.4, .32, .22), M['stone'])   # perron
    for x in (-1.3, 1.3): lantern(x, yf - .02, 2.9, M, out=.22)
    for sx in (-1, 1):
        for y in (0.0, 2.4): shutters(sx * w / 2, y, 2.3, .9, 1.9, M, side=sx, axis='X')
    for x in (-2, 2): box((x, yc + d / 2 + .03, 2.3), (.9, .05, 1.7), M['dark'])
    box((-3.1, -4.7, .03), (.9, 1.6, .06), M['stone'])                           # allée vers le bassin
    bassin(-3.1, -6.7, 4.6, 2.6, M)


def habitation_col_8(M):
    """habitation créole (grande) : rez de pierre à arcades, étage de bois à galerie et garde-corps de fonte, grand toit
    à 4 pans à lanternon, lucarnes, perron, bassin de 5,2 × 2,6 (à la place de la piscine de l'étape 8)."""
    w, d, yc = 11.0, 6.0, .7                                                      # corps y[-2.3, 3.7]
    yf = yc - d / 2; yg = -4.2
    box((0, yc, .2 + 1.8), (w, d, 3.6), M['stone'])                               # rez de pierre
    box((0, yc, 3.9), (w + .15, d + .15, .2), M['stone2'])
    box((0, yc, 4.0 + 1.5), (w, d, 3.0), M['wall'])                              # étage enduit / bois
    # arcade du rez (galerie de pierre) y[-4.2, -2.3]
    box((0, (yf + yg) / 2, .1), (w + .2, yf - yg, .2), M['stone2'])
    for x in (-5.3, -3.2, -1.05, 1.05, 3.2, 5.3): box((x, yg + .2, 1.8), (.45, .4, 3.4), M['stone'])
    box((0, yg + .2, 3.65), (w + .2, .45, .5), M['stone'])
    for x0, x1 in ((-5.3, -3.2), (-3.2, -1.05), (-1.05, 1.05), (1.05, 3.2), (3.2, 5.3)):
        a0, a1 = x0 + .22, x1 - .22; sp = a1 - a0; xm = (a0 + a1) / 2                # écoinçons : arc surbaissé entre deux piles
        prism_xz([(a0, 3.42), (a0, 2.55), (a0 + .15 * sp, 2.92), (a0 + .32 * sp, 3.1), (xm, 3.17), (a1 - .32 * sp, 3.1),
                  (a1 - .15 * sp, 2.92), (a1, 2.55), (a1, 3.42)], yg + .02, yg + .38, M['stone'])
    box((0, (yf + yg) / 2, 3.95), (w + .4, yf - yg + .1, .14), M['wood'])        # plancher de la galerie d'étage
    gallery_posts((-5.3, -3.2, -1.05, 1.05, 3.2, 5.3), yg + .2, 4.05, 6.85, M, r=.08)
    railing(-5.3, 5.3, yg + .2, 4.05, M, h=.9, n=0, m='fonte')
    for sx in (-1, 1): railing(yg + .2, yf, sx * 5.3, 4.05, M, h=.9, m='fonte', axis='Y')
    hip(0, (yg + yc + d / 2) / 2 - .1, 7.0, 11.2, yc + d / 2 - yg + .1, 2.6, .4, M['roof'], M['trim'])
    lambrequin(-5.8, 5.8, yg - .2, 6.82, M, n=14)
    yl = (yg + yc + d / 2) / 2 - .1                                               # lanternon (belvédère)
    box((0, yl, 9.4), (2.2, 1.8, 1.0), M['wall'])
    for sx in (-1, 1): box((0, yl + sx * .92, 9.45), (1.6, .04, .6), M['glass'])
    hip(0, yl, 9.9, 2.2, 1.8, .7, .25, M['roof'], M['trim'])
    for x in (-3.4, 3.4):
        box((x, -2.6, 7.75), (1.1, .9, 1.0), M['wall'])
        box((x, -3.07, 7.7), (.6, .04, .6), M['dark'])
        prism_xz([(x - .7, 8.25), (x + .7, 8.25), (x, 8.8)], -3.15, -2.1, M['roof'])
    box((0, yf - .03, 1.8), (1.6, .06, 2.8), M['shut'])                           # porte cochère
    for x in (-4.2, -2.1, 2.1, 4.2): shutters(x, yf, 2.0, .9, 1.8, M)
    for x in (-4.2, -2.1, 0, 2.1, 4.2): shutters(x, yf, 5.4, .9, 1.9, M)
    for k in range(3): box((0, yg - .15 - k * .3, .48 - k * .16), (2.6, .32, .16), M['stone'])
    for x in (-1.05, 1.05): lantern(x, yg + .0, 2.7, M, out=.25)
    for sx in (-1, 1):
        for y in (-.5, 2.2): shutters(sx * w / 2, y, 2.0, .9, 1.8, M, side=sx, axis='X'); shutters(sx * w / 2, y, 5.4, .9, 1.8, M, side=sx, axis='X')
    for x in (-3.5, 0, 3.5): box((x, yc + d / 2 + .03, 2.0), (.9, .05, 1.6), M['dark']); box((x, yc + d / 2 + .03, 5.4), (.9, .05, 1.6), M['dark'])
    box((-3.1, -4.95, .03), (.9, 1.1, .06), M['stone'])
    bassin(-3.1, -6.7, 5.2, 2.6, M)


# =====================================================================================
ITEMS = [('epicerie_cases', epicerie_cases), ('kafe_cases', kafe_cases),
         ('banque_or', banque_or), ('commissariat_or', commissariat_or), ('epicerie_or', epicerie_or), ('tikafe_or', tikafe_or),
         ('mode_or', mode_or), ('agence_or', agence_or), ('garage_or', garage_or), ('concession_or', concession_or),
         ('hopital_or', hopital_or),
         ('habitation_col_6', habitation_col_6), ('habitation_col_7', habitation_col_7), ('habitation_col_8', habitation_col_8)]


def build():
    reset(); M = materials(); objs = []; total = 0
    only = [a for a in sys.argv[1:] if not a.startswith('-')]
    for i, (name, fn) in enumerate(ITEMS):
        if only and name not in only: continue
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 4) * 40.0, (i // 4) * 40.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
        print('%-18s %5d tris  dims %s  x[%.2f %.2f] y[%.2f %.2f] z[%.2f %.2f]' % (name, tris, tuple(round(v, 2) for v in o.dimensions),
              min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)))
        objs.append(o)
    print('total', total, 'tris')
    print('SIGNS', SIGNS)
    export(os.path.join(OUT, 'commerces.glb'), objs)


if __name__ == '__main__':
    build()
