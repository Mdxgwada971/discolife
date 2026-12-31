# Discolife — éclairage de la ville par âge (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/eclairage.py        → public/models/eclairage.glb
#           python3 tools/blender/lite.py eclairage   → public/models/eclairage_lite.glb (version téléphones)
# Une famille cohérente par âge, aux mêmes hauteurs que les éclairages dessinés dans public/ville3d.js (pour les substituer) :
#   âge des cases (1–2)  : torche_bambou (≈ torch(), flamme vers 1,95–2,35 m), lanterne_suspendue (calebasse à huile sur perche,
#                          ≈ 1,9 m), feu_de_camp (cercle de pierres, braises, trépied et canari ; Ø ≈ 2,6 m avec les bancs) ;
#   âge colonial (3–4)   : reverbere_fonte (≈ oldLamp(), fût 3,4 m, lanterne vitrée 3,45–3,9 m, sommet 4,4 m),
#                          applique_murale (lanterne murale, ORIGINE AU PIED DU MUR : le mur est le plan y = 0 côté +Y, la lanterne
#                          sort vers -Y = +z du jeu, centre de la vitre à ≈ 2,15 m), lanterne_double (candélabre à 2 bras de place,
#                          lanternes à ±0,8 m en X, sommet 4,5 m) ;
#   âge moderne (5–6)    : lampadaire_rue (≈ lamp(), mât 4,2 m, tête LED décalée vers +X centrée à x = +0,38 comme LAMPS : x + .35),
#                          lampadaire_double (double crosse d'avenue, têtes à x = ±0,75, 4,3 m), borne_led (borne de jardin 0,85 m) ;
#   âge d'or (7–8)       : lampadaire_or (candélabre doré, 4 bras + globe central, globes à 3,75 m et 4,25 m),
#                          guirlande_or (2 poteaux de 5,9 m à x = ±5 comme les guirlandes de rue BUNT, câble 5,75 → 5,0 m,
#                          14 ampoules), projecteur_monument (projecteur au sol, lentille tournée vers -Y = +z du jeu, levée de 50° :
#                          tourner l'objet pour viser la façade).
# Repère (identique à life.py / meteo.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF), un nœud par objet,
#   origine = centre de l'emprise au sol (z = 0), face vers -Y de Blender (= +z dans le jeu).
# Matériaux nommés (teintables par nom) : ceux de life.py (wood, wood_light, wood_dark, rope, white, iron, metal, dark, conc, stone,
#   gold, glass…) + bamboo, gourd (calebasse), fonte (fonte vert bouteille des réverbères), acier (gris anthracite des lampadaires),
#   marble (socle de l'âge d'or), ash (cendres) ;
#   lumineux (deviennent émissifs dans le jeu) : flame (torches, feu, calebasse), lamp (vitres des lanternes, globes, ampoules,
#   projecteur), light (LED froides de l'âge moderne).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
from life import box, cyl, rod, path, ball, lathe

Q = math.pi / 4  # rotation des « lathe » carrés (seg=4) pour avoir des côtés alignés sur X/Y


def materials():
    M = L.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(bamboo=c('bamboo', '#c9b36a', .7), gourd=c('gourd', '#a8742f', .75), fonte=c('fonte', '#1f3b2c', .5, .45),
             acier=c('acier', '#2b2f3a', .4, .6), marble=c('marble', '#efe9dc', .35), ash=c('ash', '#4a4640', .95))
    return M


def flame(c, h, r, M, n=3, seg=6):
    """flamme : n cônes torsadés emboîtés (matériau flame)."""
    for i in range(n):
        k = 1 - .22 * i; hh, rr = h * (1 - .18 * i), r * k
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=rr, radius2=0.0, depth=hh)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(i * .9, 3, 'Z'))
        for v in bm.verts:
            if v.co.z > 0: v.co.x += .12 * r * math.sin(i * 2.1 + 1)
        dx, dy = .35 * r * math.cos(i * 2.3) * (i > 0), .35 * r * math.sin(i * 2.3) * (i > 0)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(c[0] + dx, c[1] + dy, c[2] + hh / 2))
        L.add(bm, M['flame'], smooth=True)


def lanterne_col(c, s, M, frame='fonte'):
    """lanterne coloniale carrée vitrée : base pyramidale, vitre évasée (lamp), montants, toit à 4 pans, épi. c = bas de la lanterne."""
    x, y, z = c
    lathe((x, y, z), [(1e-7, 0), (.15 * s, .1 * s), (1e-7, .1 * s)], M[frame], seg=4, smooth=False, rot=Q)
    lathe((x, y, z + .1 * s), [(.14 * s, 0), (.2 * s, .38 * s), (1e-7, .38 * s)], M['lamp'], seg=4, smooth=False, rot=Q)
    for k in range(4):
        a = Q + k * math.pi / 2
        rod((x + .145 * s * math.cos(a), y + .145 * s * math.sin(a), z + .09 * s),
            (x + .205 * s * math.cos(a), y + .205 * s * math.sin(a), z + .49 * s), .012 * s, M[frame])
    lathe((x, y, z + .48 * s), [(.27 * s, 0), (.27 * s, .03 * s), (.1 * s, .2 * s), (1e-7, .25 * s)], M[frame], seg=4, smooth=False, rot=Q)
    ball((x, y, z + .76 * s), .04 * s, M['gold'], seg=(6, 3))
    rod((x, y, z + .72 * s), (x, y, z + .9 * s), .01 * s, M[frame])


# =====================================================================================
# Âge des cases (niveaux 1–2) : le feu
# =====================================================================================
def torche_bambou(M):
    """flambeau en bambou planté : tige à nœuds, liens de corde, godet de bambou rempli d'huile, mèche et flamme ; pierres au pied."""
    for i in range(5):
        a = 2 * math.pi * i / 5 + .3
        ball((.17 * math.cos(a), .17 * math.sin(a), .03), .09, M['stone'], seg=(6, 3), sc=(1.1, .9, .6))
    lathe((0, 0, 0), [(.16, 0), (.06, .07), (1e-7, .08)], M['ash'], seg=6)          # terre tassée
    cyl((0, 0, 0), .045, 1.76, M['bamboo'], seg=6, r2=.04)
    for z in (.4, .82, 1.24, 1.6): cyl((0, 0, z), .052, .03, M['wood_light'], seg=6)   # nœuds
    for z in (1.3, 1.68): cyl((0, 0, z), .05, .05, M['rope'], seg=6)                   # ligatures
    lathe((0, 0, 1.74), [(.05, 0), (.08, .04), (.085, .22), (.07, .22), (.07, .1), (1e-7, .1)], M['bamboo'], seg=8)  # godet
    cyl((0, 0, 1.94), .068, .01, M['dark'], seg=8)                                   # huile
    cyl((0, 0, 1.94), .015, .05, M['dark'], seg=4)                                   # mèche
    flame((0, 0, 1.95), .4, .08, M)


def lanterne_suspendue(M):
    """perche fourchue plantée, potence courbe vers +X, corde, lanterne-calebasse ajourée (flamme visible par la fente)."""
    cyl((0, 0, 0), .06, 2.55, M['wood_dark'], seg=6, r2=.045)
    for a in (0, 2.1, 4.2): rod((0, 0, .35), (.32 * math.cos(a), .32 * math.sin(a), 0), .02, M['wood'])   # haubans/étais
    path([(0, 0, 2.45), (.25, 0, 2.6), (.55, 0, 2.6), (.7, 0, 2.5)], .025, M['wood'], seg=5)   # potence courbe
    cyl((0, 0, 2.45), .05, .06, M['rope'], seg=6)
    hx = .7
    rod((hx, 0, 2.5), (hx, 0, 2.18), .008, M['rope'])                                # corde
    lathe((hx, 0, 1.68), [(.03, 0), (.12, .04), (.16, .14), (.15, .2), (1e-7, .2)], M['gourd'], seg=8)   # moitié basse
    ball((hx, 0, 1.94), .12, M['flame'], seg=(8, 4))                                 # flamme dans la calebasse
    lathe((hx, 0, 1.98), [(.15, 0), (.15, .02), (.11, .14), (.04, .2), (1e-7, .2)], M['gourd'], seg=8)   # chapeau
    cyl((hx, 0, 2.17), .025, .04, M['wood_dark'], seg=6)                             # bouchon / attache
    for k in range(3):                                                               # trois cordelettes
        a = 2 * math.pi * k / 3
        rod((hx + .15 * math.cos(a), .15 * math.sin(a), 1.88), (hx + .15 * math.cos(a), .15 * math.sin(a), 2.0), .006, M['rope'])


def feu_de_camp(M):
    """cercle de pierres, cendres, bûches en tipi, braises et flammes ; trépied en branches avec un canari ; deux bûches-bancs."""
    for i in range(9):
        a = 2 * math.pi * i / 9
        ball((.6 * math.cos(a), .6 * math.sin(a), .07), .14, M['stone'], seg=(6, 3), sc=(1.2, .9, .7))
    cyl((0, 0, 0), .5, .03, M['ash'], seg=9)
    for i in range(5):                                                                  # bûches en tipi
        a = 2 * math.pi * i / 5 + .2
        rod((.42 * math.cos(a), .42 * math.sin(a), .04), (.05 * math.cos(a), .05 * math.sin(a), .55), .045, M['wood_dark'], seg=5)
    ball((0, 0, .06), .32, M['flame'], seg=(8, 3), sc=(1, 1, .3))                        # braises
    flame((0, 0, .06), .75, .22, M, n=3, seg=7)
    for k in range(3):                                                                  # trépied + canari en terre
        a = 2 * math.pi * k / 3 + .5
        rod((.85 * math.cos(a), .85 * math.sin(a), 0), (0, 0, 1.35), .025, M['wood'])
    rod((0, 0, 1.35), (0, 0, 1.05), .006, M['rope'])
    lathe((0, 0, .8), [(.1, 0), (.18, .08), (.17, .22), (.12, .27), (.14, .3), (1e-7, .3)], M['drum'], seg=8)
    for sx in (-1, 1): cyl((sx * 1.25, -.2, .16), .16, 1.0, M['wood'], seg=7, axis='Y')   # bûches pour s'asseoir
    for sx in (-1, 1): cyl((sx * 1.25, -.2, .16), .165, .03, M['wood_light'], seg=7, axis='Y')


# =====================================================================================
# Âge colonial (niveaux 3–4) : le gaz et la fonte
# =====================================================================================
def reverbere_fonte(M):
    """réverbère à gaz en fonte verte : socle mouluré, fût cannelé, bague dorée, traverse d'échelle, lanterne vitrée carrée."""
    lathe((0, 0, 0), [(.26, 0), (.26, .12), (.2, .18), (.17, .45), (.12, .55), (.13, .62), (1e-7, .62)], M['fonte'], seg=8, smooth=False)
    cyl((0, 0, .62), .09, 2.7, M['fonte'], seg=8, r2=.065, smooth=False)               # fût
    for z in (.62, 1.6, 3.18): cyl((0, 0, z), .1, .05, M['gold' if z == 1.6 else 'fonte'], seg=8)
    rod((-.32, 0, 3.0), (.32, 0, 3.0), .02, M['fonte'], seg=6)                         # traverse de l'allumeur
    for sx in (-1, 1): ball((sx * .33, 0, 3.0), .035, M['gold'], seg=(6, 3))
    lathe((0, 0, 3.32), [(.07, 0), (.12, .1), (.04, .14), (1e-7, .14)], M['fonte'], seg=8)  # chapiteau
    lanterne_col((0, 0, 3.45), 1.15, M)


def applique_murale(M):
    """lanterne coloniale murale : platine contre le mur (y = 0), console en volute vers -Y, lanterne pendue au bout."""
    box((0, -.025, 2.55), (.16, .05, .4), M['fonte'])                                 # platine
    for z in (2.4, 2.7): cyl((0, -.06, z), .02, .02, M['gold'], seg=6, axis='Y')
    path([(0, -.05, 2.68), (0, -.25, 2.72), (0, -.42, 2.68), (0, -.48, 2.6)], .016, M['fonte'], seg=5)   # console
    path([(0, -.05, 2.42), (0, -.18, 2.5), (0, -.3, 2.64)], .012, M['fonte'], seg=5)     # jambe de force
    ball((0, -.3, 2.64), .025, M['gold'], seg=(6, 3))
    rod((0, -.48, 2.6), (0, -.48, 2.56), .01, M['fonte'])
    lanterne_col((0, -.48, 1.925), .75, M)                                             # lanterne : 1,93 → 2,6 m


def lanterne_double(M):
    """candélabre de place : socle de pierre, colonne de fonte, deux bras en volute portant chacun une lanterne, épi central."""
    box((0, 0, .25), (.6, .6, .5), M['stone'])
    box((0, 0, .53), (.66, .66, .06), M['stone'])
    lathe((0, 0, .56), [(.2, 0), (.2, .1), (.14, .2), (.12, .5), (1e-7, .5)], M['fonte'], seg=8, smooth=False)
    cyl((0, 0, 1.06), .1, 2.3, M['fonte'], seg=8, r2=.075, smooth=False)
    for z in (1.06, 2.0, 3.3): cyl((0, 0, z), .11, .05, M['gold' if z == 2.0 else 'fonte'], seg=8)
    for sx in (-1, 1):
        path([(0, 0, 3.25), (sx * .3, 0, 3.4), (sx * .6, 0, 3.42), (sx * .8, 0, 3.32)], .022, M['fonte'], seg=5)
        path([(sx * .05, 0, 3.0), (sx * .35, 0, 3.12), (sx * .48, 0, 3.32)], .014, M['fonte'], seg=5)   # volute de renfort
        cyl((sx * .8, 0, 3.27), .06, .05, M['fonte'], seg=6)
        lanterne_col((sx * .8, 0, 3.32), .95, M)
    lathe((0, 0, 3.35), [(.08, 0), (.06, .3), (.1, .45), (1e-7, .62)], M['fonte'], seg=6, smooth=False)   # épi central
    ball((0, 0, 4.02), .05, M['gold'], seg=(6, 3))


# =====================================================================================
# Âge moderne (niveaux 5–6) : acier et LED
# =====================================================================================
def mat_led(z_top, M, r0=.09, r1=.055):
    box((0, 0, .15), (.42, .42, .3), M['conc'])                                       # massif béton
    cyl((0, 0, .3), r0 + .03, .7, M['acier'], seg=8, r2=r0)                            # fût bas (trappe)
    box((0, -r0 - .015, .75), (.08, .02, .3), M['metal'])
    cyl((0, 0, 1.0), r0, z_top - 1.0, M['acier'], seg=8, r2=r1)


def tete_led(cx, z, M, sx=1):
    """tête de lampadaire LED plate, légèrement relevée, diffuseur light dessous ; centrée en x = cx."""
    t = .08 * sx
    box((cx, 0, z), (.62, .24, .07), M['acier'], ry=-t)
    box((cx, 0, z - .04), (.52, .17, .012), M['light'], ry=-t)
    box((cx + sx * .3, 0, z + .005), (.04, .2, .05), M['metal'], ry=-t)


def lampadaire_rue(M):
    """lampadaire urbain : massif béton, mât acier conique, crosse vers +X, tête LED (même position que lamp() : x ≈ +0,38, 4,1 m)."""
    mat_led(4.05, M)
    path([(0, 0, 4.0), (.03, 0, 4.12), (.12, 0, 4.17), (.2, 0, 4.17)], .035, M['acier'], seg=6)
    tete_led(.42, 4.15, M)
    box((0, -.1, 2.6), (.03, .03, .45), M['metal'])                                    # panneau / prise de mât
    box((0, -.13, 2.6), (.3, .02, .4), M['blue'])
    box((0, -.141, 2.6), (.18, .005, .25), M['white'])


def lampadaire_double(M):
    """lampadaire d'avenue (terre-plein) : mât plus haut, double crosse symétrique, deux têtes LED à x = ±0,75."""
    mat_led(4.2, M, .1, .06)
    for sx in (-1, 1):
        path([(0, 0, 4.1), (sx * .12, 0, 4.25), (sx * .35, 0, 4.32), (sx * .48, 0, 4.32)], .035, M['acier'], seg=6)
        tete_led(sx * .75, 4.3, M, sx)
    cyl((0, 0, 4.2), .06, .1, M['acier'], seg=8, r2=.03)
    for sx in (-1, 1):                                                                 # porte-oriflammes (fêtes)
        rod((0, 0, 3.3), (sx * .45, 0, 3.3), .012, M['metal'])
        box((sx * .26, -.01, 2.9), (.4, .01, .75), M['red' if sx < 0 else 'yellow'])


def borne_led(M):
    """borne de jardin : socle, colonne acier, bandeau diffuseur LED à lames, chapeau plat."""
    cyl((0, 0, 0), .13, .04, M['conc'], seg=10)
    cyl((0, 0, .04), .085, .58, M['acier'], seg=10)
    cyl((0, 0, .62), .08, .14, M['light'], seg=10)
    for z in (.65, .7, .74): cyl((0, 0, z), .088, .012, M['acier'], seg=10)          # lames
    cyl((0, 0, .76), .1, .06, M['acier'], seg=10, r2=.095)
    cyl((0, 0, .82), .095, .02, M['metal'], seg=10, r2=.06)


# =====================================================================================
# Âge d'or (niveaux 7–8) : dorures et lumière de fête
# =====================================================================================
def lampadaire_or(M):
    """candélabre ornementé : socle de marbre, fût noir à bagues et feuillage dorés, 4 bras en crosse dorés, 5 globes."""
    lathe((0, 0, 0), [(.34, 0), (.34, .14), (.27, .2), (.24, .55), (.3, .62), (.3, .7), (1e-7, .7)], M['marble'], seg=8, smooth=False)
    lathe((0, 0, .7), [(.16, 0), (.2, .12), (.12, .28), (.1, .4), (1e-7, .4)], M['gold'], seg=8, smooth=False)
    cyl((0, 0, 1.1), .085, 2.2, M['iron'], seg=8, r2=.065, smooth=False)
    for z in (1.1, 1.9, 2.7): cyl((0, 0, z), .1, .05, M['gold'], seg=8)
    lathe((0, 0, 3.2), [(.07, 0), (.16, .12), (.2, .2), (.1, .28), (1e-7, .28)], M['gold'], seg=8, smooth=False)   # chapiteau feuillagé
    for k in range(4):
        a = k * math.pi / 2; ca, sa = math.cos(a), math.sin(a)
        path([(.1 * ca, .1 * sa, 3.35), (.35 * ca, .35 * sa, 3.45), (.6 * ca, .6 * sa, 3.42), (.65 * ca, .65 * sa, 3.55)], .02, M['gold'], seg=5)
        path([(.06 * ca, .06 * sa, 3.0), (.3 * ca, .3 * sa, 3.15), (.42 * ca, .42 * sa, 3.44)], .012, M['gold'], seg=4)
        lathe((.65 * ca, .65 * sa, 3.53), [(.03, 0), (.08, .06), (.07, .08), (1e-7, .08)], M['gold'], seg=6)
        ball((.65 * ca, .65 * sa, 3.75), .16, M['lamp'], seg=(8, 5))
    cyl((0, 0, 3.48), .05, .4, M['gold'], seg=6)
    lathe((0, 0, 3.86), [(.04, 0), (.1, .07), (.09, .1), (1e-7, .1)], M['gold'], seg=6)
    ball((0, 0, 4.1), .2, M['lamp'], seg=(8, 5))
    lathe((0, 0, 4.28), [(.05, 0), (.06, .04), (1e-7, .16)], M['gold'], seg=6)          # couronne / pointe


def guirlande_or(M):
    """deux poteaux de fête noir et or (x = ±5, 5,9 m) et câble en chaînette portant 14 ampoules à globe."""
    X, H = 5.0, 5.9
    for sx in (-1, 1):
        x = sx * X
        cyl((x, 0, 0), .16, .25, M['marble'], seg=8, r2=.13)
        cyl((x, 0, .25), .075, H - .25, M['iron'], seg=8, r2=.055)
        for z in (.25, 2.0, 5.5): cyl((x, 0, z), .09, .05, M['gold'], seg=8)
        ball((x, 0, H + .05), .08, M['gold'], seg=(6, 4))
        rod((x, 0, 5.75), (x - sx * .2, 0, 5.75), .02, M['gold'])                       # potence
    n = 15; pts = []
    for i in range(n + 1):
        t = i / n; x = -X + .2 + (2 * X - .4) * t
        pts.append((x, 0, 5.75 - .75 * math.sin(math.pi * t)))
    path(pts, .008, M['dark'])
    for i in range(1, n):                                                              # 14 ampoules sous le câble
        x, _, z = pts[i]
        ball((x, 0, z - .085), .065, M['lamp'], seg=(6, 4), sc=(1, 1, 1.15))   # pendue directement au câble


def projecteur_monument(M):
    """projecteur de mise en lumière au sol : socle béton, lyre acier, corps cylindrique levé de 50° vers -Y, lentille (lamp), ailettes."""
    box((0, 0, .04), (.5, .5, .08), M['conc'])
    box((0, 0, .1), (.22, .22, .06), M['acier'])
    for sx in (-1, 1): box((sx * .19, 0, .26), (.03, .1, .32), M['acier'])           # lyre
    rod((-.19, 0, .38), (.19, 0, .38), .015, M['metal'], seg=6)
    tilt = math.radians(50)
    d = Vector((0, -math.cos(tilt), math.sin(tilt))); c = Vector((0, 0, .38))
    a, b = c - d * .18, c + d * .14
    rod(a, b, .15, M['acier'], seg=10)                                                 # corps
    for k in (-.08, -.02, .04): rod(c + d * (k - .012), c + d * (k + .012), .165, M['dark'], seg=10)   # ailettes
    rod(b, b + d * .03, .16, M['gold'], seg=10)                                       # bague dorée (âge d'or)
    rod(b + d * .02, b + d * .045, .13, M['lamp'], seg=10)                             # lentille
    up = Vector((0, math.sin(tilt), math.cos(tilt)))                                   # visière (volet au-dessus de la lentille)
    box(b + d * .04 + up * .158, (.3, .012, .14), M['acier'], rx=math.pi / 2 - tilt)
    path([(0, .22, .08), (0, .3, .02), (.35, .45, .01)], .012, M['dark'])              # câble


# =====================================================================================
ITEMS = [('torche_bambou', torche_bambou), ('lanterne_suspendue', lanterne_suspendue), ('feu_de_camp', feu_de_camp),
         ('reverbere_fonte', reverbere_fonte), ('applique_murale', applique_murale), ('lanterne_double', lanterne_double),
         ('lampadaire_rue', lampadaire_rue), ('lampadaire_double', lampadaire_double), ('borne_led', borne_led),
         ('lampadaire_or', lampadaire_or), ('guirlande_or', guirlande_or), ('projecteur_monument', projecteur_monument)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 3) * 12.0, (i // 3) * 8.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        print('%-20s %5d tris  dims %s' % (name, tris, tuple(round(v, 2) for v in o.dimensions)))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'eclairage.glb'), objs)


if __name__ == '__main__':
    build()
