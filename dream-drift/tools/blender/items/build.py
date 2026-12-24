"""tools/blender/items/build.py — makes the item models and their icon pictures.
    python tools/blender/items/build.py glb                    assets/items/items.glb (all models, one node each; packed)
    python tools/blender/items/build.py icons [id …]           assets/items/icons/<id>.webp (Cycles, transparent)
    python tools/blender/items/build.py preview out.jpg name …  a contact sheet of some models
Run it with a Python that has bpy (see tools/blender/bl.py)."""
import json, math, os, struct, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
sys.path[:0] = [HERE, os.path.join(ROOT, 'tools/blender')]
import numpy as np
import bpy
import bl, shapes, toys


def write_glb(path, items):
    """items: name → arrays (see Toy.arrays). One node and one mesh each, attributes POSITION NORMAL COLOR_0 _PBR"""
    blob = bytearray(); views, accs, meshes, nodes = [], [], [], []
    def acc(a, typ, target, bounds=False, comp=5126):
        while len(blob) % 4: blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob.extend(a.tobytes())
        d = dict(bufferView=len(views) - 1, componentType=comp, count=len(a) if typ != 'SCALAR' else a.size, type=typ)
        if bounds: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        accs.append(d); return len(accs) - 1
    for name, m in items.items():
        at = dict(POSITION=acc(m['pos'].astype('<f4'), 'VEC3', 34962, True), NORMAL=acc(m['nor'].astype('<f4'), 'VEC3', 34962),
                  COLOR_0=acc(np.hstack([m['col'], np.ones((len(m['col']), 1))]).astype('<f4'), 'VEC4', 34962), _PBR=acc(np.clip(m['pbr'] / [1, 1, 4, 1], 0, 1).astype('<f4'), 'VEC4', 34962))
        meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=acc(m['tri'].astype('<u4').ravel(), 'SCALAR', 34963, comp=5125), material=0)]))
        nodes.append(dict(name=name, mesh=len(meshes) - 1))
    js = dict(asset=dict(version='2.0', generator='dream-drift items'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes,
              materials=[dict(name='toy')], accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); blob += b'\0' * (-len(blob) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)


# triangles per model in the game (the icon pictures use the full models)
THIN = dict(rocket=1900, pudding=3600, firefly=2700, bomb=2200, cream_blob=1000, cream_bag=2600, shield=1900, ghost=2700, bell=3200, bell_clapper=300, donut=3600, comet=1200,
            meteor=2800, express=5200, box_ribbon=1000, box_star=420, shard=170, flame=220, spark=110, firefly_wing=110, bubble_core=600)


def make_glb(raw):
    out = {}
    for name, fn in toys.ALL.items():
        bl.reset(); t = fn(); noao = name in ('box_shell', 'firefly_wing', 'spark', 'flame')
        ob = t.mesh(ao=not noao, ao_dist=0.35 if name != 'express' else 0.7, ground=name == 'pudding'); out[name] = t.arrays(ob)
        print(f'{name:14s} {len(out[name]["tri"]):6d} triangles {len(out[name]["pos"]):6d} vertices')
    write_glb(raw + '.full.glb', out)
    subprocess.check_call(['node', os.path.join(HERE, 'thin.mjs'), raw + '.full.glb', raw, json.dumps(THIN)])
    subprocess.check_call(['node', os.path.join(ROOT, 'tools/pack-glb.mjs'), raw, os.path.join(ROOT, 'assets/items/items.glb')])


# ---------------------------------------------------------------- icons
def studio(size, samples, key=1.0):
    """three-point light, a soft sky for reflections, no visible background"""
    sc = bpy.context.scene; sc.render.film_transparent = True; sc.cycles.samples = samples
    sc.render.resolution_x = sc.render.resolution_y = size; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.cycles.transparent_max_bounces = 16; sc.cycles.max_bounces = 10; sc.cycles.film_transparent_glass = True
    w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
    # a gradient sky with two soft boxes: what gloss and brass reflect
    tc, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; nt.links.new(sep.outputs['Z'], mr.inputs[0]); nt.links.new(mr.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].position = 0.25; e[0].color = bl.srgb('#6a5a8c'); e[1].position = 0.95; e[1].color = bl.srgb('#ffffff')
    m = ramp.color_ramp.elements.new(0.5); m.color = bl.srgb('#a9b6e0')
    nt.links.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.75
    def area(pos, energy, sz, col='#ffffff'):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = energy * key; l.shape = 'DISK'; l.size = sz * 1.3; l.color = bl.srgb(col)[:3]; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o)
        o.location = pos; o.rotation_euler = (-bl.Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    area((-2.6, -3.4, 3.6), 330, 2.2, '#fff3e0'); area((3.6, -2.4, 0.8), 90, 2.5, '#cfe0ff'); area((1.2, 3.4, 3.2), 420, 1.6, '#ffffff'); area((-3.2, 2.6, 0.2), 160, 1.6, '#ffb8e8')


def shoot(objs, path, size, az=22, el=16, roll=0, fov=24, fit=1.0):
    """frame the objects from one angle, the same for every icon"""
    sc = bpy.context.scene; bpy.context.view_layer.update()
    pts = np.array([o.matrix_world @ v.co for o in objs for v in o.data.vertices])
    a, e = math.radians(az), math.radians(el)
    d = bl.Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    q = d.to_track_quat('Z', 'Y'); R = np.array((q.to_matrix() @ bl.Matrix.Rotation(math.radians(roll), 3, 'Z')))
    c = (pts.min(0) + pts.max(0)) / 2; tn = math.tan(math.radians(fov) / 2); dist = 6.0
    for _ in range(12):                                   # move the camera until the silhouette fills the frame
        L = (pts - (c + np.array(d) * dist)) @ R; x, y = L[:, 0] / -L[:, 2] / tn, L[:, 1] / -L[:, 2] / tn
        c = c + R[:, 0] * (x.min() + x.max()) / 2 * dist * tn + R[:, 1] * (y.min() + y.max()) / 2 * dist * tn
        dist *= max(x.max() - x.min(), y.max() - y.min()) / 2 / fit
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = math.radians(fov)
    cam.matrix_world = bl.Matrix.Translation(bl.Vector(c + np.array(d) * dist)) @ bl.Matrix(R.tolist()).to_4x4()
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)


def place(toy, pos=(0, 0, 0), r=(0, 0, 0), s=1):
    for p in toy.parts: p.at(pos, r, s)
    return toy.render_objects()


def film_ball(r, pos=(0, 0, 0)):
    """the soap film of the bubble for Cycles: clear in the middle, coloured bands towards the rim"""
    m = bpy.data.materials.new('film'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; out = N['Material Output']; N.remove(N['Principled BSDF'])
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.42; ramp = N.new('ShaderNodeValToRGB'); nt.links.new(lw.outputs['Facing'], ramp.inputs[0])
    e = ramp.color_ramp.elements; e[0].color = bl.srgb('#7fe6ff'); e[1].color = bl.srgb('#ffffff')
    for p, c in ((0.35, '#4fc6ff'), (0.55, '#a98cff'), (0.7, '#ff8fd0'), (0.84, '#ffe98a'), (0.94, '#8ff5e0')): x = e.new(p); x.color = bl.srgb(c)
    em, gl, tr = N.new('ShaderNodeEmission'), N.new('ShaderNodeBsdfGlossy'), N.new('ShaderNodeBsdfTransparent'); gl.inputs['Roughness'].default_value = 0.03
    nt.links.new(ramp.outputs[0], em.inputs[0]); em.inputs[1].default_value = 0.95
    al = N.new('ShaderNodeMapRange'); nt.links.new(lw.outputs['Facing'], al.inputs[0]); al.inputs[1].default_value = 0.1; al.inputs[2].default_value = 0.95; al.inputs[3].default_value = 0.30; al.inputs[4].default_value = 1.0
    mx = N.new('ShaderNodeMixShader'); nt.links.new(al.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    fr = N.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.6; ad = N.new('ShaderNodeMixShader'); nt.links.new(fr.outputs[0], ad.inputs[0]); nt.links.new(mx.outputs[0], ad.inputs[1]); nt.links.new(gl.outputs[0], ad.inputs[2])
    nt.links.new(ad.outputs[0], out.inputs['Surface'])
    b = shapes.ball(shapes.Paint('#ffffff'), r, 64, 40, pos=pos); o = bl.obj_from('film', b.V, b.F, m); return o


def highlights(r, pos=(0, 0, 0)):
    """two window reflections on the bubble, as in the game's shader"""
    P = shapes.Paint('#ffffff', 0.2, glow=2.0); T = shapes.Toy('hl'); out = []
    for az, el, w, h in ((-0.62, 0.62, 0.30, 0.15), (0.75, -0.55, 0.13, 0.06)):
        q = shapes.ball(P, 1.0, 18, 8, (w, 0.02, h)); q.V[:, 1] += (q.V[:, 0] ** 2 + q.V[:, 2] ** 2) / 2; q.V[:, 1] -= 1.0
        q.V = shapes.rot(q.V * r * 1.01, -el, 0, az) + np.array(pos); T.add(q)
    return T.render_objects()


def icon_objs(i):
    T = toys
    if i == 'boost': return place(T.rocket(True), r=(0.0, math.radians(28), 0)), {}
    if i == 'triple':
        return [o for x, z, y, s in ((-0.80, -0.22, 0.45, 0.86), (0.80, -0.22, 0.45, 0.86), (0, 0.12, -0.35, 1.0)) for o in place(T.rocket(True), (x, y, z), (0, math.radians(x * 16 + 6), 0), s)], dict(az=0, el=10)
    if i == 'pudding': return place(T.pudding()), dict(az=14, el=20)
    if i == 'bubble': return [film_ball(0.75)] + highlights(0.755) + place(T.bubble_core(), r=(0.5, 0.35, 0.4)), dict(az=0, el=0)
    if i == 'triplebubble':
        out = []
        for x, z, y, s in ((-0.62, -0.42, 0.4, 0.80), (0.62, -0.42, 0.4, 0.80), (0, 0.52, -0.3, 0.80)):
            out += [film_ball(0.75 * s, (x, y, z))] + highlights(0.755 * s, (x, y, z)) + place(T.bubble_core(), (x, y, z), (0.5 + x, 0.35, 0.4 + x * 2), s)
        return out, dict(az=0, el=0)
    if i == 'homing':
        o = place(T.firefly(), r=(0, 0, 0))
        for s in (-1, 1):
            for up, k in ((0.85, 1.0), (0.25, 0.78)):
                w = T.firefly_wing(); [p.bend(lambda V, s=s: V * [s, 1, 1]) for p in w.parts]
                if s < 0:
                    for p in w.parts: p.F = [f[::-1] for f in p.F]
                o += place(w, (s * 0.14, 0.02, 0.24), (math.radians(20), -s * up, 0), k)
        return o, dict(az=52, el=16)
    if i == 'firework':
        o = place(T.bomb()); return o + place(T.spark(0.30), (0.26, -0.06, 0.95)), dict(az=12, el=14)
    if i == 'cream': return place(T.cream_bag(), r=(0, math.radians(32), 0)), dict(az=10, el=8)
    if i == 'shield': return place(T.shield()), dict(az=20, el=10)
    if i == 'ghost': return place(T.ghost()), dict(az=16, el=6)
    if i == 'bell': return place(T.bell(), r=(0, math.radians(-13), 0)) + place(T.bell_clapper(), (0.0, 0, 0.12), (0, math.radians(16), 0)), dict(az=14, el=4)
    if i == 'giant': return place(T.donut(), r=(0, 0.2, 0)), dict(az=30, el=20)
    if i == 'comet': return place(T.comet(), r=(0, math.radians(38), 0)), dict(az=8, el=6)
    if i == 'meteor': return place(T.meteor('fine'), r=(0, math.radians(38), 0)), dict(az=8, el=8)
    if i == 'express': return place(T.express()), dict(az=36, el=16)
    raise KeyError(i)


ICONS = ['boost', 'triple', 'pudding', 'bubble', 'triplebubble', 'homing', 'firework', 'cream', 'shield', 'ghost', 'bell', 'giant', 'comet', 'meteor', 'express']


def finish(png, out, size=256):
    """a soft dark outline (keeps the shape readable on any background) and a touch of contrast, then webp"""
    from PIL import Image, ImageFilter, ImageEnhance
    im = Image.open(png).convert('RGBA'); s = im.size[0]; pad = int(s * 0.045)
    im = im.resize((s - 2 * pad, s - 2 * pad), Image.LANCZOS); c = Image.new('RGBA', (s, s)); c.paste(im, (pad, pad)); im = c
    al = im.split()[3]
    a = np.asarray(al.filter(ImageFilter.GaussianBlur(s * 0.011)), float) / 255; ring = np.clip(a * 3.2, 0, 1) ** 1.2
    base = np.zeros((s, s, 4), np.uint8); base[..., 0:3] = (38, 20, 74); base[..., 3] = (ring * 235).astype(np.uint8)
    o = Image.alpha_composite(Image.fromarray(base), im)
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(o.convert('RGB')).enhance(1.08)).enhance(1.05); rgb.putalpha(o.split()[3])
    rgb.resize((size, size), Image.LANCZOS).save(out, quality=88, method=6)


def make_icons(ids, size=512, samples=64, out=os.path.join(ROOT, 'assets/items/icons')):
    os.makedirs(out, exist_ok=True); tmp = os.environ.get('TMPDIR', '/tmp')
    for i in ids:
        bl.reset(); shapes._mats.clear(); objs, view = icon_objs(i); studio(size, samples)
        png = os.path.join(tmp, f'dd-icon-{i}.png'); shoot(objs, png, size, **view); finish(png, os.path.join(out, f'{i}.webp')); os.remove(png)
        print('icon', i, os.path.getsize(os.path.join(out, f'{i}.webp')) // 1024, 'KB', flush=True)


if __name__ == '__main__':
    cmd, rest = sys.argv[1], sys.argv[2:]
    if cmd == 'glb': make_glb(os.path.join(os.environ.get('TMPDIR', '/tmp'), 'dd-items-raw.glb'))
    elif cmd == 'icons': make_icons([a for a in rest if a[0] != '-'] or ICONS, *([256, 24] if '--fast' in rest else []), **(dict(out=os.environ['ICON_OUT']) if 'ICON_OUT' in os.environ else {}))
    elif cmd == 'preview':
        from PIL import Image
        ims = []
        for name in rest[1:]:
            bl.reset(); shapes._mats.clear(); o = toys.ALL[name]().render_objects(); f = rest[0] + name + '.jpg'
            bl.preview(f, o, 360, views=((25, 15), (155, 25)), samples=20); ims.append(Image.open(f).copy()); os.remove(f)
        W = max(i.size[0] for i in ims); H = ims[0].size[1]; cols = 2; sh = Image.new('RGB', (W * cols, H * -(-len(ims) // cols)))
        for k, i in enumerate(ims): sh.paste(i, ((k % cols) * W, (k // cols) * H))
        sh.save(rest[0], quality=90)
