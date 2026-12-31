# Discolife — la fête selon l'âge de la ville (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/fetes.py        → public/models/fetes.glb
#           python3 tools/blender/lite.py fetes   → public/models/fetes_lite.glb (version téléphones)
# « On ne fête pas de la même façon selon l'âge » : chaque fête de la ville a sa variante par âge
#   (cases = niv. 1–2, colonial = 3–4, moderne = 5–6, or = 7–8).
#   char de carnaval (remplace les chars de PARADE_G, même gabarit 3,4 × 6,2 m, avant du char vers -Y = +z du jeu = sens de marche) :
#     char_cases (charrette à bras, feuilles, fleurs, tambours ka et le roi Vaval en paille), char_colonial (char tiré à timon,
#     bois peint, jupe de madras, ombrelles, grande tête de « doudou » au foulard madras), char_moderne (camion plateau : sono,
#     enceintes, pont lumière, platines), char_or (grand char doré à étages, plumes, guirlandes d'ampoules lamp) ;
#   scène de concert (remplace MAIRIE.scene, même emprise 10 × 6 m ; public vers -Y = +z du jeu) :
#     scene_cases (estrade bois et bambou, toit de palmes, tambours ka, torches flame), scene_colonial (kiosque à musique en
#     fonte, pupitres et chaises, réverbères), scene_moderne (scène, ponts lumière, projecteurs light, enceintes),
#     scene_or (grande scène, arche dorée, écrans light, ampoules lamp) ;
#   décor de fête (une travée de rue : 2 poteaux à x = ±5, 5,9 m de haut, comme les fanions BUNT) :
#     fanions_palmes (cases), guirlande_madras (colonial), guirlande_lumineuse (moderne), arche_or (or) ;
#   fin d'année (remplace XMAS, emprise Ø ≈ 5,2 m) : sapin_cases (cocotier aux calebasses et rubans), sapin_colonial (sapin de
#     bois sculpté, bougies flame), sapin_or (grand sapin doré illuminé) — l'âge moderne garde le sapin actuel ;
#   musique et fête chez soi : tambour_ka (gwoka, couché, prêt à chevaucher), table_buffet (colombo, accras, bokits, punch),
#     sono_moderne (2 enceintes sur pied + table de mixage).
# Repère (identique à life.py / meteo.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF) ; origine = centre de
#   l'emprise au sol (z = 0) ; façade / public / avant vers -Y de Blender (= +z dans le jeu).
#   NB : la scène actuelle est un groupe tourné de -π/2 dont le public est côté -z local ; avec ces modèles (public vers +z local)
#   il faut tourner de +π/2 pour garder le public du même côté.
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de life.py et meteo.py, plus
#   fete1…fete4 (fanions, rubans, plumes : à recolorer avec THEME_COL du thème du maire), madras_y / madras_r / madras_g (madras),
#   peau (peau de cabri des tambours), pole (poteaux vert colonial), rubber (pneus), curry (colombo), accras ;
#   lumineux : flame (torches, bougies), lamp (ampoules), light (écrans, projecteurs).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
import meteo as MT
from life import box, cyl, rod, path, ball, lathe, prism_yz, wheel
from meteo import prism_xz, fan


def materials():
    M = MT.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(fete1=c('fete1', '#e53945', .7), fete2=c('fete2', '#ffd84a', .7), fete3=c('fete3', '#3bd16f', .7),
             fete4=c('fete4', '#3b7bff', .7), madras_y=c('madras_y', '#f2b821', .8), madras_r=c('madras_r', '#c8262b', .8),
             madras_g=c('madras_g', '#2e8b3e', .8), peau=c('peau', '#e6d3a8', .9), pole=c('pole', '#1f3b2c', .6),
             rubber=c('rubber', '#1a1a1a', .9), curry=c('curry', '#e0a422', .6), accras=c('accras', '#b0702a', .8),
             pink=c('pink', '#ff5c8a', .6), skin=c('skin', '#6b4423', .7))
    return M


# ------------------------------------------------------------------ aides
def xform(start, m4):
    """applique une matrice aux pièces ajoutées depuis l'index start (elles sont toutes à l'origine)."""
    for o in L.P[start:]: o.data.transform(m4)


def slab(a, b, w, t, m):
    """planche plate de a à b : largeur w (horizontale), épaisseur t (vers le haut) — feuilles de palme, rubans."""
    a, b = Vector(a), Vector(b); d = b - a
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(w, t, d.length), verts=bm.verts)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ d.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4(), verts=bm.verts)
    L.add(bm, m)


def leaf(base, ang, Ln, w, m, plane='xz', off=0.0, t=.03):
    """plume / feuille en fuseau dans le plan xz (ou yz), pied en base, inclinée de ang par rapport à la verticale."""
    prof = [(0, 0), (w * .5, Ln * .3), (w * .38, Ln * .7), (0, Ln), (-w * .38, Ln * .7), (-w * .5, Ln * .3)]
    ca, sa = math.cos(ang), math.sin(ang)
    pts = [(u * ca + v * sa, -u * sa + v * ca) for u, v in prof]
    if plane == 'xz': prism_xz([(base[0] + p, base[2] + q) for p, q in pts], base[1] - t / 2 + off, base[1] + t / 2 + off, m)
    else: prism_yz([(base[1] + p, base[2] + q) for p, q in pts], base[0] - t / 2 + off, base[0] + t / 2 + off, m)


def sagz(x, z0, sag, half):
    return z0 - sag * (1 - (x / half) ** 2)


def line(x0, x1, y, z0, sag, n, M, r=.012, m='rope'):
    half = (x1 - x0) / 2; cx = (x0 + x1) / 2
    path([(x0 + (x1 - x0) * i / n, y, sagz(x0 + (x1 - x0) * i / n - cx, z0, sag, half)) for i in range(n + 1)], r, M[m])


def pennant(x, y, z, w, h, m):
    prism_xz([(x - w / 2, z), (x + w / 2, z), (x, z - h)], y - .012, y + .012, m)


def madras(c, w, h, M, face='y', t=.02, lite=False):
    """carré de tissu madras vertical (fond jaune, carreaux rouges et verts) ; face='y' → plan XZ, 'x' → plan YZ.
    lite : 3 pièces au lieu de 5 (jupes, grandes surfaces)."""
    x, y, z = c
    def B(dx, dz, sw, sh, mm, e):
        if face == 'y': box((x + dx, y - e, z + dz), (sw, t, sh), M[mm])
        else: box((x - e, y + dx, z + dz), (t, sw, sh), M[mm])
    B(0, 0, w, h, 'madras_y', 0)
    if lite:
        B(0, 0, w * .22, h, 'madras_r', t * .6); B(0, h * .15, w, h * .16, 'madras_g', t * 1.1); return
    for f in (-.25, .25): B(f * w, 0, w * .16, h, 'madras_r', t * .6)
    B(0, h * .15, w, h * .14, 'madras_r', t * .6)
    B(0, -h * .28, w, h * .05, 'madras_g', t * 1.1)


def ka(c, M, s=1.0, cords=True):
    """tambour ka debout (fût de rhum cerclé, peau de cabri tendue par cordes et chevilles) ; cords=False : version décor légère."""
    x, y, z = c; H, R = .72 * s, .26 * s; sg = 8 if cords else 6
    lathe((x, y, z), [(R * .9, 0), (R * 1.08, H * .45), (R, H * .9), (R * .95, H), (1e-7, H)], M['drum'], seg=sg)
    for zz in ((.12, .62) if cords else (.5,)): cyl((x, y, z + H * zz), R * 1.07, .035 * s, M['iron'], seg=sg)
    cyl((x, y, z + H), R * .97, .025 * s, M['peau'], seg=sg)
    if cords:
        for i in range(6):
            a = 2 * math.pi * i / 6
            rod((x + R * .98 * math.cos(a), y + R * .98 * math.sin(a), z + H), (x + R * 1.1 * math.cos(a + .5), y + R * 1.1 * math.sin(a + .5), z + H * .5), .008, M['rope'])
            cyl((x + R * 1.1 * math.cos(a + .5), y + R * 1.1 * math.sin(a + .5), z + H * .44), .022 * s, .12 * s, M['wood_dark'], seg=4)


def torch(c, M, h=1.9):
    x, y, z = c
    cyl((x, y, z), .04, h, M['bamboo'], seg=6)
    lathe((x, y, z + h - .05), [(.05, 0), (.12, .14), (.1, .16)], M['basket'], seg=6, smooth=False)
    lathe((x, y, z + h + .08), [(.09, 0), (.08, .12), (.04, .26), (1e-7, .36)], M['flame'], seg=6)


def bulb(c, M, r=.07, m='lamp'):
    ball(c, r, M[m], seg=(4, 3))


def flower(c, M, m='pink', r=.11, heart=True):
    ball(c, r, M[m], seg=(5, 3))
    if heart: ball((c[0], c[1] - r * .6, c[2]), r * .4, M['yellow'], seg=(4, 2))


# =====================================================================================
# Chars de carnaval (gabarit du char actuel : 3,2–3,4 m × 6–6,2 m, plumes jusqu'à ≈ 6 m ; avant vers -Y)
# =====================================================================================
def char_cases(M):
    """charrette à bras : plateau de planches sur 2 grandes roues, brancards à l'avant, arceaux de bambou couverts de palmes et
    de fleurs, 3 tambours ka, et Vaval (roi du carnaval en paille, brûlé le mercredi des Cendres) dressé au milieu."""
    zd = .95
    for k in range(5): box((0, -1.9 + .48 + k * .96, zd), (2.8, .92, .1), M['wood_light'])          # plateau
    for sx in (-1, 1):
        box((sx * 1.36, .5, zd + .17), (.08, 4.8, .26), M['wood'])                                 # ridelles
        box((sx * .9, .5, zd - .12), (.12, 4.8, .14), M['wood_dark'])                              # longerons
        wheel((sx * 1.55, .6, .9), .85, M, axis='X', spokes=5, w=.09)
        rod((sx * .9, -1.9, zd - .1), (sx * .75, -3.05, .85), .05, M['wood_dark'])                  # brancards
        rod((sx * 1.1, 2.75, 0), (sx * 1.1, 2.75, zd - .05), .05, M['wood_dark'])                  # béquilles arrière
    cyl((0, .6, .9), .06, 3.0, M['iron'], seg=6, axis='X')                                       # essieu
    rod((-.8, -3.0, .86), (.8, -3.0, .86), .04, M['wood'])                                         # barre de poussée
    for y in (-.9, 2.2):                                                                            # arceaux de bambou
        pts = [(1.3 * math.cos(math.pi * i / 6), y, zd + .1 + 2.3 * math.sin(math.pi * i / 6)) for i in range(7)]
        path(pts, .045, M['bamboo'])
        for i in range(6):                                                                          # palmes accrochées
            a, b = Vector(pts[i]), Vector(pts[i + 1]); mid = (a + b) / 2
            slab(mid, mid + Vector((0, -.05 if y < 0 else .05, -.75)), .32, .03, M['palm'])
            if i % 2 == 0: flower((mid.x, y - .1, mid.z + .05), M, ('pink', 'fete1', 'fete2')[i // 2 % 3])
    rod((0, -.9, zd + 2.4), (0, 2.2, zd + 2.4), .04, M['bamboo'], seg=6)                            # faîtière
    for k in range(6): slab((-.05, -.6 + k * .5, zd + 2.42), (-1.2, -.6 + k * .5, zd + 1.7), .45, .03, M['palm'])
    for k in range(6): slab((.05, -.35 + k * .5, zd + 2.42), (1.2, -.35 + k * .5, zd + 1.7), .45, .03, M['thatch'])
    for sx in (-1, 1):                                                                              # guirlande de fleurs sur les ridelles
        for k in range(4): flower((sx * 1.42, -1.4 + k * 1.3, zd + .32), M, ('fete1', 'pink', 'fete2')[k % 3], r=.12, heart=False)
    for x, y in ((-.85, -1.45), (.85, -1.45), (.9, 2.4)): ka((x, y, zd + .05), M, .8, cords=False)                    # tambours ka
    # Vaval : bonhomme de paille, chapeau bakoua, bras levés, au centre du char
    vy = .8
    cyl((0, vy, zd + .05), .05, 1.0, M['wood_dark'], seg=6)
    lathe((0, vy, zd + 1.0), [(.32, 0), (.42, .5), (.36, 1.0), (.2, 1.25), (1e-7, 1.3)], M['basket'], seg=8)
    box((0, vy - .38, zd + 1.55), (.5, .04, .5), M['fete1'])                                         # tablier / écharpe
    ball((0, vy, zd + 2.6), .3, M['thatch'], seg=(8, 5))
    ball((-.1, vy - .27, zd + 2.65), .05, M['dark'], seg=(4, 2)); ball((.1, vy - .27, zd + 2.65), .05, M['dark'], seg=(4, 2))
    box((0, vy - .27, zd + 2.48), (.18, .03, .05), M['red'])
    lathe((0, vy, zd + 2.82), [(.62, 0), (.6, .04), (.24, .08), (.03, .5), (1e-7, .52)], M['thatch'], seg=8)   # bakoua
    for sx in (-1, 1):
        path([(sx * .35, vy, zd + 2.0), (sx * .75, vy, zd + 2.5), (sx * .85, vy, zd + 3.1)], .07, M['basket'])
        ball((sx * .85, vy, zd + 3.15), .1, M['thatch'], seg=(5, 3))
    for k in range(3): slab((0, vy - .3, zd + 2.2 - k * .25), (.0, vy - .45, zd + 1.3 - k * .25), .08 + k * .02, .02, M[('fete2', 'fete3', 'fete4')[k]])


def char_colonial(M):
    """char tiré (timon et palonnier) : caisse de bois peint à moulures, jupe de madras, balustrade blanche, 4 roues à rayons,
    grande tête de doudou au foulard madras et créoles d'or, 4 ombrelles aux coins."""
    zb, zt = .55, 1.3
    for sx in (-1, 1):
        for sy in (-1, 1): wheel((sx * 1.5, sy * 1.85, .64), .6, M, axis='X', spokes=4, w=.08)
        cyl((0, sx * 1.85, .64), .05, 3.05, M['iron'], seg=6, axis='X')
    box((0, 0, (zb + zt) / 2), (2.7, 4.8, zt - zb), M['paint'])                                    # caisse
    for z in (zb + .03, zt - .03): box((0, 0, z), (2.76, 4.86, .06), M['trim'])                     # moulures
    box((0, 0, zt + .03), (2.9, 5.0, .06), M['wood_dark'])                                         # plancher
    for k in range(3):                                                                              # jupe de madras
        for sx in (-1, 1): madras((sx * 1.47, -1.6 + k * 1.6, zt - .28), 1.56, .42, M, face='x', lite=True)
    for sy in (-1, 1): madras((0, sy * 2.52, zt - .28), 1.2, .42, M, lite=True)
    for sx in (-1, 1):                                                                              # balustrade
        rod((sx * 1.4, -2.45, zt + .6), (sx * 1.4, 2.45, zt + .6), .03, M['white'])
        for k in range(5): cyl((sx * 1.4, -2.4 + k * 1.2, zt + .06), .03, .54, M['white'], seg=4)
    for sy in (-1, 1): rod((-1.4, sy * 2.45, zt + .6), (1.4, sy * 2.45, zt + .6), .03, M['white'])
    box((0, -2.65, zt - .1), (1.0, .5, .08), M['wood_dark'])                                       # siège du cocher
    box((0, -2.62, zt + .2), (1.0, .06, .3), M['wood'])
    rod((0, -2.45, .7), (0, -3.1, .75), .05, M['wood_dark'])                                       # timon
    rod((-.7, -3.08, .75), (.7, -3.08, .75), .035, M['wood'])                                       # palonnier
    # grande tête de doudou : cou, visage, foulard madras noué, boucles d'oreilles en or
    cy = .5
    lathe((0, cy, zt + .06), [(.9, 0), (.8, .3), (.35, .55), (.3, 1.2), (1e-7, 1.2)], M['white'], seg=8)   # buste (corsage)
    box((0, cy - .62, zt + .55), (1.2, .05, .2), M['madras_r'], rx=-.5)                            # fichu
    ball((0, cy, zt + 2.0), .72, M['skin'], seg=(8, 6), sc=(.85, .8, 1))
    for sx in (-1, 1):
        ball((sx * .25, cy - .56, zt + 2.15), .09, M['white'], seg=(5, 3)); ball((sx * .25, cy - .63, zt + 2.15), .045, M['dark'], seg=(4, 2))
        lathe((sx * .64, cy, zt + 1.65), [(.12, 0), (.14, .05), (.1, .09), (.05, .1)], M['gold'], seg=6, smooth=False)   # créoles
    box((0, cy - .5, zt + 1.74), (.28, .06, .08), M['red'])                                        # bouche
    ball((0, cy, zt + 2.55), .72, M['madras_y'], seg=(8, 4), sc=(.92, .88, .55))                  # foulard
    for k in range(2): cyl((0, cy, zt + 2.45 + k * .2), .66 - k * .1, .05, M[('madras_r', 'madras_g')[k]], seg=8)
    for sx in (-1, 0, 1): leaf((sx * .32, cy, zt + 2.85), sx * .45, .7, .42, M['madras_r'], t=.08)   # pointes du nœud (tèt maré)
    for sx in (-1, 1):                                                                              # ombrelles
        for sy in (-1, 1):
            x, y = sx * 1.2, sy * 2.15
            rod((x, y, zt + .06), (x, y, zt + 2.7), .02, M['wood_dark'], seg=4)
            fan((x, y, zt + 2.4), .62, .3, 6, [M[('fete1', 'fete2')[(sx + sy) % 4 == 0]], M['white']], rot=math.pi / 8)


def char_moderne(M):
    """camion plateau : cabine à l'avant, sono (colonnes d'enceintes), platines DJ, pont lumière à projecteurs, banderole."""
    for y in (-2.25, 1.3, 2.35):                                                                    # roues
        for sx in (-1, 1):
            cyl((sx * 1.2, y, .5), .5, .38, M['rubber'], seg=10, axis='X')
            cyl((sx * 1.4, y, .5), .26, .02, M['metal'], seg=8, axis='X')
    box((0, .1, .75), (1.6, 6.0, .3), M['dark'])                                                    # châssis
    # cabine
    box((0, -2.35, 1.6), (2.45, 1.5, 1.7), M['truck'])
    box((0, -2.3, 2.6), (2.45, 1.35, .3), M['truck'])
    box((0, -3.1, 1.9), (2.2, .04, .85), M['glass'], rx=.1)                                         # pare-brise
    for sx in (-1, 1):
        box((sx * 1.23, -2.55, 2.0), (.03, .8, .6), M['glass'])
        box((sx * 1.0, -3.12, 1.0), (.36, .04, .18), M['lamp'])                                     # phares
        box((sx * 1.32, -2.95, 2.0), (.06, .05, .3), M['dark'])                                     # rétros
    box((0, -3.12, .95), (1.2, .05, .4), M['metal'])                                                # calandre
    box((0, -3.15, .55), (2.5, .1, .2), M['dark'])                                                  # pare-chocs
    box((0, -2.3, 2.82), (1.6, .25, .14), M['light'])                                               # rampe de toit
    # plateau
    box((0, .95, 1.05), (3.0, 4.3, .2), M['metal'])
    for sx in (-1, 1): box((sx * 1.5, .95, 1.3), (.06, 4.3, .3), M['fete1'])                        # ridelles de couleur
    box((0, 3.08, 1.3), (3.0, .06, .3), M['fete1'])
    for sx in (-1, 1):                                                                              # colonnes d'enceintes à l'arrière
        for k in range(3):
            z = 1.15 + k * .75; box((sx * .95, 2.6, z + .36), (.8, .8, .72), M['dark'])
            for zz in ((.2, .5) if k < 2 else (.36,)):
                cyl((sx * .95, 3.0, z + zz), .2 if k < 2 else .28, .03, M['metal'], seg=8, axis='Y')
                cyl((sx * .95, 3.01, z + zz), .07, .03, M['iron'], seg=6, axis='Y')
            cyl((sx * 1.35, 2.6, z + .36), .22, .03, M['metal'], seg=8, axis='X')                   # haut-parleur latéral
    box((0, .2, 1.6), (1.6, .7, .9), M['dark'])                                                     # table DJ
    box((0, -.15, 1.6), (1.6, .02, .7), M['light'])                                                 # façade lumineuse
    for sx in (-.45, .45): cyl((sx, .2, 2.05), .2, .03, M['metal'], seg=10)                         # platines
    box((0, .2, 2.07), (.3, .4, .06), M['iron'])
    # pont lumière (portique) avec projecteurs et banderole
    for sx in (-1, 1):
        for y in (-1.1, 1.8):
            rod((sx * 1.22, y, 1.15), (sx * 1.22, y, 4.3), .05, M['metal'])
        rod((sx * 1.22, -1.1, 4.3), (sx * 1.22, 1.8, 4.3), .05, M['metal'])
    for y in (-1.1, 1.8): rod((-1.22, y, 4.3), (1.22, y, 4.3), .05, M['metal'])
    for k in range(4):
        x = -.9 + k * .6
        cyl((x, -1.1, 3.9), .12, .32, M['iron'], seg=6); cyl((x, -1.1, 3.88), .1, .03, M['light'], seg=6)
    box((0, -1.15, 3.6), (2.3, .04, .5), M['fete2'])                                                # banderole
    for k in range(5): box((-.9 + k * .45, -1.18, 3.6), (.22, .02, .3), M[('fete1', 'fete4')[k % 2]])


def char_or(M):
    """grand char doré à 3 étages : jupe rouge, frises d'ampoules (lamp), soleil-masque doré à l'avant, couronne de plumes."""
    for sx in (-1, 1):
        for y in (-2.2, 2.2): cyl((sx * 1.3, y, .42), .42, .3, M['rubber'], seg=8, axis='X')
    box((0, 0, .75), (3.3, 6.1, .7), M['red'])                                                      # jupe
    box((0, 0, 1.15), (3.4, 6.2, .14), M['gold'])
    for sx in (-1, 1):
        for k in range(7): box((sx * 1.66, -2.7 + k * .9, .7), (.03, .4, .4), M['gold'], rx=.785)  # losanges dorés
    tiers = [(1.22, 3.1, 5.6, .45), (1.67, 2.4, 4.0, .7), (2.37, 1.7, 2.6, .7)]
    for z, w, d, h in tiers:                                                                        # étages
        box((0, .3, z + h / 2), (w, d, h), M['gold'])
        box((0, .3, z + h - .03), (w + .1, d + .1, .06), M['white'])
        for i in range(int(d / .7)):                                                                # ampoules sur la frise
            for sx in (-1, 1): bulb((sx * (w / 2 + .03), .3 - d / 2 + .35 + i * .7, z + h * .55), M, .07)
        for i in range(int(w / .7)): bulb((-w / 2 + .35 + i * .7, .3 - d / 2 - .03, z + h * .55), M, .07)
    for k in range(3): box((0, -2.55 + k * .4, 1.22 + .15 + k * .22), (1.2, .4, .3 + k * .44), M['gold'])   # escalier avant
    # soleil-masque doré à l'avant
    cy, cz = -1.6, 3.6
    ball((0, cy, cz), 1.0, M['gold'], seg=(10, 7), sc=(1, .35, 1))
    for i in range(10):
        a = 2 * math.pi * i / 10
        leaf((1.0 * math.sin(a), cy, cz + 1.0 * math.cos(a)), a, .7, .36, M[('fete2', 'gold')[i % 2]], t=.06)
    for sx in (-1, 1): ball((sx * .35, cy - .34, cz + .2), .14, M['dark'], seg=(5, 3), sc=(1.3, .5, .8))
    box((0, cy - .35, cz - .35), (.5, .05, .12), M['red'])
    # couronne de plumes au sommet
    for i in range(9):
        a = (i / 8 - .5) * 1.5
        leaf((0, 1.0, 3.05), a, 2.6 - abs(i - 4) * .2, .5, M[('fete1', 'fete2', 'fete3', 'fete4', 'pink')[i % 5]], t=.04)
    for i in range(5):
        a = (i / 4 - .5) * 1.3
        leaf((0, 1.0, 3.05), a, 1.6, .4, M['white'], off=-.08, t=.04)
    ball((0, 1.0, 3.15), .3, M['gold'], seg=(8, 5))
    for k in range(10): bulb((-1.5 + k * .333, 3.05, 1.2), M, .06)


# =====================================================================================
# Scènes de concert (emprise 10 × 6 m ; public vers -Y)
# =====================================================================================
def scene_cases(M):
    """estrade de planches sur pilotis, dos en palmes tressées tenu par des bambous, toit de palmes, 4 tambours ka et un
    banc, torches de bambou devant."""
    zd = .7
    for x in (-4.5, -1.5, 1.5, 4.5):
        for y in (-2.3, 0, 2.3): box((x, y, (zd - .05) / 2), (.16, .16, zd - .05), M['wood_dark'])
    for k in range(6): box((0, -2.5 + .45 + k * .9, zd), (9.6, .86, .1), M['wood_light'])           # planches
    box((0, -2.55, zd - .1), (9.6, .1, .18), M['wood'])
    for k in range(2): box((0, -2.75 - k * .25, (zd - .05) * (2 - k) / 3), (1.6, .3, .1), M['wood'])   # marches
    for x in (-4.6, -2.3, 0, 2.3, 4.6): cyl((x, 2.55, zd), .07, 3.6, M['bamboo'], seg=6)           # bambous du fond
    for x in (-4.6, 4.6): cyl((x, -.2, zd), .07, 2.9, M['bamboo'], seg=6)
    box((0, 2.6, zd + 1.6), (9.2, .08, 3.0), M['thatch'])                                           # dos en palmes tressées
    for k in range(4): box((0, 2.55, zd + .4 + k * .75), (9.2, .04, .12), M['basket'])
    rod((-4.8, 2.55, zd + 3.55), (4.8, 2.55, zd + 3.55), .05, M['bamboo'], seg=6)
    rod((-4.8, -.2, zd + 2.85), (4.8, -.2, zd + 2.85), .05, M['bamboo'], seg=6)
    ang = math.atan2(.7, 2.75)
    box((0, 1.17, zd + 3.25), (10.2, 3.1, .12), M['thatch'], rx=ang)                                # toit en pente
    for i in range(11): box((-4.9 + i * .98, -.45, zd + 2.7), (.42, .03, .4), M['palm'], rx=.3, ry=.12 * (1 if i % 2 else -1))   # frange
    for k, x in enumerate((-2.2, -1.1, 1.4)): ka((x, 1.2, zd + .05), M, 1.15 if k == 1 else .95, cords=k == 1)   # tambours ka
    box((0, 1.6, zd + .3), (2.0, .4, .06), M['wood']); box((0, 1.6, zd + .14), (1.6, .3, .28), M['wood_dark'])   # banc des chanteurs
    for sx in (-1, 1):
        for x in (4.7, 2.6): torch((sx * x, -2.9, 0), M, 2.0)
    for i in range(5): flower((-3.6 + i * 1.8, 2.5, zd + 2.9), M, ('fete1', 'pink', 'fete2')[i % 3], r=.16)


def scene_colonial(M):
    """kiosque à musique octogonal : socle de pierre, colonnettes de fonte, garde-corps ajouré, dôme de tôle à lambrequin,
    lyre dorée au sommet ; pupitres et chaises de la fanfare ; deux réverbères à lanterne."""
    R = 2.75; rot = math.pi / 8; zf = .9
    lathe((0, 0, 0), [(R + .2, 0), (R + .2, zf - .1), (R + .3, zf - .05), (R + .3, zf), (1e-7, zf)], M['stone'], seg=8, smooth=False, rot=rot)
    for k in range(3): box((0, -R - .05 - k * .25 + .3, (zf - .05) * (3 - k) / 4), (1.4, .35, .1), M['stone'])   # perron
    pts = []
    for i in range(8):
        a = 2 * math.pi * i / 8 + rot; x, y = R * math.cos(a), R * math.sin(a); pts.append((x, y))
        cyl((x, y, zf), .07, 2.8, M['iron'], seg=6)
    for i in range(8):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % 8]
        rod((x0, y0, zf + 2.6), (x1, y1, zf + 2.6), .04, M['iron'])
        if (y0 + y1) / 2 < -2.0: continue                                                           # entrée côté public
        rod((x0, y0, zf + .9), (x1, y1, zf + .9), .03, M['iron']); rod((x0, y0, zf + .1), (x1, y1, zf + .1), .025, M['iron'])
        for t in (.25, .5, .75):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; rod((x, y, zf + .1), (x, y, zf + .9), .012, M['iron'])
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        ball((mx, my, zf + .5), .14, M['gold'], seg=(6, 2), sc=(1, 1, .3))                         # rosace
    lathe((0, 0, zf + 2.8), [(R + .45, 0), (R + .45, .06), (R * .75, .45), (R * .45, 1.15), (.35, 1.55), (.2, 1.62), (1e-7, 1.65)],
          M['tin'], seg=8, smooth=False, rot=rot)                                                   # dôme de tôle
    for i in range(8):                                                                              # lambrequin
        a2 = 2 * math.pi * (i + .5) / 8 + rot; rr = (R + .42) * math.cos(math.pi / 8)
        box((rr * math.cos(a2), rr * math.sin(a2), zf + 2.72), (2.3, .03, .2), M['white'], rz=a2 + math.pi / 2)
        for t in (0,):
            px = rr * math.cos(a2) - t * math.sin(a2); py = rr * math.sin(a2) + t * math.cos(a2)
            box((px, py, zf + 2.57), (.22, .03, .12), M['white'], rz=a2 + math.pi / 2)
    cyl((0, 0, zf + 4.45), .07, .3, M['gold'], seg=6)                                               # lyre au sommet
    prism_xz([(-.25, zf + 4.75), (-.3, zf + 5.1), (-.18, zf + 5.3), (-.1, zf + 5.05), (.1, zf + 5.05), (.18, zf + 5.3), (.3, zf + 5.1), (.25, zf + 4.75)],
             -.02, .02, M['gold'])
    lathe((0, 0, zf + 2.45), [(.07, 0), (.12, .1), (.08, .25), (.02, .28)], M['lamp'], seg=6)       # lustre
    rod((0, 0, zf + 2.7), (0, 0, zf + 2.75), .01, M['iron'])
    for i in range(5):                                                                              # pupitres et chaises en arc
        a = math.pi * (.15 + .7 * i / 4); x, y = 1.6 * math.cos(a), 1.6 * math.sin(a) - .2
        rod((x, y, zf), (x, y, zf + 1.05), .012, M['iron'])
        box((x - .35 * math.cos(a) * .3, y - .1, zf + 1.1), (.4, .03, .3), M['iron'], rz=a - math.pi / 2, rx=.5)
        cx, cy = 2.2 * math.cos(a), 2.2 * math.sin(a) - .2
        box((cx, cy, zf + .45), (.4, .4, .05), M['wood'], rz=a); box((cx, cy, zf + .22), (.3, .3, .44), M['wood_dark'], rz=a)
        box((cx + .2 * math.cos(a), cy + .2 * math.sin(a), zf + .7), (.4, .04, .45), M['wood'], rz=a - math.pi / 2)
    cyl((0, -.6, zf), .02, 1.0, M['iron'], seg=4); box((0, -.62, zf + 1.05), (.35, .03, .25), M['iron'], rx=.5)   # pupitre du chef
    lathe((-.9, .9, zf), [(.25, 0), (.26, .55), (1e-7, .58)], M['drum'], seg=8)                     # grosse caisse
    cyl((-.9, .9, zf + .58), .25, .02, M['peau'], seg=8)
    for sx in (-1, 1):                                                                              # réverbères
        x = sx * 4.3; y = -2.3
        lathe((x, y, 0), [(.2, 0), (.2, .3), (.1, .45), (.06, .5)], M['iron'], seg=6, smooth=False)
        cyl((x, y, .5), .05, 3.0, M['iron'], seg=6)
        rod((x, y, 3.3), (x - sx * .45, y, 3.5), .02, M['iron'])
        lathe((x - sx * .45, y, 3.15), [(.06, 0), (.16, .1), (.14, .38), (.06, .45), (1e-7, .5)], M['lamp'], seg=6)
        box((x, y + 1.2, .45), (.4, 1.6, .05), M['wood']); box((x, y + 1.2, .22), (.06, 1.4, .44), M['iron'])   # bancs


def scene_moderne(M):
    """scène : plancher noir sur praticables, fond de scène, 4 tours de pont alu et pont avant à projecteurs (light),
    colonnes d'enceintes, retours, praticable batterie et pied de micro."""
    zd = 1.0
    box((0, 0, zd / 2), (10, 6, zd), M['dark'])
    box((0, -3.0, zd - .05), (10.02, .04, .1), M['light'])                                          # nez de scène lumineux
    box((0, 2.85, zd + 2.5), (9.6, .25, 5.0), M['iron'])                                            # fond de scène
    for k in range(3): box((0, 2.72, zd + 1.3 + k * 1.3), (8.4, .02, .08), M['light'])              # lignes LED
    def tower(x, y, h):
        for dx in (-.15, .15):
            for dy in (-.15, .15): rod((x + dx, y + dy, zd), (x + dx, y + dy, zd + h), .025, M['metal'])
        for k in range(int(h / 1.2)):
            z = zd + .5 + k * 1.2
            rod((x - .15, y - .15, z), (x + .15, y - .15, z + .5), .012, M['metal']); rod((x - .15, y - .15, z + .5), (x - .15, y + .15, z + 1.0), .012, M['metal'])
    for x in (-4.6, 4.6):
        for y in (-2.4, 2.4): tower(x, y, 5.4)
    for y in (-2.4, 2.4):                                                                           # ponts horizontaux
        for dz in (0, .3): rod((-4.75, y, zd + 5.4 + dz), (4.75, y, zd + 5.4 + dz), .025, M['metal'])
    for x in (-4.6, 4.6):
        for dz in (0, .3): rod((x, -2.55, zd + 5.4 + dz), (x, 2.55, zd + 5.4 + dz), .025, M['metal'])
    for k in range(6):                                                                              # projecteurs du pont avant
        x = -3.75 + k * 1.5
        rod((x, -2.4, zd + 5.4), (x, -2.4, zd + 5.15), .015, M['iron'])
        cyl((x, -2.4, zd + 4.8), .16, .36, M['iron'], seg=6); cyl((x, -2.4, zd + 4.78), .13, .03, M['light'], seg=6)
    for k in range(4):
        x = -3 + k * 2
        cyl((x, 2.4, zd + 4.85), .14, .32, M['iron'], seg=6); cyl((x, 2.4, zd + 4.83), .11, .03, M['light'], seg=6)
    for sx in (-1, 1):                                                                              # colonnes d'enceintes (line array)
        for k in range(4):
            z = zd + 4.8 - k * .42
            box((sx * 4.0, -2.6, z), (.9, .55, .38), M['dark'], rx=-.05 * k)
            box((sx * 4.0, -2.89, z), (.75, .02, .26), M['metal'])
        box((sx * 4.0, -2.4, zd + .45), (1.0, .8, .9), M['dark'])                                   # caissons de basse
        cyl((sx * 4.0, -2.81, zd + .45), .32, .03, M['metal'], seg=10, axis='Y')
        box((sx * 1.8, -2.4, zd + .18), (.6, .5, .36), M['dark'], rx=.5)                            # retours
    box((0, 1.3, zd + .2), (2.4, 1.8, .4), M['iron'])                                               # praticable batterie
    lathe((0, 1.5, zd + .4), [(.32, 0), (.32, .45), (1e-7, .46)], M['drum'], seg=8)
    for sx in (-1, 1): cyl((sx * .6, 1.4, zd + .4), .2, .4, M['drum'], seg=8); rod((sx * .8, 1.7, zd + .4), (sx * .8, 1.7, zd + 1.3), .01, M['metal']); cyl((sx * .8, 1.7, zd + 1.3), .25, .02, M['gold'], seg=8)
    rod((0, -1.6, zd), (0, -1.6, zd + 1.5), .012, M['metal']); ball((0, -1.62, zd + 1.55), .05, M['dark'], seg=(4, 3))   # micro
    box((2.4, .8, zd + .5), (.8, .5, 1.0), M['dark']); box((2.4, .54, zd + .7), (.6, .02, .4), M['metal'])   # ampli guitare


def scene_or(M):
    """grande scène de l'âge d'or : plancher à nez doré, escalier central, grand écran (light) et 2 écrans latéraux,
    grande arche dorée bordée d'ampoules (lamp), colonnes dorées, plumes au sommet."""
    zd = 1.1
    box((0, .2, zd / 2), (10, 5.6, zd), M['dark'])
    box((0, -2.62, zd - .06), (10.04, .08, .14), M['gold'])
    for k in range(3): box((0, -2.75 - k * .22 + .15, (zd - .05) * (3 - k) / 4), (2.4, .3, .12), M['white'])   # escalier
    for k in range(9): bulb((-4.8 + k * 1.2, -2.68, zd - .25), M, .07)
    box((0, 2.75, zd + 2.2), (6.0, .2, 3.6), M['dark'])                                             # grand écran
    box((0, 2.63, zd + 2.2), (5.7, .02, 3.3), M['light'])
    for sx in (-1, 1):
        box((sx * 3.95, 2.6, zd + 2.0), (1.5, .15, 2.4), M['dark']); box((sx * 3.95, 2.51, zd + 2.0), (1.35, .02, 2.2), M['light'])
    # grande arche dorée (demi-ellipse), avec ampoules
    n = 14; ax, az = 4.75, 6.6; yA = 2.0
    pts = [(ax * math.cos(math.pi * i / n), yA, zd + az * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for a, b in zip(pts, pts[1:]): slab(a, b, .55, .35, M['gold'])
    for i in range(1, n):
        p = pts[i]; bulb((p[0] * .93, yA - .3, zd + (p[2] - zd) * .93), M, .08)
    for sx in (-1, 1):                                                                              # colonnes au pied de l'arche
        cyl((sx * 4.75, yA, zd), .32, 3.4, M['gold'], seg=8)
        cyl((sx * 4.75, yA, zd + 3.3), .42, .18, M['white'], seg=8)
        cyl((sx * 4.75, yA, zd), .42, .2, M['white'], seg=8)
    # couronne de plumes et soleil au sommet
    for i in range(7):
        a = (i / 6 - .5) * 1.4
        leaf((0, yA, zd + az + .1), a, 1.7 - abs(i - 3) * .15, .45, M[('fete1', 'fete2', 'fete3', 'fete4', 'pink', 'fete2', 'fete1')[i]], t=.05)
    ball((0, yA - .2, zd + az + .1), .45, M['gold'], seg=(8, 5), sc=(1, .4, 1))
    for sx in (-1, 1):                                                                              # projecteurs dorés au sol
        for k in range(2):
            x = sx * (2.0 + k * 1.2)
            cyl((x, -2.1, zd), .18, .12, M['gold'], seg=6); cyl((x, -2.1, zd + .12), .14, .3, M['iron'], seg=8); cyl((x, -2.1, zd + .42), .12, .02, M['light'], seg=8)
    rod((0, -1.2, zd), (0, -1.2, zd + 1.5), .014, M['gold']); ball((0, -1.22, zd + 1.55), .055, M['gold'], seg=(4, 3))   # micro d'or


# =====================================================================================
# Décor de rue : une travée (2 poteaux à x = ±5)
# =====================================================================================
def fanions_palmes(M):
    """deux perches de bambou à houppette de palmes, corde de fibre, fanions en feuilles tressées (palme/paille) et fleurs."""
    for sx in (-1, 1):
        cyl((sx * 5, 0, 0), .08, 5.9, M['bamboo'], seg=6, r2=.06)
        for z in (1.5, 3.0, 4.5): cyl((sx * 5, 0, z), .09, .06, M['wood_light'], seg=6)              # nœuds
        for k in range(5): slab((sx * 5, 0, 5.85), (sx * 5 + .7 * math.cos(k * 1.256), .7 * math.sin(k * 1.256), 5.4), .2, .03, M['palm'])
    line(-5, 5, 0, 5.75, .75, 12, M, r=.015)
    for q in range(12):
        x = -4.6 + q * .84; z = sagz(x, 5.75, .75, 5) - .02
        pennant(x, 0, z, .5, .62, M[('palm', 'thatch', 'basket')[q % 3]])
        if q % 3 == 1: flower((x, -.05, z - .05), M, ('pink', 'fete1')[q % 2], r=.09)


def guirlande_madras(M):
    """deux poteaux de bois peints vert colonial à pommeau, cordelette, carrés de madras et fanions alternés."""
    for sx in (-1, 1):
        box((sx * 5, 0, .2), (.26, .26, .4), M['pole'])
        cyl((sx * 5, 0, .4), .08, 5.4, M['pole'], seg=6, r2=.065)
        cyl((sx * 5, 0, 5.75), .1, .08, M['pole'], seg=6); ball((sx * 5, 0, 5.92), .1, M['gold'], seg=(6, 4))
        rod((sx * 5, 0, 5.6), (sx * 4.6, 0, 5.6), .02, M['iron'])
    line(-4.6, 4.6, 0, 5.6, .7, 12, M, r=.012, m='rope')
    for q in range(11):
        x = -4.2 + q * .84; z = sagz(x, 5.6, .7, 4.6) - .02
        if q % 2 == 0: madras((x, 0, z - .28), .6, .56, M)
        else: pennant(x, 0, z, .5, .55, M[('madras_r', 'madras_g')[q // 2 % 2]])


def guirlande_lumineuse(M):
    """deux mâts de métal sur platine, câble tendu d'ampoules (lamp) et, en dessous, une rangée de fanions (fete1–4)."""
    for sx in (-1, 1):
        box((sx * 5, 0, .03), (.4, .4, .06), M['metal'])
        cyl((sx * 5, 0, .06), .06, 5.84, M['metal'], seg=6)
        cyl((sx * 5, 0, 5.9), .09, .05, M['metal'], seg=6)
    line(-5, 5, 0, 5.8, .6, 12, M, r=.008, m='dark')
    for q in range(15):
        x = -4.55 + q * .65; z = sagz(x, 5.8, .6, 5)
        cyl((x, 0, z - .1), .025, .1, M['dark'], seg=4); bulb((x, 0, z - .16), M, .065)
    line(-5, 5, 0, 5.2, .9, 12, M, r=.006, m='dark')
    for q in range(12):
        x = -4.6 + q * .84; pennant(x, 0, sagz(x, 5.2, .9, 5) - .01, .42, .5, M[('fete1', 'fete2', 'fete3', 'fete4')[q % 4]])


def arche_or(M):
    """arche festive dorée enjambant la rue : 2 colonnes à socle blanc, arc doré bordé d'ampoules, médaillon soleil (light),
    tentures dorées et fanions sous l'arc."""
    for sx in (-1, 1):
        box((sx * 5, 0, .3), (.7, .7, .6), M['white'])
        cyl((sx * 5, 0, .6), .22, 4.4, M['gold'], seg=8)
        box((sx * 5, 0, 5.1), (.6, .6, .2), M['white'])
    n = 12; ax, az = 5.0, 2.4; z0 = 5.2
    pts = [(ax * math.cos(math.pi * i / n), 0, z0 + az * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for a, b in zip(pts, pts[1:]): slab(a, b, .4, .25, M['gold'])
    for i in range(n + 1):
        p = pts[i]; bulb((p[0] * .985, -.16, p[2] + .05), M, .07)
    cyl((0, -.05, z0 + az), .55, .12, M['gold'], seg=10, axis='Y')                                  # médaillon
    cyl((0, -.12, z0 + az), .42, .03, M['light'], seg=10, axis='Y')
    for i in range(8):
        a = 2 * math.pi * i / 8
        leaf((.55 * math.sin(a), 0, z0 + az + .55 * math.cos(a)), a, .45, .2, M['gold'], t=.05)
    for sx in (-1, 1):                                                                              # tentures
        slab((sx * 4.7, 0, 5.15), (sx * 3.4, 0, 6.6), .12, .03, M['fete1'])
        slab((sx * 4.7, -.05, 5.15), (sx * 4.75, -.05, 3.3), .5, .03, M['gold'])
    line(-4.7, 4.7, 0, 5.15, .5, 10, M, r=.008, m='gold')
    for q in range(10):
        x = -4.2 + q * .93; pennant(x, 0, sagz(x, 5.15, .5, 4.7) - .01, .45, .5, M[('fete1', 'fete2', 'fete3', 'fete4')[q % 4]])


# =====================================================================================
# Fin d'année (remplace XMAS : Ø ≈ 5,2 m, ≈ 8,7 m de haut)
# =====================================================================================
def sapin_cases(M):
    """cocotier de Noël : tronc annelé, palmes, calebasses peintes pendues, rubans (fete) enroulés, étoile de palme tressée,
    couronne de pierres au pied."""
    H = 7.2; pts = [(.25 * math.sin(t * 1.4) * t, 0, H * t) for t in [i / 7 for i in range(8)]]
    for k, (a, b) in enumerate(zip(pts, pts[1:])):
        r0 = .28 - .1 * k / 7
        cyl(a, r0, Vector(b).z - Vector(a).z + .02, M['wood' if k % 2 else 'wood_dark'], seg=8, r2=r0 - .015)
    top = Vector(pts[-1])
    for i in range(9):                                                                              # palmes
        a = 2 * math.pi * i / 9; d = Vector((math.cos(a), math.sin(a), 0))
        p0 = top; p1 = top + d * 1.2 + Vector((0, 0, .35)); p2 = top + d * 2.2 + Vector((0, 0, -.1)); p3 = top + d * 2.8 + Vector((0, 0, -.9))
        for q0, q1, w in ((p0, p1, .55), (p1, p2, .6), (p2, p3, .4)): slab(q0, q1, w, .03, M['palm'])
        if i % 2 == 0:                                                                               # calebasse pendue
            c = p2 + Vector((0, 0, -.7)); rod(p2, c + Vector((0, 0, .2)), .008, M['rope'])
            ball(c, .2, M[('fruitG', 'basket', 'fete1', 'fete2', 'fruitG')[i // 2]], seg=(6, 4), sc=(1, 1, 1.15))
    for k in range(3): ball(top + Vector((.15 * math.cos(k * 2.1), .15 * math.sin(k * 2.1), -.3)), .18, M['fruitG'], seg=(6, 4))   # cocos
    for j, m in enumerate(('fete1', 'fete2')):                                                     # rubans en spirale
        sp = []
        for i in range(17):
            t = i / 16; a = t * 4 * math.pi + j * math.pi; z = .6 + t * (H - 1.4); r = .3 - .1 * t
            sp.append((.25 * math.sin(z / H * 1.4) * z / H + r * math.cos(a), r * math.sin(a), z))
        for a, b in zip(sp, sp[1:]): slab(a, b, .09, .02, M[m])
    star = []
    for i in range(10):
        a = math.pi / 2 + math.pi * i / 5; r = .55 if i % 2 == 0 else .22; star.append((top.x + r * math.cos(a), top.z + .7 + r * math.sin(a)))
    prism_xz(star, -.04, .04, M['thatch'])
    for i in range(10):                                                                             # pierres au pied
        a = 2 * math.pi * i / 10; ball((1.0 * math.cos(a), 1.0 * math.sin(a), .11), .2, M['stone'], seg=(5, 3), sc=(1, 1, .55))
    for i in range(4):                                                                              # cadeaux en paniers
        a = .6 + i * 1.57; lathe((1.6 * math.cos(a), 1.6 * math.sin(a), 0), [(.2, 0), (.26, .28), (.24, .3)], M['basket'], seg=6, smooth=False)
        ball((1.6 * math.cos(a), 1.6 * math.sin(a), .28), .2, M[('fruitR', 'fruitY', 'fruitG', 'fruitR')[i]], seg=(6, 3), sc=(1, 1, .5))


def sapin_colonial(M):
    """sapin de bois sculpté : 5 étages festonnés (bois clair, filet rouge), boules de bois peint, bougies (flame), étoile dorée,
    bac de bois cerclé."""
    lathe((0, 0, 0), [(.75, 0), (.8, .65), (.85, .7), (.85, .75), (1e-7, .75)], M['wood'], seg=8, smooth=False, rot=math.pi / 8)   # bac
    for z in (.15, .55): cyl((0, 0, z), .83, .06, M['iron'], seg=8)
    cyl((0, 0, .75), .22, 1.0, M['wood_dark'], seg=6)
    tiers = [(1.6, 2.5, 2.0), (3.0, 2.05, 1.8), (4.25, 1.6, 1.6), (5.4, 1.15, 1.4), (6.45, .7, 1.2)]
    for k, (z, R, h) in enumerate(tiers):
        lathe((0, 0, z), [(R * .2, 0), (R, .02), (R * .95, .12), (R * .25, h), (1e-7, h + .02)], M['wood_light' if k % 2 == 0 else 'wood'], seg=8,
              smooth=False, rot=k * .4)
        lathe((0, 0, z - .02), [(R * .97, 0), (R * 1.02, .03), (R * .97, .08)], M['red'], seg=8, smooth=False, rot=k * .4)
        nb = 4 if k < 3 else 3
        for i in range(nb):                                                                         # boules de bois peint
            a = 2 * math.pi * (i + .5) / nb + k * .4
            ball((R * .93 * math.cos(a), R * .93 * math.sin(a), z - .16), .13, M[('red', 'gold', 'green', 'white')[(i + k) % 4]], seg=(6, 3))
        if k < 4:
            for i in range(3):                                                                      # bougies
                a = 2 * math.pi * i / 3 + k * .9; x, y = R * .75 * math.cos(a), R * .75 * math.sin(a)
                cyl((x, y, z + .08), .04, .2, M['white'], seg=5)
                lathe((x, y, z + .28), [(.03, 0), (.035, .05), (1e-7, .14)], M['flame'], seg=4)
    star = []
    zt = tiers[-1][0] + tiers[-1][2] + .45
    for i in range(10):
        a = math.pi / 2 + math.pi * i / 5; r = .5 if i % 2 == 0 else .2; star.append((r * math.cos(a), zt + r * math.sin(a)))
    prism_xz(star, -.05, .05, M['gold'])


def sapin_or(M):
    """grand sapin doré de l'âge d'or (≈ 10,5 m) : 6 étages dorés, guirlande d'ampoules en spirale (lamp), grosses boules
    colorées, étoile lumineuse (light), socle doré et cadeaux."""
    lathe((0, 0, 0), [(1.4, 0), (1.4, .4), (1.2, .5), (1e-7, .5)], M['white'], seg=10, smooth=False)
    cyl((0, 0, .5), .3, 1.0, M['gold'], seg=8)
    tiers = [(1.3, 3.0, 2.6), (2.9, 2.55, 2.4), (4.4, 2.1, 2.2), (5.8, 1.65, 2.0), (7.1, 1.2, 1.8), (8.3, .75, 1.5)]
    for k, (z, R, h) in enumerate(tiers):
        lathe((0, 0, z), [(R * .2, 0), (R, .05), (R * .25, h), (1e-7, h + .02)], M['gold'], seg=10, rot=k * .3)
    sp = []
    for i in range(34):
        t = i / 33; z = 1.4 + t * 8.0; R = 3.0 - t * 2.35 + .05; a = t * 9 * math.pi
        sp.append((R * .92 * math.cos(a), R * .92 * math.sin(a), z))
    for p in sp: bulb(p, M, .085)
    for k, (z, R, h) in enumerate(tiers[:5]):                                                       # grosses boules
        for i in range(4 if k < 3 else 3):
            a = 2 * math.pi * i / 4 + k
            ball((R * .97 * math.cos(a), R * .97 * math.sin(a), z - .05), .22, M[('fete1', 'fete4', 'white', 'fete3', 'pink')[(i + k) % 5]], seg=(5, 3))
    star = []
    zt = 10.25
    for i in range(10):
        a = math.pi / 2 + math.pi * i / 5; r = .75 if i % 2 == 0 else .3; star.append((r * math.cos(a), zt + r * math.sin(a)))
    prism_xz(star, -.08, .08, M['light'])
    for i, (a, s) in enumerate(((.4, .6), (1.3, .45), (2.6, .55), (3.7, .5), (5.0, .65))):         # cadeaux au pied
        x, y = 2.1 * math.cos(a), 2.1 * math.sin(a)
        box((x, y, s / 2), (s, s, s), M[('fete1', 'fete4', 'white', 'fete3', 'gold')[i]], rz=a)
        box((x, y, s / 2), (s * 1.02, .08, s * 1.02), M['gold' if i != 4 else 'red'], rz=a)


# =====================================================================================
# Musique et fête chez soi
# =====================================================================================
def tambour_ka(M):
    """tambour ka du gwoka, couché comme on le joue (à califourchon) : fût de rhum cerclé, peau vers -Y relevée sur une cale,
    cordes et chevilles de tension ; à côté, un chacha (hochet en calebasse) et un tibwa (2 baguettes)."""
    s = L.P.__len__()
    ka((0, 0, 0), M, 1.15)
    xform(s, Matrix.Translation((0, .1, .36)) @ Matrix.Rotation(math.pi / 2 - .12, 4, 'X') @ Matrix.Translation((0, 0, -.42)))
    box((0, -.3, .07), (.4, .12, .14), M['wood_dark'])                                              # cale
    lathe((.6, -.3, 0), [(.12, 0), (.15, .06), (.1, .1)], M['basket'], seg=6, smooth=False)        # chacha posé
    ball((.6, -.3, .2), .1, M['fruitG'], seg=(6, 4)); rod((.6, -.3, .28), (.6, -.3, .5), .015, M['wood'])
    for dx in (-.06, .06): rod((-.55 + dx, -.35, .02), (-.5 + dx, .05, .02), .012, M['wood_light'], seg=4)   # tibwa


def table_buffet(M):
    """table de fête : nappe madras, feuille de bananier, marmite de colombo, plat d'accras, bokits, fruits, rhum, bol de punch,
    verres de ti-punch."""
    W, D, H = 2.4, .9, .78
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * (W / 2 - .1), sy * (D / 2 - .08), H / 2), (.07, .07, H), M['wood_dark'])
    box((0, 0, H), (W, D, .04), M['wood'])
    box((0, 0, H + .025), (W + .1, D + .1, .01), M['madras_y'])                                     # nappe madras
    for f in (-.38, -.13, .13, .38): box((f * W, 0, H + .028), (.16, D + .12, .012), M['madras_r'])
    box((0, -D / 2 - .055, H - .12), (W + .1, .01, .27), M['madras_y'])
    for f in (-.38, -.13, .13, .38): box((f * W, -D / 2 - .06, H - .12), (.16, .01, .27), M['madras_r'])
    box((0, -D / 2 - .065, H - .2), (W + .1, .01, .04), M['madras_g'])
    box((0, .05, H + .036), (1.8, .5, .006), M['palm'])                                             # feuille de bananier
    lathe((-.7, .05, H + .04), [(.16, 0), (.2, .05), (.21, .2), (.23, .22), (.2, .22)], M['dark'], seg=8, smooth=False)   # marmite
    ball((-.7, .05, H + .22), .19, M['curry'], seg=(8, 3), sc=(1, 1, .12))
    for sx in (-1, 1): rod((-.7 + sx * .2, .05, H + .2), (-.7 + sx * .27, .05, H + .2), .015, M['dark'])
    lathe((-.15, -.05, H + .04), [(.12, 0), (.22, .03), (.24, .04)], M['white'], seg=10, smooth=False)   # plat d'accras
    for i in range(7):
        a = i * .9; r = .12 if i else 0; ball((-.15 + r * math.cos(a), -.05 + r * math.sin(a), H + .1), .05, M['accras'], seg=(5, 3))
    lathe((.4, .1, H + .04), [(.12, 0), (.2, .03), (.22, .04)], M['white'], seg=10, smooth=False)  # bokits
    for i in range(3):
        x = .32 + i * .09; ball((x, .1, H + .1), .085, M['basket'], seg=(6, 3), sc=(1, 1, .55)); box((x, .1, H + .1), (.15, .15, .02), M['fruitG'])
    L.fruit_basket(.9, .18, H + .04, M, ('fruitY', 'fruitR', 'fruitG'), r=.17)
    lathe((.95, -.22, H + .04), [(.04, 0), (.045, .2), (.02, .26), (.015, .32), (1e-7, .32)], M['glass'], seg=6)   # rhum
    lathe((-.45, -.3, H + .04), [(.06, 0), (.16, .1), (.18, .14), (.17, .14)], M['glass'], seg=8, smooth=False)   # bol de punch
    ball((-.45, -.3, H + .14), .16, M['orange'], seg=(8, 3), sc=(1, 1, .12))
    for i in range(4): cyl((.55 + i * .1, -.3, H + .04), .025, .07, M['glass'], seg=5)            # verres de ti-punch
    ball((.18, -.32, H + .07), .035, M['fruitG'], seg=(4, 3))                                       # citron vert


def sono_moderne(M):
    """sono de soirée : 2 enceintes sur trépied, table pliante avec contrôleur DJ (écran light), ordinateur et casque, câbles."""
    for sx in (-1, 1):
        x = sx * 1.45
        for k in range(3):
            a = 2 * math.pi * k / 3 + math.pi / 2; rod((x + .45 * math.cos(a), .45 * math.sin(a), 0), (x, 0, .9), .015, M['iron'])
        rod((x, 0, .9), (x, 0, 1.45), .022, M['metal'], seg=6)
        box((x, 0, 1.85), (.5, .45, .8), M['dark'])
        cyl((x, -.23, 1.72), .19, .02, M['metal'], seg=10, axis='Y'); cyl((x, -.24, 1.72), .07, .02, M['iron'], seg=6, axis='Y')
        cyl((x, -.23, 2.1), .07, .02, M['metal'], seg=8, axis='Y')
        box((x, -.226, 1.5), (.3, .01, .03), M['light'])
    for sx in (-1, 1):
        rod((sx * .55, -.2, 0), (sx * .55, .2, .74), .015, M['metal']); rod((sx * .55, .2, 0), (sx * .55, -.2, .74), .015, M['metal'])
    box((0, 0, .76), (1.3, .6, .04), M['white'])
    box((0, -.04, .82), (.8, .4, .08), M['dark'])                                                    # contrôleur
    for sx in (-.25, .25): cyl((sx, -.04, .86), .12, .015, M['metal'], seg=10)
    box((0, -.04, .865), (.18, .25, .01), M['light'])
    box((.45, .1, .79), (.32, .22, .02), M['metal']); box((.45, .2, .91), (.32, .02, .22), M['light'], rx=-.25)   # ordinateur
    lathe((-.48, .15, .78), [(.08, 0), (.09, .04), (.06, .06)], M['iron'], seg=6, smooth=False)    # casque
    path([(-.3, .2, .78), (-.8, .25, .3), (-1.45, .1, .02)], .008, M['dark'])                       # câbles
    path([(.3, .2, .78), (.9, .25, .3), (1.45, .1, .02)], .008, M['dark'])


# =====================================================================================
ITEMS = [('char_cases', char_cases), ('char_colonial', char_colonial), ('char_moderne', char_moderne), ('char_or', char_or),
         ('scene_cases', scene_cases), ('scene_colonial', scene_colonial), ('scene_moderne', scene_moderne), ('scene_or', scene_or),
         ('fanions_palmes', fanions_palmes), ('guirlande_madras', guirlande_madras), ('guirlande_lumineuse', guirlande_lumineuse),
         ('arche_or', arche_or), ('sapin_cases', sapin_cases), ('sapin_colonial', sapin_colonial), ('sapin_or', sapin_or),
         ('tambour_ka', tambour_ka), ('table_buffet', table_buffet), ('sono_moderne', sono_moderne)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 6) * 14.0, (i // 6) * 14.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        zmin = min(v.co.z for v in me.vertices)
        print('%-20s %5d tris  dims %s  zmin %.2f' % (name, tris, tuple(round(v, 2) for v in o.dimensions), zmin))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'fetes.glb'), objs)


if __name__ == '__main__':
    build()
