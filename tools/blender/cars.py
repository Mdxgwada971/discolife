# Discolife — voitures de la concession, modélisées dans Blender (bpy 5.3).
# Lancer :  python tools/blender/cars.py      (ou depuis build_models.py)
# Principe : une seule coque lissée (sections transversales « lofées » de l'avant à l'arrière, puis subdivision),
# avec vitres, montants et joints taillés dans la même surface ; passages de roues creusés par booléen ;
# phares, calandre, plaques et feux « décalqués » (shrinkwrap) sur la carrosserie ; roues tournées (pneu, jante, disque).
# Repère : x = largeur, y = longueur (avant vers -Y), z = hauteur. Le matériau « paint » est recoloré par le jeu.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import reset, mat, hexc, obj_from_bm, rounded_box, ellipsoid, join, export, OUT


def smooth(a, b, x):
    k = min(1, max(0, (x - a) / (b - a))) if b != a else (1 if x >= a else 0)
    return k * k * (3 - 2 * k)


def lerp(a, b, k):
    return a + (b - a) * k


def piece(keys, t):
    """Interpolation douce entre points clés (t, valeur)."""
    if t <= keys[0][0]: return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            return lerp(v0, v1, smooth(t0, t1, t))
    return keys[-1][1]


def materials():
    M = dict(paint=mat('paint', hexc('#3b7bff'), .3, .2), glass=mat('glass', hexc('#2b4257'), .06), trim=mat('trim', hexc('#1c1d21'), .55),
             well=mat('well', hexc('#0e0e10'), .95), tire=mat('tire', hexc('#1b1b1c'), .92), rim=mat('rim', hexc('#cfd3da'), .3, .35),
             rimd=mat('rimd', hexc('#3a3d44'), .45, .3), disc=mat('disc', hexc('#8a8d93'), .5, .3), cal=mat('cal', hexc('#c8202b'), .4),
             lightF=mat('lightF', hexc('#fff8dc'), .15, emit=hexc('#fff3c4')), lightR=mat('lightR', hexc('#e0202e'), .25, emit=hexc('#d0101e')),
             lens=mat('lens', hexc('#ff9b2a'), .3), chrome=mat('chrome', hexc('#e4e7ec'), .2, .4), plate=mat('plate', hexc('#f4f4ef'), .6))
    return M


# ------------------------------------------------------------------------------------------------ coque
def build_shell(P, M):
    L, W = P['L'], P['W']; N = P.get('N', 64)
    us = [k / N for k in range(N + 1)]
    ts = [.5 * u + .25 * (1 - math.cos(math.pi * u)) for u in us]  # plus serré à l'avant et à l'arrière

    def hw(t):  # demi-largeur vue de dessus
        f = 1 - P.get('noseR', .1) * (1 - smooth(0, P.get('noseL', .14), t)) ** 2 - P.get('tailR', .08) * (1 - smooth(0, P.get('tailL', .12), 1 - t)) ** 2
        hip = P.get('hip', 0) * math.exp(-((t - P['wheels'][1]) / .09) ** 2)  # hanches au-dessus des roues arrière
        return W / 2 * f + hip

    def gfrac(t):  # 0 = capot / coffre, 1 = toit
        a, b, c, d = P['glass']  # pied de pare-brise, haut du pare-brise, haut de lunette, bas de lunette
        return min(smooth(a, b, t), 1 - smooth(c, d, t)) if d > c else smooth(a, b, t)

    rings = []
    for t in ts:
        y = -L / 2 + L * t; h = hw(t); zb = piece(P['belt'], t); zbot = piece(P['bottom'], t); g = gfrac(t)
        zr = piece(P['roof'], t); rw = lerp(h - .16, h * P.get('tumble', .8), g)
        zlo = zbot + .45 * (zb - zbot)
        lg = P.get('ledge', .1)
        hood = [(h - lg - .01, zb + .012), (h * .78, zb + .03), (h * .62, zb + .04), (h * .3, zb + .05), (0, zb + .055)]
        green = [(h - lg, zb + .025), (rw + .025, zr - .05), (rw - .06, zr - .004), (rw * .5, zr + .018), (0, zr + .022)]
        top = [(lerp(a[0], b[0], g), lerp(a[1], b[1], g)) for a, b in zip(hood, green)]
        half = [(0, zbot), (h - .17, zbot), (h - .035, zbot + .11), (h, zlo), (h - .012, zb - .1), (h - .045, zb - .012), (h - lg * .75, zb + .008)] + top
        # ailes bombées : là où la roue dépasse la ligne de caisse, les ailes montent au-dessus (le centre du capot reste bas)
        fb = 0
        for tw_ in P['wheels']:
            need = 2 * P['wr'] + P.get('archLift', .02) + P.get('archGap', .065) + .1 - zb
            if need > 0: fb = max(fb, need * math.exp(-((t - tw_) / (P['wr'] * 1.35 / L)) ** 2))
        if fb > .002:
            wts = [0, 0, 0, .15, .5, .85, 1, 1, .85, .6, .2, 0]
            half = [(x, z + fb * wts[i] * (1 if i < 7 else 1 - g)) for i, (x, z) in enumerate(half)]
        rings.append((t, y, g, half))
    n = len(rings[0][3])  # points par demi-section (0 = bas centre, n-1 = haut centre)
    bm = bmesh.new(); cr = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
    V = []
    for t, y, g, half in rings:
        right = [bm.verts.new((x, y, z)) for x, z in half]
        left = [bm.verts.new((-x, y, z)) for x, z in reversed(half[1:-1])]
        V.append(right + left)  # anneau fermé : bas centre -> droite -> haut centre -> gauche
    R = len(V[0])

    def band(q):  # indice du point « côté » (0..n-1) pour l'arête q -> q+1 de l'anneau
        return q if q < n - 1 else R - 1 - q - 1 if q >= n else n - 2

    mats = ['paint', 'glass', 'trim', 'lightF', 'lightR', 'well', 'plate', 'chrome']
    for m_ in mats: pass
    a_, b_, c_, d_ = P['glass']; tb = P.get('bpillar', (b_ + c_) / 2)
    faces_mat = []
    for k in range(N):
        ta, tb_ = rings[k][0], rings[k + 1][0]; ga, gb = rings[k][2], rings[k + 1][2]; tm = (ta + tb_) / 2
        for q in range(R):
            f = bm.faces.new((V[k][q], V[k][(q + 1) % R], V[k + 1][(q + 1) % R], V[k + 1][q]))
            i = q if q < n - 1 else (R - q - 1)  # bande symétrique : 0..n-2 (n-1 n'existe pas)
            # i : bande entre le point i et i+1 de la demi-section
            mname = 'paint'
            gmin = min(ga, gb)
            side_glass = P.get('sideGlass', (b_, c_))
            if i == 6 and gmin > .3 and side_glass[0] - .02 <= tm <= side_glass[1] + .02: mname = 'trim'  # joint de vitre
            if i == 7 and gmin > .9 and side_glass[0] <= tm <= side_glass[1]:
                mname = 'trim' if abs(tm - tb) < P.get('bw', .012) or any(abs(tm - x) < .01 for x in P.get('extraPillars', [])) else 'glass'
            if i >= 9 and a_ + .01 < tm < b_ - .005: mname = 'glass'  # pare-brise
            if i == 8 and a_ + .03 < tm < b_ - .02: mname = 'glass' if P.get('wideWs') else 'paint'
            if d_ > c_ and i >= 9 and c_ + .005 < tm < d_ - .01: mname = 'glass'  # lunette arrière
            if P.get('sunroof') and i >= 10 and P['sunroof'][0] < tm < P['sunroof'][1]: mname = 'glass'
            faces_mat.append((f, mname))
        # arête de caractère (épaule) un peu marquée
        for q in (5, R - 5):
            e = bm.edges.get((V[k][q], V[k + 1][q]))
            if e: e[cr] = P.get('crease', .55)
    # bouchons avant / arrière : un anneau intérieur puis un n-gone (lissé par la subdivision)
    for k, sgn in ((0, -1), (N, 1)):
        ring = V[k]; cx = 0; cz = sum(v.co.z for v in ring) / R; y = ring[0].co.y
        inner = [bm.verts.new((v.co.x * .82, y + sgn * .035, cz + (v.co.z - cz) * .82)) for v in ring]
        for q in range(R):
            f = bm.faces.new((ring[q], ring[(q + 1) % R], inner[(q + 1) % R], inner[q])); faces_mat.append((f, 'paint'))
        f = bm.faces.new(inner); faces_mat.append((f, 'paint'))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('shell'); bm.to_mesh(me)
    order = ['paint', 'glass', 'trim']
    for m_ in order: me.materials.append(M[m_])
    idx = {m_: i for i, m_ in enumerate(order)}
    for poly, (f, mname) in zip(me.polygons, faces_mat): poly.material_index = idx[mname]; poly.use_smooth = True
    bm.free()
    o = bpy.data.objects.new('shell', me); bpy.context.collection.objects.link(o)
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = P.get('sub', 2); s.render_levels = s.levels
    apply_all(o)
    return o, hw


def apply_all(o):
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old)


def cylinder_x(name, x0, x1, y, z, r, material, segs=32):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=abs(x1 - x0))
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=((x0 + x1) / 2, y, z))
    return obj_from_bm(name, bm, material)


def boolean(o, cutter, op='DIFFERENCE'):
    m = o.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = cutter; m.solver = 'EXACT'
    try: m.material_mode = 'TRANSFER'
    except Exception: pass
    apply_all(o); bpy.data.objects.remove(cutter)


# ------------------------------------------------------------------------------------------------ décalques
def decal(name, body, material, outline, axis, at, offset=.006, res=(10, 5), yaw=0., pivot=(0., 0.)):
    """outline(u, v) -> (a, b) pour u, v dans [0,1] : forme dans le plan perpendiculaire à axis ; projetée sur la carrosserie."""
    bm = bmesh.new(); nu, nv = res; G = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            a, b = outline(i / nu, j / nv)
            co = {'Y': (a, at, b), 'X': (at, a, b), 'Z': (a, b, at)}[axis]
            if yaw: co = (co[0] - pivot[0], co[1] - pivot[1], co[2])  # projection en biais (coins avant / arrière)
            row.append(bm.verts.new(co))
        G.append(row)
    for j in range(nv):
        for i in range(nu): bm.faces.new((G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]))
    o = obj_from_bm(name, bm, material)
    if yaw: o.location = (pivot[0], pivot[1], 0); o.rotation_euler = (0, 0, yaw); bpy.context.view_layer.update()
    sw = o.modifiers.new('sw', 'SHRINKWRAP'); sw.target = body; sw.wrap_method = 'PROJECT'
    sw.use_project_x, sw.use_project_y, sw.use_project_z = axis == 'X', axis == 'Y', axis == 'Z'
    sw.use_negative_direction = True; sw.use_positive_direction = True; sw.offset = offset
    apply_all(o)
    if yaw: o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4); bpy.context.view_layer.update()
    # les points qui n'ont pas touché la carrosserie restent en l'air : on les supprime
    tree = bvh(body); bm = bmesh.new(); bm.from_mesh(o.data)
    bad = [v for v in bm.verts if (lambda r: r[0] is None or r[3] > offset + .02)(tree.find_nearest(v.co))]
    bmesh.ops.delete(bm, geom=bad, context='VERTS'); bm.to_mesh(o.data); bm.free()
    so = o.modifiers.new('so', 'SOLIDIFY'); so.thickness = .004
    apply_all(o)
    return o


_BVH = {}
def bvh(body):
    k = body.name + str(len(body.data.vertices))
    if k not in _BVH:
        _BVH.clear(); dg = bpy.context.evaluated_depsgraph_get(); _BVH[k] = BVHTree.FromObject(body, dg)
    return _BVH[k]


def hit(body, origin, direction):
    loc, nrm, i, d = bvh(body).ray_cast(Vector(origin), Vector(direction).normalized())
    return loc


def rrect(cx, cz, w, h, slant=0., p=4.):
    """rectangle arrondi (superellipse) centré (cx, cz), largeur w, hauteur h ; slant décale le haut."""
    def f(u, v):
        a, b = 2 * u - 1, 2 * v - 1
        r = max(abs(a), abs(b)) or 1e-9; ang = math.atan2(b, a)
        c, s = math.cos(ang), math.sin(ang)
        k = (abs(c) ** p + abs(s) ** p) ** (-1 / p)
        sx, sz = r * k * c, r * k * s
        return cx + sx * w / 2 + slant * (sz + 1) / 2, cz + sz * h / 2
    return f


def quad(p00, p10, p01, p11):
    """quadrilatère quelconque (coins bas-gauche, bas-droite, haut-gauche, haut-droite)."""
    def f(u, v):
        return (lerp(lerp(p00[0], p10[0], u), lerp(p01[0], p11[0], u), v), lerp(lerp(p00[1], p10[1], u), lerp(p01[1], p11[1], u), v))
    return f


# ------------------------------------------------------------------------------------------------ roues
def lathe(name, prof, material, segs=28, x0=0., y=0., z=0., sx=1, close=False):
    """prof : liste de (rayon, décalage axial) ; tourné autour de l'axe X."""
    bm = bmesh.new(); rows = []
    for s in range(segs):
        a = 2 * math.pi * s / segs
        rows.append([bm.verts.new((x0 + sx * d, y + r * math.cos(a), z + r * math.sin(a))) for r, d in prof])
    for s in range(segs):
        A, B = rows[s], rows[(s + 1) % segs]
        for i in range(len(prof) - 1): bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    if close:
        bm.faces.new([r[-1] for r in rows])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, material)


def wheel(M, x, y, r, tw, sx, style='5', rimc='rim'):
    o = []
    xi, xo = x - sx * tw / 2, x + sx * tw / 2  # flancs intérieur / extérieur
    rr = r * P_RIM
    tire = [(rr * .98, -tw / 2 + .015), (r * .86, -tw / 2), (r * .97, -tw / 2 + .02), (r, -tw / 2 + .055), (r, tw / 2 - .055), (r * .97, tw / 2 - .02), (r * .86, tw / 2), (rr * .98, tw / 2 - .015)]
    o.append(lathe('tire', tire, M['tire'], 32, x, y, r, sx))
    # jante : lèvre, fond creux, moyeu
    rim = [(rr, tw / 2 - .012), (rr * .94, tw / 2 - .03), (rr * .9, tw / 2 - .085), (rr * .5, tw / 2 - .11), (0.001, tw / 2 - .11)]
    o.append(lathe('rim', rim, M['rimd'], 28, x, y, r, sx))
    o.append(lathe('disc', [(rr * .78, -.02), (0.001, -.02)], M['disc'], 24, x + sx * (tw / 2 - .16), y, r, sx))
    cal = rounded_box('cal', (.03, .06, rr * .22), .02, M['cal'], segs=1, loc=(x + sx * (tw / 2 - .13), y + .0, r + rr * .55))
    cal.data.transform(Matrix.Translation((0, y, r)) @ Matrix.Rotation(-.6, 4, 'X') @ Matrix.Translation((0, -y, -r))); o.append(cal)
    n = {'5': 5, '10': 10, 'mesh': 7, 'steel': 0}[style]
    xs = x + sx * (tw / 2 - .03)
    for k in range(n):
        a = k / n * 2 * math.pi
        w_ = .055 if style == '5' else .026 if style == '10' else .04
        sp = rounded_box('sp', (.022, w_, rr * .43), .016, M[rimc], segs=1)
        sp.data.transform(Matrix.Translation((xs - sx * .035, y, r)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, 0, rr * .5)) @ Matrix.Rotation(sx * .25, 4, 'Y'))
        o.append(sp)
    if style == 'steel':
        o.append(lathe('dish', [(rr * .96, 0), (rr * .8, -.015), (rr * .45, -.03), (0.001, -.02)], M[rimc], 28, xs, y, r, sx))
    o.append(lathe('lip', [(rr * 1.01, .004), (rr * .9, -.004)], M[rimc], 28, xs + sx * .02, y, r, sx))
    o.append(lathe('hub', [(rr * .2, .0), (rr * .16, .02), (0.001, .025)], M[rimc], 16, xs - sx * .03, y, r, sx))
    return o


P_RIM = .66


# ------------------------------------------------------------------------------------------------ voiture complète
def build_car(P, M):
    body, hw = build_shell(P, M)
    L = P['L']; wr = P['wr']; tw = P.get('tw', .24)
    # passages de roues
    cut = []
    for t in P['wheels']:
        y = -L / 2 + L * t; h = hw(t)
        for sx in (-1, 1):
            cut.append(cylinder_x('cut', sx * (h - P.get('cutIn', .42)), sx * (h + .3), y, wr + P.get('archLift', .02), wr + P.get('archGap', .065), M['well'], 40))
    if P.get('bed'):  # benne du pick-up
        y0, y1 = -L / 2 + L * P['bed'][0], -L / 2 + L * P['bed'][1]; zb = piece(P['belt'], P['bed'][0] + .05)
        cut.append(rounded_box('bedcut', (hw(.8) - .12, (y1 - y0) / 2, .4), .04, M['well'], segs=1, loc=(0, (y0 + y1) / 2, zb + .4 - .45)))
    boolean(body, join(cut, 'cutters'))
    parts = [body]
    y = lambda t: -L / 2 + L * t
    fy, ry = -L / 2, L / 2
    # phares et feux (décalques projetés sur l'avant / l'arrière) ; repères : arête du capot z0f, bas du bouclier zb0
    z0f, zb0 = piece(P['belt'], 0) + .01, piece(P['bottom'], 0)
    for sx in (-1, 1):
        hl = list(P['hl']); hl[1] = z0f + P.get('hlz', .0)  # (centre x, centre z, largeur, hauteur, inclinaison) : posé sur l'arête avant du capot
        yw = P.get('hlYaw', .35)
        parts.append(decal('hl', body, M['lightF'], rrect(sx * hl[0], hl[1], hl[2], hl[3], -sx * hl[4], hl[5] if len(hl) > 5 else 4), 'Y', fy - .8, yaw=-sx * yw, pivot=(sx * hl[0], fy + .4)))
        tl = P['tl']
        parts.append(decal('tl', body, M['lightR'], rrect(sx * tl[0], tl[1], tl[2], tl[3], 0, tl[4] if len(tl) > 4 else 4), 'Y', ry + .8, yaw=sx * P.get('tlYaw', .3), pivot=(sx * tl[0], ry - .4)))
        # clignotants latéraux / antibrouillards
        if P.get('fog', False):
            parts.append(decal('fog', body, M['lightF'], rrect(sx * P['fogp'][0], P['fogp'][1], .14, .05, 0, 6), 'Y', fy - .6, res=(6, 3)))
    if P.get('tlBar'):
        parts.append(decal('tlb', body, M['lightR'], rrect(0, P['tl'][1] + P['tlBar'][0], P['tlBar'][1], .035, 0, 8), 'Y', ry + .6, res=(14, 2)))
    if P.get('drl'):
        for sx in (-1, 1):
            d = P['drl']; parts.append(decal('drl', body, M['lightF'], rrect(sx * d[0], d[1], d[2], .022, 0, 8), 'Y', fy - .6, res=(8, 2)))
    # calandre + prise d'air basse + plaques
    g = list(P['grille']); g[0] = z0f - .035 - g[2] / 2 + P.get('gz', 0)  # (z, largeur, hauteur, largeur basse) : juste sous le capot
    if P.get('grilleChrome', True):
        e_ = .025; parts.append(decal('grilleC', body, M['chrome'], quad((-g[3] / 2 - e_, g[0] - g[2] / 2 - e_), (g[3] / 2 + e_, g[0] - g[2] / 2 - e_), (-g[1] / 2 - e_, g[0] + g[2] / 2 + e_), (g[1] / 2 + e_, g[0] + g[2] / 2 + e_)), 'Y', fy - .6, offset=.004, res=(10, 4)))
    parts.append(decal('grille', body, M['trim'], quad((-g[3] / 2, g[0] - g[2] / 2), (g[3] / 2, g[0] - g[2] / 2), (-g[1] / 2, g[0] + g[2] / 2), (g[1] / 2, g[0] + g[2] / 2)), 'Y', fy - .6, offset=.008, res=(10, 4)))
    if P.get('grilleBars', 2):
        for i in range(P.get('grilleBars', 2)):
            zz = g[0] - g[2] / 2 + g[2] * (i + 1) / (P.get('grilleBars', 2) + 1)
            parts.append(decal('gbar', body, M['chrome'], rrect(0, zz, g[1] * .88, .014, 0, 8), 'Y', fy - .6, offset=.011, res=(10, 1)))
    li = list(P['intake']); li[0] = zb0 + .06 + li[2] / 2
    parts.append(decal('intake', body, M['trim'], rrect(0, li[0], li[1], li[2], 0, 5), 'Y', fy - .6, res=(12, 3)))
    parts.append(decal('plateF', body, M['plate'], rrect(0, (g[0] - g[2] / 2 + li[0] + li[2] / 2) / 2, .5, .11, 0, 8), 'Y', fy - .6, offset=.012, res=(6, 2)))
    parts.append(decal('plateR', body, M['plate'], rrect(0, P['plate'][1], .5, .11, 0, 8), 'Y', ry + .6, offset=.012, res=(6, 2)))
    dz = P.get('diff')
    if dz: parts.append(decal('diff', body, M['trim'], rrect(0, dz[0], dz[1], dz[2], 0, 5), 'Y', ry + .6, res=(12, 3)))
    # joints de portes, poignées, entrées d'air latérales (projetés sur les flancs)
    for sx in (-1, 1):
        for td in P.get('doors', []):
            zt_ = piece(P['belt'], td) - .02
            parts.append(decal('seam', body, M['trim'], quad((y(td) - .006, piece(P['bottom'], td) + .12), (y(td) + .006, piece(P['bottom'], td) + .12), (y(td) - .006 + P.get('doorRake', 0), zt_), (y(td) + .006 + P.get('doorRake', 0), zt_)), 'X', sx * 2.5, offset=.003, res=(1, 8)))
        for th in P.get('handles', []):
            zh = piece(P['belt'], th) - .09
            parts.append(decal('handle', body, M['chrome'] if P.get('chromeHandles') else M['trim'], rrect(y(th), zh, .16, .035, 0, 6), 'X', sx * 2.5, offset=.009, res=(4, 1)))
        if P.get('sideIntake'):
            si = P['sideIntake']; parts.append(decal('sint', body, M['trim'], quad((y(si[0]), si[2]), (y(si[1]), si[2] - .02), (y(si[0]) + .12, si[3]), (y(si[1]), si[3])), 'X', sx * 2.5, res=(8, 4)))
        if P.get('flare'):  # élargisseurs d'ailes noirs (SUV, pick-up)
            for t in P['wheels']:
                yc, r0 = y(t), wr + P.get('archGap', .065)
                def arc(u, v, yc=yc, r0=r0):
                    a = math.pi * (1 - u); rr_ = r0 + .015 + .07 * v
                    return yc + math.cos(a) * rr_, wr + P.get('archLift', .02) + math.sin(a) * rr_
                parts.append(decal('flare', body, M['trim'], arc, 'X', sx * 2.5, offset=.006, res=(16, 1)))
        # rétroviseur au pied du montant
        tm = P['glass'][0] + .035; ym = y(tm); zm = piece(P['belt'], tm) + .1
        hp = hit(body, (sx * 3, ym, zm - .06), (-sx, 0, 0)); xm = abs(hp.x) if hp else hw(tm) - .1
        parts.append(rounded_box('mirS', (.1, .035, .02), .015, M['trim'], segs=1, loc=(sx * (xm + .06), ym + .02, zm - .04)))
        mh = rounded_box('mirH', (.08, .06, .055), .04, M['paint'], segs=2, loc=(sx * (xm + .12), ym, zm))
        parts.append(mh)
        parts.append(rounded_box('mirG', (.065, .008, .042), .006, M['glass'], segs=1, loc=(sx * (xm + .12), ym + .062, zm)))
    # pots d'échappement
    for ex in P.get('exh', [(-.5, .3)]):
        for sxx in ((-1, 1) if P.get('exhDual', True) else (1,)):
            ez = piece(P['bottom'], .97) + .07; hp = hit(body, (sxx * abs(ex[0]), ry + 2, ez), (0, -1, 0)); ey = hp.y if hp else ry - .1
            parts.append(lathe('exh', [(.045, -.06), (.05, .06), (.036, .06), (.036, -.06)], M['chrome'], 14, 0, 0, 0))
            parts[-1].data.transform(Matrix.Translation((sxx * abs(ex[0]), ey, ez)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z'))
    # roues
    for t in P['wheels']:
        yy = y(t); h = hw(t)
        for sx in (-1, 1):
            parts += wheel(M, sx * (h - tw / 2 - P.get('tuck', .03)), yy, wr, tw, sx, P.get('rimStyle', '5'), P.get('rimc', 'rim'))
    if P.get('extras'): parts += P['extras'](M, hw, y)
    return parts


def spoiler(M, y, z, w, h, chord=.28):
    o = [rounded_box('wing', (w, chord / 2, .025), .02, M['trim'], segs=2, loc=(0, y, z + h))]
    for sx in (-1, 1):
        o.append(rounded_box('wst', (.02, .06, h / 2), .012, M['trim'], segs=1, loc=(sx * w * .62, y - .02, z + h / 2)))
        o.append(rounded_box('wend', (.012, chord / 2 + .02, .07), .01, M['trim'], segs=1, loc=(sx * w, y, z + h - .02)))
    return o


# ------------------------------------------------------------------------------------------------ catalogue
CARS = {
    'citadine': dict(L=4.05, W=1.79, wr=.31, tw=.21, wheels=(.205, .845),  # proportions d'une citadine 5 portes (≈ 4,05 m, empattement 2,58 m)
                     bottom=[(0, .32), (.04, .22), (.92, .2), (1, .3)], belt=[(0, .62), (.035, .74), (.1, .82), (.25, .88), (.32, .91), (1, .98)],
                     roof=[(.3, 1.42), (.55, 1.45), (.9, 1.4)], glass=(.31, .47, .87, 1.0), sideGlass=(.47, .87), bpillar=.66,
                     hl=(.56, .66, .36, .08, .1, 3), tl=(.68, 1.05, .14, .24), fogp=(.62, .42), grille=(.6, .56, .1, .5), grilleBars=0, intake=(.38, .9, .12), plate=(.5, .62),
                     doors=(.47, .7), handles=(.66,), rimStyle='5', noseR=.1, tailR=.04, tailL=.06, diff=None, exh=[(.45, .3)], exhDual=False),
    'berline': dict(L=4.75, W=1.86, wr=.34, tw=.23, wheels=(.2, .787),  # berline fastback (≈ 4,75 m, empattement 2,79 m)
                    bottom=[(0, .3), (.04, .21), (.92, .19), (1, .28)], belt=[(0, .58), (.035, .7), (.1, .77), (.28, .86), (.32, .88), (.85, .96), (1, .95)],
                    roof=[(.3, 1.38), (.55, 1.41), (.75, 1.35)], glass=(.3, .45, .66, .81), sideGlass=(.45, .7), bpillar=.57, extraPillars=[],
                    hl=(.6, .62, .42, .07, .12, 3), tl=(.62, .9, .42, .1, 4), tlBar=(0, 1.1), fogp=(.65, .4), grille=(.62, .7, .12, .62), grilleBars=0, intake=(.38, 1.0, .1), plate=(.5, .62),
                    doors=(.46, .6), handles=(.55, .69), chromeHandles=True, rimStyle='10', noseR=.11, diff=(.32, 1.1, .1), exh=[(.5, .27)]),
    'suv': dict(hlz=-0.07, fog=True, L=4.6, W=1.88, wr=.39, tw=.26, wheels=(.196, .78), archGap=.07, flare=True,  # SUV compact (≈ 4,6 m, empattement 2,69 m)
                bottom=[(0, .46), (.04, .34), (.91, .3), (1, .42)], belt=[(0, .9), (.03, 1.0), (.09, 1.06), (.25, 1.12), (.28, 1.13), (1, 1.18)],
                roof=[(.25, 1.66), (.5, 1.7), (.95, 1.67)], glass=(.27, .41, .955, 1.0), sideGlass=(.41, .94), bpillar=.62, extraPillars=[.8], tumble=.86,
                hl=(.62, .9, .38, .08, .08, 3), tl=(.78, 1.35, .1, .3), fogp=(.66, .58), grille=(.82, .86, .22, .8), grilleBars=3, intake=(.52, 1.1, .14), plate=(.66, .8),
                doors=(.41, .61), handles=(.58, .75), rimStyle='5', noseR=.07, tailR=.03, tailL=.05, diff=(.45, 1.3, .14), crease=.7,
                extras=lambda M, hw, y: [rounded_box('rail', (.022, .95, .025), .02, M['trim'], segs=1, loc=(s * .66, .3, 1.735)) for s in (-1, 1)] + [rounded_box('foot', (.03, .06, .03), .02, M['trim'], segs=1, loc=(s * .66, yy, 1.71)) for s in (-1, 1) for yy in (-.6, 1.2)]),
    'pickup': dict(hlz=-0.08, fog=True, L=5.33, W=1.9, wr=.42, tw=.28, wheels=(.169, .749), archGap=.075, flare=True, bed=(.56, .985),  # pick-up double cabine (≈ 5,3 m, empattement 3,09 m)
                   bottom=[(0, .42), (.09, .33), (.92, .33), (1, .48)], belt=[(0, 1.02), (.025, 1.12), (.08, 1.17), (.25, 1.2), (1, 1.22)],
                   roof=[(.24, 1.8), (.45, 1.82)], glass=(.26, .37, .52, .545), sideGlass=(.37, .52), bpillar=.45, tumble=.86,
                   hl=(.66, 1.0, .3, .12, .0, 6), tl=(.86, 1.0, .08, .32), fogp=(.68, .6), grille=(.86, .78, .28, .7), grilleBars=3, intake=(.55, 1.2, .12), plate=(.66, .75),
                   doors=(.37, .455), handles=(.44, .54), rimStyle='5', rimc='rim', noseR=.05, tailR=.02, tailL=.03, crease=.75, diff=None, exh=[(.6, .45)], exhDual=False),
    'van': dict(hlz=-0.07, L=4.97, W=1.99, wr=.36, tw=.24, wheels=(.18, .77),  # fourgon (≈ 5 m, empattement 2,93 m)
                bottom=[(0, .34), (.07, .28), (.93, .28), (1, .36)], belt=[(0, .85), (.03, .97), (.08, 1.04), (.18, 1.12), (1, 1.18)],
                roof=[(.1, 1.9), (.25, 1.97), (1, 1.97)], ledge=.04, glass=(.09, .24, 1.0, 1.0), sideGlass=(.24, .44), bpillar=.335, tumble=.9, wideWs=True,
                hl=(.68, .9, .3, .12, .06, 3), tl=(.86, 1.25, .1, .45), fogp=(.66, .5), grille=(.78, .9, .14, .8), grilleBars=0, intake=(.5, 1.1, .14), plate=(.62, .7),
                doors=(.24, .44, .7), doorRake=0, handles=(.42, .67), rimStyle='5', rimc='rim', noseR=.09, tailR=.02, tailL=.03, crease=.6, diff=None),
    'sportive': dict(cutIn=.32, L=4.52, W=1.88, wr=.35, tw=.27, wheels=(.22, .76), hip=.05,  # GT à moteur arrière (≈ 4,5 m, empattement 2,45 m)
                     bottom=[(0, .18), (.08, .14), (.93, .14), (1, .22)], belt=[(0, .5), (.035, .6), (.1, .66), (.3, .77), (.36, .79), (.75, .86), (1, .87)],
                     roof=[(.34, 1.27), (.55, 1.3), (.8, 1.12)], glass=(.36, .53, .64, .9), sideGlass=(.53, .73), bpillar=.73, bw=.0, tumble=.74,
                     hl=(.6, .5, .38, .06, .12, 3), tl=(.64, .82, .34, .07, 6), tlBar=(0, 1.3), drl=(.62, .55, .3), fogp=(.7, .3), fog=False,
                     grille=(.48, .6, .1, .5), grilleBars=0, intake=(.3, 1.25, .13), plate=(.36, .52), doors=(.52, .73), doorRake=-.06, handles=(.7,),
                     rimStyle='5', rimc='rimd', noseR=.13, noseL=.16, diff=(.25, 1.25, .12), exh=[(.42, .22), (.55, .22)], crease=.6,
                     extras=lambda M, hw, y: spoiler(M, y(.965), .86, .82, .2, .26)),
    'supercar': dict(cutIn=.32, L=4.52, W=1.96, wr=.35, tw=.3, wheels=(.23, .81), hip=.05,  # supercar à moteur central (≈ 4,5 m, empattement 2,62 m)
                     bottom=[(0, .15), (.08, .11), (.94, .11), (1, .19)], belt=[(0, .4), (.035, .5), (.1, .56), (.3, .66), (.4, .7), (.7, .84), (1, .86)],
                     roof=[(.32, 1.13), (.55, 1.16), (.7, 1.08)], glass=(.31, .51, .58, .84), sideGlass=(.51, .6), bpillar=.0, bw=0, tumble=.7, sunroof=None,
                     hl=(.64, .42, .36, .045, .14, 3), tl=(.66, .72, .3, .05, 8), tlBar=(0, 1.3), drl=(.62, .45, .32), fog=False, fogp=(.7, .3),
                     grille=(.3, .9, .12, .8), grilleBars=0, intake=(.2, 1.5, .1), plate=(.3, .48), doors=(.5, .64), doorRake=-.1, handles=(),
                     sideIntake=(.62, .74, .4, .66), rimStyle='10', rimc='rimd', noseR=.16, noseL=.18, diff=(.2, 1.5, .14), exh=[(.25, .3)], crease=.7,
                     extras=lambda M, hw, y: spoiler(M, y(.97), .82, .95, .3, .3)),
}


def build_cars(only=None):
    for name, P in CARS.items():
        if only and name not in only: continue
        reset(); M = materials()
        o = join(build_car(P, M), 'Veh')
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
        dm = o.modifiers.new('dec', 'DECIMATE'); dm.decimate_type = 'DISSOLVE'; dm.angle_limit = math.radians(1.5); dm.delimit = {'MATERIAL'}
        apply_all(o); nf = len(o.data.polygons)
        if nf > 7000: dm2 = o.modifiers.new('dec2', 'DECIMATE'); dm2.ratio = 7000 / nf  # ≈ 7000 faces par voiture (circulation fluide)
        export(os.path.join(OUT, 'veh_%s.glb' % name), [o])
        print(name, len(o.data.polygons), 'faces')


if __name__ == '__main__':
    build_cars(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else None)
