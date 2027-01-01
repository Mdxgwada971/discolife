# Discolife — versions allégées des modèles pour les téléphones (Blender, bpy 5.3).
# Lancer :  python tools/blender/lite.py [noms…]   (sans argument : tous)  → public/models/<nom>_lite.glb (environ moitié moins de triangles)
# Le jeu les charge à la place des modèles complets sur les appareils tactiles (voir loadModels dans public/ville3d.js).
import bpy, os, sys
# Fichiers à « plafond » : un objet sous la limite est gardé tel quel, au-dessus il est décimé juste assez pour y tomber
# (les petits objets fins — lettres, baleines, parasol roulé — se déchirent avec une décimation de moitié).
CAP = {'meteo': 580, 'eclairage': 480, 'port_ages': 650, 'fetes': 650, 'civique': 850, 'loisirs': 850, 'interieurs': 480, 'commerces': 850, 'plage': 560}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models')
for name in [a for a in sys.argv[1:] if not a.startswith('-')] or ['village', 'port', 'landmarks', 'town', 'modern', 'life']:
    src = os.path.join(OUT, name + '.glb')
    if not os.path.exists(src): continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    before = after = 0
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); before += n
        cap = CAP.get(name)
        if n < (cap or 300): after += n; continue  # objets déjà très légers (bancs, bornes…) : gardés tels quels, la décimation les casse
        m = o.modifiers.new('lite', 'DECIMATE'); m.ratio = cap / n if cap else .5; m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=m.name)
        after += sum(len(p.vertices) - 2 for p in o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '_lite.glb'), export_format='GLB', export_apply=True)
    print(name, before, '->', after, 'triangles')
