# Discolife — bâtiments de ville « âge moderne » (architecture antillaise contemporaine), Blender bpy 5.3.
# Lancer :  python3 tools/blender/modern.py   → public/models/modern.glb
# Objets : banque_m, commissariat_m, hopital_m, epicerie_m, tikafe_m, mode_m, agence_m, garage_m, concession_m, mairie_m
#   (remplacent les versions coloniales de town.py aux mêmes emplacements dès le niveau de ville 5)
#   + hotel_or (tour d'hôtel de l'âge d'or, posée sur la plage au niveau 7).
# Repère (identique à town.py) : 1 unité = 1 m, Z en haut ; façade (entrée) vers -Y de Blender (= +z dans le jeu).
#   Origine = centre de l'emprise du corps principal, au sol. Le corps (acrotère compris) tient exactement dans l'emprise L×P ;
#   seuls auvents, marquises, terrasses, balcons et perrons dépassent, vers l'avant (-Y), de 2,5 m au plus.
# Matériaux nommés (le jeu peut les teinter) : wall (enduit peint), glass, frame (menuiseries alu), metal, roof (étanchéité),
#   trim (béton clair / nez de dalle), sign (enseigne vierge), red, white, blue, dark, solar, wood, plant, water, lamp (émissif).
import bpy, bmesh, math, os, sys
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, join, export, OUT, obj_from_bm
import town as T
from town import box, cyl, bar, poly, lathe, sphere


def materials():
    M = dict(
        wall=mat('wall', hexc('#ece6da'), .85), glass=mat('glass', hexc('#4f7f98'), .08, .6), frame=mat('frame', hexc('#3a3f45'), .4, .7),
        metal=mat('metal', hexc('#9aa1a8'), .35, .8), roof=mat('roof', hexc('#5b5f63'), .9), trim=mat('trim', hexc('#d9d6cf'), .8),
        sign=mat('sign', hexc('#f4f1e8'), .6), red=mat('red', hexc('#d0302a'), .6), white=mat('white', hexc('#fafafa'), .6),
        blue=mat('blue', hexc('#1d4f9c'), .6), dark=mat('dark', hexc('#26282b'), .8), solar=mat('solar', hexc('#1b2a4a'), .15, .5),
        wood=mat('wood', hexc('#a06a3c'), .8), plant=mat('plant', hexc('#3f8a3a'), .9), water=mat('water', hexc('#3cc3d8'), .05, .1),
        lamp=mat('lamp', hexc('#fff3c4'), .3, 0, emit=hexc('#ffe4a0')))
    for k in ('glass', 'water'):
        try: M[k].surface_render_method = 'BLENDED'
        except Exception: pass
    return M


SIGNS = {}


# ------------------------------------------------------------------ primitives complémentaires
def rbox(c, s, m, rx=0.0, rz=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if rx: bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rx, 3, 'X'))
    if rz: bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rz, 3, 'Z'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    T.P.append(obj_from_bm('p', bm, m, smooth=False))


def fb(face, pl, u, o, z, su, so, sz, m):
    """boîte posée sur une façade : pl = plan du mur, u = position le long du mur, o = saillie (vers l'extérieur), z = centre."""
    if face == '-y': box((u, pl - o, z), (su, so, sz), m)
    elif face == '+y': box((u, pl + o, z), (su, so, sz), m)
    elif face == '-x': box((pl - o, u, z), (so, su, sz), m)
    else: box((pl + o, u, z), (so, su, sz), m)


def glazing(face, pl, u0, u1, z0, z1, M, pitch=1.25, transoms=(), mull=.07):
    """mur-rideau : vitrage + meneaux + traverses alu."""
    um, zm = (u0 + u1) / 2, (z0 + z1) / 2
    fb(face, pl, um, .02, zm, u1 - u0, .04, z1 - z0, M['glass'])
    n = max(1, round((u1 - u0) / pitch))
    for i in range(n + 1):
        fb(face, pl, u0 + i * (u1 - u0) / n, .05, zm, mull, .08, z1 - z0, M['frame'])
    for z in (z0, z1) + tuple(transoms):
        fb(face, pl, um, .05, z, u1 - u0 + mull, .08, mull, M['frame'])


def fins(face, pl, u0, u1, z0, z1, M, pitch=.6, depth=.45, t=.07, m='frame'):
    """brise-soleil à lames verticales."""
    n = max(1, round((u1 - u0) / pitch))
    for i in range(n + 1):
        fb(face, pl, u0 + i * (u1 - u0) / n, depth / 2 + .04, (z0 + z1) / 2, t, depth, z1 - z0, M[m])


def slats(face, pl, u0, u1, z0, z1, M, pitch=.28, depth=.35, t=.05, m='frame'):
    """brise-soleil à lames horizontales + 2 montants."""
    k = 0; z = z0 + pitch / 2
    while z < z1:
        fb(face, pl, (u0 + u1) / 2, depth / 2 + .06, z, u1 - u0, depth, t, M[m]); z += pitch; k += 1
    for u in (u0, u1): fb(face, pl, u, depth / 2 + .06, (z0 + z1) / 2, .06, depth + .02, z1 - z0, M['frame'])


def shade(face, pl, u0, u1, z, depth, M, m='trim', th=.14):
    fb(face, pl, (u0 + u1) / 2, depth / 2, z, u1 - u0, depth, th, M[m])


def body(w, d, h, M, ins=.4, plinth=.35):
    bw, bd = w - 2 * ins, d - 2 * ins
    box((0, 0, h / 2), (bw, bd, h), M['wall'])
    box((0, 0, plinth / 2), (bw + .04, bd + .04, plinth), M['dark'])
    return bw, bd


def parapet(w, d, z, M, h=.7, t=.25, m='wall', cx=0.0, cy=0.0, roof=True):
    for s in (-1, 1):
        box((cx, cy + s * (d / 2 - t / 2), z + h / 2), (w, t, h), M[m])
        box((cx + s * (w / 2 - t / 2), cy, z + h / 2), (t, d - 2 * t, h), M[m])
        box((cx, cy + s * (d / 2 - t / 2), z + h + .03), (w, t, .06), M['trim'])
        box((cx + s * (w / 2 - t / 2), cy, z + h + .03), (t, d - 2 * t, .06), M['trim'])
    if roof: box((cx, cy, z + .05), (w - 2 * t, d - 2 * t, .1), M['roof'])


def slab_edge(w, d, z, M, th=.25):
    box((0, 0, z), (w, d, th), M['trim'])


def ac(x, y, z, M, face='-y'):
    """climatiseur (groupe extérieur) avec ventilateur."""
    if face in ('-y', '+y'):
        box((x, y, z + .3), (.9, .38, .6), M['white'])
        cyl((x + .15, y + (-.2 if face == '-y' else .2), z + .3), .2, .03, M['dark'], 10, axis='Y')
    else:
        box((x, y, z + .3), (.38, .9, .6), M['white'])
        cyl((x + (-.2 if face == '-x' else .2), y + .15, z + .3), .2, .03, M['dark'], 10, axis='X')


def solar(x0, x1, y0, y1, z, M, tilt=.2, row=1.3):
    """champ de panneaux photovoltaïques inclinés vers le sud (−Y), sur châssis."""
    n = max(1, int((y1 - y0) / row))
    for i in range(n):
        yc = y0 + (i + .5) * (y1 - y0) / n; L = (y1 - y0) / n * .82
        zc = z + .35 + math.sin(tilt) * L / 2
        rbox(((x0 + x1) / 2, yc, zc), (x1 - x0, L, .05), M['solar'], rx=-tilt)
        k = max(1, int((x1 - x0) / 1.05))
        for j in range(1, k):
            rbox((x0 + j * (x1 - x0) / k, yc, zc + .03), (.03, L, .02), M['metal'], rx=-tilt)
        for xx in (x0 + .2, x1 - .2):
            box((xx, yc + L * .4, z + (zc - z) / 2 + .15), (.06, .06, zc - z + .3), M['metal'])
            box((xx, yc - L * .4, z + .2), (.06, .06, .4), M['metal'])


def column(x, y, z0, z1, M, r=.12, m='metal'):
    cyl((x, y, z0), r, z1 - z0, M[m], 10)


def canopy(x0, x1, y0, y1, z, M, cols=(), th=.22, m='white', fascia=None, lamps=True):
    box(((x0 + x1) / 2, (y0 + y1) / 2, z + th / 2), (x1 - x0, y1 - y0, th), M[m])
    if fascia: box(((x0 + x1) / 2, y0 - .03, z + th / 2), (x1 - x0, .08, th + .12), M[fascia])
    for (cx, cy) in cols: column(cx, cy, 0, z, M)
    if lamps:
        n = max(1, int((x1 - x0) / 2))
        for i in range(n): box((x0 + (i + .5) * (x1 - x0) / n, (y0 + y1) / 2, z - .01), (.3, .3, .03), M['lamp'])


def planter(x, y, M, s=.8, h=.5, r=.45):
    box((x, y, h / 2), (s, s, h), M['trim'])
    sphere((x, y, h + r * .7), r, M['plant'], (8, 5))


def palm_pot(x, y, M, h=2.6):
    box((x, y, .3), (.8, .8, .6), M['dark'])
    cyl((x, y, .6), .09, h, M['wood'], 6, r2=.06)
    for k in range(6):
        a = k * math.pi / 3
        bar((x, y, h + .6), (x + 1.0 * math.cos(a), y + 1.0 * math.sin(a), h + .2), M['plant'], .22)


def bollard(x, y, M):
    cyl((x, y, 0), .1, .9, M['metal'], 8); cyl((x, y, .75), .105, .06, M['lamp'], 8)


def streetlamp(x, y, M, h=4.5):
    cyl((x, y, 0), .07, h, M['metal'], 8)
    box((x, y - .35, h), (.25, .8, .08), M['dark']); box((x, y - .45, h - .05), (.18, .5, .02), M['lamp'])


def sign(name, x, y, z, sw, sh, M, face='-y', frame='frame'):
    """enseigne vierge (le jeu y peint le texte) ; y = plan du support, l'enseigne sort vers -Y."""
    if frame: box((x, y - .04, z), (sw + .12, .08, sh + .12), M[frame])
    box((x, y - .11, z), (sw, .06, sh), M['sign'])
    SIGNS[name] = (round(x, 2), round(y - .14, 2), round(z, 2))


def back_windows(bw, bd, zs, M, n=3, w=1.4, h=1.4, sides=True, back=True, nside=None):
    for z in zs:
        if back:
            for i in range(n):
                xx = -bw / 2 + bw * (i + .5) / n
                glazing('+y', bd / 2, xx - w / 2, xx + w / 2, z, z + h, M, pitch=w)
        if sides:
            m = nside or max(1, round(bd / 3.5))
            for i in range(m):
                yy = -bd / 2 + bd * (i + .5) / m
                for s, f in ((-1, '-x'), (1, '+x')): glazing(f, s * bw / 2 if s > 0 else -bw / 2, yy - w / 2, yy + w / 2, z, z + h, M, pitch=w)


def side_pl(f, bw):
    return bw / 2 if f == '+x' else -bw / 2


# ------------------------------------------------------------------ bâtiments
def banque_m(M):
    """banque contemporaine : portique blanc encadrant un mur-rideau toute hauteur, DAB en façade, brise-soleil, PV en toiture."""
    w, d, h = 12, 10, 7.6
    bw, bd = body(w, d, h, M); yf = -bd / 2
    slab_edge(bw + .1, bd + .1, 3.8, M, .2)
    parapet(w, d, h, M, .8)
    # portique (cadre béton blanc en saillie de 1,2 m)
    pd = 1.2
    for x in (-3.4, 3.4): box((x, yf - pd / 2 + .02, (h + 1.2) / 2), (.55, pd, h + 1.2), M['white'])
    box((0, yf - pd / 2 + .02, h + .6), (7.35, pd, 1.2), M['white'])
    box((0, yf - pd / 2, .08), (7.6, pd + .2, .16), M['trim'])              # emmarchement
    glazing('-y', yf, -3.12, 3.12, .16, h, M, pitch=1.04, transoms=(2.7, 3.8, 5.6))
    box((0, yf - .1, 3.8), (6.24, .12, .22), M['frame'])                    # nez de plancher
    for x in (-.55, .55): box((x, yf - .12, 1.4), (.04, .06, .9), M['metal'])  # poignées
    sign('banque_m', 0, yf - pd + .02, h + .6, 5.4, .75, M, frame=None)
    # DAB (distributeur) dans le trumeau gauche
    ax_ = -4.75
    box((ax_, yf - .02, 1.5), (1.1, .1, 1.9), M['dark'])
    box((ax_, yf - .09, 1.75), (.5, .04, .36), M['lamp'])
    box((ax_, yf - .14, 1.25), (.55, .2, .08), M['metal'])
    box((ax_, yf - .1, 1.05), (.3, .04, .08), M['frame'])
    box((ax_, yf - .3, 2.55), (1.3, .6, .08), M['metal'])
    box((ax_, yf - .06, 2.7), (1.1, .06, .22), M['blue'])
    # baies latérales de façade + brise-soleil
    glazing('-y', yf, 3.8, 5.6, .9, 2.9, M, pitch=.9); fins('-y', yf, 3.8, 5.6, .9, 2.9, M, pitch=.45, depth=.35)
    for u0, u1 in ((-5.6, -3.8), (3.8, 5.6)):
        glazing('-y', yf, u0, u1, 4.5, 7.0, M, pitch=.9); slats('-y', yf, u0, u1, 4.5, 7.0, M)
    for f in ('-x', '+x'):
        pl = side_pl(f, bw)
        glazing(f, pl, -bd / 2 + .6, bd / 2 - .6, 4.5, 6.9, M, pitch=1.1); fins(f, pl, -bd / 2 + .6, bd / 2 - .6, 4.5, 6.9, M, pitch=.55, depth=.3)
        for yy in (-2.2, 2.2): glazing(f, pl, yy - .8, yy + .8, 1.0, 2.8, M, pitch=.8)
    back_windows(bw, bd, (1.0, 4.6), M, sides=False)
    # toiture : PV + clim
    solar(-5.3, 1.5, -1.0, 4.4, h, M)
    for x in (3.0, 4.5): ac(x, 3.0, h + .1, M)
    ac(3.7, 1.0, h + .1, M)
    for x in (-5.4, 5.4): bollard(x, yf - 1.4, M)
    for x in (-2.0, 2.0): bollard(x, yf - 1.95, M)


def commissariat_m(M):
    """hôtel de police moderne : bandeaux bleu/blanc, marquise avec rampe lumineuse, mât, antennes."""
    w, d, h = 10, 10, 7.0
    bw, bd = body(w, d, h, M); yf = -bd / 2
    box((0, 0, 3.5), (bw + .12, bd + .12, .45), M['blue'])
    box((0, 0, 3.78), (bw + .12, bd + .12, .1), M['white'])
    parapet(w, d, h, M, .7, m='white')
    for sg in (-1, 1):
        box((0, sg * (d / 2 - .02), h + .45), (w, .04, .14), M['blue']); box((sg * (w / 2 - .02), 0, h + .45), (.04, d - .08, .14), M['blue'])
    # rez : façade vitrée encadrée de blanc
    box((0, yf - .1, 1.6), (6.4, .2, 3.2), M['white'])
    glazing('-y', yf - .2, -2.9, 2.9, .1, 3.0, M, pitch=.97, transoms=(2.4,))
    box((0, yf - .32, 1.2), (1.8, .04, 2.3), M['dark'])
    for x in (-4.2, 4.2): glazing('-y', yf, x - .5, x + .5, .8, 2.8, M, pitch=1.0)
    # étage : ruban vitré + lames bleues
    glazing('-y', yf, -4.3, 4.3, 4.3, 6.5, M, pitch=1.07)
    slats('-y', yf, -4.3, 4.3, 4.3, 6.5, M, pitch=.36, depth=.3, m='blue')
    # marquise + rampe lumineuse
    canopy(-2.8, 2.8, yf - 2.3, yf, 3.0, M, cols=((-2.6, yf - 2.1), (2.6, yf - 2.1)), fascia='blue')
    sign('commissariat_m', 0, yf - 2.33, 3.12, 4.0, .34, M, frame=None)
    bx, by, bz = 0, yf - 1.9, 3.22
    box((bx, by, bz + .06), (1.5, .3, .12), M['dark'])
    box((bx - .5, by, bz + .2), (.5, .26, .16), M['red']); box((bx + .5, by, bz + .2), (.5, .26, .16), M['blue'])
    box((bx, by, bz + .2), (.5, .26, .16), M['lamp'])
    for x in (-1.5, 1.5): box((x, yf - .25, 2.45), (.35, .06, .35), M['blue'])   # écussons latéraux
    for f in ('-x', '+x'):
        pl = side_pl(f, bw)
        glazing(f, pl, -bd / 2 + .6, bd / 2 - .6, 4.3, 6.5, M, pitch=1.1)
        slats(f, pl, -bd / 2 + .6, bd / 2 - .6, 4.3, 6.5, M, pitch=.36, depth=.3, m='blue')
        for yy in (-2.2, 1.0, 3.4): glazing(f, pl, yy - .6, yy + .6, 1.0, 2.6, M, pitch=1.2)
    back_windows(bw, bd, (1.0,), M, sides=False)
    # toiture : mât de drapeau, antenne, clim, PV
    T.flag(-4.2, yf + .5, h + .7, M, 3.2)
    bar((3.6, 3.4, h), (3.6, 3.4, h + 5.0), M['metal'], .1, 6)
    for k in range(4): bar((3.6, 3.4, h + 1 + k), (3.6 + .5, 3.4, h + 1.5 + k), M['metal'], .04, 4)
    cyl((3.6, 2.9, h + 3.2), .35, .1, M['white'], 10, axis='Y')
    for x in (-1.0, .4): ac(x, 3.5, h + .1, M)
    solar(-4.0, 2.0, -3.5, 1.5, h, M)
    for x in (-3.8, -3.0, 3.0, 3.8): bollard(x, yf - 2.2, M)


def hopital_m(M):
    """centre hospitalier : 4 niveaux, bandeaux brise-soleil, cage vitrée centrale, auvent des urgences, hélistation en toiture."""
    w, d, h = 22, 12, 14.0
    bw, bd = body(w, d, h, M); yf = -bd / 2
    parapet(w, d, h, M, .9)
    fl = (3.5, 7.0, 10.5)
    for z in fl: slab_edge(bw + .1, bd + .1, z, M, .22)
    # cage vitrée centrale (hall + circulations), saillie 0,9 m
    cx0, cx1, cd = -2.6, 2.6, .9
    box((cx0 - .15, yf - cd / 2, h / 2 + .8), (.3, cd, h + 1.6), M['white']); box((cx1 + .15, yf - cd / 2, h / 2 + .8), (.3, cd, h + 1.6), M['white'])
    box((0, yf - cd / 2, h + 1.0), (cx1 - cx0, cd, 1.2), M['white'])
    box((0, -bd / 2 + 1.5, h + .8), (cx1 - cx0 + .6, 3.0, 1.6), M['wall'])            # édicule d'escalier en toiture
    glazing('-y', yf - cd + .04, cx0, cx1, 0.1, h + .4, M, pitch=1.04, transoms=(3.5, 7.0, 10.5))
    sign('hopital_m', 0, yf - cd, h + 1.0, 4.4, .8, M, frame=None)
    box((0, yf - cd - .1, 1.3), (2.2, .05, 2.4), M['dark'])
    canopy(-3.4, 3.4, yf - 2.5, yf - cd, 3.3, M, cols=((-3.2, yf - 2.3), (3.2, yf - 2.3)))
    # ailes : rubans vitrés + débords brise-soleil à chaque niveau
    for u0, u1 in ((-10.6, cx0 - .3), (cx1 + .3, 10.6)):
        for k, z in enumerate((0.0,) + fl):
            if k == 0 and u0 > 0: continue            # rez de l'aile droite = urgences
            glazing('-y', yf, u0 + .2, u1 - .2, z + .9, z + 2.9, M, pitch=1.2)
            shade('-y', yf, u0, u1, z + 3.15, .9, M, m='white')
    # panneau croix rouge (sur l'acrotère, aile gauche)
    px = -7.6
    box((px, yf + .4, h + 1.9), (2.6, .2, 2.6), M['white'])
    box((px, yf + .28, h + 1.9), (2.0, .06, .65), M['red']); box((px, yf + .28, h + 1.9), (.65, .06, 2.0), M['red'])
    for x in (px - 1.0, px + 1.0): box((x, yf + .6, h + .9), (.1, .1, 1.0), M['metal'])
    # urgences : grand auvent + bandeau rouge + baies d'ambulances
    ex0, ex1 = 4.2, 10.85
    canopy(ex0, ex1, yf - 2.5, yf, 4.2, M, cols=((ex0 + .3, yf - 2.25), (ex1 - .3, yf - 2.25)), th=.3)
    box(((ex0 + ex1) / 2, yf - 2.53, 4.35), (ex1 - ex0, .1, .6), M['red'])
    sign('hopital_m_urgences', (ex0 + ex1) / 2, yf - 2.55, 4.35, 3.6, .42, M, frame=None)
    for x in (5.9, 9.0):
        box((x, yf - .03, 1.75), (2.6, .08, 3.4), M['metal'])
        for k in range(6): box((x, yf - .08, .6 + k * .5), (2.5, .03, .04), M['frame'])
    glazing('-y', yf, 3.0, 4.0, .1, 2.6, M, pitch=1.0)
    box(((ex0 + ex1) / 2, yf - 1.25, .02), (ex1 - ex0, 2.5, .04), M['red'])     # marquage au sol
    # côtés / arrière
    for f in ('-x', '+x'):
        pl = side_pl(f, bw)
        for z in (0.0,) + fl:
            for yy in (-3.2, 0, 3.2): glazing(f, pl, yy - .9, yy + .9, z + .9, z + 2.8, M, pitch=.9)
    for z in (0.0,) + fl: glazing('+y', bd / 2, -10.0, 10.0, z + .9, z + 2.8, M, pitch=1.4)
    # hélistation surélevée
    hx, hy, hz, R = -5.3, .7, h + 2.2, 5.0
    for a in range(6):
        t = a * math.pi / 3 + math.pi / 6
        column(hx + R * .75 * math.cos(t), hy + R * .75 * math.sin(t), h + .1, hz, M, .14)
    cyl((hx, hy, hz), R, .3, M['dark'], 16)
    cyl((hx, hy, hz + .3), R - .4, .02, M['white'], 24)
    cyl((hx, hy, hz + .32), R - .8, .02, M['dark'], 24)
    for x in (-1.0, 1.0): box((hx + x, hy, hz + .35), (.45, 3.0, .02), M['white'])
    box((hx, hy, hz + .35), (2.0, .45, .02), M['white'])
    for a in range(12):
        t = a * math.pi / 6
        cyl((hx + (R - .15) * math.cos(t), hy + (R - .15) * math.sin(t), hz + .3), .09, .12, M['lamp'], 6)
    lathe((hx + R - .2, hy, hz + .3), [(0, 0), (.04, 0), (.04, 1.4), (0, 1.4)], M['metal'], 4)    # manche à air
    lathe((hx + R - .2 + .0, hy, hz + 1.65), [(0, -.05), (.18, 0), (.18, .1), (0, .15)], M['red'], 6)
    # équipements techniques côté droit
    box((7.0, 2.5, h + 1.0), (4.0, 3.0, 2.0), M['wall'])
    for x in (5.6, 7.0, 8.4): ac(x, -1.0, h + .1, M)
    solar(2.8, 10.4, -4.8, -1.8, h, M)
    for x in (-10.0, -6.0): streetlamp(x, yf - 1.5, M)


def epicerie_m(M):
    """supérette contemporaine : vitrine toute largeur, portes coulissantes, auvent acier, grand bandeau-enseigne, PV."""
    w, d, h = 10, 8, 5.2
    bw, bd = body(w, d, h, M); yf = -bd / 2
    parapet(w, d, h, M, .6)
    box((0, yf - .12, 4.35), (w, .24, 1.9), M['white'])                       # bandeau de façade
    sign('epicerie_m', 0, yf - .24, 4.4, 7.2, 1.05, M, frame='red')
    glazing('-y', yf, -4.65, 4.65, .1, 3.25, M, pitch=1.16, transoms=(2.6,))
    box((-.62, yf - .1, 1.3), (1.2, .04, 2.45), M['glass']); box((.62, yf - .1, 1.3), (1.2, .04, 2.45), M['glass'])
    box((0, yf - .12, 2.6), (2.6, .1, .14), M['frame'])
    canopy(-5.0, 5.0, yf - 2.2, yf - .24, 3.35, M, cols=((-4.8, yf - 2.0), (4.8, yf - 2.0)), th=.18, m='metal', fascia='red')
    # étals de fruits & légumes + range-caddies
    for x, c in ((-3.6, 'red'), (-2.4, 'plant')):
        box((x, yf - 1.0, .45), (1.0, .8, .9), M['wood'])
        rbox((x, yf - 1.0, .95), (.95, .75, .12), M[c], rx=-.25)
    for k in range(4):
        x = 2.4 + k * .45
        bar((x, yf - .7, .9), (x, yf - 1.6, .9), M['metal'], .04, 4); bar((x, yf - 1.6, .9), (x, yf - 1.6, .1), M['metal'], .03, 4)
        box((x, yf - 1.15, .7), (.4, .8, .35), M['metal'])
    # côtés : bandeau rouge, porte de service, arrière : quai
    for f in ('-x', '+x'):
        pl = side_pl(f, bw); fb(f, pl, 0, .03, 3.2, bd, .06, .4, M['red'])
        glazing(f, pl, -2.6, -1.0, 1.0, 2.6, M, pitch=1.6)
    box((1.5, bd / 2 + .03, 1.6), (3.0, .08, 3.2), M['metal'])
    for k in range(7): box((1.5, bd / 2 + .08, .4 + k * .42), (2.95, .03, .04), M['frame'])
    solar(-4.6, 2.4, -3.4, 3.4, h, M)
    for x, y in ((3.6, 2.4), (3.6, .6), (3.6, -1.2)): ac(x, y, h + .1, M)


def tikafe_m(M):
    """lounge-bar : bardage bois, façade repliable ouverte sur une terrasse en bois couverte de voiles d'ombrage, pergola en toit."""
    w, d, h = 10, 8, 4.2
    bw, bd = body(w, d, h, M); yf = -bd / 2
    parapet(w, d, h, M, .5)
    # bardage bois vertical sur les trumeaux de façade et les côtés
    for x0, x1 in ((-4.85, -4.1), (4.1, 4.85)):
        n = int((x1 - x0) / .16)
        for i in range(n): box((x0 + (i + .5) * (x1 - x0) / n, yf - .03, h / 2), (.1, .06, h), M['wood'])
    box((0, yf - .1, 3.6), (8.2, .2, 1.2), M['wood'])                          # linteau bois
    sign('tikafe_m', 0, yf - .2, 3.6, 4.2, .6, M, frame=None)
    # façade vitrée repliée (vantaux en accordéon sur les côtés) + intérieur
    box((0, yf + .5, 1.5), (8.0, .05, 3.0), M['dark'])
    for s in (-1, 1):
        for k in range(4): rbox((s * (3.7 - k * .25), yf - .1, 1.5), (.9, .05, 2.95), M['glass'], rz=s * (.5 if k % 2 else -.5))
    box((0, yf + .9, .55), (5.0, .6, 1.1), M['wood']); box((0, yf + .9, 1.13), (5.2, .7, .06), M['white'])  # comptoir
    for x in (-1.6, 0, 1.6): sphere((x, yf + .9, 2.5), .16, M['lamp'], (8, 5)); bar((x, yf + .9, 2.6), (x, yf + .9, 3.0), M['dark'], .02, 4)
    # terrasse bois
    td = 2.45
    box((0, yf - td / 2, .12), (w, td, .24), M['wood'])
    for i in range(1, 12): box((-5 + i * 10 / 12, yf - td / 2, .245), (.03, td, .01), M['dark'])
    # mâts + voiles d'ombrage triangulaires
    pts = [(-4.8, yf - td + .15), (0, yf - td + .15), (4.8, yf - td + .15)]
    for x, y in pts: cyl((x, y, .24), .07, 3.4, M['metal'], 8)
    for s in (-1, 1):
        a = (s * 4.75, yf - td + .2, 3.4); b = (0, yf - td + .2, 2.7); c = (s * 2.4, yf - .1, 3.95)
        poly([a, b, c], [(0, 1, 2)], M['white'], both=True)
        bar(a, b, M['lamp'], .03, 4)
    for x, y in ((-3.3, yf - 1.3), (0, yf - 1.1), (3.3, yf - 1.3)):     # tables hautes + tabourets
        cyl((x, y, .24), .05, .85, M['metal'], 6); cyl((x, y, 1.09), .4, .05, M['wood'], 12)
        for a in range(3):
            t = a * 2.1 + .4
            cyl((x + .65 * math.cos(t), y + .65 * math.sin(t), .24), .04, .55, M['metal'], 6)
            cyl((x + .65 * math.cos(t), y + .65 * math.sin(t), .79), .18, .06, M['dark'], 10)
    for x in (-4.6, 4.6): planter(x, yf - 1.2, M, .55, .45, .35)
    # côtés
    for f in ('-x', '+x'):
        pl = side_pl(f, bw)
        for i in range(int(bd / .4)): fb(f, pl, -bd / 2 + (i + .5) * bd / int(bd / .4), .03, h / 2, .2, .06, h, M['wood'])
    # toit-terrasse : pergola bois + bacs plantés
    for x in (-3.6, 3.6):
        for y in (-2.5, 1.5): cyl((x, y, h + .1), .07, 2.2, M['wood'], 6)
    for x in (-3.6, 3.6): box((x, -.5, h + 2.3), (.12, 4.4, .14), M['wood'])
    for i in range(14): box((-3.9 + i * .6, -.5, h + 2.42), (.08, 4.6, .12), M['wood'])
    for x in (-4.3, 4.3): box((x, 2.8, h + .35), (1.0, 1.6, .5), M['wood']); sphere((x, 2.8, h + .8), .5, M['plant'], (8, 5))
    ac(-1.0, 3.2, h + .1, M, '+y'); ac(1.0, 3.2, h + .1, M, '+y')


def mode_m(M):
    """boutique de mode : grand cadre blanc en saillie, vitrine toute hauteur avec mannequins, lames bois à l'étage."""
    w, d, h = 10, 8, 7.0
    bw, bd = body(w, d, h, M); yf = -bd / 2
    parapet(w, d, h, M, .6)
    fd = .7  # cadre « picture frame »
    for x in (-4.7, 4.7): box((x, yf - fd / 2, 3.55), (.5, fd, 7.1), M['white'])
    box((0, yf - fd / 2, 6.85), (9.9, fd, .7), M['white']); box((0, yf - fd / 2, .1), (9.9, fd, .2), M['white'])
    sign('mode_m', 0, yf - fd, 6.85, 5.0, .5, M, frame=None)
    glazing('-y', yf, -4.45, 4.45, .2, 3.3, M, pitch=2.2)
    box((3.1, yf - .1, 1.35), (1.4, .05, 2.3), M['frame'])
    box((3.1, yf - .14, 1.35), (1.2, .04, 2.1), M['glass'])
    for x in (-3.2, -1.7, -.2):                                                  # mannequins
        cyl((x, yf + .7, .2), .25, .1, M['dark'], 8); cyl((x, yf + .7, .3), .03, .7, M['metal'], 4)
        lathe((x, yf + .7, 1.0), [(.0, 0), (.17, .0), (.13, .35), (.2, .65), (.08, .75), (0, .75)], M['white'], 8)
        sphere((x, yf + .7, 1.9), .12, M['white'], (8, 5))
    box((0, yf + .2, 3.5), (8.9, .4, .3), M['frame'])                          # nez de plancher
    rbox((0, yf - .55, 3.45), (8.9, 1.1, .05), M['glass'], rx=.08)           # marquise verre
    for x in (-3.5, 0, 3.5): bar((x, yf, 4.2), (x, yf - 1.0, 3.5), M['metal'], .04, 4)
    glazing('-y', yf, -4.45, 4.45, 3.75, 6.4, M, pitch=1.48)
    fins('-y', yf, -4.3, 4.3, 3.75, 6.4, M, pitch=.43, depth=.3, t=.1, m='wood')
    for f in ('-x', '+x'):
        pl = side_pl(f, bw)
        glazing(f, pl, -1.8, -1.0, .8, 6.2, M, pitch=.8)
        ac(pl + (.19 if f == '+x' else -.19), 1.8, 4.0, M, f)
    back_windows(bw, bd, (4.2,), M, n=2, sides=False)
    for x, y in ((-3.5, 1.5), (-1.8, 1.5)): ac(x, y, h + .1, M)
    solar(.0, 4.3, -3.0, 3.0, h, M)
    for x in (-4.4, 4.4): planter(x, yf - 1.6, M, .6, .5, .35)


def agence_m(M):
    """agence immobilière : rez vitré, étage en porte-à-faux d'1 m à lames verticales, panneau bleu, PV."""
    w, d, h = 8, 8, 6.6
    bw, bd = body(w, d, h, M); yf = -bd / 2
    parapet(w, d, h, M, .5)
    oh = 1.0
    box((0, yf - oh / 2, (3.3 + h) / 2), (w, oh, h - 3.3), M['wall'])          # porte-à-faux
    box((0, yf - oh / 2, h + .25), (w, oh, .5), M['wall'])
    box((0, yf - oh / 2, 3.36), (w, oh, .12), M['trim'])
    for i in range(3): box((-2.0 + i * 2.0, yf - oh / 2, 3.29), (.3, .3, .02), M['lamp'])
    sign('agence_m', 0, yf - oh, 3.72, 4.6, .5, M, frame=None)
    glazing('-y', yf - oh, -3.8, 3.8, 4.15, 6.35, M, pitch=1.27)
    fins('-y', yf - oh, -3.7, 3.7, 4.15, 6.35, M, pitch=.46, depth=.32)
    box((-3.45, yf - .05, 1.65), (.9, .1, 3.3), M['blue'])                     # panneau bleu
    glazing('-y', yf, -2.95, 3.85, .1, 3.25, M, pitch=1.13, transoms=(2.5,))
    box((1.6, yf - .1, 1.25), (1.1, .04, 2.3), M['glass']); box((1.6, yf - .12, 1.25), (.05, .05, .9), M['metal'])
    box((-1.0, yf + .9, .5), (1.6, .7, 1.0), M['white'])                       # comptoir d'accueil
    for k in range(3): box((-1.8 + k * 1.2, yf + .05, 1.6), (.9, .03, .7), M['sign'])   # annonces en vitrine
    for f in ('-x', '+x'):
        pl = side_pl(f, bw)
        glazing(f, pl, -1.5, 1.5, 4.1, 6.2, M, pitch=1.0)
        glazing(f, pl, -2.8, -1.4, .9, 2.7, M, pitch=1.4)
        ac(pl + (.19 if f == '+x' else -.19), 2.2, 1.8, M, f)
    back_windows(bw, bd, (1.0, 4.1), M, n=2, sides=False)
    solar(-3.4, 3.4, -2.8, 3.0, h, M)
    planter(-3.4, yf - 1.6, M, .6, .5, .35); box((3.0, yf - 1.7, .23), (1.5, .45, .06), M['wood']); box((3.0, yf - 1.7, .1), (1.3, .3, .2), M['metal'])


def garage_m(M):
    """garage moderne : atelier en bardage métallique à toit monopente PV, 2 portes sectionnelles, bureau vitré, borne de recharge."""
    w, d = 12, 10; hf, hb = 6.4, 5.4
    yf = -d / 2 + .15; ybk = d / 2 - .15
    wx0, wx1 = -5.85, 2.0
    # atelier (corps maçonné + bardage)
    prof = [(yf, 0), (ybk, 0), (ybk, hb), (yf, hf)]
    T.prism_yz(prof, wx0, wx1, M['wall'])
    box(((wx0 + wx1) / 2, 0, .2), (wx1 - wx0 + .04, d - .26, .4), M['dark'])
    for f, pl in (('-x', wx0),):
        for i in range(int((d - .3) / .45)):
            yy = yf + (i + .5) * .45
            fb(f, pl, yy, .03, (hf + hb) / 2 - .6, .06, .06, hb - .8, M['metal'])
        glazing(f, pl, -3.5, 3.5, 3.8, 4.6, M, pitch=1.4)
    ang = math.atan2(hf - hb, d)
    rbox(((-6 + wx1) / 2 , 0, (hf + hb) / 2 + .1), (wx1 + 6.0, math.hypot(d, hf - hb), .15), M['roof'], rx=ang)
    for i in range(4):
        yy = -3.6 + i * 2.4; zz = hf - (yy + d / 2) / d * (hf - hb) + .3
        rbox((-2.0, yy, zz), (7.2, 2.0, .05), M['solar'], rx=ang)
    box(((wx0 + wx1) / 2, yf - .1, 5.55), (wx1 - wx0, .2, 1.4), M['white'])  # bandeau
    sign('garage_m', (wx0 + wx1) / 2, yf - .2, 5.55, 5.6, .9, M, frame=None)
    for x in (-4.0, -.3):
        box((x, yf - .04, 2.05), (3.2, .1, 4.1), M['metal'])
        for k in range(8): box((x, yf - .1, .3 + k * .5), (3.15, .04, .05), M['frame'])
        for q in (-1, 1): box((x + q * 1.7, yf - .1, 2.1), (.2, .2, 4.2), M['dark'])
        box((x, yf - .1, 4.25), (3.6, .2, .2), M['dark'])
    box(((wx0 + wx1) / 2, yf - 1.2, .02), (wx1 - wx0, 2.4, .04), M['trim'])
    # bureau vitré
    ox0, ox1, oh = 2.0, 5.85, 3.6
    box(((ox0 + ox1) / 2, 2.6, oh / 2), (ox1 - ox0, ybk * 2 - 7.2 + 1.5, oh), M['wall'])   # local arrière
    box(((ox0 + ox1) / 2, 0, oh + .15), (ox1 - ox0 + .15, d, .3), M['white'])
    glazing('-y', yf, ox0 + .1, ox1, .05, oh, M, pitch=.96)
    glazing('+x', ox1, yf, 1.0, .05, oh, M, pitch=1.2)
    box(((ox0 + ox1) / 2, yf + 1.8, .5), (2.0, .6, 1.0), M['white'])           # comptoir
    canopy(ox0, ox1 + .15, yf - 1.6, yf, oh - .05, M, cols=((ox1, yf - 1.45),), th=.2)
    for x in (3.0, 4.6): ac(x, 2.5, oh + .3, M)
    box(((ox0 + ox1) / 2, 4.0, oh + .45), (ox1 - ox0 - .2, 1.6, .3), M['wall'])
    # borne de recharge + pneus
    bx, by = 5.2, yf - 2.1
    box((bx, by, .9), (.45, .3, 1.8), M['white']); box((bx, by - .16, 1.35), (.3, .02, .35), M['lamp']); box((bx, by - .16, .6), (.38, .02, .5), M['blue'])
    bar((bx + .24, by - .1, 1.1), (bx + .45, by - .4, .4), M['dark'], .04, 4)
    for (tx, ty, n) in ((-5.3, yf - .7, 4), (-5.3, yf - 1.5, 3)):
        for k in range(n):
            cyl((tx, ty, k * .23), .34, .22, M['dark'], 12); cyl((tx, ty, k * .23 + .21), .17, .02, M['metal'], 8)


def concession_m(M):
    """concession : showroom tout vitré sous une fine dalle débordante, volume arrière plein, voiture sur podium, totem."""
    w, d, h = 10, 10, 5.2
    yb = 2.0
    box((0, (yb + d / 2) / 2, h / 2), (w - .3, d / 2 - yb - .15, h), M['wall'])      # volume arrière (ateliers, bureaux)
    box((0, (yb + d / 2) / 2, h + .5), (w, d / 2 - yb, 1.0), M['wall'])
    yf = -d / 2 + .15
    box((0, (yf + yb) / 2, .07), (w - .3, yb - yf, .14), M['white'])               # sol du showroom
    glazing('-y', yf, -4.85, 4.85, .14, h, M, pitch=1.62, transoms=(4.2,))
    for f, pl in (('-x', -4.85), ('+x', 4.85)): glazing(f, pl, yf, yb, .14, h, M, pitch=1.4, transoms=(4.2,))
    box((0, (yf - 2.0 + yb) / 2, h + .2), (w, yb - yf + 2.0, .35), M['white'])   # dalle débordante (2 m à l'avant)
    box((0, yf - 2.0, h + .2), (w, .1, .5), M['metal'])
    for x in (-4.85, 4.85): column(x, yf - 1.85, 0, h, M, .1)
    sign('concession_m', 0, yf - 2.03, h + .2, 5.5, .38, M, frame=None)
    for x in (-3, 0, 3): box((x, yf - 1.0, h + .01), (.3, .3, .03), M['lamp'])
    box((0, -.8, .3), (2.0, 1.5, .02), M['white'])
    # podium + voiture
    cyl((0, -1.2, .14), 2.4, .18, M['white'], 20)
    cx, cy, cz = 0, -1.2, .32
    box((cx, cy, cz + .5), (4.2, 1.8, .6), M['red'])
    rbox((cx + .2, cy, cz + 1.05), (2.2, 1.6, .5), M['glass'])
    box((cx + .2, cy, cz + 1.32), (2.0, 1.5, .06), M['red'])
    for x in (-1.35, 1.35):
        for y in (-.85, .85): cyl((cx + x, cy + y, cz + .35), .34, .26, M['dark'], 12, axis='Y')
    for y in (-.6, .6): box((cx - 2.11, cy + y, cz + .6), (.02, .3, .12), M['lamp'])
    box((-3.2, yb - .6, .5), (1.4, .7, 1.0), M['white'])                          # bureau vendeur
    # totem
    tx, ty = 4.4, yf - 2.2
    box((tx, ty, 3.0), (.9, .3, 6.0), M['blue']); box((tx, ty - .16, 4.9), (.7, .02, .7), M['sign'])
    for x in (-4.5, -2.2): bollard(x, yf - 2.2, M)
    # toit : clim + PV
    for x in (-3.0, -1.6): ac(x, 3.6, h + 1.0, M)
    solar(-.5, 4.6, 2.3, 4.7, h + 1.0, M, row=1.2)


def mairie_m(M):
    """hôtel de ville contemporain : deux ailes enduites à brise-soleil verticaux, atrium vitré central, grande marquise, mât."""
    w, d = 20, 12; hw, ha = 8.0, 10.0
    yf = -d / 2 + .15; ybk = d / 2 - .15; bd = ybk - yf
    for s in (-1, 1):
        cx = s * 7.0
        box((cx, 0, hw / 2), (5.8, bd, hw), M['wall'])
        box((cx, 0, .175), (5.82, bd + .04, .35), M['dark'])
        parapet(6.0, d, hw, M, .7, cx=cx)
        box((cx, 0, 4.0), (5.9, bd + .1, .22), M['trim'])
        for z0 in (.6, 4.6):
            glazing('-y', yf, cx - 2.5, cx + 2.5, z0, z0 + 2.8, M, pitch=1.25)
            fins('-y', yf, cx - 2.6, cx + 2.6, z0 - .1, z0 + 2.9, M, pitch=.52, depth=.5, t=.09, m='wood')
            f = '+x' if s > 0 else '-x'
            glazing(f, s * 9.9, -4.2, 4.2, z0, z0 + 2.4, M, pitch=1.4)
            glazing('+y', ybk, cx - 2.2, cx + 2.2, z0 + .4, z0 + 2.4, M, pitch=1.1)
        solar(cx - 2.4, cx + 2.4, -4.0, 4.6, hw, M)
    # atrium vitré
    ax0, ax1 = -4.0, 4.0
    box((0, ybk - .5, ha / 2), (ax1 - ax0, 1.0, ha), M['wall'])
    box((0, 0, ha + .2), (ax1 - ax0 + .1, d, .4), M['white'])
    glazing('-y', yf, ax0, ax1, .1, ha - 1.0, M, pitch=1.0, transoms=(4.0, 6.8))
    box((0, yf - .2, ha - .5), (ax1 - ax0 + .1, .4, 1.0), M['white'])
    sign('mairie_m', 0, yf - .4, ha - .5, 5.2, .7, M, frame=None)
    for s in (-1, 1): glazing('+x' if s > 0 else '-x', s * 4.0, yf, ybk - 1.0, hw + .1, ha, M, pitch=1.3)
    rbox((0, 0, ha + .5), (5.0, 7.0, .2), M['glass'])                         # verrière
    box((0, yf + .2, 4.0), (ax1 - ax0, .4, .2), M['trim'])                      # coursive
    box((0, yf + 1.5, .5), (3.0, 1.0, 1.0), M['wood'])                          # banque d'accueil
    # grande marquise
    canopy(-6.5, 6.5, yf - 2.45, yf, 4.8, M, cols=((-6.2, yf - 2.2), (-2.1, yf - 2.2), (2.1, yf - 2.2), (6.2, yf - 2.2)), th=.3, fascia='white')
    # parvis : estrade + marches
    box((0, yf - 1.0, .15), (13.0, 2.0, .3), M['trim'])
    for i in range(2): box((0, yf - 2.0 - .22 * (i + .5), (.2 - i * .1) / 2), (8.0, .22, .2 - i * .1), M['trim'])
    # mât + drapeau français
    fx, fy = -8.6, yf - 2.0
    cyl((fx, fy, 0), .25, .3, M['trim'], 8)
    T.flag(fx, fy, .3, M, 9.0)
    for x in (-9.5, 9.5): planter(x, yf - 1.2, M, .8, .5, .45)
    palm_pot(8.2, yf - 1.6, M)
    for x in (-4.0, 4.0): bollard(x, yf - 2.35, M)


def hotel_or(M):
    """tour d'hôtel balnéaire (âge d'or) : socle-lobby vitré, 7 niveaux de chambres à balcons filants, piscine sur le toit."""
    w, d = 16, 12; hl, fh, nf = 4.5, 3.1, 7
    h = hl + nf * fh
    bw, bd = body(w, d, h, M); yf = -bd / 2
    # lobby vitré
    glazing('-y', yf, -7.7, 7.7, .35, hl - .3, M, pitch=1.4, transoms=(3.0,))
    box((0, yf - .1, 1.4), (2.4, .05, 2.6), M['dark'])
    box((0, 0, hl - .1), (w, d, .3), M['trim'])
    canopy(-4.5, 4.5, yf - 2.45, yf, 3.4, M, cols=((-4.2, yf - 2.2), (4.2, yf - 2.2)), th=.3, fascia='white')
    sign('hotel_or_entree', 0, yf - 2.48, 3.55, 4.0, .3, M, frame=None)
    for x in (-6.5, 6.5): palm_pot(x, yf - 1.4, M)
    # étages : balcons filants (dalle, garde-corps verre, refends), baies
    bd_ = 1.6
    for k in range(nf):
        z = hl + k * fh
        box((0, yf - bd_ / 2, z), (w, bd_, .22), M['white'])
        box((0, yf - bd_ + .04, z + .6), (w - .1, .03, 1.0), M['glass'])
        box((0, yf - bd_ + .04, z + 1.12), (w - .1, .06, .05), M['metal'])
        for x in (-8.0 + .1, -4, 0, 4, 8.0 - .1): box((x, yf - bd_ / 2, z + 1.6), (.15, bd_, 3.0), M['wall'])
        glazing('-y', yf, -7.7, 7.7, z + .15, z + 2.75, M, pitch=2.0)
        for f in ('-x', '+x'):
            pl = side_pl(f, bw)
            for yy in (-3.6, 0, 3.6): glazing(f, pl, yy - .7, yy + .7, z + .7, z + 2.6, M, pitch=1.4)
        for xx in (-6, -2, 2, 6): glazing('+y', bd / 2, xx - 1.0, xx + 1.0, z + .7, z + 2.6, M, pitch=1.0)
        if k == 0:
            for xx in (-7.0, 7.0): ac(xx, bd / 2 + .19, .1, M, '+y')
    # toiture : dalle, garde-corps verre, piscine, plage en bois, pergola, transats, parasols
    box((0, 0, h + .1), (w, d, .2), M['trim'])
    for s in (-1, 1):
        box((0, s * (d / 2 - .05), h + .7), (w, .04, 1.0), M['glass'])
        box((s * (w / 2 - .05), 0, h + .7), (.04, d, 1.0), M['glass'])
        box((0, s * (d / 2 - .05), h + 1.22), (w, .07, .05), M['metal'])
        box((s * (w / 2 - .05), 0, h + 1.22), (.07, d, .05), M['metal'])
    box((0, -.8, h + .25), (w - .4, d - 4.0, .1), M['wood'])
    box((-1.5, -1.6, h + .32), (9.0, 4.0, .1), M['trim'])
    box((-1.5, -1.6, h + .36), (8.6, 3.6, .04), M['water'])
    for i, x in enumerate((-5.0, -3.0, 1.5, 3.5)):
        rbox((x, -4.6, h + .5), (.7, 1.7, .1), M['white'])
        rbox((x, -5.25, h + .62), (.7, .5, .1), M['white'], rx=.6)
    for x in (-4.0, 2.5):
        cyl((x, -4.6, h + .3), .04, 2.3, M['metal'], 6)
        lathe((x, -4.6, h + 2.2), [(0, 0), (1.3, 0), (0, .45)], M['red' if x < 0 else 'white'], 10)
    for x in (5.0, 7.0):                                                       # pergola bois côté bar
        for y in (-3.5, 1.5): cyl((x, y, h + .3), .08, 2.6, M['wood'], 6)
    for i in range(9): box((6.0, -3.6 + i * .65, h + 2.95), (2.6, .1, .14), M['wood'])
    box((6.0, -1.0, h + .8), (1.2, 2.2, 1.0), M['wood'])
    # couronne-enseigne et édicule technique
    box((0, d / 2 - 1.8, h + 1.6), (6.0, 3.0, 3.0), M['wall'])
    for x in (-1.4, 1.4): ac(x, d / 2 - .6, h + 3.1, M, '+y')
    box((0, d / 2 - 3.3, h + 3.6), (7.0, .3, 1.4), M['white'])
    sign('hotel_or', 0, d / 2 - 3.45, h + 3.6, 6.2, 1.0, M, frame=None)
    solar(-2.6, 2.6, d / 2 - 3.0, d / 2 - .4, h + 3.1, M, row=1.2)


# =====================================================================================
BUILDINGS = [('banque_m', banque_m), ('commissariat_m', commissariat_m), ('hopital_m', hopital_m), ('epicerie_m', epicerie_m),
             ('tikafe_m', tikafe_m), ('mode_m', mode_m), ('agence_m', agence_m), ('garage_m', garage_m),
             ('concession_m', concession_m), ('mairie_m', mairie_m), ('hotel_or', hotel_or)]


def build():
    reset(); M = materials(); objs = []; total = 0
    for i, (name, fn) in enumerate(BUILDINGS):
        T.P.clear(); fn(M); o = join(list(T.P), name)
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.name = name; o.location.x = i * 40
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons); total += tris
        print(f'{name:15s} {tris:5d} tris  dims', tuple(round(v, 2) for v in o.dimensions), ' sign', SIGNS.get(name))
        objs.append(o)
    print('signs', SIGNS)
    print('total', total, 'tris')
    export(os.path.join(OUT, 'modern.glb'), objs)


if __name__ == '__main__':
    build()
