# Discolife — modèles 3D de la ville, fabriqués avec Blender (bpy 5.3).
# Lancer :  python tools/blender/build_models.py   (ou dans Blender : Scripting > Ouvrir > Exécuter)
# Sortie :  public/models/human.glb, palm.glb, car.glb  (chargés par public/ville3d.js)
# Conventions : 1 unité = 1 mètre ; le personnage et la voiture regardent vers -Y dans Blender (= +Z dans le jeu).
# Les matériaux portent des noms que le jeu recolore : skin, shirt, pants, hair, shoe, eye, paint, glass…
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models')
os.makedirs(OUT, exist_ok=True)
random.seed(7)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, rgb, rough=.7, metal=0.0, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = 1.0
    return m


def hexc(h):
    h = h.lstrip('#')
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))  # sRGB -> linéaire


def obj_from_bm(name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(material)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return o


def rounded_box(name, size, bevel, material, segs=3, taper_top=1.0, loc=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
    for v in bm.verts:
        v.co.x *= 2 * size[0] * (taper_top if v.co.z > 0 else 1)  # size = demi-dimensions
        v.co.y *= 2 * size[1]
        v.co.z *= 2 * size[2]
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect='EDGES', profile=.5)
    for v in bm.verts:
        v.co += Vector(loc)
    return obj_from_bm(name, bm, material)


def ellipsoid(name, r, material, loc=(0, 0, 0), segs=(16, 10)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=1.0, calc_uvs=True)
    for v in bm.verts:
        v.co = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2])) + Vector(loc)
    return obj_from_bm(name, bm, material)


def capsule(name, top, bottom, radius, material, segs=12):
    """Cylindre aux bouts arrondis entre deux hauteurs (z), centré en x=y=0."""
    bm = bmesh.new()
    h = top - bottom
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=radius, radius2=radius, depth=h, calc_uvs=True)
    for v in bm.verts:
        v.co.z += bottom + h / 2
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(abs(e.verts[0].co.z - (bottom + h / 2)) - h / 2) < 1e-4 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4],
                    offset=radius * .7, segments=3, affect='EDGES', profile=.5)
    return obj_from_bm(name, bm, material)


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    return o


def set_origin(o, point):
    """Déplace l'origine (pivot) sans bouger la géométrie."""
    p = Vector(point)
    o.data.transform(Matrix.Translation(-(p - o.location)))
    o.location = p


def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_animations=False, export_materials='EXPORT')
    print('->', os.path.relpath(path), os.path.getsize(path) // 1024, 'Ko')


# =====================================================================================
# Personnage : parties séparées avec pivot aux articulations (le jeu fait marcher bras et jambes)
# =====================================================================================
def build_human():
    reset()
    M = {k: mat(k, hexc(c), r) for k, c, r in [('skin', '#a86a40', .6), ('shirt', '#3b7bff', .8), ('pants', '#2b3a67', .85), ('hair', '#1b1410', .9),
                                                ('shoe', '#f2f2f2', .5), ('eye', '#111111', .3), ('mouth', '#6b2a20', .6), ('brow', '#1b1410', .9)]}
    parts = []
    # jambes : pantalon arrondi + chaussure
    for side, nm in ((-1, 'LegL'), (1, 'LegR')):
        x = .16 * side
        leg = capsule(nm + '_p', .86, .16, .135, M['pants'])
        shoe = rounded_box(nm + '_s', (.085, .14, .055), .04, M['shoe'], loc=(0, -.05, .06))
        o = join([leg, shoe], nm)
        o.location = (x, 0, 0)
        set_origin(o, (x, 0, .84))
        parts.append(o)
    # torse (épaules plus larges), col, ceinture
    torso = rounded_box('Torso_t', (.31, .19, .4), .1, M['shirt'], taper_top=1.08, loc=(0, 0, 1.22))
    belt = rounded_box('Torso_b', (.3, .185, .05), .03, M['pants'], loc=(0, 0, .86))
    neck = capsule('Torso_n', 1.7, 1.55, .09, M['skin'], segs=10)
    o = join([torso, belt, neck], 'Torso')
    set_origin(o, (0, 0, 1.22))
    parts.append(o)
    # bras : manche + avant-bras peau + main
    for side, nm in ((-1, 'ArmL'), (1, 'ArmR')):
        x = .42 * side
        sleeve = capsule(nm + '_s', 1.62, 1.28, .1, M['shirt'])
        fore = capsule(nm + '_f', 1.32, 1.0, .085, M['skin'])
        hand = ellipsoid(nm + '_h', (.075, .065, .09), M['skin'], loc=(0, 0, .95))
        o = join([sleeve, fore, hand], nm)
        o.location = (x, 0, 0)
        set_origin(o, (x, 0, 1.58))
        parts.append(o)
    # tête : volume arrondi, yeux, sourcils, nez, oreilles, cheveux
    head = rounded_box('Head_h', (.24, .22, .25), .12, M['skin'], segs=4, loc=(0, 0, 1.9))
    eyes = [ellipsoid('Head_e%d' % i, (.035, .02, .045), M['eye'], loc=(s * .095, -.215, 1.93)) for i, s in enumerate((-1, 1))]
    brows = [rounded_box('Head_b%d' % i, (.05, .012, .012), .008, M['hair'], segs=1, loc=(s * .095, -.222, 2.0)) for i, s in enumerate((-1, 1))]
    nose = ellipsoid('Head_n', (.035, .04, .04), M['skin'], loc=(0, -.23, 1.88))
    mouth = rounded_box('Head_m', (.05, .01, .01), .008, M['mouth'], segs=1, loc=(0, -.222, 1.8))
    ears = [ellipsoid('Head_o%d' % i, (.03, .05, .06), M['skin'], loc=(s * .245, 0, 1.9)) for i, s in enumerate((-1, 1))]
    for b in brows:
        b.data.materials[0] = M['brow']
    o = join([head, *eyes, *brows, nose, mouth, *ears], 'Head')
    set_origin(o, (0, 0, 1.9))
    parts.append(o)
    # coiffures (une seule est affichée par le jeu) et barbes : pivot au centre de la tête
    def cut(obj, test):
        bm = bmesh.new(); bm.from_mesh(obj.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if test(v.co)], context='VERTS')
        bm.to_mesh(obj.data); bm.free()
        return obj
    def cap(name):
        return cut(ellipsoid(name, (.255, .235, .17), M['hair'], loc=(0, .01, 2.05), segs=(18, 10)), lambda c: c.z < 1.99 and c.y < .05)
    styles = {}
    # ---- outils « vrais cheveux » : mèches en courbes effilées qui suivent le crâne puis retombent avec le poids
    def strand(name, pts, radii, material, res=3, sides=1):
        cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.resolution_u = res
        cu.bevel_depth = 1.0; cu.bevel_resolution = sides; cu.use_fill_caps = True
        sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.order_u = 3; sp.use_endpoint_u = True
        for pt, p_, r_ in zip(sp.points, pts, radii):
            pt.co = (p_.x, p_.y, p_.z, 1); pt.radius = r_
        ob = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.clear(); me.materials.append(material)
        for pl in me.polygons: pl.use_smooth = True
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])  # pas de texture sur les cheveux : fichier plus léger
        dec = o.modifiers.new('dec', 'DECIMATE'); dec.ratio = .5
        return o
    SC = Vector((0, .015, 1.93)); RX, RY, RZ = .255, .24, .26
    def scalp(az, el, out=0.0):
        """az = 0 à l'arrière de la tête, ±90° sur les côtés ; el = hauteur (0 = tour de tête, 90 = sommet)."""
        a, e = math.radians(az), math.radians(el)
        n = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
        p = SC + Vector((n.x * RX, n.y * RY, n.z * RZ))
        return p + n * out, n
    def falling(az, el, length, puff=.05, wave=0.0, k=0):
        """trajet d'une mèche : racine, petit gonflement, puis chute derrière les épaules."""
        p0, n = scalp(az, el)
        p1 = p0 + n * puff
        side = math.sin(math.radians(az))
        pts = [p0, p1]
        z = p1.z; x = p1.x; y = p1.y
        steps = 6
        for i in range(1, steps + 1):
            t = i / steps
            z = p1.z - length * t
            # s'écarte un peu de la tête, puis passe derrière les épaules
            x = p1.x * (1 + .35 * t) + side * .04 * t
            y = max(y, p1.y + .06 * t + (.12 * t if abs(side) > .55 else .03 * t))
            if z < 1.66 and abs(x) > .18: y = max(y, .16 + .02 * i)  # derrière l'épaule
            pts.append(Vector((x + math.sin(t * 9 + k) * wave, y + math.cos(t * 7 + k) * wave * .6, z)))
        return pts
    def hairline_z(x, y, back=1.79, side=1.9, front=2.02):
        """hauteur de la ligne des cheveux selon la direction (devant = front, côtés/tempes = side, nuque = back)."""
        a = math.atan2(x, y)  # 0 = arrière, ±pi = devant
        t = abs(a) / math.pi   # 0 arrière -> 1 devant
        return back + (side - back) * min(1, t * 2) if t < .5 else side + (front - side) * (t - .5) * 2
    def hairline_cap(name, back=1.79, side=1.9, front=2.02, mat_=None, grow=.018):
        """calotte qui épouse exactement la forme de la tête (même boîte arrondie, un peu plus grande) coupée à la ligne des cheveux."""
        c = rounded_box(name, (.24 + grow, .22 + grow, .25 + grow), .12 + grow, mat_ or M['hair'], segs=5, loc=(0, 0, 1.9))
        bm = bmesh.new(); bm.from_mesh(c.data)  # découpage fin des grandes faces plates pour une ligne de cheveux nette
        for _ in range(2):
            bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .05], cuts=2, use_grid_fill=True)
        bm.to_mesh(c.data); bm.free()
        return cut(c, lambda v: v.z < hairline_z(v.x, v.y, back, side, front))
    def on_head(x, y, z, out=.0):
        """projette un point sur la surface de la tête (boîte arrondie) et le pousse vers l'extérieur."""
        c = Vector((0, 0, 1.9)); h = Vector((.24, .22, .25)); r = .12
        p = Vector((x, y, z)) - c
        q = Vector((max(-h.x + r, min(h.x - r, p.x)), max(-h.y + r, min(h.y - r, p.y)), max(-h.z + r, min(h.z - r, p.z))))
        d = p - q
        n = d.normalized() if d.length > 1e-6 else Vector((0, 0, 1))
        return c + q + n * (r + out), n
    def root(az, el, out=.02):
        """racine sur la tête : az en degrés (0 = nuque, ±180 = front), el = élévation (0 = tour de tête, 90 = sommet)."""
        a, e = math.radians(az), math.radians(el)
        d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
        return on_head(d.x * .6, d.y * .6, 1.9 + d.z * .6, out)
    def lock_path(az, el, length, puff=.04, wave=.008, k=0):
        """une mèche : racine, rabattue vers l'arrière si elle part du devant, puis tombe derrière les épaules."""
        pts = []
        p0, n0 = root(az, el, .012); pts.append(p0); pts.append(p0 + n0 * puff)
        # trajet sur la tête : de (az, el) vers le côté/arrière (|az| <= 100) en restant collé au crâne
        a, e = az, el
        while abs(a) > 100 or e > 55:
            a = a - math.copysign(min(25, abs(a) - 95), a) if abs(a) > 100 else a
            e = max(35, e - 14)
            p, n = root(a, e, puff + .01); pts.append(p)
            if abs(a) <= 100 and e <= 55: break
        last = pts[-1]
        side = math.sin(math.radians(a))
        steps = 6
        for i in range(1, steps + 1):
            t = i / steps
            z = last.z - length * t
            x = last.x * (1 + .3 * t) + side * .035 * t
            y = last.y + .05 * t
            if z < 1.66 and abs(x) > .17: y = max(y, .17 + .015 * i)  # passe derrière l'épaule
            pts.append(Vector((x + math.sin(t * 9 + k) * wave, y + math.cos(t * 7 + k) * wave * .6, z)))
        return pts
    def brick_roots(rows):
        """sections en briques sur tout le crâne : (élévation, nombre, amplitude d'angle)."""
        out = []
        for ri, (el, n_, span) in enumerate(rows):
            for j in range(n_):
                off = .5 if ri % 2 else 0
                az = -span + 2 * span * ((j + off) % n_ + .5) / n_
                out.append((az + random.uniform(-3, 3), el + random.uniform(-3, 3)))
        return out
    def curly(o, strength=.022, scale=.035):
        tex = bpy.data.textures.get('curl') or bpy.data.textures.new('curl', 'CLOUDS'); tex.noise_scale = scale; tex.noise_depth = 1
        sub = o.modifiers.new('sub', 'SUBSURF'); sub.levels = 1; sub.render_levels = 1
        dis = o.modifiers.new('dis', 'DISPLACE'); dis.texture = tex; dis.strength = strength; dis.mid_level = .5
        return o
    # coupe courte : calotte ajustée, dégradé et texture frisée, favoris
    court = curly(hairline_cap('hc', 1.79, 1.9, 2.05, grow=.02), .012, .02)
    sb = [rounded_box('hcs%d' % i, (.012, .03, .045), .01, M['hair'], segs=1, loc=(sx * .262, -.06, 1.89)) for i, sx in enumerate((-1, 1))]
    styles['Hair_court'] = [court, *sb]
    # afro : volume rond et frisé posé sur la calotte
    af = ellipsoid('ha', (.36, .34, .31), M['hair'], loc=(0, .04, 2.1), segs=(26, 16))
    af = cut(af, lambda v: v.z < 1.98 and v.y < -.05)
    styles['Hair_afro'] = [curly(af, .035, .028), hairline_cap('ha2', 1.82, 1.92, 2.03)]
    # locks : ~60 mèches torsadées plantées en briques sur tout le crâne (sommet et devant compris)
    lk = [hairline_cap('hl', 1.8, 1.9, 2.06, grow=.016)]
    rows = [(12, 16, 125), (30, 16, 140), (48, 13, 160), (64, 10, 175), (78, 6, 180), (88, 2, 180)]
    for i, (az, el) in enumerate(brick_roots(rows)):
        pts = lock_path(az, el, .6 + random.uniform(-.08, .06) - (.08 if abs(az) > 120 else 0), .04, .01, i)
        base = .042 + random.uniform(-.006, .006)
        radii = [base * (1 if q % 2 else .82) * (1 - .25 * q / len(pts)) for q in range(len(pts))]
        lk.append(strand('hl%d' % i, pts, radii, M['hair'], res=2, sides=1))
    styles['Hair_locks'] = lk
    # tresses longues : ~90 fines tresses en briques sur tout le crâne, perles dorées
    gold = mat('bead', hexc('#ffcf3a'), .3, .8)
    tr = [hairline_cap('ht', 1.8, 1.9, 2.06, grow=.014)]
    rows = [(10, 22, 125), (25, 22, 140), (40, 19, 155), (55, 15, 170), (68, 10, 180), (80, 6, 180), (89, 2, 180)]
    for i, (az, el) in enumerate(brick_roots(rows)):
        pts = lock_path(az, el, .78 + random.uniform(-.06, .06), .028, .006, i)
        radii = [.023 * (1, .78, .9)[q % 3] for q in range(len(pts))]
        tr.append(strand('ht%d' % i, pts, radii, M['hair'], res=3, sides=1))
        if i % 2 == 0: tr.append(ellipsoid('htb%d' % i, (.028, .028, .038), gold, loc=pts[-1] + Vector((0, 0, -.02)), segs=(8, 6)))
    styles['Hair_tresses'] = tr
    # nattes collées : 9 rangées parallèles, droites du front vers la nuque ; celles des bords descendent sur les côtés
    nt = []
    for r in range(9):
        x0 = -.26 + .52 * r / 8
        pts, radii = [], []
        for k, deg in enumerate(range(0, 205, 6)):
            th = math.radians(deg)
            p, n = on_head(x0, -math.cos(th) * .6, 1.9 + math.sin(th) * .6, .017)
            if p.z < hairline_z(p.x, p.y, 1.78, 1.86, 2.05): continue
            wob = .009 if len(pts) % 2 else -.009
            pts.append(p + Vector((wob, 0, 0)))
            radii.append(.026 * (1 if len(pts) % 2 else .8))
        if len(pts) >= 3:
            radii[0] *= .55
            nt.append(strand('nt%d' % r, pts, radii, M['hair'], res=3, sides=1))
            if abs(x0) < .2:
                tail = [pts[-1], pts[-1] + Vector((0, .03, -.05)), pts[-1] + Vector((0, .045, -.11))]
                nt.append(strand('ntt%d' % r, tail, [.021, .018, .01], M['hair'], res=3, sides=1))
    # rangées des côtés : de la tempe vers l'arrière, en contournant l'oreille
    for sd in (-1, 1):
        for zi, zl in enumerate((2.0, 1.945)):
            pts, radii = [], []
            for phi in range(64 + zi * 10, 150, 6):
                f = math.radians(phi)
                zz = zl - (phi - 64) / 86 * .13  # descend en diagonale vers la nuque
                p, n = on_head(sd * math.sin(f) * .6, -math.cos(f) * .6, zz, .016)
                if p.z < hairline_z(p.x, p.y, 1.78, 1.86, 2.05) - .005: continue
                wob = .008 if len(pts) % 2 else -.008
                pts.append(p + Vector((0, 0, wob)))
                radii.append(.024 * (1 if len(pts) % 2 else .8))
            if len(pts) >= 3:
                radii[0] *= .55
                nt.append(strand('nts%d_%d' % (sd, zi), pts, radii, M['hair'], res=3, sides=1))
    styles['Hair_nattes'] = nt
    # chignon : calotte lisse tirée vers l'arrière + chignon texturé
    styles['Hair_chignon'] = [hairline_cap('hb', 1.84, 1.92, 2.03), curly(ellipsoid('hb2', (.13, .12, .12), M['hair'], loc=(0, .2, 2.16)), .015, .02)]
    styles['Beard_barbe'] = [cut(ellipsoid('bb', (.235, .16, .16), M['hair'], loc=(0, -.08, 1.78), segs=(16, 10)), lambda c: c.z > 1.83 or c.y > .02)]
    styles['Beard_bouc'] = [ellipsoid('bc', (.07, .05, .07), M['hair'], loc=(0, -.215, 1.72))]
    for nm, objs in styles.items():
        o = join(objs, nm) if len(objs) > 1 else objs[0]
        o.name = nm
        set_origin(o, (0, 0, 1.9))
        parts.append(o)
    root = bpy.data.objects.new('Human', None)
    bpy.context.collection.objects.link(root)
    for p in parts:
        p.parent = root
    export(os.path.join(OUT, 'human.glb'), [root, *parts])


# =====================================================================================
# Palmier : tronc courbe annelé + palmes à folioles qui retombent + noix de coco
# =====================================================================================
def build_palm():
    reset()
    trunkM, ringM = mat('trunk', hexc('#9b7448'), .9), mat('ring', hexc('#6e4e2a'), .95)
    leafA, leafB, cocoM = mat('leaf', hexc('#3f9c44'), .6), mat('leaf2', hexc('#5cb84f'), .6), mat('coco', hexc('#6b4a22'), .7)
    H, lean = 7.5, .9
    pts = [Vector((lean * (t ** 2), 0, H * t)) for t in [i / 12 for i in range(13)]]
    # tronc : anneaux successifs (cylindres légèrement évasés) le long de la courbe
    bm = bmesh.new(); rings = bmesh.new()
    for i in range(12):
        a, b = pts[i], pts[i + 1]
        r0, r1 = .3 - .1 * i / 12, .3 - .1 * (i + 1) / 12
        d = b - a
        geom = bmesh.ops.create_cone(bm, cap_ends=False, segments=10, radius1=r0 * 1.06, radius2=r1, depth=d.length)
        rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=geom['verts'])
        g2 = bmesh.ops.create_cone(rings, cap_ends=True, segments=10, radius1=r0 * 1.12, radius2=r0 * 1.12, depth=.06)
        bmesh.ops.transform(rings, matrix=Matrix.Translation(a) @ rot, verts=g2['verts'])
    trunk = obj_from_bm('trunk', bm, trunkM)
    ringo = obj_from_bm('rings', rings, ringM)
    top = pts[-1]
    # palmes
    leaves = bmesh.new()
    nf = 16
    for f in range(nf):
        ang = f / nf * 2 * math.pi + random.uniform(-.15, .15)
        up = 1.6 if f % 4 == 0 else random.uniform(.8, 1.3)
        droop = 1.5 if f % 4 == 0 else random.uniform(2.0, 2.7)
        L = random.uniform(4.6, 5.6)
        ca, sa = math.cos(ang), math.sin(ang)
        def P(t):
            return top + Vector((ca * L * t, sa * L * t, up * t - droop * t * t))
        n = 24
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            A, B = P(t0), P(t1)
            d = (B - A).normalized()
            side = Vector((-sa, ca, 0))
            ll = (.2 + .95 * math.sin(math.pi * min(1, (t0 + .04) * 1.05))) * (1 - .3 * t0)
            for s in (-1, 1):
                # foliole : losange fin qui part de la nervure et retombe
                base = A + d * .02
                tip = base + side * s * ll * .9 + d * ll * .45 + Vector((0, 0, -ll * (.22 + .25 * t0)))
                mid1 = base + d * .13 + side * s * ll * .45 + Vector((0, 0, -ll * .06))
                mid2 = base - d * .05 + side * s * ll * .48 + Vector((0, 0, -ll * .14))
                vs = [leaves.verts.new(v) for v in (base, mid1, tip, mid2)]
                leaves.faces.new(vs)
            # nervure
            w = .035 * (1 - t0)
            q = [leaves.verts.new(A + side * w), leaves.verts.new(B + side * w), leaves.verts.new(B - side * w), leaves.verts.new(A - side * w)]
            leaves.faces.new(q)
    lo = obj_from_bm('leaves', leaves, leafA)
    lo.data.materials.append(leafB)
    for k, p in enumerate(lo.data.polygons):
        p.material_index = (k // 7) % 2
    cocos = [ellipsoid('coco%d' % i, (.18, .18, .2), cocoM, loc=top + Vector((math.cos(i * 1.7) * .28, math.sin(i * 1.7) * .28, -.35 - (i % 2) * .12))) for i in range(5)]
    coco = join(cocos, 'cocos')
    export(os.path.join(OUT, 'palm.glb'), [trunk, ringo, lo, coco])


# =====================================================================================
# Voiture : carrosserie arrondie (recolorée selon la voiture Discolife), vitres, roues, phares
# =====================================================================================
def build_car():
    reset()
    paint, glass = mat('paint', hexc('#3b7bff'), .3, .2), mat('glass', hexc('#1b2a3a'), .1, .0)
    tire, rim, chrome = mat('tire', hexc('#151515'), .9), mat('rim', hexc('#c9ccd4'), .3, .8), mat('trim', hexc('#2b2b2b'), .6)
    lightF, lightR = mat('lightF', hexc('#fff6c8'), .2, emit=hexc('#fff6c8')), mat('lightR', hexc('#e53945'), .3, emit=hexc('#e53945'))
    body = rounded_box('body', (.95, 2.1, .32), .18, paint, segs=4, loc=(0, 0, .72))
    hood = rounded_box('hood', (.9, .9, .1), .08, paint, loc=(0, -1.15, 1.02))
    cab = rounded_box('cabin', (.8, 1.05, .32), .2, glass, segs=4, taper_top=.85, loc=(0, .25, 1.33))
    roof = rounded_box('roof', (.72, .8, .06), .05, paint, loc=(0, .3, 1.63))
    bumpers = [rounded_box('bump%d' % i, (.97, .12, .12), .06, chrome, loc=(0, y, .55)) for i, y in enumerate((-2.12, 2.12))]
    lights = [rounded_box('lf%d' % i, (.17, .03, .07), .03, lightF, segs=2, loc=(s * .62, -2.12, .86)) for i, s in enumerate((-1, 1))]
    lights += [rounded_box('lr%d' % i, (.17, .03, .06), .03, lightR, segs=2, loc=(s * .62, 2.12, .86)) for i, s in enumerate((-1, 1))]
    wheels = []
    for i, (x, y) in enumerate([(-.88, -1.35), (.88, -1.35), (-.88, 1.35), (.88, 1.35)]):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=.4, radius2=.4, depth=.3)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.05, segments=2, affect='EDGES')
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, .4))
        wheels.append(obj_from_bm('w%d' % i, bm, tire))
        wheels.append(ellipsoid('r%d' % i, (.05, .24, .24), rim, loc=(x * 1.1, y, .4), segs=(14, 8)))
    car = join([body, hood, cab, roof, *bumpers, *lights, *wheels], 'Car')
    export(os.path.join(OUT, 'car.glb'), [car])


# =====================================================================================
# Véhicules de la concession (recolorés par le jeu via le matériau « paint »)
# =====================================================================================
def wheel(name, x, y, r, w, tire, rim):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=r, radius2=r, depth=w)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r * .12, segments=2, affect='EDGES')
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, r))
    return [obj_from_bm(name, bm, tire), ellipsoid(name + 'r', (w * .2, r * .6, r * .6), rim, loc=(x * 1.08, y, r), segs=(14, 8))]


def vmats():
    return dict(paint=mat('paint', hexc('#3b7bff'), .3, .2), glass=mat('glass', hexc('#1b2a3a'), .1), tire=mat('tire', hexc('#151515'), .9), rim=mat('rim', hexc('#c9ccd4'), .3, .8),
                trim=mat('trim', hexc('#2b2b2b'), .6), lightF=mat('lightF', hexc('#fff6c8'), .2, emit=hexc('#fff6c8')), lightR=mat('lightR', hexc('#e53945'), .3, emit=hexc('#e53945')), seat=mat('seat', hexc('#1b1b1b'), .8))


def car_body(V, L, W, H, z0, cab, wr, extra=None):
    """L,W,H : longueur, largeur, hauteur de caisse ; cab = (centre y, demi-longueur, hauteur, rétrécissement) ; wr = rayon des roues."""
    o = [rounded_box('body', (W / 2, L / 2, H / 2), min(.2, H * .4), V['paint'], segs=4, loc=(0, 0, z0 + H / 2))]
    cy, cl, ch, tp = cab
    o.append(rounded_box('cab', (W / 2 * .86, cl, ch / 2), .18, V['glass'], segs=4, taper_top=tp, loc=(0, cy, z0 + H + ch / 2 - .05)))
    o.append(rounded_box('roof', (W / 2 * .78 * tp, cl * .8, .04), .04, V['paint'], loc=(0, cy + .02, z0 + H + ch - .04)))
    for y in (-L / 2, L / 2):
        o.append(rounded_box('bump', (W / 2 + .02, .1, .1), .05, V['trim'], loc=(0, y, z0 + .15)))
    for sx in (-1, 1):
        o.append(rounded_box('lf', (.16, .03, .06), .03, V['lightF'], segs=2, loc=(sx * (W / 2 - .3), -L / 2 - .01, z0 + H * .7)))
        o.append(rounded_box('lr', (.16, .03, .06), .03, V['lightR'], segs=2, loc=(sx * (W / 2 - .3), L / 2 + .01, z0 + H * .7)))
    for i, (sx, sy) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        o += wheel('w%d' % i, sx * (W / 2 - .05), sy * (L / 2 - wr * 1.5), wr, .3, V['tire'], V['rim'])
    if extra:
        o += extra
    return o


def build_vehicles():
    specs = {
        'citadine': lambda V: car_body(V, 3.6, 1.7, .62, .3, (.15, .85, .72, .88), .33),
        'berline': lambda V: car_body(V, 4.3, 1.85, .6, .32, (.25, 1.05, .64, .86), .36),
        'suv': lambda V: car_body(V, 4.5, 2.0, .85, .45, (.35, 1.4, .75, .92), .45, [rounded_box('rail%d' % i, (.03, 1.1, .03), .02, V['trim'], loc=(s * .7, .35, 2.06)) for i, s in enumerate((-1, 1))]),
        'pickup': lambda V: car_body(V, 4.9, 1.95, .75, .45, (-.65, .75, .72, .9), .44, [rounded_box('bed', (.95, .95, .3), .05, V['trim'], loc=(0, 1.35, 1.48)), rounded_box('bedw', (.98, 1.0, .05), .03, V['paint'], loc=(0, 1.35, 1.78))]),
        'van': lambda V: car_body(V, 4.8, 1.95, 1.3, .35, (-.2, 2.0, .55, .97), .38),
        'sportive': lambda V: car_body(V, 4.4, 1.95, .42, .25, (.45, .85, .5, .72), .36, [rounded_box('spoil', (.8, .12, .03), .02, V['trim'], loc=(0, 2.05, 1.08)), rounded_box('spl%d' % 0, (.03, .05, .12), .02, V['trim'], loc=(-.6, 2.05, .96)), rounded_box('spl1', (.03, .05, .12), .02, V['trim'], loc=(.6, 2.05, .96))]),
    }
    for name, f in specs.items():
        reset()
        V = vmats()
        o = join(f(V), 'Veh')
        export(os.path.join(OUT, 'veh_%s.glb' % name), [o])
    # deux-roues
    reset(); V = vmats()
    parts = [rounded_box('deck', (.16, .55, .04), .03, V['trim'], loc=(0, 0, .16)), capsule('pole', 1.2, .2, .03, V['rim']), rounded_box('bar', (.3, .03, .03), .02, V['trim'], loc=(0, -.5, 1.2))]
    parts[1].data.transform(Matrix.Translation((0, -.5, 0)))
    parts += [rounded_box('led', (.05, .02, .03), .01, V['lightF'], loc=(0, -.53, 1.0)), rounded_box('stem', (.04, .04, .1), .02, V['paint'], loc=(0, -.5, .3))]
    for i, y in enumerate((-.5, .5)):
        parts += wheel('w%d' % i, 0, y, .12, .07, V['tire'], V['rim'])
    export(os.path.join(OUT, 'veh_trott.glb'), [join(parts, 'Veh')])
    reset(); V = vmats()
    parts = [rounded_box('body', (.25, .65, .18), .12, V['paint'], loc=(0, .05, .5)), rounded_box('seat', (.2, .35, .07), .06, V['seat'], loc=(0, .25, .78)), rounded_box('shield', (.26, .1, .45), .1, V['paint'], loc=(0, -.6, .85)),
             rounded_box('floor', (.2, .3, .03), .02, V['trim'], loc=(0, -.2, .36)), rounded_box('bar', (.32, .03, .03), .02, V['trim'], loc=(0, -.68, 1.32)), rounded_box('led', (.08, .02, .05), .02, V['lightF'], loc=(0, -.71, 1.1))]
    for i, y in enumerate((-.62, .62)):
        parts += wheel('w%d' % i, 0, y, .25, .12, V['tire'], V['rim'])
    export(os.path.join(OUT, 'veh_scoot.glb'), [join(parts, 'Veh')])
    reset(); V = vmats()
    parts = [rounded_box('tank', (.2, .35, .16), .12, V['paint'], loc=(0, -.15, .92)), rounded_box('seat', (.16, .35, .06), .05, V['seat'], loc=(0, .35, .9)), rounded_box('fair', (.22, .25, .25), .14, V['paint'], loc=(0, -.62, .95)),
             rounded_box('eng', (.18, .3, .18), .06, V['trim'], loc=(0, 0, .5)), rounded_box('tail', (.12, .3, .08), .06, V['paint'], loc=(0, .65, .98)), rounded_box('bar', (.32, .03, .03), .02, V['trim'], loc=(0, -.55, 1.18)),
             rounded_box('led', (.08, .02, .06), .02, V['lightF'], loc=(0, -.87, 1.0)), rounded_box('ledr', (.06, .02, .03), .01, V['lightR'], loc=(0, .95, 1.0))]
    for i, y in enumerate((-.8, .78)):
        parts += wheel('w%d' % i, 0, y, .34, .16, V['tire'], V['rim'])
    export(os.path.join(OUT, 'veh_moto.glb'), [join(parts, 'Veh')])


if __name__ == '__main__':
    build_human()
    build_palm()
    build_car()
    build_vehicles()
