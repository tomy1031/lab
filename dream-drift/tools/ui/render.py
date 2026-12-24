# tools/ui/render.py — the rendered pictures of the menus: the dusk sky the menus float in (two layers), and the two
# cup trophies in gold, silver and bronze. Cycles; run with the Python that has bpy (see tools/blender/bl.py).
#   python tools/ui/render.py <out dir> [sky clouds dream cambodia …]
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'blender'))
import bpy
import numpy as np
from mathutils import Vector, Matrix, Euler
from PIL import Image
import bl

OUT = sys.argv[1]; ONLY = sys.argv[2:]
want = lambda n: not ONLY or n in ONLY
TMP = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'dd-ui-render'); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)

def shoot(name, w, h, samples, alpha, q=86, crop=False, size=None):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.resolution_percentage = 100
    sc.cycles.samples = samples; sc.cycles.max_bounces = 4; sc.render.film_transparent = alpha
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    p = os.path.join(TMP, name + '.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True)
    im = Image.open(p)
    if crop:
        b = im.getbbox(); s = max(b[2] - b[0], b[3] - b[1]) + 8; cx, cy = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
        im = im.crop((cx - s // 2, cy - s // 2, cx - s // 2 + s, cy - s // 2 + s))
    if size: im = im.resize(size, Image.LANCZOS)
    o = os.path.join(OUT, name + '.webp'); im.save(o, 'WEBP', quality=q, method=6, alpha_quality=92)
    print(name, im.size, os.path.getsize(o) // 1024, 'KB', flush=True)

def camera(loc, look, fov=35, ortho=None):
    c = bpy.data.cameras.new('cam'); ob = bpy.data.objects.new('cam', c); bpy.context.scene.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.angle = math.radians(fov); c.clip_end = 5000
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    bpy.context.scene.camera = ob; return ob

def light(kind, loc, look, energy, color, size=1.0):
    l = bpy.data.lights.new(kind, kind); ob = bpy.data.objects.new(kind, l); bpy.context.scene.collection.objects.link(ob)
    ob.location = loc; ob.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    l.energy = energy; l.color = bl.srgb(color)[:3]
    if kind == 'AREA': l.size = size
    if kind == 'SUN': l.angle = math.radians(size)
    return ob

# ---------------------------------------------------------------- the sky
DUSK = [(0.0, '#ffd9a8'), (0.08, '#ffb98f'), (0.20, '#f58aa0'), (0.38, '#a766b8'), (0.62, '#4a4fb0'), (1.0, '#1c2a78')]

def dusk_world(k=1.0):
    w = bpy.data.worlds.new('dusk'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes
    bg = N.get('Background') or N.new('ShaderNodeBackground'); tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); r = N.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs['Z'], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = k
    e = r.color_ramp.elements
    while len(e) > 1: e.remove(e[-1])
    e[0].position, e[0].color = DUSK[0][0], bl.srgb(DUSK[0][1])
    for p, c in DUSK[1:]: x = e.new(p); x.color = bl.srgb(c)

def cloud_mat(haze='#ffc0a0', near=60, far=420):
    """soft white that fades into the horizon's colour with distance"""
    m = bl.mat('cloud', '#fff4f6', rough=1.0); nt = m.node_tree; N = nt.nodes; b = N['Principled BSDF']
    b.inputs['Specular IOR Level'].default_value = 0.0; b.inputs['Emission Color'].default_value = bl.srgb('#ff9fb0'); b.inputs['Emission Strength'].default_value = 0.10  # (a little glow stands in for light scattering inside)
    out = N['Material Output']; mix = N.new('ShaderNodeMixShader'); em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = bl.srgb(haze)
    cd = N.new('ShaderNodeCameraData'); mr = N.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    mr.inputs['From Min'].default_value = near; mr.inputs['From Max'].default_value = far; mr.inputs['To Max'].default_value = 0.93
    nt.links.new(cd.outputs['View Distance'], mr.inputs[0]); nt.links.new(mr.outputs[0], mix.inputs[0])
    nt.links.new(b.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
    return m

def ball_mesh():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1); o = bpy.context.object; o.data.shade_smooth(); me = o.data; bpy.data.objects.remove(o); return me

def puff(me, rng, c, w, h, n, flat=0.62, knobs=7):
    """one cumulus: balls heaped on a flat base; c = centre of the base, w = half width, h = height"""
    for i in range(n):
        u = rng.uniform(-1, 1); v = rng.uniform(-0.45, 0.45); top = (1 - u * u) ** 0.8
        r = w * rng.uniform(0.20, 0.36) * (0.55 + 0.45 * top); z = rng.random() ** 1.2 * h * top
        o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o)
        o.location = (c[0] + u * w, c[1] + v * w * flat, c[2] + z); o.scale = (r, r, r * rng.uniform(0.86, 1.0))
        for _ in range(knobs):  # smaller heads grow out of it, up and towards us: a cauliflower, not a balloon
            d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 0.3), rng.uniform(-0.1, 1))).normalized(); q = r * rng.uniform(0.34, 0.56)
            k = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(k); k.location = o.location + d * r * 0.78; k.scale = (q, q, q)

def crescent_mesh(R, plump, depth, open_deg, m, turn=0.0, nu=96, nv=32):
    """a plump crescent in the x-z plane: a tube bent round the circle R that swells in the middle and closes to points.
    plump: half its greatest width, depth: half its greatest thickness; open_deg: the gap; turn: where the gap looks"""
    V, F = [], []; span = math.radians(360 - open_deg)
    for i in range(nu + 1):
        u = i / nu; k = max(0.004, math.sin(math.pi * u) ** 0.62); t = turn + math.radians(open_deg) / 2 + span * u; rc = R - plump * k  # the outer edge stays on the circle
        for j in range(nv):
            a = 2 * math.pi * j / nv; q = rc + math.cos(a) * plump * k
            V.append((math.cos(t) * q, math.sin(a) * depth * k, math.sin(t) * q))
    for i in range(nu):
        for j in range(nv): k = (j + 1) % nv; F.append((i * nv + j, i * nv + k, (i + 1) * nv + k, (i + 1) * nv + j))
    F.append(tuple(range(nv))); F.append(tuple(nu * nv + j for j in range(nv))[::-1])
    return bl.obj_from('crescent', V, F, m)

def ribbon_road(pts, width, m_road, m_edge):
    """a road through the clouds along a smooth path"""
    P = [Vector(p) for p in pts]; path = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(28):
            t = j / 28; path.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    def strip(name, a, b, dz, m, dash=None):
        V, F = [], []
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]).normalized(); s = Vector((t.y, -t.x, 0)).normalized()
            V += [p + s * a + Vector((0, 0, dz)), p + s * b + Vector((0, 0, dz))]
            if i and (dash is None or (i // dash) % 2 == 0): F.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
        return bl.obj_from(name, V, F, m)
    r = strip('road', -width, width, 0, m_road); md = r.modifiers.new('s', 'SOLIDIFY'); md.thickness = 1.2; md.offset = -1
    strip('l', -width * 1.0, -width * 0.9, 0.05, m_edge); strip('r', width * 0.9, width * 1.0, 0.05, m_edge); strip('c', -width * 0.05, width * 0.05, 0.05, m_edge, dash=3)

def sky():
    bl.reset(); sc = bpy.context.scene; sc.render.threads = bl.THREADS; dusk_world(1.0); rng = random.Random(11); me = ball_mesh(); m = cloud_mat(); me.materials.append(m)
    camera((0, -120, 26), (0, 100, 34), fov=52)
    light('SUN', (-120, 140, 46), (0, 0, 0), 5.0, '#ffc48a', 3)     # the low sun behind the left
    light('SUN', (60, -100, 90), (0, 0, 0), 1.0, '#a9a4ff', 20)     # cool light from the open sky
    # a sea of cloud to the horizon, with towers left and right
    for i in range(150):
        y = -60 + 520 * (i / 150) ** 1.25; x = rng.uniform(-1, 1) * (70 + (y + 120) * 0.62); w = rng.uniform(16, 34) * (1 + max(0, y) / 330)
        puff(me, rng, (x, y, -12 - rng.uniform(0, 8)), w, w * 0.34, 9)
    for x, y, w, h in ((-104, 90, 46, 52), (-150, 190, 70, 84), (118, 120, 50, 44), (190, 250, 80, 96), (60, 330, 70, 40), (-40, 420, 90, 46), (-66, 10, 24, 12), (74, 14, 26, 18)):
        puff(me, rng, (x, y, -8), w, h, 34)
    road = bl.mat('road', '#5a4bb8', rough=0.5, coat=0.6); edge = bl.mat('edge', '#fff2cf', rough=0.4, emit='#ffe2a0', emit_k=0.7)
    ribbon_road([(30, -110, 2), (8, -60, 6), (-34, -10, 9), (-20, 50, 14), (44, 90, 22), (86, 150, 26), (30, 215, 32), (-60, 260, 30), (-90, 340, 40), (0, 420, 46)], 9, road, edge)
    # the moon, high on the right
    c = crescent_mesh(26, 8.5, 6, 100, bl.mat('moon', '#fff0b8', rough=0.35, coat=0.5, emit='#ffd98a', emit_k=0.55), turn=0.5); c.location = (118, 230, 122)
    # stars: little puffy ones, near and far
    st = bl.mat('star', '#fff3c4', rough=0.3, emit='#ffe9a8', emit_k=1.6); bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1); s0 = bpy.context.object; s0.data.materials.append(st); sm = s0.data; bpy.data.objects.remove(s0)
    for i in range(90):
        o = bpy.data.objects.new('s', sm); sc.collection.objects.link(o); z = rng.uniform(95, 260); o.location = (rng.uniform(-300, 300), 330, z); r = rng.choice((0.35, 0.45, 0.6, 1.0)); o.scale = (r, r, r)
    shoot('menu-sky', 1600, 900, 16, False, q=84)

def clouds():
    """the nearest bank, on its own, so it can drift in front of the sky"""
    bl.reset(); dusk_world(1.0); rng = random.Random(5); me = ball_mesh(); me.materials.append(cloud_mat(near=1000, far=2000))
    camera((0, -160, 12), (0, 0, 9), fov=40)
    light('SUN', (-120, 140, 46), (0, 0, 0), 5.0, '#ffc48a', 3); light('SUN', (60, -100, 90), (0, 0, 0), 1.0, '#a9a4ff', 20)
    for x in range(-90, 91, 12): puff(me, rng, (x + rng.uniform(-4, 4), rng.uniform(-10, 10), -13 + rng.uniform(-3, 2)), rng.uniform(13, 19), rng.uniform(6, 17), 15)
    shoot('menu-clouds', 2048, 460, 40, True, q=82)

# ---------------------------------------------------------------- the trophies
METAL = {'gold': ('#ffc22e', '#ff9d1c'), 'silver': ('#dfe6f5', '#aebbe0'), 'bronze': ('#e98a4c', '#b9552a')}

def lathe(name, prof, m, seg=96):
    V, F = [], []
    for r, z in prof:
        for i in range(seg): a = 2 * math.pi * i / seg; V.append((math.cos(a) * r, math.sin(a) * r, z))
    n = len(prof)
    for j in range(n - 1):
        for i in range(seg): k = (i + 1) % seg; F.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    F.append(tuple(range(seg))[::-1]); F.append(tuple((n - 1) * seg + i for i in range(seg)))
    o = bl.obj_from(name, V, F, m); md = o.modifiers.new('b', 'BEVEL'); md.width = 0.012; md.segments = 3; md.limit_method = 'ANGLE'; md.angle_limit = 0.6
    return o

def petal(name, L, W, cup, m, ridge=0.25, thick=0.02, tip=0.12, nu=22, nv=13):
    """a lotus petal standing on its base: along z, cupped towards +y, pointed tip"""
    V, F = [], []
    for i in range(nu + 1):
        u = i / nu; w = W * (math.sin(math.pi * min(1, u ** 0.72 * 0.93 + 0.055)) ** 0.75) if u < 1 else 0
        for j in range(nv):
            v = j / (nv - 1) * 2 - 1
            V.append((w * v, cup * (1 - (1 - v * v) * 0.55 - math.cos(u * math.pi * 0.55) * 0.45) * 0 + cup * (v * v * 0.35) - math.sin(u * math.pi) * cup * 0.9 - ridge * W * math.exp(-(v * 5) ** 2) * math.sin(u * math.pi) * 0.4 + tip * u ** 4, L * u))
    for i in range(nu):
        for j in range(nv - 1): a = i * nv + j; F.append((a, a + 1, a + nv + 1, a + nv))
    o = bl.obj_from(name, V, F, m); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; md.offset = 1; sb = o.modifiers.new('ss', 'SUBSURF'); sb.levels = 1; sb.render_levels = 2
    return o

def ring_of(make, n, r, z, tilt, twist=0.0, turn=0.0):
    """n petals around the axis; tilt leans them outwards (radians), turn rolls the ring"""
    for i in range(n):
        o = make(); a = 2 * math.pi * i / n + turn
        o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -r, z)) @ Matrix.Rotation(tilt, 4, 'X')

def stage():
    bl.reset(); sc = bpy.context.scene; w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes
    bg = N.get('Background') or N.new('ShaderNodeBackground'); tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); r = N.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sx.inputs[0]); mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1
    nt.links.new(sx.outputs['Z'], mr.inputs[0]); nt.links.new(mr.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.9
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = bl.srgb('#3a1c5e')
    for p, c in ((0.47, '#7a3f8e'), (0.53, '#ffb98f'), (0.62, '#8f9be8')): x = e.new(p); x.color = bl.srgb(c)
    e[-1].position = 1; e[-1].color = bl.srgb('#ffffff')
    light('AREA', (-3.5, -4, 5.5), (0, 0, 1), 420, '#fff3e0', 2.6); light('AREA', (4.5, -1.5, 2.6), (0, 0, 1), 160, '#a9c4ff', 2.2); light('AREA', (0, 4, 4), (0, 0, 1.2), 260, '#ffd0ea', 3)
    camera((0, -9, 2.5), (0, 0, 1.12), fov=22)

def base(metal, dark):
    lathe('plinth', [(0.78, 0), (0.78, 0.05), (0.74, 0.08), (0.70, 0.30), (0.72, 0.34), (0.72, 0.38), (0.6, 0.42)], dark)
    lathe('trim', [(0.80, 0.02), (0.81, 0.05), (0.80, 0.085), (0.77, 0.09)], metal); lathe('trim2', [(0.735, 0.32), (0.75, 0.35), (0.735, 0.39), (0.6, 0.41), (0.5, 0.425)], metal)

def star_obj(R, m, depth=0.34, inner=0.53, nt=160, ns=20):
    """a puffy five-pointed star in the x-z plane"""
    V, F = [], []
    def rad(t):
        x = ((t - math.pi / 2) % (2 * math.pi / 5)) / (2 * math.pi / 5); x = min(x, 1 - x) * 2  # 0 at a point, 1 in a notch
        # the straight edges of a star, with the points and the notches rounded off
        a = math.pi / 5; e = math.sin(a) * inner / (math.sin(a * x) + inner * math.sin(a * (1 - x)))
        return R * (e - 0.10 * math.exp(-(x / 0.16) ** 2) + 0.05 * math.exp(-((1 - x) / 0.2) ** 2))
    for side in (-1, 1):
        for i in range(ns + 1):
            q = math.sin(math.pi / 2 * i / ns); h = math.sqrt(max(0, 1 - q * q)) * R * depth
            for j in range(nt): t = 2 * math.pi * j / nt; r = rad(t) * q; V.append((math.cos(t) * r, side * h, math.sin(t) * r))
    n = (ns + 1) * nt
    for s_ in (0, 1):
        for i in range(ns):
            for j in range(nt):
                k = (j + 1) % nt; f = (s_ * n + i * nt + j, s_ * n + i * nt + k, s_ * n + (i + 1) * nt + k, s_ * n + (i + 1) * nt + j); F.append(f if s_ else f[::-1])
    o = bl.obj_from('star', V, F, m); md = o.modifiers.new('w', 'WELD'); md.merge_threshold = 0.0005
    md = o.modifiers.new('r', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = R * 0.022; md.use_smooth_shade = True; md = o.modifiers.new('sm', 'SMOOTH'); md.factor = 0.5; md.iterations = 14; return o  # (rounds the ridges)

def trophy_dream(kind):
    stage(); a, b = METAL[kind]; metal = bl.mat('metal', a, rough=0.16, metal=1.0); dark = bl.mat('dark', '#2b1f78', rough=0.25, coat=1.0); star = bl.mat('star', '#46d9e8' if kind == 'gold' else '#ff5d8a', rough=0.12, coat=1.0)
    base(metal, dark)
    # a heap of cloud carries the moon
    rng = random.Random(3); bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1); s0 = bpy.context.object; s0.data.shade_smooth(); me = s0.data; bpy.data.objects.remove(s0); me.materials.append(bl.mat('puff', '#ffffff', rough=0.3, coat=0.7))
    for x, y, z, r in ((0, 0, 0.52, 0.27), (-0.30, -0.06, 0.50, 0.20), (0.30, -0.05, 0.50, 0.21), (-0.14, -0.24, 0.48, 0.18), (0.15, -0.25, 0.48, 0.17), (0.50, 0.02, 0.46, 0.13), (-0.50, 0.0, 0.46, 0.13), (0, 0.24, 0.52, 0.22)):
        o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); o.scale = (r, r, r)
    c = crescent_mesh(0.80, 0.235, 0.19, 96, metal, turn=0.62); c.location = (-0.02, 0, 1.40)
    s = star_obj(0.40, star); s.location = (0.27, -0.02, 1.60); s.rotation_euler = (0, 0.2, 0.0)
    shoot(f'cup-dream-{kind}', 512, 512, 64, True, crop=True, size=(320, 320))

def trophy_cambodia(kind):
    """after the lotus-petalled silver bowls (phtil) Khmer silversmiths beat out, with a lotus bud in it"""
    stage(); a, b = METAL[kind]; metal = bl.mat('metal', a, rough=0.2, metal=1.0); dark = bl.mat('dark', '#7a1230', rough=0.25, coat=1.0); pink = bl.mat('pink', '#ff86b4', rough=0.35, coat=0.5); leaf = bl.mat('leaf', '#3fae7a', rough=0.35, coat=0.4)
    base(metal, dark)
    lathe('foot', [(0.46, 0.42), (0.44, 0.47), (0.30, 0.54), (0.20, 0.64), (0.17, 0.72), (0.23, 0.75), (0.25, 0.79), (0.20, 0.83)], metal)
    lathe('bowl', [(0.20, 0.82), (0.36, 0.86), (0.54, 0.98), (0.65, 1.16), (0.69, 1.32), (0.73, 1.38), (0.73, 1.42), (0.68, 1.42), (0.60, 1.20), (0.1, 1.05)], metal)
    # beaded rim
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.028); s0 = bpy.context.object; s0.data.shade_smooth(); me = s0.data; me.materials.append(metal); bpy.data.objects.remove(s0)
    for rr, z, n in ((0.735, 1.40, 72), (0.25, 0.775, 28)):
        for i in range(n): o = bpy.data.objects.new('bead', me); bpy.context.scene.collection.objects.link(o); t = 2 * math.pi * i / n; o.location = (math.cos(t) * rr, math.sin(t) * rr, z)
    # two rows of petals hug the bowl, a short row turns down over the foot
    ring_of(lambda: petal('p', 0.50, 0.17, 0.10, metal, tip=-0.03), 12, 0.27, 0.86, 0.60); ring_of(lambda: petal('p', 0.36, 0.13, 0.08, metal, tip=-0.05), 12, 0.38, 0.86, 0.72, turn=math.pi / 12)
    ring_of(lambda: petal('p', 0.24, 0.11, 0.05, metal, tip=-0.04), 10, 0.24, 0.62, math.pi - 0.75)
    # the lotus: an opening bud with a few leaves of petals round it
    ring_of(lambda: petal('l', 0.70, 0.20, 0.13, pink, tip=0.10, thick=0.014), 5, 0.10, 1.26, 0.06); ring_of(lambda: petal('l', 0.62, 0.21, 0.13, pink, tip=0.06, thick=0.014), 6, 0.17, 1.24, 0.30, turn=0.5); ring_of(lambda: petal('l', 0.50, 0.20, 0.11, pink, tip=-0.02, thick=0.014), 8, 0.24, 1.24, 0.66, turn=0.2)
    shoot(f'cup-cambodia-{kind}', 512, 512, 64, True, crop=True, size=(320, 320))

# ---------------------------------------------------------------- small things: counters, cream, the three ways to steer
def smooth_ob(o, m=None, sub=0):
    o.data.shade_smooth()
    if m: o.data.materials.append(m)
    if sub: md = o.modifiers.new('s', 'SUBSURF'); md.levels = md.render_levels = sub
    return o
def ball(loc, r, m, scale=(1, 1, 1), rot=(0, 0, 0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=loc, rotation=rot); o = bpy.context.object; o.scale = scale; return smooth_ob(o, m)
def rod(a, b, r, m, seg=32):
    a, b = Vector(a), Vector(b); bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=(b - a).length, location=(a + b) / 2); o = bpy.context.object; o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler(); smooth_ob(o, m); bl.bevel(o, r * 0.3, 3); return o
def ring(loc, R, r, m, rot=(math.pi / 2, 0, 0)): bpy.ops.mesh.primitive_torus_add(major_segments=96, minor_segments=24, major_radius=R, minor_radius=r, location=loc, rotation=rot); return smooth_ob(bpy.context.object, m)
def blob(balls, m, res=0.03, name='blob'):
    """soft shapes that melt together: balls = [(x, y, z, r[, sx, sy, sz])]"""
    mb = bpy.data.metaballs.new(name); mb.resolution = mb.render_resolution = res; mb.threshold = 0.5
    for b in balls:
        e = mb.elements.new(type='ELLIPSOID' if len(b) > 4 else 'BALL'); e.co = b[:3]; e.radius = b[3] * 1.55
        if len(b) > 4: e.size_x, e.size_y, e.size_z = b[4:7]
    ob = bpy.data.objects.new(name, mb); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob); me.shade_smooth(); me.materials.clear(); me.materials.append(m)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def cam_to(loc, look, fov): bpy.data.objects.remove(bpy.context.scene.camera); camera(loc, look, fov)

def shard():
    stage(); o = star_obj(1.0, bl.mat('gold', '#ffc21c', rough=0.18, metal=0.0, coat=1.0, emit='#ff9a00', emit_k=0.35), depth=0.42); o.location = (0, 0, 1.1); o.rotation_euler = (0, 0.18, 0.35); shoot('shard', 256, 256, 48, True, crop=True, size=(128, 128))

def flag():
    stage(); V, F, idx = [], [], []
    nx, ny = 48, 32
    for j in range(ny + 1):
        for i in range(nx + 1): u, v = i / nx, j / ny; V.append((-0.55 + u * 1.75, math.sin(u * 5.2 + v * 0.8) * 0.16 * (0.3 + u), 2.0 - v * 1.15 + math.sin(u * 4.4) * 0.09))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; F.append((a, a + nx + 1, a + nx + 2, a + 1)); idx.append(((i * 6 // nx) + (j * 4 // ny)) % 2)
    o = bl.obj_from('flag', V, F, bl.mat('w', '#fffaf0', rough=0.5)); o.data.materials.append(bl.mat('k', '#1d1244', rough=0.4)); o.data.polygons.foreach_set('material_index', idx); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = 0.05
    rod((-0.58, 0, 0.1), (-0.58, 0, 2.15), 0.06, bl.mat('pole', '#ffc62e', rough=0.25, metal=0.6)); ball((-0.58, 0, 2.2), 0.12, bl.mat('knob', '#ff4d6d', rough=0.2, coat=1)); shoot('flag', 256, 256, 48, True, crop=True, size=(128, 128))

def cream(n):
    """whipped cream seen from above, squashed on the glass"""
    bl.reset(); rng = random.Random(40 + n); w = bpy.data.worlds.new('soft'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = bl.srgb('#cdb9ea'); w.node_tree.nodes['Background'].inputs[1].default_value = 0.75
    light('AREA', (-4, 4, 5), (0, 0, 0), 520, '#fff6ea', 2.5); light('AREA', (5, -3, 3), (0, 0, 0), 120, '#ffc9dd', 3); camera((0, 0, 9), (0, 0.001, 0), ortho=3.6)
    m = bl.mat('cream', '#fff8ec', rough=0.42, coat=0.35); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = 0.3; b.inputs['Subsurface Radius'].default_value = (0.3, 0.2, 0.14); b.inputs['Subsurface Scale'].default_value = 0.5
    B = []
    if n % 2:  # piped: a rope laid in a spiral, with the ridges of the nozzle
        turns = 2.6; N = 150
        for i in range(N):
            u = i / N; a = u * turns * 2 * math.pi; r = 1.08 * (1 - u) ** 0.85; k = 0.30 * (1 - 0.45 * u) * (1 + 0.16 * math.sin(i * 1.05)); B.append((math.cos(a) * r, math.sin(a) * r, 0.12 + 0.75 * u, k))
    else:      # thrown: a heap with lobes
        for i in range(9): a = i * 2.4 + rng.random(); r = 0.62 * math.sqrt(i / 9); B.append((math.cos(a) * r, math.sin(a) * r, 0.15 + rng.random() * 0.35, rng.uniform(0.34, 0.5)))
        for i in range(11):
            a = i / 11 * 2 * math.pi + rng.uniform(-0.2, 0.2); L = rng.uniform(0.75, 1.3)
            for j in range(5): q = j / 4; B.append((math.cos(a) * (0.5 + (L - 0.5) * q), math.sin(a) * (0.5 + (L - 0.5) * q), 0.08, 0.30 - 0.13 * q + (0.08 if j == 4 else 0)))
    for i in range(6): a = rng.uniform(0, 6.28); r = rng.uniform(1.35, 1.6); B.append((math.cos(a) * r, math.sin(a) * r, 0.05, rng.uniform(0.07, 0.14)))
    o = blob(B, m, res=0.035); o.scale = (1, 1, 0.7); shoot(f'cream-{n}', 512, 512, 32, True, q=80, crop=True, size=(384, 384))

def ctl_pad():
    stage(); cam_to((0, -7.5, 5.2), (0, 0, 0.95), 24); body = bl.mat('body', '#fff4e0', rough=0.28, coat=0.8); ink = bl.mat('ink', '#2a1b5e', rough=0.35, coat=0.6)
    T = Matrix.Translation((0, 0, 1.0)) @ Matrix.Rotation(math.radians(38), 4, 'X') @ Matrix.Rotation(math.radians(-6), 4, 'Z')
    before = set(bpy.data.objects)
    blob([(x, 0.12, 0, 0.55, 1, 1, 0.55) for x in (-0.62, -0.2, 0.2, 0.62)] + [(sx * (0.92 + 0.05 * i), -0.05 - 0.17 * i, -0.02 * i, 0.5 - 0.035 * i, 1, 1, 0.62) for sx in (-1, 1) for i in range(6)], body, res=0.035)
    top = 0.36
    for x, y in ((-0.42, -0.22), (0.42, -0.22)): ring((x, y, top - 0.02), 0.2, 0.05, ink, (0, 0, 0)); rod((x, y, top - 0.1), (x, y, top + 0.16), 0.09, ink); ball((x, y, top + 0.2), 0.17, ink, (1, 1, 0.42))
    for dx, dy, c in ((0, 0.19, '#ffc62e'), (0.19, 0, '#ff4d6d'), (0, -0.19, '#35e0c8'), (-0.19, 0, '#4fa8ff')): ball((0.86 + dx, 0.2 + dy, top - 0.02), 0.092, bl.mat('b' + c, c, rough=0.15, coat=1), (1, 1, 0.75))
    for a, b in (((-1.08, 0.2, top), (-0.64, 0.2, top)), ((-0.86, -0.02, top), (-0.86, 0.42, top))): rod(a, b, 0.085, ink)
    s = star_obj(0.13, bl.mat('st', '#ffc62e', rough=0.15, coat=1, emit='#ffb000', emit_k=0.6)); s.rotation_euler = (math.pi / 2, 0, 0); s.location = (0, 0.24, top)
    for x in (-0.86, 0.86): ball((x, 0.62, 0.12), 0.24, bl.mat('sh', '#7d5cf0', rough=0.25, coat=1), (1.35, 0.6, 0.7))
    for o in set(bpy.data.objects) - before: o.matrix_world = T @ o.matrix_world
    shoot('ctl-pad', 640, 640, 48, True, crop=True, size=(400, 400))

def ctl_hands():
    stage(); cam_to((0, -9, 2.2), (0, 0, 1.1), 24); glow = bl.mat('glow', '#ffe07a', rough=0.3, emit='#ffc62e', emit_k=1.1); skin = bl.mat('glove', '#fffaf0', rough=0.5); cuff = bl.mat('cuff', '#ff4d6d', rough=0.35, coat=0.6)
    before = set(bpy.data.objects)
    for i in range(20):  # the wheel you cannot see: a dotted ring
        a = 2 * math.pi * i / 20; rod((math.cos(a - 0.09) * 1.08, 0, math.sin(a - 0.09) * 1.08), (math.cos(a + 0.09) * 1.08, 0, math.sin(a + 0.09) * 1.08), 0.075, glow)
    for sx in (-1, 1):  # two gloves gripping it: back of the hand outside, four fingers round the rim, thumb up
        x = sx * 1.08
        ball((x + sx * 0.20, 0.06, -0.02), 0.40, skin, (0.86, 0.72, 1.0))
        for j in range(4): ball((x - sx * (0.02 - 0.025 * abs(j - 1.3)), -0.27, 0.29 - 0.185 * j), 0.125, skin, (1.75, 1.0, 0.86), (0, sx * 0.10 * (j - 1.5), 0))
        ball((x - sx * 0.16, -0.10, 0.44), 0.13, skin, (0.95, 0.95, 1.65), (0, -sx * 0.75, 0))
        rod((x + sx * 0.28, 0.08, -0.36), (x + sx * 0.36, 0.10, -0.62), 0.30, cuff)
    s = star_obj(0.26, glow); s.location = (0, 0, 0)
    T = Matrix.Translation((0, 0, 1.15)) @ Matrix.Rotation(math.radians(-16), 4, 'Y')
    for o in set(bpy.data.objects) - before: o.matrix_world = T @ o.matrix_world
    shoot('ctl-hands', 640, 640, 48, True, crop=True, size=(400, 400))

def ctl_vr():
    stage(); cam_to((2.6, -8.2, 2.9), (0, 0, 1.05), 23); shell = bl.mat('shell', '#fff4e0', rough=0.28, coat=0.9); ink = bl.mat('ink', '#22154f', rough=0.12, coat=1); strap = bl.mat('strap', '#7d5cf0', rough=0.6)
    before = set(bpy.data.objects)
    def box(size, loc, m, bev):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(scale=True); smooth_ob(o, m); md = o.modifiers.new('b', 'BEVEL'); md.width = bev; md.segments = 10; return o
    box((2.0, 0.85, 1.05), (0, 0, 0), shell, 0.38); box((1.72, 0.2, 0.78), (0, -0.40, 0), ink, 0.095)
    ring((0, 0.75, 0.05), 0.92, 0.12, strap, (0, 0, 0)).scale = (1, 1.25, 1.6)
    c = crescent_mesh(0.27, 0.10, 0.10, 96, bl.mat('m', '#35e0c8', rough=0.2, emit='#35e0c8', emit_k=1.4), turn=0.5); c.location = (-0.42, -0.53, 0); c.scale = (1, 0.5, 1)
    s = star_obj(0.2, bl.mat('s', '#ffc62e', rough=0.2, emit='#ffb400', emit_k=1.2), depth=0.2); s.location = (0.42, -0.52, 0.02)
    T = Matrix.Translation((0, 0, 1.05)) @ Matrix.Rotation(math.radians(8), 4, 'Y')
    for o in set(bpy.data.objects) - before: o.matrix_world = T @ o.matrix_world
    shoot('ctl-vr', 640, 640, 48, True, crop=True, size=(400, 400))

for f in (shard, flag, ctl_pad, ctl_hands, ctl_vr):
    if want(f.__name__): f()
for n in range(1, 6):
    if want('cream'): cream(n)
if want('sky'): sky()
if want('clouds'): clouds()
for k in METAL:
    if want('dream') or want(f'dream-{k}'): trophy_dream(k)
    if want('cambodia') or want(f'cambodia-{k}'): trophy_cambodia(k)
