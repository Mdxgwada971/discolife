# Discolife — personnage réaliste (proportions humaines réelles, ~1,78 m), fabriqué avec Blender (bpy 5.3).
# Lancer :  python tools/blender/human2.py   → public/models/human.glb et human_hd.glb
# Garde les mêmes noms d'objets et de matériaux que l'ancien modèle, pour que le jeu l'anime et le recolore sans changement :
#   LegL, LegR, Torso, ArmL, ArmR, Head, Hair_*, Beard_*  ·  matériaux skin, shirt, pants, hair, brow, shoe, eye, mouth.
# Corps : chaînes d'os habillées par le modificateur « Skin » puis lissées (subdivision) → formes organiques (mollets, genoux,
# hanches, buste, épaules, bras). Tête sculptée par déformation (crâne, mâchoire, menton, pommettes), yeux, nez, lèvres, oreilles.
# Les coiffures de l'ancien modèle sont réutilisées, remises à l'échelle d'une vraie tête.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_models as BM
from build_models import reset, mat, hexc, join, set_origin, ellipsoid, OUT

HEAD_C = Vector((0, 0, 1.66))   # centre de la tête (menton ~1,54, sommet ~1,78)


def skin_chain(name, pts, radii, material, sub=2, loop=False):
    """chaîne de sommets + rayons (rx, ry) habillée par le modificateur Skin, puis subdivisée et appliquée."""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in pts], [(i, i + 1) for i in range(len(pts) - 1)], [])
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.modifiers.new('skin', 'SKIN')
    for v, r in zip(me.skin_vertices[0].data, radii):
        v.radius = r if isinstance(r, (tuple, list)) else (r, r)
    me.skin_vertices[0].data[0].use_root = True
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = sub; s.render_levels = sub
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
    o.data.materials.append(material)
    for p in o.data.polygons: p.use_smooth = True
    return o


def deform(o, fn):
    for v in o.data.vertices: v.co = fn(v.co.copy())


def head_mesh(M):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        sx, sy, sz = .084, .104, .124  # tête un peu plus présente (lisibilité en jeu)
        if z < 0:  # bas du visage : mâchoire plus étroite, menton
            t = -z; sx *= 1 - .13 * t ** 2.2; sy *= 1 - .12 * t ** 1.5  # mâchoire et menton plus naturels (moins pointus)
        if y > .2: sy *= 1 + .1 * y   # arrière du crâne plus volumineux
        if y < -.3 and -.6 < z < .2: sy *= 1 + .05  # pommettes / visage légèrement en avant
        px, py, pz = x * sx, y * sy, z * sz
        if z < -.55 and y < -.4: py -= .012 * (1 - abs(x) * 2)   # menton
        if z > .05 and y < -.5: py += .006 * z   # front légèrement fuyant
        v.co = Vector((px, py, pz)) + HEAD_C
    o = BM.obj_from_bm('Head_h', bm, M['skin'], smooth=True)
    return o


def build(hair_max, fname):
    # 1) on construit l'ancien modèle juste pour récupérer ses coiffures et barbes (sans l'exporter)
    saved = BM.export; BM.export = lambda *a, **k: None
    BM.build_human(hair_max, fname)
    BM.export = saved
    keep = [o for o in bpy.data.objects if o.name.startswith('Hair_') or o.name.startswith('Beard_')]
    for o in list(bpy.data.objects):
        if o not in keep: bpy.data.objects.remove(o, do_unlink=True)
    M = {m.name: m for m in bpy.data.materials}
    for k, c, r in [('skin', '#a86a40', .55), ('shirt', '#3b7bff', .85), ('pants', '#2b3a67', .85), ('shoe', '#f2f2f2', .45), ('eye', '#1a1410', .2), ('mouth', '#7a3a2c', .55), ('brow', '#1b1410', .9), ('white', '#f2efe9', .3), ('sole', '#e9e6df', .6)]:
        if k not in M: M[k] = mat(k, hexc(c), r)
    # coiffures : ancienne tête ~0,48 m de large centrée à 1,90 → vraie tête ~0,16 m centrée à 1,655
    for o in keep:
        o.parent = None; bpy.context.view_layer.update()
        mw = o.matrix_world.copy()
        for v in o.data.vertices:
            w = mw @ v.co; d = w - Vector((0, 0, 1.9))
            v.co = Vector((d.x * .335, d.y * .45, d.z * (.48 if d.z > 0 else .62))) + HEAD_C + Vector((0, .004, .012))
        o.matrix_world = Matrix.Identity(4)
        set_origin(o, HEAD_C)

    parts = []
    # 2) jambes : hanche → genou → cheville (cuisse ronde, genou, mollet), pantalon ; baskets
    for side, nm in ((-1, 'LegL'), (1, 'LegR')):
        x = .095 * side
        pts = [Vector((x, 0, .96)), Vector((x * 1.02, -.005, .74)), Vector((x * 1.0, -.012, .5)), Vector((x * .98, .008, .32)), Vector((x * .96, 0, .1))]
        thigh = skin_chain(nm + '_l', pts[:3] + [pts[2].lerp(pts[3], .15)], [(.094, .098), (.078, .082), (.061, .065), (.052, .056)], M['pants'])
        shin = skin_chain(nm + '_k', [pts[2].lerp(pts[1], .12), pts[2], pts[3], pts[4]], [(.053, .057), (.06, .064), (.06, .066), (.04, .044)], M['pants'])
        shoe = skin_chain(nm + '_s', [Vector((x * .96, .04, .05)), Vector((x * .96, -.02, .055)), Vector((x * .96, -.1, .04)), Vector((x * .96, -.13, .032))], [(.045, .045), (.05, .055), (.047, .04), (.036, .028)], M['shoe'])
        sole = skin_chain(nm + '_o', [Vector((x * .96, .06, .012)), Vector((x * .96, -.14, .012))], [(.044, .012), (.04, .012)], M['sole'], sub=1)
        o = join([thigh], nm); set_origin(o, Vector((x, 0, .94))); parts.append(o)
        kn = join([shin, shoe, sole], 'Shin' + nm[-1]); set_origin(kn, pts[2]); kn.parent = o; kn.matrix_parent_inverse = o.matrix_world.inverted(); parts.append(kn)
    # 3) bassin (pantalon) + buste (t-shirt) : taille marquée, poitrine, épaules ; cou
    hips = skin_chain('T_hips', [Vector((0, .005, .92)), Vector((0, .0, .975)), Vector((0, .0, 1.04))], [(.125, .092), (.142, .1), (.14, .097)], M['pants'])
    chest = skin_chain('T_chest', [Vector((0, 0, .955)), Vector((0, -.005, 1.12)), Vector((0, -.012, 1.27)), Vector((0, -.005, 1.38)), Vector((0, .005, 1.45))],
                       [(.152, .107), (.15, .104), (.178, .122), (.2, .118), (.17, .1)], M['shirt'])
    deform(chest, lambda c: Vector((c.x, c.y - (.012 if c.y < 0 and 1.2 < c.z < 1.36 else 0), c.z - .01 * max(0, abs(c.x) - .12) * 6 if c.z > 1.4 else c.z)))  # pectoraux, épaules légèrement tombantes
    neck = skin_chain('T_neck', [Vector((0, .014, 1.43)), Vector((0, .018, 1.5)), Vector((0, .02, 1.56))], [(.05, .05), (.041, .043), (.04, .043)], M['skin'])  # cou fin (≈ 2/3 de la largeur de la tête)
    o = join([hips, chest, neck], 'Torso'); set_origin(o, Vector((0, 0, 1.2))); parts.append(o)
    # 4) bras : épaule → coude → poignet (biceps, avant-bras), manche courte, main avec pouce
    for side, nm in ((-1, 'ArmL'), (1, 'ArmR')):
        sx = side
        sh = Vector((.2 * sx, .005, 1.415)); el = Vector((.245 * sx, .028, 1.14)); wr = Vector((.262 * sx, -.004, .895))
        arm = skin_chain(nm + '_a', [sh, sh.lerp(el, .5), el, el.lerp(wr, .1)], [(.058, .062), (.05, .053), (.041, .043), (.033, .034)], M['skin'])  # chevauche l'avant-bras : pas de « joint de mannequin »
        fore = skin_chain(nm + '_fo', [el.lerp(sh, .1), el, el.lerp(wr, .45), wr], [(.034, .035), (.04, .042), (.04, .039), (.028, .032)], M['skin'])
        sleeve = skin_chain(nm + '_s', [sh + Vector((-.045 * sx, 0, .015)), sh, sh.lerp(el, .3), sh.lerp(el, .5)], [(.045, .055), (.06, .063), (.059, .061), (.056, .058)], M['shirt'])
        palm = skin_chain(nm + '_h', [wr + Vector((0, 0, -.005)), wr + Vector((0, -.004, -.075))], [(.017, .036), (.016, .04)], M['skin'], sub=1)
        fingers = [skin_chain(nm + '_f%d' % k, [wr + Vector((0, -.03 + k * .02, -.075)), wr + Vector((.004 * sx, -.032 + k * .021, -.115 - (.008 if k in (1, 2) else 0))), wr + Vector((.012 * sx, -.033 + k * .021, -.15 - (.012 if k in (1, 2) else 0)))], [(.0085, .0085), (.0075, .0075), (.0065, .0065)], M['skin'], sub=1) for k in range(4)]
        thumb = skin_chain(nm + '_t', [wr + Vector((-.006 * sx, -.03, -.03)), wr + Vector((-.006 * sx, -.05, -.065)), wr + Vector((-.002 * sx, -.055, -.09))], [(.011, .011), (.009, .009), (.008, .008)], M['skin'], sub=1)
        o = join([arm, sleeve], nm); set_origin(o, sh); parts.append(o)
        fa = join([fore, palm, *fingers, thumb], 'Fore' + nm[-1]); set_origin(fa, el); fa.parent = o; fa.matrix_parent_inverse = o.matrix_world.inverted(); parts.append(fa)
    # 5) tête : crâne sculpté, yeux (blanc + iris), paupières, sourcils, nez, lèvres, oreilles
    hc = HEAD_C; head = head_mesh(M)
    eyes = []
    for s in (-1, 1):
        ex = s * .034
        eyes.append(ellipsoid('H_ew%d' % s, (.0125, .009, .0105), M['white'], loc=(ex, hc.y - .092, hc.z + .012)))
        eyes.append(ellipsoid('H_ei%d' % s, (.0068, .004, .0072), M['eye'], loc=(ex, hc.y - .1, hc.z + .012)))
        eyes.append(BM.rounded_box('H_lid%d' % s, (.015, .006, .0035), .003, M['skin'], segs=1, loc=(ex, hc.y - .1, hc.z + .021)))
        eyes.append(BM.rounded_box('H_br%d' % s, (.019, .006, .004), .003, M['brow'], segs=1, loc=(ex, hc.y - .101, hc.z + .034)))
        eyes.append(ellipsoid('H_ear%d' % s, (.009, .02, .03), M['skin'], loc=(s * .085, hc.y + .008, hc.z + .002)))
    nose = BM.capsule('H_nose', hc.z + .022, hc.z - .02, .01, M['skin'], segs=10)
    nose.location = (0, hc.y - .108, 0)
    tip = ellipsoid('H_tip', (.013, .013, .012), M['skin'], loc=(0, hc.y - .116, hc.z - .021))
    nos = [ellipsoid('H_nos%d' % s, (.011, .011, .008), M['skin'], loc=(s * .011, hc.y - .108, hc.z - .026)) for s in (-1, 1)] + [tip]
    lipU = ellipsoid('H_lu', (.022, .008, .0058), M['mouth'], loc=(0, hc.y - .103, hc.z - .05))
    lipL = ellipsoid('H_ll', (.02, .008, .0068), M['mouth'], loc=(0, hc.y - .1, hc.z - .061))
    o = join([head, *eyes, nose, *nos, lipU, lipL], 'Head'); set_origin(o, hc); parts.append(o)
    parts += keep
    for p in parts:
        for poly in p.data.polygons: poly.use_smooth = True
    # UV en projection « boîte » (en mètres) pour les textures de tissu et de peau, et occlusion ambiante cuite dans les couleurs de sommets
    # (aisselles, cou, entrejambe, plis plus sombres : c'est ce qui donne du volume aux personnages de jeu)
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    bm_all = bmesh.new()
    for p in parts:
        tmp = p.data.copy(); tmp.transform(p.matrix_world); bm_all.from_mesh(tmp); bpy.data.meshes.remove(tmp)
    tree = BVHTree.FromBMesh(bm_all)
    import random as _r; rr = _r.Random(3); dirs = []
    while len(dirs) < 14:
        v = Vector((rr.uniform(-1, 1), rr.uniform(-1, 1), rr.uniform(-1, 1)))
        if .1 < v.length <= 1: dirs.append(v.normalized())
    for p in parts:
        me = p.data; mw = p.matrix_world; nm3 = mw.to_3x3().inverted().transposed()
        if not me.uv_layers: me.uv_layers.new(name='UVMap')
        uv = me.uv_layers.active.data
        for poly in me.polygons:
            n = poly.normal; ax = max(range(3), key=lambda i: abs(n[i]))
            for li in poly.loop_indices:
                co = mw @ me.vertices[me.loops[li].vertex_index].co
                u, v = ((co.y, co.z) if ax == 0 else (co.x, co.z) if ax == 1 else (co.x, co.y))
                uv[li].uv = (u * 4, v * 4)
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for v in me.vertices:
            w = mw @ v.co; nrm = (nm3 @ v.normal).normalized(); occ = 0; cnt = 0
            for d in dirs:
                if d.dot(nrm) <= 0: d = -d
                cnt += 1
                hit = tree.ray_cast(w + nrm * .004, d, .22)
                if hit[0] is not None: occ += 1 - min(1, hit[3] / .22)
            a = 1 - .75 * occ / max(1, cnt); ca.data[v.index].color = (a, a, a, 1)
        me.color_attributes.active_color = ca
    bm_all.free()
    root = bpy.data.objects.new('Human', None); bpy.context.collection.objects.link(root)
    for p in parts:
        if p.parent is None: p.parent = root
    print(fname, {p.name: len(p.data.polygons) for p in parts if not p.name.startswith('Hair_')})
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root, *parts]: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, fname), export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('->', fname, os.path.getsize(os.path.join(OUT, fname)) // 1024, 'Ko')


if __name__ == '__main__':
    build(3500, 'human.glb')
    build(14000, 'human_hd.glb')
