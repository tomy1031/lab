"""letters.py — solid letters for the gates and boards: A–Z, 0–9 and a few signs, capital height 1, extruded and bevelled.
The font is M PLUS Rounded 1c Black (SIL Open Font License), the copy the game already ships in js/vendor/fonts.
    python tools/blender/road/letters.py [raw.glb]     then     node tools/pack-glb.mjs raw.glb assets/kit/road/letters.glb"""
import os, sys, tempfile
import bpy
from fontTools.ttLib import TTFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'letters-raw.glb')
CHARS = {**{c: c for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'}, 'bang': '!', 'dash': '-', 'dot': '.', 'amp': '&', 'apos': "'"}

f = TTFont(os.path.join(ROOT, 'js/vendor/fonts/m-plus-rounded-1c-900.woff2')); f.flavor = None
have = set(f.getBestCmap()); ttf = os.path.join(tempfile.mkdtemp(), 'f.ttf'); f.save(ttf)
bpy.ops.wm.read_factory_settings(use_empty=True)
font = bpy.data.fonts.load(ttf)

def solid(name, text, k=1.0, off=(0, 0)):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = text; cu.font = font; cu.size = 1
    cu.resolution_u = 2; cu.extrude = 0.10; cu.bevel_depth = 0.022; cu.bevel_resolution = 1; cu.offset = -0.012
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    return me

H = solid('ref', 'H'); ys = [v.co.y for v in H.vertices]; base, cap = min(ys), max(ys) - min(ys)
total = 0
for name, ch in CHARS.items():
    if ord(ch) not in have: print('not in the font:', ch); continue
    me = solid(name, ch); xs = [v.co.x for v in me.vertices]; cx = (min(xs) + max(xs)) / 2
    for v in me.vertices: v.co = ((v.co.x - cx) / cap, (v.co.y - base) / cap, v.co.z / cap)   # drawn upright in x/y, facing +z
    me.materials.clear()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    n = sum(len(p.vertices) - 2 for p in me.polygons); total += n
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=0.7); ob.select_set(False)
print('letters', len(CHARS), 'triangles', total)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=False, export_apply=True, export_animations=False, export_materials='NONE', export_texcoords=False)
