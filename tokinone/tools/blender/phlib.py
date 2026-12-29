"""Poly Haven の glTF を numpy で読み、Blender（bpy）で 描く・へらす ための 小さな 道具。"""
import json, os, numpy as np, bpy
CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def load(ph, slug, nodes=None):
    """→ [(node名, material名, 位置(Y上,m), UV, 三角形, 画像{diff,nor,arm})]"""
    d = f'{ph}/models/{slug}'; j = json.load(open(f'{d}/{slug}.gltf')); bins = [np.memmap(f"{d}/{b['uri']}", np.uint8, 'r') for b in j['buffers']]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; c = NC[a['type']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); st = v.get('byteStride')
        if st and st != c*np.dtype(t).itemsize:
            raw = np.asarray(bins[v['buffer']][o:o+st*a['count']]); raw = np.lib.stride_tricks.as_strided(raw, (a['count'], c*np.dtype(t).itemsize), (st, 1)).copy(); return raw.view(t).reshape(-1, c)
        return np.frombuffer(bins[v['buffer']], t, a['count']*c, o).reshape(-1, c)
    def img(ti):
        if ti is None: return None
        t = j['textures'][ti['index']]; return f"{d}/{j['images'][t['source']]['uri']}"
    out = []
    def mat4(n):
        M = np.eye(4)
        if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
        if 'scale' in n: M = np.diag(list(n['scale'])+[1])@M
        if 'rotation' in n:
            x, y, z, w = n['rotation']; R = np.eye(4); R[:3, :3] = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]; M = R@M
        if 'translation' in n: T = np.eye(4); T[:3, 3] = n['translation']; M = T@M
        return M
    def walk(i, P):
        n = j['nodes'][i]; M = P@mat4(n)
        if 'mesh' in n and (nodes is None or n.get('name') in nodes or i in nodes):
            for p in j['meshes'][n['mesh']]['primitives']:
                m = j['materials'][p['material']] if 'material' in p else {}; b = m.get('pbrMetallicRoughness', {})
                V = acc(p['attributes']['POSITION']).astype(np.float32)@M[:3, :3].T.astype(np.float32)+M[:3, 3].astype(np.float32)
                out.append((n.get('name', slug), m.get('name', ''), V, (acc(p['attributes']['TEXCOORD_0']).astype(np.float32) if 'TEXCOORD_0' in p['attributes'] else np.zeros((len(V), 2), np.float32)), acc(p['indices']).reshape(-1, 3).astype(np.int64), dict(diff=img(b.get('baseColorTexture')), nor=img(m.get('normalTexture')), arm=img(b.get('metallicRoughnessTexture')), alpha=m.get('alphaMode'))))
        for c in n.get('children', []): walk(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    return out
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mesh(name, V, F, UV=None, zup=True):
    """glTF の Y上 → Blender の Z上 に 直して メッシュに する"""
    used, inv = np.unique(F, return_inverse=True); V = V[used]; F = inv.reshape(-1, 3).astype(np.int32)
    if zup: V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); n = len(F)
    me.loops.add(n*3); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n*3, 3, dtype=np.int32))
    if UV is not None:
        u = UV[used][F.ravel()].copy(); u[:, 1] = 1-u[:, 1]; me.uv_layers.new(name='UV').data.foreach_set('uv', u.astype(np.float32).ravel())
    me.update(); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def material(name, diff=None, color=(1, 1, 1), tint=(1, 1, 1), emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); b = t.nodes.new('ShaderNodeEmission' if emit else 'ShaderNodeBsdfDiffuse'); t.links.new(b.outputs[0], o.inputs[0])
    if diff:
        im = t.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(diff, check_existing=True); mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; t.links.new(im.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); t.links.new(mx.outputs[2], b.inputs[0])
        if diff.endswith('.png'):
            tr = t.nodes.new('ShaderNodeBsdfTransparent'); ms = t.nodes.new('ShaderNodeMixShader'); t.links.new(im.outputs[1], ms.inputs[0]); t.links.new(tr.outputs[0], ms.inputs[1]); t.links.new(b.outputs[0], ms.inputs[2]); t.links.new(ms.outputs[0], o.inputs[0])
    else: b.inputs[0].default_value = (*color, 1)
    return m
def setup(w, h, spp=24):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = spp; s.cycles.use_denoising = False; s.cycles.max_bounces = 3; s.cycles.diffuse_bounces = 2; s.cycles.transparent_max_bounces = 24
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    if not s.world:
        s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; bg = s.world.node_tree.nodes.get('Background') or s.world.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.0
def shoot(path, center, size, yaw=0, pitch=0, dist=60):
    """center を 正面から 平行投影で 描く（Blender 座標）。size=(幅, 高さ)"""
    import math; from mathutils import Euler, Vector
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(size); c.clip_end = 500; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); e = Euler((math.pi/2-pitch, 0, yaw)); o.rotation_euler = e; o.location = Vector(center)+e.to_matrix()@Vector((0, 0, dist)); s.camera = o
    s.render.filepath = path; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
def bleed(im, n=24):
    """透明な ところへ 近くの 色を のばす（ふちが 黒く ならない）"""
    from PIL import Image
    a = np.asarray(im).astype(np.float32); rgb, al = a[..., :3].copy(), a[..., 3]; ok = al > 40
    for _ in range(n):
        s = np.zeros_like(rgb); c = np.zeros(ok.shape, np.float32)
        for d in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            r = np.roll(ok, d, (0, 1)); s += np.roll(rgb, d, (0, 1))*r[..., None]; c += r
        m = ~ok & (c > 0); rgb[m] = s[m]/c[m][:, None]; ok |= m
    rgb[~ok] = rgb[al > 40].mean(0) if (al > 40).any() else 0
    return Image.fromarray(np.concatenate([rgb, al[..., None]], -1).clip(0, 255).astype(np.uint8), 'RGBA')
