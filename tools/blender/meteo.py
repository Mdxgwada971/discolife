# Discolife — objets de météo et de vie de quartier (Blender, bpy 5.3).
# Lancer :  python3 tools/blender/meteo.py        → public/models/meteo.glb
#           python3 tools/blender/lite.py meteo   → public/models/meteo_lite.glb (version téléphones)
# Pensés pour la météo (pluie, vent, houle) et la plage :
#   abris contre la pluie par âge : abri_bus_cases (ajoupa en palmes, 1–2), abri_colonial (kiosque à toit de tôle peinte, 3–4),
#     abri_moderne (abribus verre et métal, 5–8) ;
#   plage : parasol_ouvert / parasol_ferme (même parasol, soleil ou vent), yole (yole ronde de course, voile roulée),
#     gommier (pirogue de pêche, moteur relevé, nasse), panneau_surf (planche plantée + panneau « HOULE ») ;
#   vent : girouette (mât, coq, flèches N/S/E/O), manche_a_air (mât + manche rayée rouge/blanc gonflée vers +X) ;
#   pluie : seau_pluie (appentis de tôle, gouttière en bambou qui déverse dans un tonneau, bassine à côté).
# Repère (identique à life.py) : 1 unité = 1 m, Z haut dans Blender (Y haut après export glTF).
#   Origine de chaque objet = centre de son emprise au sol (z = 0) ; côté ouvert / façade vers -Y de Blender (= +z dans le jeu).
#   yole et gommier : coque allongée selon X, posée sur des cales (quille à z ≈ .12). La manche à air pointe vers +X :
#   tourner l'objet (rot) dans le sens du vent.
# Matériaux nommés (couleurs unies, le jeu peut les teinter par nom) : ceux de life.py (wood, wood_light, wood_dark, thatch, palm,
#   rope, paint, trim, awning, white, red, yellow, green, blue, iron, metal, dark, conc, stone, gold, glass, sign, drum, water…)
#   + tin (tôle peinte), hull (coque de la yole), hull2 (coque du gommier), sail (voile), bamboo, sand, orange ;
#   lumineux : lamp (lanterne du kiosque), light (panneau publicitaire de l'abribus).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT
import life as L
from life import box, cyl, rod, path, ball, lathe, prism_yz


def materials():
    M = L.materials()
    c = lambda n, h, r=.85, m=0.0, e=None: mat(n, hexc(h), r, m, e)
    M.update(tin=c('tin', '#c2452f', .55, .3), hull=c('hull', '#f0b32a', .5), hull2=c('hull2', '#2f7fb8', .55),
             sail=c('sail', '#f3ead4', .9), bamboo=c('bamboo', '#c9b36a', .7), sand=c('sand', '#e6cf9a', .95),
             orange=c('orange', '#ec7a2c', .6))
    return M


def add_multi(bm, mats, smooth=True):
    """bmesh dont les faces ont déjà un material_index → objet à plusieurs matériaux."""
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth
    L.P.append(o)


def prism_xz(pts, y0, y1, m):
    """profil (x, z) extrudé selon Y de y0 à y1 (silhouettes plates : coq, flèche)."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y0, z)) for x, z in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, y1 - y0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); L.add(bm, m)


def text(s, c, size, m, depth=.02):
    """texte en relief dans le plan XZ, lisible depuis -Y, centré en c."""
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    cu.resolution_u = 1; cu.extrude = depth / 2
    o = bpy.data.objects.new('txt', cu); bpy.context.collection.objects.link(o)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh()
    bm = bmesh.new(); bm.from_mesh(me); ev.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c); L.add(bm, m)


def fan(c, R, h, n, mats, droop=.0, rot=0.0):
    """toile de parasol : n secteurs triangulaires (sommet c+h, bord à R), couleurs alternées, épaisseur .02."""
    for i in range(n):
        a0, a1 = rot + 2 * math.pi * i / n, rot + 2 * math.pi * (i + 1) / n
        bm = bmesh.new(); top = Vector((c[0], c[1], c[2] + h))
        q = [top] + [Vector((c[0] + R * math.cos(a), c[1] + R * math.sin(a), c[2] - droop)) for a in (a0, a1)]
        up = [bm.verts.new(p) for p in q]; dn = [bm.verts.new(p - Vector((0, 0, .025))) for p in q]
        bm.faces.new(up); bm.faces.new(dn[::-1])
        for j in range(3): bm.faces.new((up[j], dn[j], dn[(j + 1) % 3], up[(j + 1) % 3]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); L.add(bm, mats[i % len(mats)])


def hull(Lg, B, D, n, k, M, out_mats, inner, rocker=.12, sheer=.18, z0=0.0, thick=.05, bluff=.55):
    """coque effilée aux deux bouts, en coque épaisse (extérieur + intérieur + plat-bord), longue selon X, quille à z0.
    out_mats = [(fraction de hauteur max, matériau)…] du bas vers le haut ; le dernier matériau sert au plat-bord."""
    bm = bmesh.new(); mats = [m for _, m in out_mats] + [inner]
    def sec(t, shrink):
        x = -Lg / 2 + Lg * t; s = 2 * t - 1
        w = max(.015, B / 2 * (1 - abs(s) ** 2.2) ** bluff) - shrink
        zb = z0 + rocker * s * s + shrink; zt = z0 + D + sheer * s ** 4
        return [Vector((x, w * math.sin(th), zb + (zt - zb) * (1 - math.cos(th)) ** .8))
                for th in [-math.pi / 2 + math.pi * j / (k - 1) for j in range(k)]]
    Out = [[bm.verts.new(p) for p in sec(i / (n - 1), 0)] for i in range(n)]
    In = [[bm.verts.new(p) for p in sec(i / (n - 1), thick if 0 < i < n - 1 else 0)] for i in range(n)]
    def band(j):                                            # rangée j (de bord à quille à bord) → index de matériau
        h = abs(j + .5 - (k - 1) / 2) / ((k - 1) / 2)
        for idx, (f, _) in enumerate(out_mats):
            if h <= f: return idx
        return len(out_mats) - 1
    for i in range(n - 1):
        for j in range(k - 1):
            f = bm.faces.new((Out[i][j], Out[i + 1][j], Out[i + 1][j + 1], Out[i][j + 1])); f.material_index = band(j)
            g = bm.faces.new((In[i][j + 1], In[i + 1][j + 1], In[i + 1][j], In[i][j])); g.material_index = len(mats) - 1
        for j in (0, k - 1):                                # plat-bord
            f = bm.faces.new((Out[i][j], In[i][j], In[i + 1][j], Out[i + 1][j])); f.material_index = len(out_mats) - 1
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add_multi(bm, mats)
    return lambda t: sec(t, 0)


# =====================================================================================
# Abris contre la pluie
# =====================================================================================
def abri_bus_cases(M):
    """ajoupa : 4 poteaux fourchus, toit à deux pentes en palmes avec frange, banc de bambou, jarre d'eau."""
    W, D, H, R = 3.0, 2.0, 2.0, 3.3
    for sx in (-1, 1):
        for sy in (-1, 1): cyl((sx * W / 2, sy * D / 2, 0), .075, H + .05, M['wood_dark'], seg=6, r2=.06)
        rod((sx * W / 2, -D / 2 - .1, H), (sx * W / 2, D / 2 + .1, H), .05, M['wood'])         # traverses
        rod((sx * W / 2, 0, H), (sx * W / 2, 0, R - .05), .045, M['wood'])                    # poinçon
    rod((-W / 2 - .45, 0, R - .02), (W / 2 + .45, 0, R - .02), .06, M['wood_dark'], seg=6)    # faîtage
    for sy in (-1, 1):                                       # deux pans de palmes tressées, débordants
        y1 = sy * (D / 2 + .55); z1 = H - .22; ang = math.atan2(R - z1, abs(y1))
        box((0, y1 / 2, (R + z1) / 2 + .03), (W + 1.0, math.hypot(y1, R - z1), .1), M['thatch'], rx=-sy * ang)
        Ls = math.hypot(y1, R - z1)
        for r, t in enumerate((.2, .45, .7)):               # rangs de palmes séchées superposés (lisibles de loin)
            y, z = y1 * (1 - t), z1 + (R - z1) * t
            box((0, y + sy * .02, z + .07), (W + .96, Ls * .2, .05), M['basket'], rx=-sy * ang)
        for i in range(10):                                  # frange de palmes qui pend
            x = -W / 2 - .35 + i * (W + .7) / 9
            box((x, y1 + sy * .02, z1 - .12), (.24, .03, .3), M['thatch'], rx=-sy * .3, ry=.15 * (1 if i % 2 else -1))
    prism_yz([(-.35, R - .15), (.35, R - .15), (0, R + .18)], -W / 2 - .5, W / 2 + .5, M['palm'])   # faîtage en palmes vertes
    prism_yz([(-D / 2 - .5, H - .18), (D / 2 + .5, H - .18), (0, R)], -W / 2 - .48, -W / 2 - .42, M['thatch'])   # pignons
    prism_yz([(-D / 2 - .5, H - .18), (D / 2 + .5, H - .18), (0, R)], W / 2 + .42, W / 2 + .48, M['thatch'])
    for sx in (-1, 1): box((sx * 1.05, .55, .2), (.08, .35, .4), M['wood_dark'])              # banc de bambou au fond
    for k in range(4): cyl((0, .42 + k * .09, .43), .045, 2.4, M['bamboo'], seg=6, axis='X')
    lathe((1.15, -.2, 0), [(.14, 0), (.24, .2), (.22, .42), (.12, .5), (.14, .56)], M['drum'], seg=8)   # jarre en terre
    cyl((-1.45, -1.0, 0), .2, .05, M['stone'], seg=6)               # pierre plate (arrêt)
    box((-1.5, -1.07, 1.35), (.36, .03, .26), M['sign'])           # écriteau cloué au poteau
    box((-1.5, -1.09, 1.35), (.24, .01, .06), M['wood_dark'])


def abri_colonial(M):
    """kiosque hexagonal sur socle de pierre : colonnettes blanches, garde-corps, toit en tôle peinte, lambrequin, lanterne."""
    R = 1.55; rot = math.pi / 6
    lathe((0, 0, 0), [(R + .2, 0), (R + .2, .25), (1e-7, .25)], M['stone'], seg=6, smooth=False, rot=rot)
    box((0, -R - .25, .08), (1.1, .4, .16), M['stone'])             # marche côté -Y
    lathe((0, 0, .25), [(R, 0), (R, .04), (1e-7, .04)], M['wood_light'], seg=6, smooth=False, rot=rot)
    pts = []
    for i in range(6):
        a = 2 * math.pi * i / 6 + rot; x, y = R * .93 * math.cos(a), R * .93 * math.sin(a); pts.append((x, y))
        cyl((x, y, .29), .05, 2.1, M['white'], seg=6)
        cyl((x, y, 2.33), .09, .08, M['white'], seg=6)
    for i in range(6):                                       # garde-corps sauf sur la face d'entrée (-Y)
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % 6]
        if (y0 + y1) / 2 < -1.0: continue
        rod((x0, y0, 1.0), (x1, y1, 1.0), .03, M['paint'])
        rod((x0, y0, .45), (x1, y1, .45), .025, M['paint'])
        for t in (.25, .5, .75):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; rod((x, y, .45), (x, y, 1.0), .018, M['white'])
        mx, my = (x0 + x1) / 2 * .82, (y0 + y1) / 2 * .82        # banc le long du garde-corps
        box((mx, my, .7), (1.1, .3, .05), M['wood'], rz=math.atan2(y1 - y0, x1 - x0))
        box((mx, my, .48), (.9, .2, .45), M['wood_dark'], rz=math.atan2(y1 - y0, x1 - x0))
    lathe((0, 0, 2.4), [(R + .1, 0), (R + .1, .14), (1e-7, .14)], M['trim'], seg=6, smooth=False, rot=rot)   # entablement
    lathe((0, 0, 2.54), [(R + .45, 0), (R + .4, .06), (R * .55, .62), (.18, .98), (1e-7, 1.02)], M['tin'], seg=6, smooth=False, rot=rot)
    for i in range(6):                                       # arêtiers et lambrequin découpé
        a = 2 * math.pi * i / 6 + rot
        rod(((R + .43) * math.cos(a), (R + .43) * math.sin(a), 2.59), (.15 * math.cos(a), .15 * math.sin(a), 3.53), .025, M['white'])
        a2 = a + math.pi / 6; rr = (R + .38) * math.cos(math.pi / 6)
        box((rr * math.cos(a2), rr * math.sin(a2), 2.47), (1.55, .03, .14), M['white'], rz=a2 + math.pi / 2)
        for t in (-.5, 0, .5):
            px = rr * math.cos(a2) - t * math.sin(a2); py = rr * math.sin(a2) + t * math.cos(a2)
            box((px, py, 2.36), (.18, .03, .1), M['white'], rz=a2 + math.pi / 2)
    cyl((0, 0, 3.5), .1, .12, M['white'], seg=6)                    # épi de faîtage
    ball((0, 0, 3.72), .09, M['gold'], seg=(6, 4)); rod((0, 0, 3.6), (0, 0, 3.95), .012, M['gold'])
    rod((0, 0, 2.54), (0, 0, 2.25), .01, M['iron'])                 # lanterne suspendue
    lathe((0, 0, 2.05), [(.06, 0), (.1, .07), (.07, .18), (.02, .2)], M['lamp'], seg=6)


def abri_moderne(M):
    """abribus : dalle béton, portique métal, parois de verre, toit débordant, banc, panneau lumineux, poteau d'arrêt."""
    W, D, H = 3.4, 1.4, 2.5
    box((0, 0, .04), (W + .5, D + .4, .08), M['conc'])
    for sx in (-1, 1):
        for y in (.55, -.45): box((sx * W / 2, y, H / 2 + .04), (.08, .08, H), M['metal'])
    box((0, .55, H + .02), (W + .1, .1, .1), M['metal'])
    box((0, .05, H + .14), (W + .6, D + .5, .08), M['white'], rx=.04)      # toit (pente vers l'arrière)
    box((0, -.55, H + .1), (W + .6, .06, .14), M['metal'])               # chéneau
    box((0, .56, 1.3), (W - .08, .02, 2.2), M['glass'])                  # paroi arrière en verre
    box((0, .555, 1.0), (W - .08, .025, .06), M['white'])                # bande de repère visuelle
    box((-W / 2, .05, 1.3), (.02, 1.0, 2.2), M['glass'])                  # paroi latérale gauche
    box((W / 2, .2, 1.25), (.06, .7, 1.9), M['dark'])                     # caisson publicitaire lumineux
    box((W / 2 + .035, .2, 1.25), (.01, .6, 1.75), M['light'])
    box((W / 2 - .035, .2, 1.25), (.01, .6, 1.75), M['light'])
    for sx in (-1, 0, 1): box((sx * 1.1, .38, .25), (.06, .25, .45), M['metal'])   # banc
    box((0, .36, .48), (2.6, .38, .05), M['wood_light'])
    box((0, .52, .72), (2.6, .04, .3), M['wood_light'])
    box((-.6, .51, 1.65), (1.2, .02, .7), M['sign'])                      # plan du réseau
    for k, mm in enumerate(('blue', 'red', 'green')): box((-.6 - .4 + k * .4, .499, 1.65), (.04, .01, .5), M[mm])
    box((.9, .51, 1.75), (.5, .02, .35), M['dark'])                       # écran des horaires
    box((.9, .5, 1.75), (.44, .01, .28), M['light'])
    px = -W / 2 - .55                                                    # poteau d'arrêt
    cyl((px, -.6, .08), .04, 2.6, M['metal'], seg=6)
    box((px, -.6, 2.5), (.5, .04, .5), M['blue'])
    box((px, -.625, 2.5), (.3, .01, .3), M['white'])
    box((px, -.6, 2.08), (.4, .04, .24), M['yellow'])
    cyl((W / 2 + .6, -.5, .08), .2, .7, M['green'], seg=8, r2=.22)          # poubelle


# =====================================================================================
# Plage et mer
# =====================================================================================
def parasol_ouvert(M):
    """parasol de plage planté, toile rayée rouge/blanc à 8 pans festonnés, serviette et glacière."""
    R, Hm = 1.35, 2.15
    lathe((0, 0, 0), [(.32, 0), (.18, .06), (1e-7, .08)], M['sand'], seg=8)        # petit monticule de sable
    rod((0, 0, 0), (0, 0, Hm + .45), .022, M['wood_light'], seg=6)
    fan((0, 0, Hm), R, .42, 8, [M['awning'], M['white']], rot=math.pi / 8)
    for i in range(8):                                        # festons pendants
        a = 2 * math.pi * (i + .5) / 8 + math.pi / 8; r = R * math.cos(math.pi / 8) - .02
        box((r * math.cos(a), r * math.sin(a), Hm - .08), (2 * R * math.sin(math.pi / 8), .02, .14), M[('awning', 'white')[i % 2]], rz=a + math.pi / 2)
    ball((0, 0, Hm + .46), .05, M['wood_light'], seg=(6, 4))
    for i in range(8):                                        # baleines
        a = 2 * math.pi * i / 8 + math.pi / 8
        rod((0, 0, Hm - .45), (R * .5 * math.cos(a), R * .5 * math.sin(a), Hm + .18), .008, M['metal'])
    box((.25, -.55, .012), (.75, 1.6, .02), M['yellow'], rz=.15)               # serviette
    box((.25, -.55, .024), (.77, .18, .006), M['blue'], rz=.15)
    box((-.6, -.35, .17), (.5, .34, .34), M['blue'])                            # glacière
    box((-.6, -.35, .36), (.54, .38, .06), M['white'])
    rod((-.78, -.35, .4), (-.42, -.35, .4), .012, M['white'])


def parasol_ferme(M):
    """même parasol replié (vent fort) : toile roulée en fuseau rayé, sangle ; serviette roulée au pied."""
    Hm = 2.15
    lathe((0, 0, 0), [(.32, 0), (.18, .06), (1e-7, .08)], M['sand'], seg=8)
    rod((0, 0, 0), (0, 0, Hm + .45), .022, M['wood_light'], seg=6)
    lathe((0, 0, Hm - 1.05), [(.03, 0), (.1, .25), (.15, .6), (.16, .95), (.1, 1.3), (.03, 1.47), (1e-7, 1.47)], M['awning'], seg=8)   # toile roulée
    for i in range(4):                                         # rayures blanches enroulées en spirale
        a = math.pi / 2 * i
        path([(.12 * math.cos(a + k * .5), .12 * math.sin(a + k * .5), Hm - .85 + k * .25) for k in range(5)], .02, M['white'])
    cyl((0, 0, Hm - .38), .165, .06, M['rope'], seg=8)                 # sangle
    ball((0, 0, Hm + .46), .05, M['wood_light'], seg=(6, 4))
    cyl((.4, -.3, .1), .1, .7, M['yellow'], seg=8, axis='X')             # serviette roulée
    cyl((.4, -.3, .1), .102, .12, M['blue'], seg=8, axis='X')


def yole(M):
    """yole ronde de Martinique posée sur la plage : coque jaune à bandes, intérieur bois, bancs, mât et voile roulés, bwa dressé."""
    Lg, B, D = 7.2, 1.35, .62; z0 = .14
    sec = hull(Lg, B, D, 14, 9, M, [(.42, M['red']), (.78, M['hull']), (1.0, M['blue'])], M['wood_light'],
               rocker=.12, sheer=.16, z0=z0, bluff=.5)
    for x in (-1.8, 1.8):                                      # cales sur le sable
        box((x, 0, .07), (.2, 1.1, .14), M['wood_dark'])
    for x in (-2.3, -1.2, 0, 1.2, 2.3):                          # bancs de nage
        t = (x + Lg / 2) / Lg; pts = sec(t); w = abs(pts[0].y) - .07
        box((x, 0, z0 + D - .14), (.22, 2 * w, .05), M['wood'])
    box((0, 0, z0 + .12), (Lg * .7, .3, .04), M['wood_dark'])          # plancher
    # bandes de couleur peintes sur les flancs (n° de course)
    for sy in (-1, 1):
        y = sy * (B / 2 + .005)
        for k, mm in enumerate(('white', 'red', 'white')):
            box((-.4 + k * .4, y, z0 + D * .72), (.3, .015, .26), M[mm])
    # mât couché et voile roulée sur les bancs, déborde à l'arrière
    rod((-3.4, .18, z0 + D - .08), (2.6, .18, z0 + D - .08), .05, M['wood'], seg=6)
    rod((-3.3, -.12, z0 + D - .06), (2.2, -.12, z0 + D - .06), .1, M['sail'], seg=8)
    for x in (-2.5, -1.2, 0.1, 1.4): cyl((x, -.12, z0 + D - .06), .108, .06, M['rope'], seg=8, axis='X')
    # deux « bwa dressé » (perches d'équilibre des équipiers) appuyés en travers
    for x in (-.6, .6): rod((x, -B / 2 - .9, 0), (x + .3, B / 2 + .2, z0 + D + .05), .035, M['wood_dark'], seg=6)
    rod((3.55, 0, z0 + D + .1), (3.25, 0, z0 + D + .05), .02, M['wood_dark'])   # étrave
    box((-3.0, 0, z0 + .28), (.04, .3, .5), M['wood_dark'], ry=.4)               # gouvernail rangé
    cyl((2.95, .1, .0), .11, .32, M['metal'], seg=8)                             # écope / seau


def gommier(M):
    """gommier (pirogue de pêche creusée) : coque bleue à liston blanc et rouge, moteur hors-bord relevé, pagaies, nasse."""
    Lg, B, D = 5.6, 1.0, .55; z0 = .12
    sec = hull(Lg, B, D, 12, 7, M, [(.2, M['white']), (.6, M['hull2']), (1.0, M['red'])], M['wood'],
               rocker=.08, sheer=.22, z0=z0, bluff=.45)
    box((2.7, 0, z0 + D + .1), (.35, .12, .14), M['red'], ry=-.5)               # étrave relevée
    box((-2.72, 0, z0 + D * .5), (.06, .58, D * .85), M['wood_dark'])             # tableau arrière
    for x in (-1.5, 1.5): box((x, 0, .06), (.18, .8, .12), M['wood_dark'])       # cales
    for x in (-1.4, 0, 1.2):                                    # bancs
        w = abs(sec((x + Lg / 2) / Lg)[0].y) - .06; box((x, 0, z0 + D - .12), (.2, 2 * w, .045), M['wood_light'])
    mx = -2.85                                                 # moteur hors-bord relevé
    box((mx - .12, 0, z0 + D + .05), (.36, .28, .3), M['white'])
    box((mx - .12, 0, z0 + D + .22), (.32, .24, .06), M['dark'])
    rod((mx - .1, 0, z0 + D - .05), (mx - .55, 0, z0 + D - .5), .045, M['dark'])
    cyl((mx - .6, 0, z0 + D - .55), .07, .1, M['metal'], seg=6, axis='Y')
    rod((mx + .05, 0, z0 + D + .12), (mx + .5, 0, z0 + D + .3), .015, M['dark'])  # barre franche
    for sy, x in ((-.15, -.2), (.15, .5)):                        # pagaies posées en travers des bancs
        rod((x - 1.2, sy, z0 + D - .06), (x + .5, sy, z0 + D - .06), .022, M['wood_light'], seg=6)
        box((x + .7, sy, z0 + D - .06), (.45, .15, .025), M['wood_light'])
    # nasse en bambou posée à côté (piège à poissons)
    nx, ny = .6, -1.05
    lathe((nx, ny, 0), [(.42, 0), (.42, .38), (.2, .4)], M['basket'], seg=6, smooth=False)
    for i in range(6):
        a = 2 * math.pi * i / 6
        rod((nx + .43 * math.cos(a), ny + .43 * math.sin(a), 0), (nx + .43 * math.cos(a), ny + .43 * math.sin(a), .39), .018, M['bamboo'])
    lathe((nx, ny, .38), [(.14, 0), (.17, .05), (1e-7, .05)], M['dark'], seg=6, smooth=False)
    rod((-1.6, -.75, 0), (-.2, -.75, 0.02), .015, M['rope'])                    # amarre jusqu'au piquet
    cyl((-1.7, -.75, 0), .04, .45, M['wood_dark'], seg=6)
    ball((-.4, .82, .1), .11, M['orange'], seg=(6, 4))                          # bouées
    ball((-.15, .85, .1), .09, M['white'], seg=(6, 4))


def panneau_surf(M):
    """planche de surf plantée dans le sable + piquet avec panneau « HOULE » à vagues bleues et petit fanion."""
    lathe((0, 0, 0), [(.45, 0), (.28, .1), (1e-7, .13)], M['sand'], seg=8)
    ball((0, 0, .95), 1.0, M['yellow'], seg=(10, 8), sc=(.27, .045, 1.0))        # planche (enfoncée de ~5 cm)
    ball((0, -.0015, .95), 1.0, M['orange'], seg=(10, 8), sc=(.08, .047, .99))  # bande centrale (stringer)
    for sz in (1.55, 1.62): box((0, 0, sz), (.42, .1, .035), M['red'])           # bandes déco (débordent juste)
    box((0, .04, .45), (.015, .06, .12), M['dark'])                             # dérive visible
    px = .85                                                                    # piquet + panneau
    box((px, 0, .85), (.08, .08, 1.7), M['wood_dark'])
    box((px, -.05, 1.5), (1.0, .04, .55), M['sign'])
    box((px, -.06, 1.5), (1.06, .03, .6), M['wood'])
    box((px, -.045, 1.5), (1.0, .04, .55), M['sign'])
    text('HOULE', (px, -.075, 1.6), .2, M['blue'], depth=.02)
    for k in range(3):                                          # vagues stylisées
        x = px - .3 + k * .3
        prism_xz([(x - .14, 1.32), (x - .06, 1.4), (x + .04, 1.43), (x + .12, 1.39), (x + .06, 1.38), (x, 1.36), (x - .04, 1.32)],
                 -.09, -.07, M['blue'])
    rod((px + .04, 0, 1.7), (px + .04, 0, 2.1), .012, M['metal'])             # fanion jaune (houle moyenne)
    prism_xz([(px + .05, 2.1), (px + .4, 2.02), (px + .05, 1.93)], -.01, .01, M['yellow'])


# =====================================================================================
# Vent et pluie
# =====================================================================================
def girouette(M):
    """mât sur socle de pierre, croix des points cardinaux (N S E O en relief), flèche et coq gaulois tournants."""
    Hm = 3.2
    lathe((0, 0, 0), [(.32, 0), (.32, .35), (.22, .42), (.22, .5), (1e-7, .5)], M['stone'], seg=8, smooth=False)
    cyl((0, 0, .5), .04, Hm - .5, M['iron'], seg=6)
    zc = Hm - .55
    for a, lab in ((math.pi / 2, 'N'), (-math.pi / 2, 'S'), (0, 'E'), (math.pi, 'O')):   # bras + lettres (N vers +Y = -z jeu)
        ex, ey = .55 * math.cos(a), .55 * math.sin(a)
        rod((0, 0, zc), (ex, ey, zc), .015, M['iron'])
        ball((ex, ey, zc), .035, M['gold'], seg=(6, 3))
        cu_c = (ex * 1.28, ey * 1.28, zc - .01)
        text(lab, cu_c, .2, M['gold'], depth=.025)
    cyl((0, 0, Hm - .05), .06, .06, M['gold'], seg=6)
    rod((0, 0, Hm), (0, 0, Hm + .25), .015, M['gold'])
    za = Hm + .08                                              # flèche (pointe vers -X) et empennage
    rod((-.75, 0, za), (.7, 0, za), .014, M['iron'])
    prism_xz([(-.95, za), (-.72, za + .1), (-.72, za - .1)], -.012, .012, M['iron'])
    prism_xz([(.5, za), (.82, za + .22), (.86, za), (.82, za - .22)], -.012, .012, M['red'])
    # coq (silhouette)
    zc = Hm + .27
    cock = [(-.32, .0), (-.1, -.02), (.12, .02), (.32, .1), (.38, .32), (.3, .5), (.24, .34), (.14, .22),   # corps + queue
            (-.08, .28), (-.16, .42), (-.18, .52), (-.24, .56), (-.3, .5), (-.38, .46), (-.3, .42), (-.24, .3), (-.32, .14)]
    prism_xz([(x, z + zc) for x, z in cock], -.015, .015, M['gold'])
    prism_xz([(-.25, zc + .55), (-.2, zc + .62), (-.16, zc + .55), (-.12, zc + .6), (-.15, zc + .5), (-.2, zc + .52)], -.02, .02, M['red'])   # crête
    prism_xz([(-.08, zc + .0), (-.06, zc - .12), (.06, zc - .12), (.04, zc + .02)], -.012, .012, M['gold'])   # pattes


def manche_a_air(M):
    """mât d'aérodrome/plage : manche à air à 5 bandes rouge/blanc gonflée vers +X (légère retombée), ancrage et haubans."""
    Hm = 4.2
    box((0, 0, .1), (.6, .6, .2), M['conc'])
    cyl((0, 0, .2), .05, Hm - .2, M['metal'], seg=6, r2=.035)
    ball((0, 0, Hm + .02), .045, M['red'], seg=(6, 4))
    for a in (0, 2 * math.pi / 3, 4 * math.pi / 3):            # haubans
        rod((0, 0, Hm * .6), (1.2 * math.cos(a + .5), 1.2 * math.sin(a + .5), 0), .006, M['metal'])
        cyl((1.2 * math.cos(a + .5), 1.2 * math.sin(a + .5), 0), .03, .12, M['iron'], seg=6)
    zr = Hm - .3
    rod((0, 0, zr), (.12, 0, zr), .02, M['metal'])               # potence courte
    cyl((.12, 0, zr), .23, .04, M['metal'], seg=10, axis='X')    # anneau
    n = 5; Ls = .42; x = .14; r = .22
    for i in range(n):                                       # tronçons coniques, retombée progressive
        r2 = r * .86; dz = -.035 * (i + 1)
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=r, radius2=r2, depth=Ls)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y') @ Matrix.Rotation(0, 3, 'Z'))
        tilt = Matrix.Rotation(math.radians(5 + 2 * i), 3, 'Y')
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=tilt)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(x + Ls / 2, 0, zr + dz + .015 * i))
        L.add(bm, M[('red', 'white')[i % 2]], smooth=True)
        x += Ls * .99; r = r2


def seau_pluie(M):
    """récupérateur d'eau de pluie : appentis de tôle sur 2 poteaux, gouttière en demi-bambou, descente dans un tonneau cerclé,
    robinet et bassine posée dessous, calebasse."""
    W = 2.2
    for sx in (-1, 1):
        cyl((sx * W / 2, .45, 0), .06, 2.35, M['wood_dark'], seg=6)
        cyl((sx * W / 2, -.45, 0), .06, 1.95, M['wood_dark'], seg=6)
        rod((sx * W / 2, -.6, 1.95), (sx * W / 2, .6, 2.35), .04, M['wood'])
    ang = math.atan2(.4, 1.2)
    for k in range(5):                                       # tôle ondulée : bandes alternées
        x = -W / 2 - .15 + (k + .5) * (W + .3) / 5
        box((x, -.05, 2.18 - .0), ((W + .3) / 5 + .005, 1.45, .025), M['tin'], rx=ang)
        rod((x - (W + .3) / 10, -.78, 1.92), (x - (W + .3) / 10, .68, 2.42), .012, M['metal'])
    # gouttière en bambou (légère pente vers +X), noeuds
    gy, gz = -.84, 1.86
    cyl((0, gy, gz + .04), .07, W + .4, M['bamboo'], seg=8, axis='X')
    for x in (-.9, -.3, .3, .9): cyl((x, gy, gz + .04), .078, .04, M['wood_light'], seg=8, axis='X')
    box((0, gy, gz + .11), (W + .38, .08, .02), M['water'])                     # eau dans la gouttière
    for sx in (-.7, .7): rod((sx, -.6, 1.98), (sx, gy, gz - .02), .01, M['rope'])   # attaches
    rod((W / 2 + .15, gy, gz + .02), (W / 2 + .3, gy, 1.2), .05, M['bamboo'], seg=6)   # descente coudée
    tx, ty = W / 2 + .3, -.84
    lathe((tx, ty, 0), [(.3, 0), (.34, .35), (.36, .5), (.34, .65), (.3, 1.0), (1e-7, 1.0)], M['drum'], seg=10)   # tonneau
    for z in (.12, .5, .88): cyl((tx, ty, z), .368 - (.03 if z != .5 else 0), .05, M['iron'], seg=10)
    ball((tx, ty, 1.0), .28, M['water'], seg=(8, 3), sc=(1, 1, .06))
    rod((tx - .33, ty - .05, .25), (tx - .45, ty - .05, .25), .025, M['metal'])     # robinet
    rod((tx - .45, ty - .05, .25), (tx - .45, ty - .05, .19), .02, M['metal'])
    lathe((tx - .6, ty - .1, 0), [(.22, 0), (.3, .14), (.28, .14), (.2, .02)], M['metal'], seg=10, smooth=False)   # bassine
    ball((tx - .6, ty - .1, .1), .25, M['water'], seg=(8, 3), sc=(1, 1, .1))
    ball((-.5, -.55, .14), .14, M['fruitG'], seg=(6, 4), sc=(1, 1, .85))           # calebasse
    ball((-.3, -.7, .03), .22, M['water'], seg=(8, 3), sc=(1.4, 1, .05))            # flaque


# =====================================================================================
ITEMS = [('abri_bus_cases', abri_bus_cases), ('abri_colonial', abri_colonial), ('abri_moderne', abri_moderne),
         ('parasol_ouvert', parasol_ouvert), ('parasol_ferme', parasol_ferme), ('panneau_surf', panneau_surf),
         ('yole', yole), ('gommier', gommier), ('girouette', girouette), ('manche_a_air', manche_a_air), ('seau_pluie', seau_pluie)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(ITEMS):
        L.P = []; fn(M); o = join(L.P, name)
        o.data.name = name; o.location = ((i % 6) * 9.0, (i // 6) * 9.0, 0)  # origine = centre de l'emprise au sol
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        me = o.data; me.calc_loop_triangles(); tris = len(me.loop_triangles); total += tris
        print('%-15s %5d tris  dims %s' % (name, tris, tuple(round(v, 2) for v in o.dimensions)))
        objs.append(o)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'meteo.glb'), objs)


if __name__ == '__main__':
    build()
