# Discolife — meubles des intérieurs de maison selon l'âge de la ville (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/interieurs.py        → public/models/interieurs.glb
#           python3 tools/blender/lite.py interieurs   → public/models/interieurs_lite.glb (version téléphones)
# Remplacent les meubles CODE de buildInterior (public/ville3d.js), aux mêmes gabarits (x × z du jeu = X × Y de Blender) :
#   lit (toutes étapes, emprise 2 × 2,6, tête contre le mur du fond) : lit_natte (cases : kabann de bambou, natte, traversin,
#     moustiquaire suspendue), lit_colonial (lit à baldaquin en acajou, ciel de lit et voilages), lit_moderne (lit plateforme,
#     tête de lit rembourrée), lit_or (lit capitonné doré) ;
#   canapé (étape ≥ 3, 2,6 × 1,1) : hamac_int (cases, hamac entre deux poteaux), berceuse (colonial : deux fauteuils à bascule
#     créoles cannés et un guéridon), canape (moderne), canape_or (velours, pieds et filets dorés) ;
#   télé + meuble (étape ≥ 3, meuble 2 × 0,4, écran 1,8 × 1 de y = 1,2 à 2,2) : coffre_bois (cases, coffre cerclé de fer),
#     phonographe (colonial : commode d'acajou et gramophone à pavillon), tele (moderne, écran light), ecran_geant (or, light) ;
#   table + 2 tabourets (toutes étapes, table 1,2 × 0,8 × 0,75, tabourets à x = ±0,8) : table_basse_cases (table basse de
#     planches + 2 ti-bancs), table_acajou (table seule) + chaise_paillee (à poser ×2 à x = ±0,8, tournée vers la table),
#     table_moderne et table_or (table + 2 chaises incluses, emprise ≈ 2,1 × 0,8) ;
#   cuisine (étape ≥ 4, plan 3 × 0,65 × 0,95 + frigo 0,8 × 0,7 × 1,8) : canari (cases : jarre d'eau en terre, couvercle,
#     louche-calebasse, petit canari sur trois pierres), armoire_creole (colonial, 1,4 × 0,6 × 2,2), cuisine_moderne (plan de
#     3 m avec évier, plaques, meubles hauts, hotte et colonne frigo à +X, sert aussi à l'âge d'or) ;
#   lampe (PointLight du plafond, pas de géométrie aujourd'hui) : lampe_huile (flame), lampe_petrole (lamp) — à poser sur la
#     table, lampe_design (lampadaire trépied, light), lustre_or (lustre suspendu sous le plafond de 3 m, lamp) ;
#   meuble noir des villas (étape ≥ 6, 1,6 × 0,7) : piano (or : piano demi-queue laqué noir et banquette, ≈ 1,5 × 2,3).
# Repère (identique à civique.py / fetes.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF) ; origine = centre de
#   l'emprise au sol (z = 0) ; façade / assise / pied du lit vers -Y de Blender (= +z dans le jeu, vers la porte).
#   NB : la télé et la cuisine sont aujourd'hui contre le mur de la porte (z = D/2) et regardent -z : tourner tele, phonographe,
#   ecran_geant, cuisine_moderne et coffre_bois de π à cet endroit (la colonne frigo de cuisine_moderne passe alors côté -x,
#   dans l'angle où est le frigo codé). Le lustre a son origine au sol : il pend de z = 2,05 à 3,0 (haut des murs).
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de fetes.py (wood*, bamboo, rope, white, gold, metal,
#   dark, glass, madras_y/r/g…) + acajou, natte, tulle (voilage semi-transparent), terre (canari), paille (cannage), tissu
#   (canapé teintable, violet comme le canapé codé), couverture (dessus de lit teintable, bleu comme le codé), drap, cuisine
#   (façades), plan (plan de travail), laque (noir laqué), velours (canapé or), marble ;
#   lumineux : flame (lampe à huile), lamp (lampe à pétrole, lustre), light (écrans, lampadaire).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
import fetes as F
from life import box, cyl, rod, path, ball, lathe, sheet, prism_yz
from meteo import prism_xz


def materials():
    M = F.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(acajou=c('acajou', '#6b2e1c', .45), natte=c('natte', '#d6bd84', .95), terre=c('terre', '#b0603a', .9),
             paille=c('paille', '#d9b66a', .9), tissu=c('tissu', '#5b4a9e', .9), couverture=c('couverture', '#3b7bff', .9),
             drap=c('drap', '#f7f4ec', .9), cuisine=c('cuisine', '#f4f1ea', .5), plan=c('plan', '#3a3a3a', .4),
             laque=c('laque', '#111111', .12, .1), velours=c('velours', '#1f5f5b', .95), marble=c('marble', '#f4f1ea', .35))
    t = c('tulle', '#f6f4ee', .9)                                  # voilage : semi-transparent (alphaMode BLEND dans le GLB)
    b = t.node_tree.nodes.get('Principled BSDF'); b.inputs['Alpha'].default_value = .4
    try: t.surface_render_method = 'BLENDED'
    except AttributeError: t.blend_method = 'BLEND'
    M['tulle'] = t
    return M


# ------------------------------------------------------------------ aides
def xform(start, m4):
    for o in L.P[start:]: o.data.transform(m4)


def prism_xy(pts, z0, z1, m):
    """profil (x, y) extrudé selon Z de z0 à z1 (caisse du piano)."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); L.add(bm, m)


def post(x, y, h, r, m, seg=6):
    """pied / colonne tournée : renflements de tourneur."""
    lathe((x, y, 0), [(r * .8, 0), (r, h * .08), (r * .7, h * .14), (r * 1.15, h * .3), (r * .65, h * .45), (r * .75, h * .9),
                      (r * 1.1, h * .95), (r * .5, h), (1e-7, h)], m, seg=seg)


def pillow(c, s, m, sc=None):
    ball(c, 1.0, m, seg=(8, 4), sc=sc or (s[0] / 2, s[1] / 2, s[2] / 2))


def chair_rock(x, M):
    """berceuse créole (face -Y) : patins courbes, pieds et accoudoirs d'acajou, assise et dossier cannés."""
    for sx in (-1, 1):
        xx = x + sx * .25
        path([(xx, .44 * t - .04, .03 + .075 * t * t) for t in (-1, -.5, 0, .5, 1)], .022, M['acajou'])     # patins
        rod((xx, -.2, .04), (xx, -.22, .64), .022, M['acajou'], seg=6)                                     # pied avant
        rod((xx, .2, .04), (xx, .34, 1.12), .024, M['acajou'], seg=6)                                      # montant de dossier
        rod((xx, -.28, .64), (xx, .27, .66), .03, M['acajou'])                                             # accoudoir
        box((xx, -.29, .66), (.07, .08, .03), M['acajou'])
    box((x, 0, .42), (.5, .46, .04), M['paille'], rx=-.08)                                                 # assise cannée
    box((x, 0, .42), (.54, .5, .03), M['acajou'], rx=-.08)
    box((x, .27, .8), (.46, .025, .5), M['paille'], rx=-.25)                                               # dossier canné
    rod((x - .26, .335, 1.1), (x + .26, .335, 1.1), .03, M['acajou'])                                      # traverse haute
    rod((x - .25, -.2, .2), (x + .25, -.2, .2), .014, M['acajou']); rod((x - .25, .2, .2), (x + .25, .2, .2), .014, M['acajou'])


def chair_simple(x, y, M, face=0.0, seat='paille', frame='acajou', back='ladder'):
    """chaise (dossier vers +Y avant rotation), tournée de face autour de son centre puis posée en (x, y)."""
    s = len(L.P); fr = M[frame]
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * .19, sy * .19, 0), .022, .45, fr, seg=6)
        cyl((sx * .19, .19, .45), .022, .5, fr, seg=6)
    box((0, 0, .46), (.46, .46, .05), M[seat])
    if back == 'ladder':
        for z in (.62, .76, .9): box((0, .19, z), (.4, .03, .07), fr)
    else:
        box((0, .2, .75), (.42, .04, .38), M[back])
    for sx in (-1, 1): rod((sx * .19, -.19, .15), (sx * .19, .19, .15), .012, fr)
    xform(s, Matrix.Translation((x, y, 0)) @ Matrix.Rotation(face, 4, 'Z'))


def flame(c, M, h=.12, r=.03):
    lathe(c, [(r, 0), (r * 1.1, h * .3), (r * .5, h * .7), (1e-7, h)], M['flame'], seg=6)


# =====================================================================================
# Âge des cases (niv. 1–2)
# =====================================================================================
def lit_natte(M):
    """kabann : plate-forme basse de bambou sur pieux, natte tressée, traversin, couverture madras pliée ; moustiquaire suspendue
    à un anneau (cordelette jusqu'au plafond), pan avant relevé."""
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * .88, sy * 1.18, 0), .05, .28, M['wood_dark'], seg=6)
        rod((sx * .88, -1.25, .3), (sx * .88, 1.25, .3), .045, M['bamboo'], seg=6)
    for sy in (-1, 1): rod((-.93, sy * 1.18, .3), (.93, sy * 1.18, .3), .04, M['bamboo'], seg=6)
    for k in range(9): rod((-.86 + k * .215, -1.22, .35), (-.86 + k * .215, 1.22, .35), .05, M['bamboo'], seg=5)   # lattes
    box((0, 0, .41), (1.75, 2.3, .03), M['natte'])                                                         # natte
    for k in range(5): box((0, -.92 + k * .46, .427), (1.75, .06, .005), M['basket'])                       # tresse
    cyl((0, .95, .5), .11, 1.2, M['drap'], seg=8, axis='X')                                                 # traversin
    box((0, -.78, .45), (1.3, .5, .06), M['madras_y'])                                                      # couverture pliée
    for f in (-.3, .3): box((f, -.78, .45), (.12, .51, .065), M['madras_r'])
    box((0, -.78, .45), (1.31, .08, .07), M['madras_g'])
    # moustiquaire : ciel carré à 2,0 m, voile évasé jusqu'au bord de la kabann, pan avant relevé en rouleau
    zt, zb = 2.0, .45
    top = [(-.55, -.85), (.55, -.85), (.55, .85), (-.55, .85)]; bot = [(-.98, -1.28), (.98, -1.28), (.98, 1.28), (-.98, 1.28)]
    for i in (1, 2, 3):                                                                                     # côtés et fond
        a, b = top[i], top[(i + 1) % 4]; A, B = bot[i], bot[(i + 1) % 4]
        sheet([[Vector((a[0], a[1], zt)), Vector((b[0], b[1], zt))], [Vector((A[0], A[1], zb)), Vector((B[0], B[1], zb))]], M['tulle'], t=.01)
    sheet([[Vector((-.55, -.85, zt)), Vector((.55, -.85, zt))], [Vector((-.62, -.95, zt - .45)), Vector((.62, -.95, zt - .45))]], M['tulle'], t=.01)
    cyl((0, -.97, zt - .5), .06, 1.3, M['tulle'], seg=6, axis='X')                                          # pan roulé
    box((0, 0, zt), (1.1, 1.7, .012), M['tulle'])
    path([(x, y, zt) for x, y in top + top[:1]], .012, M['bamboo'])
    for x, y in top: rod((x, y, zt), (0, 0, 2.35), .006, M['rope'])
    rod((0, 0, 2.35), (0, 0, 3.0), .008, M['rope'])
    lathe((0, 0, 2.33), [(.05, 0), (.05, .03)], M['bamboo'], seg=6, smooth=False)


def coffre_bois(M):
    """coffre de bois cerclé de fer (le trousseau de la case), couvercle bombé, poignées et moraillon ; calebasse posée dessus."""
    W, D, H = 1.2, .55, .5
    box((0, 0, H / 2 + .04), (W, D, H), M['wood'])
    for sx in (-1, 1):
        for sy in (-1, 1): box((sx * (W / 2 - .05), sy * (D / 2 - .05), .02), (.1, .1, .05), M['wood_dark'])
    prism_yz([(-D / 2, 0), (D / 2, 0), (D / 2, .06), (D * .3, .12), (0, .14), (-D * .3, .12), (-D / 2, .06)],
             -W / 2, W / 2, M['wood_light'])
    xform(len(L.P) - 1, Matrix.Translation((0, 0, H + .04)))
    for f in (-.38, 0, .38):                                                                                # cerclages
        box((f * W, 0, H / 2 + .04), (.05, D + .02, H + .01), M['iron'])
        prism_yz([(-D / 2 - .01, 0), (D / 2 + .01, 0), (D / 2 + .01, .07), (0, .155), (-D / 2 - .01, .07)], f * W - .025, f * W + .025, M['iron'])
        xform(len(L.P) - 1, Matrix.Translation((0, 0, H + .04)))
    box((0, -D / 2 - .01, H - .02), (.08, .02, .14), M['iron'])                                             # moraillon
    for sx in (-1, 1): rod((sx * (W / 2 + .02), -.1, H * .7), (sx * (W / 2 + .02), .1, H * .7), .012, M['iron'])
    ball((.3, 0, H + .25), .14, M['fete3'], seg=(8, 5), sc=(1, 1, .8))                                       # calebasse
    ball((-.25, .05, H + .2), .08, M['basket'], seg=(6, 3), sc=(1.5, 1, .5))


def table_basse_cases(M):
    """table basse de planches brutes sur pieds fourchus + deux ti-bancs (tabourets) à x = ±0,8 comme les tabourets codés."""
    H = .42
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * .42, sy * .25, 0), .04, H - .04, M['wood_dark'], seg=5)
        box((sx * .42, 0, H - .07), (.06, .58, .05), M['wood_dark'])
    for k in range(3): box((0, -.22 + k * .22, H - .02), (1.05, .2, .04), M['wood_light'])
    ball((.15, .05, H + .06), .09, M['fruitY'], seg=(6, 3)); ball((-.05, -.05, H + .05), .07, M['fruitR'], seg=(6, 3))
    lathe((-.3, .08, H), [(.06, 0), (.12, .05), (.13, .07)], M['fete3'], seg=8, smooth=False)               # coui (demi-calebasse)
    for sx in (-1, 1):                                                                                      # ti-bancs
        x = sx * .82
        box((x, 0, .28), (.36, .32, .05), M['wood_light'])
        for dx in (-1, 1):
            for dy in (-1, 1): rod((x + dx * .13, dy * .11, 0), (x + dx * .11, dy * .09, .26), .022, M['wood_dark'])


def canari(M):
    """canari de terre : grande jarre d'eau couverte d'une planchette et d'une louche-calebasse, sur un billot ; à côté, un
    petit canari de cuisson sur trois pierres et un pilon dans son mortier."""
    cyl((-.2, 0, 0), .26, .12, M['wood_dark'], seg=8)
    lathe((-.2, 0, .12), [(.12, 0), (.25, .1), (.31, .3), (.29, .48), (.2, .62), (.15, .66), (.17, .7), (.15, .7)], M['terre'], seg=10)
    for z in (.3, .4): lathe((-.2, 0, .12 + z), [(.315, 0), (.315, .015)], M['wood_dark'], seg=10, smooth=False)
    cyl((-.2, 0, .82), .2, .025, M['wood_light'], seg=8)
    lathe((-.2, .05, .845), [(.03, 0), (.09, .03), (.1, .06)], M['fete3'], seg=6, smooth=False)
    rod((-.2, .05, .85), (-.45, .2, .9), .012, M['wood'], seg=4)
    for i in range(3):                                                                                      # trois pierres
        a = 2 * math.pi * i / 3 + .3; ball((.4 + .17 * math.cos(a), .02 + .17 * math.sin(a), .08), .08, M['stone'], seg=(5, 3))
    lathe((.4, .02, .12), [(.1, 0), (.18, .08), (.17, .18), (.13, .22), (.14, .24)], M['terre'], seg=8)
    ball((.43, .0, .05), .05, M['flame'], seg=(5, 3), sc=(1, 1, .6))                                         # braises
    lathe((.12, -.25, 0), [(.07, 0), (.09, .2), (.1, .32), (.08, .32)], M['wood_dark'], seg=7, smooth=False)  # mortier
    rod((.12, -.25, .2), (.16, -.22, .62), .02, M['wood_light'], seg=5)


def lampe_huile(M):
    """lampe à huile de terre cuite (bobèche) sur sa soucoupe, mèche allumée (flame)."""
    lathe((0, 0, 0), [(.08, 0), (.1, .015), (.095, .025)], M['terre'], seg=8, smooth=False)
    lathe((0, 0, .02), [(.04, 0), (.07, .03), (.065, .06), (.03, .075), (.025, .09)], M['terre'], seg=8)
    rod((.03, 0, .06), (.085, 0, .085), .012, M['terre'], seg=4)                                            # bec
    rod((0, -.065, .05), (0, -.1, .08), .008, M['terre'], seg=4)
    cyl((.088, 0, .085), .005, .025, M['rope'], seg=4)
    flame((.088, 0, .105), M, h=.07, r=.016)


def hamac_int(M):
    """hamac d'intérieur à rayures tendu entre deux poteaux de case (2,6 m), coussin."""
    S = 2.5; ph = 1.9; hz = 1.35
    for sx in (-1, 1):
        x = sx * S / 2
        cyl((x, 0, 0), .07, ph, M['wood'], seg=6, r2=.06)
        rod((x, 0, hz + .05), (x, 0, hz - .05), .085, M['rope'])
    x0, x1 = -.85, .85; n = 8; sag = .5; w = .45
    for mname, y0, y1 in (('madras_r', -w, -w / 3), ('madras_y', -w / 3, w / 3), ('madras_g', w / 3, w)):
        grid = []
        for i in range(n + 1):
            t = i / n; x = x0 + (x1 - x0) * t; z = hz - .1 - sag * (1 - (2 * t - 1) ** 2); wid = .5 + .5 * math.sin(math.pi * t)
            grid.append([Vector((x, y * wid, z + .1 * (abs(y * wid) / w) ** 2)) for y in (y0, (y0 + y1) / 2, y1)])
        sheet(grid, M[mname], t=.02)
    for sx in (-1, 1):
        a = Vector((sx * (S / 2 - .08), 0, hz))
        for y in (-.22, 0, .22): rod(a, (sx * .86, y * .5, hz - .02 + .1 * (abs(y) / .45) ** 2), .007, M['rope'])
    box((-.45, 0, hz - .5), (.32, .24, .08), M['drap'], rz=.3)


# =====================================================================================
# Âge colonial (niv. 3–4)
# =====================================================================================
def lit_colonial(M):
    """lit à baldaquin en acajou : 4 colonnes tournées, tête de lit sculptée à fronton, pied de lit, ciel de lit à lambrequin,
    voilages noués aux colonnes, matelas, oreillers et courtepointe."""
    X, Y, H = .95, 1.25, 2.55
    for sx in (-1, 1):
        for sy in (-1, 1): post(sx * X, sy * Y, H, .06, M['acajou'])
        box((sx * X, 0, .38), (.06, 2.45, .16), M['acajou'])                                                # longs pans
    for sy in (-1, 1): box((0, sy * Y, .38), (1.84, .06, .16), M['acajou'])
    box((0, Y - .02, .95), (1.84, .05, .9), M['acajou'])                                                    # tête de lit
    prism_xz([(-.92, 0), (.92, 0), (.6, .18), (0, .32), (-.6, .18)], Y - .04, Y + .02, M['acajou']); xform(len(L.P) - 1, Matrix.Translation((0, 0, 1.4)))
    for f in (-.45, .45): box((f, Y - .05, .95), (.6, .02, .55), M['wood_dark'])                            # panneaux
    box((0, -Y + .02, .62), (1.84, .05, .35), M['acajou'])                                                  # pied de lit
    box((0, 0, .58), (1.8, 2.4, .26), M['drap'])                                                            # matelas
    box((0, -.35, .62), (1.86, 1.75, .22), M['couverture'])                                                 # courtepointe
    box((0, -.35, .73), (1.84, 1.7, .03), M['couverture'])
    for f in (-.45, .45): pillow((f, .95, .78), (.7, .4, .2), M['drap'])
    for sy in (-1, 1): box((0, sy * Y, H), (2.04, .08, .08), M['acajou'])                                   # ciel de lit
    for sx in (-1, 1): box((sx * X, 0, H), (.08, 2.6, .08), M['acajou'])
    box((0, 0, H + .045), (1.98, 2.58, .02), M['tulle'])
    for sy in (-1, 1): box((0, sy * (Y + .05), H - .1), (2.0, .015, .22), M['drap'])                          # lambrequin
    for sx in (-1, 1): box((sx * (X + .05), 0, H - .1), (.015, 2.6, .22), M['drap'])
    for sx in (-1, 1):                                                                                      # voilages noués
        for sy in (-1, 1):
            x, y = sx * (X - .03), sy * (Y - .03)
            lathe((x, y, .7), [(.06, 0), (.1, .35), (.06, .7), (.09, .95), (.2, H - .9), (.16, H - .75)], M['tulle'], seg=6)
            cyl((x, y, 1.38), .1, .05, M['madras_r'], seg=6)
    for sx in (-1, 1):
        for sy in (-1, 1): ball((sx * X, sy * Y, H + .1), .06, M['acajou'], seg=(6, 3))


def armoire_creole(M):
    """armoire créole en acajou : socle à pieds boules, deux portes à panneaux moulurés, médaillon central, corniche à fronton
    chantourné, entrées de serrure en laiton."""
    W, D, H = 1.4, .6, 2.1
    for sx in (-1, 1):
        for sy in (-1, 1): ball((sx * (W / 2 - .08), sy * (D / 2 - .08), .06), .06, M['acajou'], seg=(6, 3))
    box((0, 0, .2), (W + .04, D + .04, .16), M['acajou'])
    box((0, 0, .2 + (H - .4) / 2 + .08), (W, D, H - .4), M['acajou'])
    box((0, 0, H - .08), (W + .1, D + .08, .1), M['acajou'])                                                # corniche
    box((0, 0, H - .015), (W + .14, D + .1, .04), M['wood_dark'])
    prism_xz([(-.6, 0), (.6, 0), (.4, .1), (.15, .12), (0, .2), (-.15, .12), (-.4, .1)], -D / 2 - .03, -D / 2 + .03, M['acajou'])
    xform(len(L.P) - 1, Matrix.Translation((0, 0, H + .005)))
    yf = -D / 2 - .012
    box((0, yf, 1.1), (.025, .02, 1.6), M['wood_dark'])                                                     # battement
    for sx in (-1, 1):
        x = sx * W / 4
        for z, h in ((.75, .7), (1.55, .65)):
            box((x, yf, z), (.54, .02, h), M['wood_dark']); box((x, yf - .01, z), (.46, .02, h - .08), M['acajou'])
        cyl((x, yf - .02, 1.18), .07, .015, M['wood_dark'], seg=8, axis='Y')                                # médaillon
        box((sx * .05, yf - .02, 1.12), (.02, .02, .06), M['gold'])                                         # entrées de serrure
    box((0, yf, .3), (W - .1, .02, .06), M['wood_dark'])


def berceuse(M):
    """deux berceuses créoles (fauteuils à bascule d'acajou, assise et dossier cannés) de part et d'autre d'un guéridon,
    emprise du canapé codé (2,6 × 1,1)."""
    for x in (-.8, .8): chair_rock(x, M)
    lathe((0, .05, 0), [(.16, 0), (.16, .03), (.04, .06), (.03, .45), (.05, .5), (.25, .52), (.25, .55), (1e-7, .55)], M['acajou'], seg=8)
    lathe((0, .05, .55), [(.05, 0), (.07, .1), (.03, .18), (.04, .2)], M['white'], seg=6)                  # vase
    for i in range(3): ball((.03 * math.cos(i * 2.1), .05 + .03 * math.sin(i * 2.1), .8), .045, M[('fete1', 'pink', 'fete2')[i]], seg=(5, 3))
    box((0, -.2, .565), (.3, .2, .015), M['madras_y'])                                                       # napperon


def table_acajou(M):
    """table d'acajou 1,2 × 0,8 × 0,76 : plateau mouluré, ceinture, 4 pieds tournés, napperon de dentelle et carafe."""
    H = .76
    for sx in (-1, 1):
        for sy in (-1, 1): post(sx * .52, sy * .32, H - .04, .035, M['acajou'])
    box((0, 0, H - .1), (1.1, .7, .1), M['acajou'])
    box((0, 0, H - .02), (1.2, .8, .04), M['acajou'])
    box((0, 0, H - .03), (1.22, .82, .02), M['wood_dark'])
    box((0, 0, H + .003), (.5, .4, .006), M['drap'])
    lathe((.05, 0, H), [(.05, 0), (.07, .06), (.06, .12), (.02, .18), (.025, .24), (.02, .24)], M['glass'], seg=8)
    for dx in (-.15, .22): lathe((dx, .12, H), [(.025, 0), (.03, .08), (.028, .08)], M['glass'], seg=6, smooth=False)


def chaise_paillee(M):
    """chaise paillée d'acajou à dossier à barrettes (face -Y : dossier côté +Y)."""
    chair_simple(0, 0, M)
    for sx in (-1, 1): ball((sx * .19, .19, .96), .03, M['acajou'], seg=(5, 3))
    for k in range(4): box((0, -.15 + k * .1, .487), (.46, .012, .004), M['basket'])                       # tresse de paille


def lampe_petrole(M):
    """lampe à pétrole de laiton : pied, réservoir de verre, molette, verre de lampe allumé (lamp) et globe tulipe."""
    lathe((0, 0, 0), [(.07, 0), (.075, .015), (.03, .04), (.025, .12), (.04, .14)], M['gold'], seg=8)
    lathe((0, 0, .14), [(.04, 0), (.08, .04), (.075, .09), (.03, .11)], M['glass'], seg=8)
    lathe((0, 0, .25), [(.035, 0), (.04, .03), (.03, .04)], M['gold'], seg=8, smooth=False)
    rod((.03, 0, .27), (.06, 0, .27), .008, M['gold'], seg=4)
    lathe((0, 0, .29), [(.025, 0), (.04, .04), (.02, .1), (.02, .16)], M['lamp'], seg=8)                    # verre allumé
    lathe((0, 0, .3), [(.05, 0), (.1, .05), (.095, .1), (.06, .12)], M['tulle'], seg=8)                     # globe tulipe


def phonographe(M):
    """commode basse d'acajou (meuble de la télé) et gramophone : caisse, plateau et disque, bras, grand pavillon de laiton."""
    W, D, H = 1.3, .45, .72
    for sx in (-1, 1):
        for sy in (-1, 1): post(sx * (W / 2 - .05), sy * (D / 2 - .05), .14, .03, M['acajou'])
    box((0, 0, .14 + (H - .14) / 2), (W, D, H - .14), M['acajou'])
    box((0, 0, H), (W + .04, D + .04, .03), M['wood_dark'])
    for k, z in enumerate((.3, .55)):
        box((0, -D / 2 - .01, z), (W - .1, .02, .2), M['wood_dark'])
        for sx in (-1, 1): ball((sx * .3, -D / 2 - .03, z), .02, M['gold'], seg=(5, 3))
    box((-.2, 0, H + .1), (.4, .38, .17), M['wood'])                                                        # caisse du gramophone
    cyl((-.2, 0, H + .185), .16, .01, M['dark'], seg=10)                                                    # disque
    cyl((-.2, 0, H + .195), .04, .005, M['red'], seg=6)
    rod((-.03, .14, H + .2), (-.15, -.05, H + .22), .008, M['gold'], seg=4)                                 # bras
    rod((-.03, .14, H + .19), (-.03, .14, H + .3), .015, M['gold'], seg=6)
    s = len(L.P)                                                                                            # pavillon
    lathe((0, 0, 0), [(.02, 0), (.03, .12), (.05, .25), (.09, .36), (.17, .44), (.3, .5), (.29, .51), (.16, .46),
                      (.08, .38), (.04, .26), (.015, .12)], M['gold'], seg=10)
    xform(s, Matrix.Translation((.02, .1, H + .3)) @ Matrix.Rotation(.75, 4, 'X') @ Matrix.Rotation(.3, 4, 'Y'))
    rod((-.03, .14, H + .3), (.02, .1, H + .3), .015, M['gold'], seg=6)
    box((.4, 0, H + .04), (.3, .3, .05), M['dark'])                                                         # pile de disques
    box((.4, 0, H + .07), (.3, .3, .01), M['red'])


# =====================================================================================
# Âge moderne (niv. 5–6)
# =====================================================================================
def lit_moderne(M):
    """lit plateforme bas en chêne clair, tête de lit rembourrée, couette (couverture), coussins, chevets intégrés."""
    box((0, 0, .14), (2.0, 2.5, .22), M['wood_light'])
    box((0, -.02, .02), (1.8, 2.3, .04), M['dark'])                                                         # socle en retrait
    box((0, 0, .36), (1.85, 2.3, .22), M['drap'])
    box((0, -.3, .4), (1.95, 1.75, .2), M['couverture'])
    box((0, -.3, .505), (1.93, 1.73, .02), M['couverture'])
    box((0, 1.24, .62), (2.0, .1, 1.0), M['tissu'])                                                         # tête de lit
    for f in (-.5, 0, .5): box((f, 1.18, .66), (.46, .04, .7), M['tissu'])
    for f in (-.45, .45): pillow((f, .95, .58), (.75, .38, .18), M['drap'])
    for f in (-.25, .25): pillow((f, .78, .58), (.45, .14, .32), M['madras_y'])
    box((0, -.7, .51), (1.95, .35, .03), M['plan'])                                                          # jeté de lit


def canape(M):
    """canapé 3 places (tissu teintable, violet du canapé codé) : socle, 3 coussins d'assise et de dossier, accoudoirs, pieds
    métal, deux coussins déco."""
    W, D = 2.6, 1.0
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * (W / 2 - .1), sy * (D / 2 - .1), 0), .025, .1, M['metal'], seg=6)
    box((0, 0, .25), (W, D, .3), M['tissu'])
    for k in range(3): box((-W / 2 + .2 + (W - .4) / 6 * (2 * k + 1), -.07, .46), ((W - .4) / 3 - .03, .78, .14), M['tissu'])
    box((0, D / 2 - .1, .65), (W, .2, .5), M['tissu'])
    for k in range(3): box((-W / 2 + .2 + (W - .4) / 6 * (2 * k + 1), D / 2 - .27, .7), ((W - .4) / 3 - .04, .16, .42), M['tissu'], rx=-.15)
    for sx in (-1, 1): box((sx * (W / 2 - .1), 0, .48), (.2, D, .36), M['tissu'])
    pillow((-.85, .15, .75), (.42, .14, .38), M['madras_y']); pillow((.85, .15, .75), (.42, .14, .38), M['white'])


def tele(M):
    """meuble télé bas (2 × 0,4) et téléviseur plat 1,8 × 1 fixé au mur de y = 1,2 à 2,2 (écran light), barre de son, box."""
    W, D = 2.0, .4
    box((0, 0, .27), (W, D, .4), M['white'])
    box((0, 0, .03), (W - .1, D - .05, .06), M['dark'])
    for sx in (-1, 0, 1): box((sx * .66, -D / 2 - .005, .27), (.62, .01, .34), M['wood_light'])
    box((0, D / 2 - .03, 1.7), (1.84, .06, 1.04), M['dark'])                                                # téléviseur
    box((0, D / 2 - .065, 1.7), (1.76, .012, .96), M['light'])
    box((0, D / 2 - .01, 1.2), (.3, .03, .3), M['iron'])                                                    # support mural
    box((0, -.02, .52), (.9, .1, .07), M['dark'])                                                           # barre de son
    box((.65, 0, .5), (.25, .18, .04), M['dark']); box((.7, -.091, .505), (.03, .005, .01), M['light'])
    lathe((-.7, 0, .47), [(.06, 0), (.07, .12), (.04, .2), (.045, .2)], M['green'], seg=6)                  # plante


def cuisine_moderne(M):
    """cuisine équipée de 3 m : meubles bas (façades « cuisine »), plan de travail, évier inox et mitigeur, plaques, four,
    meubles hauts, hotte, et colonne réfrigérateur en bout (+X). Sert aussi à l'âge d'or (teinter cuisine / plan)."""
    D = .62; xf = 1.1                                                                                       # colonne frigo à x = 1,1
    box((-.4, 0, .05), (2.2, D - .06, .1), M['dark'])
    box((-.4, 0, .5), (2.2, D, .8), M['cuisine'])
    box((-.4, -.015, .92), (2.24, D + .04, .05), M['plan'])
    for k in range(4):
        x = -1.5 + .275 + k * .55
        box((x, -D / 2 - .006, .5), (.53, .01, .76), M['cuisine']); box((x, -D / 2 - .02, .82), (.3, .02, .02), M['metal'])
    box((-1.0, -.03, .94), (.6, .4, .02), M['metal']); box((-1.0, -.03, .925), (.5, .32, .02), M['dark'])  # évier
    path([(-1.0, .17, .95), (-1.0, .17, 1.2), (-1.0, .0, 1.25)], .014, M['metal'], seg=5)
    box((.15, -.02, .95), (.6, .5, .01), M['dark'])                                                         # plaques
    for dx in (-.15, .15):
        for dy in (-.12, .1): cyl((.15 + dx, -.02 + dy, .955), .085, .004, M['iron'], seg=8)
    box((.15, -D / 2 - .012, .5), (.56, .01, .45), M['dark']); box((.15, -D / 2 - .016, .5), (.45, .01, .3), M['glass'])   # four
    for k in range(4): box((-1.5 + .275 + k * .55, .14, 1.85), (.53, .34, .7), M['cuisine'])                # meubles hauts
    box((-.4, .14, 1.47), (2.2, .34, .04), M['light'])                                                      # bandeau LED sous meubles
    box((.15, .02, 1.42), (.6, .5, .12), M['metal'])                                                        # hotte
    box((xf, 0, 1.0), (.8, D + .04, 2.0), M['metal'])                                                       # colonne frigo
    for z, h in ((.62, 1.2), (1.6, .74)): box((xf, -D / 2 - .025, z), (.76, .01, h - .03), M['white'])
    for z in (1.0, 1.4): box((xf - .32, -D / 2 - .05, z), (.025, .03, .3), M['metal'])
    lathe((-.55, .1, .945), [(.06, 0), (.07, .12), (.05, .14)], M['white'], seg=6, smooth=False)            # bocaux
    L.fruit_basket(-.3, .05, .945, M, ('fruitY', 'fruitG'), r=.12)


def lampe_design(M):
    """lampadaire trépied en bois (1,65 m), abat-jour tambour en tissu, diffuseur allumé (light) dessous."""
    for i in range(3):
        a = 2 * math.pi * i / 3 + math.pi / 2
        rod((.3 * math.cos(a), .3 * math.sin(a), 0), (0, 0, 1.25), .016, M['wood_light'], seg=5)
    rod((0, 0, 1.25), (0, 0, 1.45), .012, M['iron'], seg=5)
    lathe((0, 0, 1.3), [(.24, 0), (.22, .35)], M['white'], seg=12, smooth=False)                            # abat-jour (fermé)
    cyl((0, 0, 1.29), .23, .015, M['light'], seg=12)
    ball((0, 0, 1.4), .06, M['light'], seg=(6, 3))


def table_moderne(M):
    """table de salle à manger 1,2 × 0,8 × 0,75 (plateau chêne, pieds acier noirs en luge) + 2 chaises coques blanches à x = ±0,82
    tournées vers la table."""
    H = .75
    for sx in (-1, 1):
        rod((sx * .5, -.32, 0), (sx * .5, -.32, H - .03), .02, M['iron']); rod((sx * .5, .32, 0), (sx * .5, .32, H - .03), .02, M['iron'])
        rod((sx * .5, -.32, .01), (sx * .5, .32, .01), .02, M['iron']); rod((sx * .5, -.32, H - .04), (sx * .5, .32, H - .04), .02, M['iron'])
    box((0, 0, H - .015), (1.2, .8, .03), M['wood_light'])
    lathe((0, 0, H), [(.05, 0), (.06, .14), (.03, .2), (.035, .2)], M['white'], seg=6)
    for sx in (-1, 1):
        s = len(L.P); x = sx * .82
        for dx in (-1, 1):
            for dy in (-1, 1): rod((dx * .17, dy * .17, 0), (dx * .14, dy * .14, .42), .012, M['wood_light'], seg=4)
        lathe((0, 0, .42), [(.2, 0), (.22, .03), (.23, .06), (.21, .06)], M['white'], seg=8, smooth=False)  # coque
        box((0, .2, .7), (.4, .04, .32), M['white'], rx=-.18)
        xform(s, Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(-sx * math.pi / 2, 4, 'Z'))


# =====================================================================================
# Âge d'or (niv. 7–8)
# =====================================================================================
def lit_or(M):
    """grand lit capitonné : haute tête de lit en velours ivoire (drap) cerclée d'or, cadre doré, pieds dorés, couette
    (couverture), jeté de lit doré, oreillers et coussins."""
    box((0, 0, .26), (2.05, 2.55, .3), M['drap'])
    box((0, 0, .1), (2.08, 2.58, .04), M['gold'])
    for sx in (-1, 1):
        for sy in (-1, 1): lathe((sx * .95, sy * 1.2, 0), [(.05, 0), (.06, .04), (.04, .1)], M['gold'], seg=6, smooth=False)
    box((0, 0, .5), (1.92, 2.35, .2), M['drap'])
    box((0, -.32, .54), (2.0, 1.8, .22), M['couverture'])
    box((0, -.85, .66), (2.02, .45, .03), M['gold'])                                                        # jeté doré
    prism_xz([(-1.05, .3), (1.05, .3), (1.05, 1.2), (.7, 1.45), (0, 1.6), (-.7, 1.45), (-1.05, 1.2)], 1.18, 1.3, M['drap'])
    prism_xz([(-1.1, .3), (1.1, .3), (1.1, 1.22), (.72, 1.5), (0, 1.66), (-.72, 1.5), (-1.1, 1.22)], 1.27, 1.31, M['gold'])
    for i in range(4):                                                                                      # capitons
        for j in range(3): ball((-.6 + i * .4, 1.175, .7 + j * .25), .025, M['gold'], seg=(4, 2))
    ball((0, 1.24, 1.72), .07, M['gold'], seg=(6, 4))
    for f in (-.48, .48): pillow((f, .9, .68), (.8, .4, .22), M['drap'])
    for f in (-.25, .25): pillow((f, .72, .68), (.45, .14, .34), M['gold'])


def canape_or(M):
    """canapé Chesterfield en velours (velours teintable), dossier et accoudoirs roulés capitonnés, galon et pieds dorés."""
    W, D = 2.6, 1.05
    for sx in (-1, 1):
        for sy in (-1, 1): lathe((sx * (W / 2 - .12), sy * (D / 2 - .12), 0), [(.04, 0), (.05, .06), (.035, .12)], M['gold'], seg=6, smooth=False)
    box((0, 0, .27), (W, D, .3), M['velours'])
    box((0, 0, .12), (W + .02, D + .02, .03), M['gold'])
    for k in range(3): box((-W / 2 + .22 + (W - .44) / 6 * (2 * k + 1), -.06, .48), ((W - .44) / 3 - .03, .8, .14), M['velours'])
    box((0, D / 2 - .11, .66), (W, .22, .48), M['velours'])
    cyl((0, D / 2 - .11, .9), .12, W, M['velours'], seg=8, axis='X')                                        # dossier roulé
    for sx in (-1, 1):
        box((sx * (W / 2 - .11), 0, .5), (.22, D, .4), M['velours'])
        cyl((sx * (W / 2 - .11), 0, .72), .13, D, M['velours'], seg=8, axis='Y')
    for i in range(6):
        for j in range(2): ball((-1.0 + i * .4, D / 2 - .225, .55 + j * .18), .02, M['gold'], seg=(4, 2))
    pillow((-.8, .15, .78), (.42, .16, .4), M['gold']); pillow((.8, .15, .78), (.42, .16, .4), M['drap'])


def ecran_geant(M):
    """meuble bas laqué noir à filets dorés (2,2 × 0,45) et écran géant 2,6 × 1,45 sans bord (light) de y ≈ 0,8 à 2,25, barre de
    son et deux colonnes d'enceintes."""
    W, D = 2.2, .45
    box((0, 0, .28), (W, D, .44), M['laque'])
    box((0, 0, .04), (W - .1, D - .05, .08), M['gold'])
    box((0, -D / 2 - .005, .28), (W - .04, .01, .02), M['gold'])
    box((0, D / 2 - .03, 1.52), (2.64, .05, 1.49), M['laque'])
    box((0, D / 2 - .06, 1.52), (2.58, .012, 1.43), M['light'])
    box((0, D / 2 - .025, .78), (2.64, .03, .02), M['gold'])
    box((0, -.05, .54), (1.2, .1, .08), M['laque'])
    for sx in (-1, 1):
        cyl((sx * 1.2, -.05, .5), .07, .95, M['laque'], seg=8)
        cyl((sx * 1.2, -.05, 1.45), .072, .02, M['gold'], seg=8)


def lustre_or(M):
    """lustre doré à deux couronnes (8 + 5 bras), bougies-ampoules (lamp), pampilles de cristal ; chaîne jusqu'au plafond
    (z = 3,0) — origine au sol sous le lustre."""
    z0 = 2.25
    rod((0, 0, 2.62), (0, 0, 3.0), .012, M['gold'], seg=4)
    lathe((0, 0, 2.95), [(.12, 0), (.1, .05), (1e-7, .05)], M['gold'], seg=8, smooth=False)                 # cache-piton
    lathe((0, 0, z0 - .2), [(1e-7, 0), (.04, .05), (.09, .15), (.05, .25), (.07, .35), (.04, .45), (.06, .55), (.03, .65),
                            (.05, .3 + .42), (.03, .37 + .42)], M['gold'], seg=6)
    for n, R, z, h in ((8, .55, z0, .0), (5, .3, z0 + .28, .0)):
        for i in range(n):
            a = 2 * math.pi * i / n + (.3 if n == 5 else 0); ca, sa = math.cos(a), math.sin(a)
            path([(.05 * ca, .05 * sa, z + .05), (R * .55 * ca, R * .55 * sa, z - .04), (R * ca, R * sa, z + .03)], .012, M['gold'], seg=4)
            if n == 8: lathe((R * ca, R * sa, z + .03), [(.035, 0), (.04, .03)], M['gold'], seg=6, smooth=False)
            cyl((R * ca, R * sa, z + .06), .015, .07, M['white'], seg=5)
            ball((R * ca, R * sa, z + .16), .028, M['lamp'], seg=(4, 3), sc=(1, 1, 1.5))
            if n == 8: ball((R * .7 * ca, R * .7 * sa, z - .12), .018, M['glass'], seg=(4, 2), sc=(1, 1, 2))
    ball((0, 0, z0 - .25), .04, M['glass'], seg=(5, 3), sc=(1, 1, 1.6))


def piano(M):
    """piano demi-queue laqué noir (≈ 1,45 × 1,75) : caisse galbée, couvercle ouvert sur sa béquille, clavier, pupitre, 3 pieds,
    lyre et pédales dorées ; banquette capitonnée devant le clavier (-Y). Remplace le meuble noir des villas."""
    o = [(-.72, -.55), (.72, -.55), (.72, -.1), (.6, .25), (.38, .55), (.22, .85), (.08, 1.08), (-.2, 1.2), (-.55, 1.17), (-.72, 1.02)]
    prism_xy(o, .62, .92, M['laque'])
    s = len(L.P); prism_xy(o, 0, .02, M['laque'])                                                          # couvercle ouvert
    xform(s, Matrix.Translation((-.72, 0, .93)) @ Matrix.Rotation(-.55, 4, 'Y') @ Matrix.Translation((.72, 0, 0)))
    rod((.45, .3, .92), (.45, .3, 1.5), .012, M['laque'], seg=4)                                           # béquille
    box((0, -.72, .7), (1.44, .34, .1), M['laque'])                                                         # avant du clavier
    box((0, -.75, .755), (1.3, .2, .02), M['white'])                                                        # touches blanches
    for k in range(18):
        if k % 7 in (2, 6): continue
        box((-.6 + k * .07, -.7, .775), (.03, .1, .02), M['laque'])
    for sx in (-1, 1): box((sx * .69, -.75, .78), (.06, .22, .08), M['laque'])                              # joues
    box((0, -.52, 1.0), (.7, .03, .2), M['laque'], rx=-.25)                                                 # pupitre
    for x, y in ((-.62, -.6), (.62, -.6), (-.3, 1.0)):
        lathe((x, y, 0), [(.04, 0), (.06, .04), (.05, .1), (.07, .5), (.08, .62)], M['laque'], seg=6)
        cyl((x, y, 0), .035, .03, M['gold'], seg=6)
    for sx in (-1, 1): rod((sx * .07, -.4, .05), (sx * .05, -.4, .62), .015, M['laque'])                   # lyre
    for dx in (-.06, 0, .06): box((dx, -.47, .06), (.03, .1, .015), M['gold'])
    box((0, -.44, .58), (1.25, .02, .02), M['gold'])                                                        # filet doré
    yb = -1.0                                                                                               # banquette
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * .36, yb + sy * .13, 0), .025, .44, M['laque'], seg=6)
    box((0, yb, .47), (.82, .34, .07), M['velours'])
    box((0, yb, .435), (.84, .36, .02), M['gold'])


def table_or(M):
    """table de marbre blanc 1,2 × 0,8 × 0,76 sur piètement doré en lyre + 2 chaises médaillon (dorées, velours) à x = ±0,82
    tournées vers la table, chandelier doré."""
    H = .76
    for sx in (-1, 1):
        lathe((sx * .4, 0, 0), [(.07, 0), (.08, .03), (.03, .08), (.025, .55), (.06, .66), (.05, .7)], M['gold'], seg=8)
        box((sx * .4, 0, .03), (.12, .6, .05), M['gold'])
    rod((-.4, 0, .3), (.4, 0, .3), .015, M['gold'], seg=6)
    box((0, 0, H - .02), (1.2, .8, .04), M['marble'])
    box((0, 0, H - .05), (1.16, .76, .03), M['gold'])
    lathe((0, 0, H), [(.06, 0), (.03, .03), (.015, .18), (.04, .2), (.035, .21)], M['gold'], seg=6)
    for dx in (-.08, .08): rod((0, 0, H + .14), (dx, 0, H + .22), .008, M['gold'], seg=4)
    for dx in (-.08, 0, .08): flame((dx, 0, H + (.22 if dx else .21)), M, h=.06, r=.012)
    for sx in (-1, 1):
        s = len(L.P)
        for dx in (-1, 1):
            for dy in (-1, 1): rod((dx * .18, dy * .18, 0), (dx * .17, dy * .17, .45), .016, M['gold'], seg=5)
        box((0, 0, .47), (.46, .46, .06), M['velours'])
        box((0, 0, .44), (.47, .47, .02), M['gold'])
        for dx in (-1, 1): rod((dx * .18, .18, .45), (dx * .15, .22, .95), .016, M['gold'], seg=5)
        lathe((0, 0, 0), [(.15, -.02), (.15, .02)], M['gold'], seg=8, smooth=False); xform(len(L.P) - 1, Matrix.Translation((0, .21, .75)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Diagonal((1, 1.3, 1, 1)))
        cyl((0, .21, .75), .12, .045, M['velours'], seg=8, axis='Y'); xform(len(L.P) - 1, Matrix.Translation((0, .21, .75)) @ Matrix.Diagonal((1, 1, 1.3, 1)) @ Matrix.Translation((0, -.21, -.75)))
        xform(s, Matrix.Translation((sx * .82, 0, 0)) @ Matrix.Rotation(-sx * math.pi / 2, 4, 'Z'))


# =====================================================================================
ITEMS = [('lit_natte', lit_natte), ('coffre_bois', coffre_bois), ('table_basse_cases', table_basse_cases), ('canari', canari),
         ('lampe_huile', lampe_huile), ('hamac_int', hamac_int),
         ('lit_colonial', lit_colonial), ('armoire_creole', armoire_creole), ('berceuse', berceuse), ('table_acajou', table_acajou),
         ('chaise_paillee', chaise_paillee), ('lampe_petrole', lampe_petrole), ('phonographe', phonographe),
         ('lit_moderne', lit_moderne), ('canape', canape), ('tele', tele), ('cuisine_moderne', cuisine_moderne),
         ('lampe_design', lampe_design), ('table_moderne', table_moderne),
         ('lit_or', lit_or), ('canape_or', canape_or), ('ecran_geant', ecran_geant), ('lustre_or', lustre_or), ('piano', piano),
         ('table_or', table_or)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name
        me = o.data                                                                                         # origine au centre de l'emprise
        xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zmin = min(v.co.z for v in me.vertices)
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        if abs(cx) > .005 or abs(cy) > .005: me.transform(Matrix.Translation((-cx, -cy, 0)))
        o.location = ((i % 6) * 6.0, (i // 6) * 6.0, 0)
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        print('%-18s %5d tris  dims %s  zmin %.2f  recentré (%.2f, %.2f)' % (name, tris, tuple(round(v, 2) for v in o.dimensions), zmin, -cx, -cy))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'interieurs.glb'), objs)


if __name__ == '__main__':
    build()
