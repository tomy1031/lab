"""tools/blender/bl.py — what every model script here shares: a clean scene, materials, ambient-occlusion and colour
baking with Cycles, GLB export and preview pictures.

Run a model script with a Python that has the `bpy` module (pip install bpy==5.3.1 numpy scipy pillow scikit-image):
    python tools/blender/<script>.py
Blender is z-up; the GLB is y-up. Model with the FRONT of a thing facing -Y in Blender: it then faces +Z in the game
(the driving direction of a kart), and Blender +X is the game's +X. 1 unit = 1 metre.
"""
import math, os, sys
import bpy, bmesh
import numpy as np
import addon_utils
from mathutils import Vector, Matrix, Euler

THREADS = int(os.environ.get('BL_THREADS', '2'))


def reset():
    """an empty scene, Cycles on the CPU"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('cycles')
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 24
    sc.cycles.use_denoising = True
    sc.render.threads_mode = 'FIXED'; sc.render.threads = THREADS
    sc.view_settings.view_transform = 'Standard'
    return sc


def srgb(hexcol):
    """'#rrggbb' → linear (r, g, b, 1)"""
    h = hexcol.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)


def mat(name, color='#ffffff', rough=0.5, metal=0.0, emit=None, emit_k=1.0, coat=0.0, alpha=1.0, image=None, vcol=None):
    """a glTF-friendly Principled material. image: path or bpy image for the base colour; vcol: colour attribute name
    multiplied into it (exported as COLOR_0)."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.05
    if emit: b.inputs['Emission Color'].default_value = srgb(emit); b.inputs['Emission Strength'].default_value = emit_k
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    if image:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(image) if isinstance(image, str) else image
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if vcol:
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = vcol
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def obj_from(name, verts, faces, material=None, smooth=True, collection=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(int(i) for i in f) for f in faces]); me.update()
    if smooth: me.shade_smooth()
    ob = bpy.data.objects.new(name, me); (collection or bpy.context.scene.collection).objects.link(ob)
    if material: me.materials.append(material)
    return ob


def active(ob, others=()):
    bpy.ops.object.select_all(action='DESELECT')
    for o in others: o.select_set(True)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    return ob


def apply_all(ob, modifiers=True, transform=True):
    active(ob)
    if modifiers:
        for md in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    if transform: bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


def join(objs, name=None):
    objs = [o for o in objs if o]
    active(objs[0], objs)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if name: o.name = name; o.data.name = name
    return o


def bevel(ob, width=0.02, segments=2, angle=35):
    md = ob.modifiers.new('bevel', 'BEVEL'); md.width = width; md.segments = segments; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(angle); md.harden_normals = True
    return ob


def tris(ob):
    ob.data.calc_loop_triangles(); return len(ob.data.loop_triangles)


def vcolor(ob, name='Color'):
    """the byte colour attribute `name` on corners (created white)"""
    at = ob.data.color_attributes.get(name)
    if not at:
        at = ob.data.color_attributes.new(name, 'BYTE_COLOR', 'CORNER')
        at.data.foreach_set('color', np.ones(len(at.data) * 4, dtype=np.float32))
    ob.data.color_attributes.active_color = at; ob.data.color_attributes.render_color_index = ob.data.color_attributes.find(name)
    return at


def bake_ao_vertex(ob, layer='AO', samples=48, distance=None, others=()):
    """ambient occlusion into a colour attribute (cheap, no UVs needed). Occluders: everything visible in the scene."""
    sc = bpy.context.scene
    at = vcolor(ob, layer)
    sc.cycles.samples = samples
    if not ob.data.materials: ob.data.materials.append(mat('ao-tmp'))
    if sc.world is None: sc.world = bpy.data.worlds.new('w')
    if distance: sc.world.light_settings.distance = distance
    active(ob)
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    return at


def uv_unwrap(ob, margin=0.01, angle=66):
    active(ob)
    if not ob.data.uv_layers: ob.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake_texture(ob, size=1024, kind='COMBINED_COLOR', samples=16, margin=8, name=None):
    """bake onto the object's UVs. kind: 'COLOR' (base colour only), 'AO', 'NORMAL', 'ROUGHNESS', 'EMIT'. Returns the bpy image.
    Every material of the object gets a (temporary) target node."""
    sc = bpy.context.scene; sc.cycles.samples = samples
    img = bpy.data.images.new(name or f'{ob.name}-{kind.lower()}', size, size, alpha=False, float_buffer=False, is_data=kind in ('NORMAL', 'ROUGHNESS', 'AO'))
    tmp = []
    for m in ob.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; tmp.append((m, n))
    active(ob)
    bk = sc.render.bake; bk.margin = margin
    if kind in ('COLOR', 'COMBINED_COLOR'):
        bk.use_pass_direct = False; bk.use_pass_indirect = False; bk.use_pass_color = True
        bpy.ops.object.bake(type='DIFFUSE')
    else: bpy.ops.object.bake(type=kind)
    for m, n in tmp: m.node_tree.nodes.remove(n)
    return img


def pixels(img):
    a = np.empty(len(img.pixels), dtype=np.float32); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], -1)


def image_from(arr, name, data=False):
    h, w = arr.shape[:2]
    if arr.shape[2] == 3: arr = np.dstack([arr, np.ones((h, w), arr.dtype)])
    img = bpy.data.images.new(name, w, h, alpha=False, is_data=data)
    img.pixels.foreach_set(arr.astype(np.float32).ravel()); img.update(); img.pack()
    return img


def export_glb(path, objs=None, anim=False, morph=True, yup=True):
    """write a GLB (objs: only these, with their children; default: the whole scene). Then pack it:
    node tools/pack-glb.mjs raw.glb assets/…/name.glb"""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    if objs is not None:
        bpy.ops.object.select_all(action='DESELECT')
        def sel(o):
            o.select_set(True)
            for c in o.children: sel(c)
        for o in objs: sel(o)
    kw = dict(filepath=path, export_format='GLB', use_selection=objs is not None, export_yup=yup, export_apply=not morph, export_animations=anim,
              export_morph=morph, export_skins=True, export_extras=True, export_image_format='AUTO', export_cameras=False, export_lights=False)
    if 'export_vertex_color' in bpy.ops.export_scene.gltf.get_rna_type().properties: kw['export_vertex_color'] = 'ACTIVE'
    bpy.ops.export_scene.gltf(**kw)
    print('exported', path, round(os.path.getsize(path) / 1024), 'KB')


def preview(path, objs=None, size=512, views=((35, 18), (125, 18), (215, 18), (0, 80)), fov=30, samples=24, bg='#8fa3b8', ground=True, focus=None, radius=None):
    """a contact sheet of the objects from several (azimuth, elevation) angles in degrees; azimuth 0 looks at the front (-Y)."""
    from PIL import Image
    sc = bpy.context.scene
    objs = [o for o in (objs or sc.objects) if o.type in ('MESH', 'CURVE', 'META', 'FONT')]
    bpy.context.view_layer.update()
    pts = np.array([o.matrix_world @ Vector(c) for o in objs for c in o.bound_box])
    lo, hi = pts.min(0), pts.max(0); ctr = Vector(focus) if focus else Vector((lo + hi) / 2); rad = radius or float(np.linalg.norm(hi - lo)) / 2
    made = []
    def add(o): sc.collection.objects.link(o); made.append(o); return o
    w = sc.world or bpy.data.worlds.new('preview'); sc.world = w; w.use_nodes = True
    bgn = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bgn.inputs[0].default_value = srgb(bg); bgn.inputs[1].default_value = 0.9
    for (x, y, z), e, s in (((-0.6, -0.8, 1.0), 3.2, 0.2), ((0.9, 0.5, 0.6), 1.4, 0.5)):
        l = bpy.data.lights.new('key', 'SUN'); l.energy = e; l.angle = s; o = add(bpy.data.objects.new('key', l)); o.rotation_euler = Vector((x, y, z)).to_track_quat('Z', 'Y').to_euler()
    if ground:
        made.append(obj_from('ground', [(-50, -50, lo[2]), (50, -50, lo[2]), (50, 50, lo[2]), (-50, 50, lo[2])], [(0, 1, 2, 3)], mat('preview-ground', '#9aa7a0', 0.9)))
    cam = add(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))); sc.camera = cam
    cam.data.angle = math.radians(fov)
    d = rad / math.sin(math.radians(fov) / 2) * 1.02
    sc.render.resolution_x = sc.render.resolution_y = size; sc.cycles.samples = samples
    ims = []
    for i, (az, el) in enumerate(views):
        a, e = math.radians(az), math.radians(el)
        cam.location = ctr + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d
        cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
        f = f'{path}.{i}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); ims.append(Image.open(f).convert('RGB'))
    n = len(ims); cols = min(n, 4 if n > 4 else 2 if n in (2, 4) else n); rows = -(-n // cols)
    sheet = Image.new('RGB', (cols * size, rows * size))
    for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * size, (i // cols) * size)); os.remove(f'{path}.{i}.png')
    sheet.save(path, quality=92)
    for o in made: bpy.data.objects.remove(o, do_unlink=True)
    print('preview', path)
