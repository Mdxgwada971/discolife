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
                                                ('shoe', '#f2f2f2', .5), ('eye', '#111111', .3), ('mouth', '#6b2a20', .6)]}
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
    hair = ellipsoid('Head_c', (.255, .235, .17), M['hair'], loc=(0, .01, 2.05), segs=(18, 10))
    # on coupe le bas des cheveux (garder une calotte + nuque)
    bm = bmesh.new(); bm.from_mesh(hair.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 1.99 and v.co.y < .05], context='VERTS')
    bm.to_mesh(hair.data); bm.free()
    o = join([head, *eyes, *brows, nose, mouth, *ears, hair], 'Head')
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


if __name__ == '__main__':
    build_human()
    build_palm()
    build_car()
