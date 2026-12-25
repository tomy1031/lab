"""tools/blender/kit/leaves.py — the two foliage atlases of the scenery kit (assets/tex/kit/leaves.webp, fronds.webp).
Every tile is a picture of modelled leaves: soft light and the shade between them are baked in, the colour is left almost
neutral, because trees tint their leaves (green, blossom pink, candy, night blue …).
    BARK=dir python tools/blender/kit/leaves.py [tile …]       BARK: folder with bark.jpg and palm.jpg (CC0, Poly Haven:
    bark_brown_02, palm_tree_bark); tiles are kept in OUT (default /tmp/kit-leaves) and put together at the end.
leaves (1024²): broad 0,0 512² | fine 512,0 512² | blossom 0,512 512² | needle 512,512 512×256 | bark 512,768 256² | heart 768,768 256²
fronds (1024²): coco 0,0 1024×256 | banana 0,256 1024×256 | fan 0,512 512² | fern 512,512 512×256 | lotus 512,768 256² | palmbark 768,768 256²
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy
import numpy as np
from mathutils import Vector, Matrix
from PIL import Image
from scipy import ndimage
import bl

OUT = os.environ.get('OUT', '/tmp/kit-leaves'); os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__)); DEST = os.path.abspath(os.path.join(HERE, '../../../assets/tex/kit'))
rnd = np.random.default_rng(7)
PAD = 6  # empty pixels round a tile, so that mip levels do not bleed into the neighbour


class Leaves:
    """collects quads with a colour each, then becomes one mesh"""
    def __init__(self): self.v, self.f, self.c = [], [], []

    def grid(self, P, col):
        """P: (rows, cols, 3) points; col: rgb or (rows, cols, 3)"""
        r, c, _ = P.shape; b = len(self.v)
        self.v += [tuple(p) for p in P.reshape(-1, 3)]
        cc = np.broadcast_to(np.asarray(col, float), (r, c, 3)).reshape(-1, 3); self.c += [tuple(x) for x in cc]
        for i in range(r - 1):
            for j in range(c - 1): self.f.append((b + i * c + j, b + i * c + j + 1, b + (i + 1) * c + j + 1, b + (i + 1) * c + j))

    def leaf(self, base, heading, pitch, roll, L, W, col, profile=None, fold=0.25, droop=0.35, n=7, vein=0.12, twist=0.0):
        """an ovate leaf from `base`, pointing along heading (rad in the xy plane), rising by pitch, folded at the midrib"""
        profile = profile or (lambda t: math.sin(math.pi * min(1, t) ** 0.75) ** 0.8)
        t = np.linspace(0, 1, n); s = np.array([-1, -0.5, 0, 0.5, 1.0])
        P = np.zeros((n, 5, 3)); C = np.zeros((n, 5, 3))
        for i, tt in enumerate(t):
            w = W * max(0.02, profile(tt))
            for j, ss in enumerate(s):
                P[i, j] = (tt * L, ss * w, abs(ss) * w * fold - droop * L * tt * tt)
                C[i, j] = np.asarray(col) * (1 + vein * (1.0 if j == 2 else -0.25) + 0.10 * tt)
        M = Matrix.Rotation(heading, 3, 'Z') @ Matrix.Rotation(-pitch, 3, 'Y') @ Matrix.Rotation(roll, 3, 'X')
        P = P.reshape(-1, 3) @ np.array(M).T + np.asarray(base)
        self.grid(P.reshape(n, 5, 3), C)

    def mesh(self, name, smooth=True):
        ob = bl.obj_from(name, self.v, self.f, None, smooth)
        at = ob.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.hstack([np.array(self.c), np.ones((len(self.c), 1))]).astype(np.float32).ravel())
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        nt.links.new(a.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.75
        if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = 0.25
        ob.data.materials.append(m); return ob


def shoot(name, box, px, ambient=0.42, sun=1.75, az=(-0.55, 0.6, 1.0), samples=48):
    """orthographic picture from +Z of the xy box (x0, y0, x1, y1), transparent background"""
    sc = bpy.context.scene
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = ambient
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = sun; l.angle = 0.6; lo = bpy.data.objects.new('sun', l); sc.collection.objects.link(lo)
    lo.rotation_euler = Vector(az).to_track_quat('Z', 'Y').to_euler()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; x0, y0, x1, y1 = box
    cam.data.ortho_scale = max(x1 - x0, y1 - y0); cam.location = ((x0 + x1) / 2, (y0 + y1) / 2, 20); cam.data.clip_end = 60
    sc.render.resolution_x, sc.render.resolution_y = px[0], px[1]
    sc.render.film_transparent = True; sc.cycles.samples = samples; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print('tile', name, flush=True)


def tone(k=0.12, base=0.82):
    """a leaf colour around neutral: some yellower, some bluer, some darker"""
    h = rnd.normal(0, 1); v = base * (1 + rnd.normal(0, k))
    return np.clip(np.array([v * (1 + 0.05 * h), v, v * (0.92 - 0.06 * h)]), 0.2, 1.0)


def broad():
    """a sprig ball of ovate leaves: rosettes that look outward, rising to the middle"""
    L = Leaves(); n = 150
    for i in range(n):
        r = 0.86 * math.sqrt((i + 0.5) / n); a = i * 2.39996 + rnd.normal(0, 0.25)
        x, y = r * math.cos(a), r * math.sin(a); z = 0.75 * math.sqrt(max(0.0, 1 - (r / 1.02) ** 2)) + rnd.normal(0, 0.04)
        ln = 0.40 * (1 + rnd.normal(0, 0.12)) * (0.86 + 0.25 * r)
        L.leaf((x - 0.45 * ln * math.cos(a), y - 0.45 * ln * math.sin(a), z), a + rnd.normal(0, 0.55), 0.35 - 0.75 * r + rnd.normal(0, 0.2), rnd.normal(0, 0.35), ln, ln * 0.29, tone())
    L.mesh('broad'); shoot('broad', (-1.12, -1.12, 1.12, 1.12), (1024, 1024))


def fine():
    """many small leaves on fine twigs: airy, for rain trees, flame trees, hedges and far crowns"""
    L = Leaves()
    for b in range(74):
        r = 0.86 * math.sqrt((b + 0.5) / 74); a = b * 2.39996
        x, y = r * math.cos(a), r * math.sin(a); z = 0.6 * math.sqrt(max(0.0, 1 - r * r)); head = a + rnd.normal(0, 0.7); ln = 0.36; c0 = tone(0.10)
        for k in range(8):
            t = (k + 1) / 8.5
            for sd in (-1, 1):
                px, py = x + math.cos(head) * (t - 0.5) * ln, y + math.sin(head) * (t - 0.5) * ln
                L.leaf((px, py, z + rnd.normal(0, 0.02) - 0.1 * t * t), head + sd * (1.05 - 0.35 * t), 0.12, sd * 0.2, 0.135 * (1.15 - 0.45 * t), 0.037, c0 * (1 + rnd.normal(0, 0.09)), profile=lambda s: math.sin(math.pi * min(1, 0.08 + 0.92 * s) ** 0.8) ** 0.75, fold=0.15, droop=0.2, n=5, vein=0.05)
    L.mesh('fine'); shoot('fine', (-1.12, -1.12, 1.12, 1.12), (1024, 1024))


def blossom():
    """a cloud of five-petalled flowers"""
    L = Leaves(); n = 120
    prof = lambda t: math.sin(math.pi * min(1, 0.12 + 0.80 * t)) ** 0.7 * (0.72 + 0.4 * t)
    for i in range(n):
        r = 0.92 * math.sqrt((i + 0.5) / n); a = i * 2.39996
        x, y = r * math.cos(a), r * math.sin(a); z = 0.65 * math.sqrt(max(0.0, 1 - (r / 1.03) ** 2)) + rnd.normal(0, 0.05)
        s = 0.155 * (1 + rnd.normal(0, 0.12)); c0 = np.array([1.0, 0.93, 0.95]) * (0.93 + rnd.normal(0, 0.05)); h0 = rnd.uniform(0, 6)
        tilt = 0.5 * r
        for k in range(5):
            L.leaf((x, y, z + 0.004 * k), h0 + k * math.tau / 5, 0.35 - tilt * math.cos(h0 + k * math.tau / 5 - a), 0, s, s * 0.50, c0, profile=prof, fold=0.10, droop=0.25, n=5, vein=0.0)
        L.leaf((x - 0.03, y, z + 0.03), 0, 0.1, 0, 0.06, 0.03, (1.0, 0.72, 0.42), droop=0.0, n=3, fold=0)
    L.mesh('blossom'); shoot('blossom', (-1.12, -1.12, 1.12, 1.12), (1024, 1024), ambient=0.62, sun=1.2)


def needle():
    """a pine bough, stem from left to right, twigs with needles on both sides"""
    L = Leaves()
    def twig(x, y, z, h, ln, dens, nl):
        for k in range(int(ln * dens)):
            t = k / (ln * dens); px, py = x + math.cos(h) * t * ln, y + math.sin(h) * t * ln
            for sd in (-1, 1, 0.3, -0.35):
                L.leaf((px, py, z + 0.03 * abs(sd)), h + sd * (0.85 - 0.3 * t) + rnd.normal(0, 0.12), 0.25 * (1 - abs(sd)), 0, nl * (1.05 - 0.45 * t) * (1 + rnd.normal(0, 0.1)), 0.0115, tone(0.12, 0.8), profile=lambda s: 1 - s * 0.8, fold=0.2, droop=0.12, n=3, vein=0)
        c = np.array([0.50, 0.40, 0.33]); L.leaf((x, y, z - 0.01), h, 0, 0, ln, 0.012, c, profile=lambda s: 1 - 0.7 * s, fold=0, droop=0, n=4, vein=0)
    twig(0.02, 0, 0, 0, 1.86, 46, 0.17)
    for k in range(9):
        t = (k + 0.6) / 9.6
        for sd in (-1, 1): twig(0.02 + 1.7 * t, 0, -0.03 + 0.01 * k, sd * (1.02 - 0.42 * t), 0.40 * (1 - t) ** 0.7 + 0.10, 50, 0.12)
    L.mesh('needle'); shoot('needle', (0, -0.5, 2, 0.5), (1024, 512), samples=40)


def heart():
    L = Leaves(); n = 26; m = 13
    P = np.zeros((n, m, 3)); C = np.zeros((n, m, 3))
    for i in range(n):
        t = i / (n - 1)
        for j in range(m):
            s = (j / (m - 1)) * 2 - 1
            w = 0.80 * (math.sin(math.pi * min(1, t * 0.90 + 0.10)) ** 0.62) * (1 - 0.35 * t)
            x = -0.62 + 1.6 * t - 0.36 * math.sin(math.pi * min(1, abs(s) * 0.62)) * (1 - t) ** 2.4
            P[i, j] = (x, s * w * 1.02, 0.10 * abs(s) - 0.25 * t * t + 0.035 * math.cos(9 * math.pi * (t * 1.05 + abs(s) * 0.45)))
            C[i, j] = np.array([0.80, 0.83, 0.74]) * (1 + 0.24 * (abs(s) < 0.06) + 0.12 * (math.cos(9 * math.pi * (t * 1.05 - abs(s) * 0.45)) > 0.9))
    L.grid(P, C); L.mesh('heart'); shoot('heart', (-1.08, -1.0, 1.08, 1.16), (512, 512))


def coco():
    """a coconut frond seen from above, base at the left: leaflets close together, longest at a third of its length"""
    L = Leaves(); n = 74
    for k in range(n):
        t = (k + 0.5) / n; x = 0.16 + 3.62 * t
        ln = 0.50 * (0.46 + 0.54 * math.sin(math.pi * min(1, t * 1.35 + 0.12) * 0.66 + 0.25)) * (1 - max(0, t - 0.55) ** 1.4 * 1.45)
        for sd in (-1, 1):
            h = sd * (1.18 - 0.62 * t) + rnd.normal(0, 0.035)
            L.leaf((x, sd * 0.012, 0.03 + rnd.uniform(0, 0.03)), h, 0.10, sd * 0.35, ln * (1 + rnd.normal(0, 0.05)), 0.026, tone(0.09, 0.84), profile=lambda s: min(1, 0.55 + 3 * s) * (1 - s ** 2.2) + 0.02, fold=0.35, droop=0.10, n=6, vein=0.10)
    P = np.zeros((9, 3, 3))
    for i in range(9):
        t = i / 8; w = 0.034 * (1 - 0.8 * t)
        for j, s in enumerate((-1, 0, 1)): P[i, j] = (3.8 * t, s * w, 0.07 + 0.03 * (s == 0))
    L.grid(P, (1.0, 0.93, 0.62)); L.mesh('coco'); shoot('coco', (0, -0.5, 4, 0.5), (2048, 512))


def banana():
    """a banana leaf, stalk at the left, with the tears the wind makes"""
    L = Leaves(); n = 150
    tears = sorted(rnd.uniform(0.16, 0.96, 7)), sorted(rnd.uniform(0.12, 0.94, 8))
    for side in (0, 1):
        sd = 1 if side else -1; cuts = [0.045] + list(tears[side]) + [1.0]
        for a, b in zip(cuts[:-1], cuts[1:]):
            m = max(3, int((b - a) * n)); P = np.zeros((m, 7, 3)); C = np.zeros((m, 7, 3)); sag = rnd.uniform(0, 0.05); pull = rnd.uniform(-0.05, 0.05)
            for i in range(m):
                t = a + (b - a) * i / (m - 1); tt = (t - 0.045) / 0.955
                w = 0.445 * min(1, math.sin(math.pi * min(1, tt * 0.98 + 0.02)) ** 0.42) * min(1, (1.0 - tt) * 9 + 0.02) ** 0.6
                edge = min(i, m - 1 - i) / max(1, m - 1)
                for j in range(7):
                    s = j / 6
                    shrink = 1 - 0.055 * s * s * (edge < 0.08) * (0 < a - 0.045 or b < 1)
                    P[i, j] = (0.05 + 3.85 * t + 0.10 * s * s + pull * s * s, sd * s * w * shrink, 0.10 * math.sin(s * 2.2) - sag * s + 0.012 * math.cos(t * 260) * s)
                    C[i, j] = np.array([0.80, 0.85, 0.66]) * (1 + 0.09 * math.cos(t * 260) + 0.10 * (1 - s)) * (1 - 0.18 * (s > 0.95))
            L.grid(P, C)
    P = np.zeros((12, 3, 3))
    for i in range(12):
        t = i / 11
        for j, s in enumerate((-1, 0, 1)): P[i, j] = (3.9 * t, s * 0.045 * (1 - 0.85 * t), 0.10 + 0.05 * (s == 0))
    L.grid(P, (1.0, 0.98, 0.70)); L.mesh('banana'); shoot('banana', (0, -0.5, 4, 0.5), (2048, 512))


def fan():
    """the stiff pleated fan of a sugar palm (Borassus): joined for more than half its length, then sword tips; the stalk ends at the middle"""
    L = Leaves(); n = 46; span = math.radians(312)
    for k in range(n):
        a = math.pi / 2 - span / 2 + span * (k + 0.5) / n; half = span / n / 2
        far = abs(a - math.pi / 2) / (span / 2); R = 0.99 * (1 - 0.20 * far ** 2.2) * (1 + rnd.normal(0, 0.02)); join = 0.66 * R
        t = np.array([0.02, 0.2, 0.4, 0.55, 0.66, 0.74, 0.82, 0.90, 0.96, 1]); P = np.zeros((10, 3, 3)); C = np.zeros((10, 3, 3)); c0 = tone(0.07, 0.80)
        for i, tt in enumerate(t):
            r = tt * R; w = half * min(r, join) * (1.0 if r <= join else max(0.004, 1 - (r - join) / (R - join)) ** 0.55 * (join / r) ** 0.4)
            for j, s in enumerate((-1, 0, 1)):
                P[i, j] = (r * math.cos(a) - s * w * math.sin(a) * 1.02, r * math.sin(a) + s * w * math.cos(a) * 1.02, (0.075 * r if s == 0 else 0.0) + (0.02 if k % 2 else 0) * (r > join) - 0.10 * tt * tt)
                C[i, j] = c0 * (1.16 if s == 0 else 0.90) * (0.90 + 0.18 * tt) + np.array([0.12, 0.09, -0.02]) * max(0, 1 - tt * 3) + np.array([0.10, 0.05, -0.08]) * max(0, tt - 0.86) * 5
        L.grid(P, C)
    L.mesh('fan', smooth=False); shoot('fan', (-1.04, -1.04, 1.04, 1.04), (1024, 1024), az=(-0.8, 0.5, 1.0))


def fern():
    L = Leaves(); n = 22
    for k in range(n):
        t = (k + 0.4) / n; x = 0.10 + 1.82 * t; ln = 0.47 * math.sin(math.pi * min(1, 0.22 + t * 0.80)) ** 0.8 * (1 - 0.35 * t)
        for sd in (-1, 1):
            h = sd * (1.22 - 0.45 * t); m = max(3, int(ln * 26)); c0 = tone(0.07, 0.82)
            for q in range(m):
                u = (q + 0.5) / m; px, py = x + math.cos(h) * u * ln, math.sin(h) * u * ln
                for s2 in (-1, 1): L.leaf((px, py, 0.02 - 0.08 * u), h + s2 * 1.0, 0.05, 0, 0.074 * (1.1 - 0.75 * u), 0.019, c0 * (1 + 0.1 * u), fold=0.05, droop=0.1, n=4, vein=0)
            L.leaf((x, 0, 0.015), h, 0, 0, ln, 0.010, c0 * 0.9, profile=lambda s: 1 - 0.7 * s, fold=0, droop=0.08, n=4, vein=0)
    L.leaf((0, 0, 0.03), 0, 0, 0, 1.95, 0.016, (0.86, 0.72, 0.42), profile=lambda s: 1 - 0.7 * s, fold=0, droop=0, n=5, vein=0)
    L.mesh('fern'); shoot('fern', (0, -0.5, 2, 0.5), (1024, 512))


def lotus():
    """a round lotus leaf: veins from the middle, a wavy rim"""
    L = Leaves(); nr, na = 14, 132; P = np.zeros((nr, na + 1, 3)); C = np.zeros((nr, na + 1, 3))
    for i in range(nr):
        r = i / (nr - 1)
        for j in range(na + 1):
            a = math.tau * j / na; v = abs(math.sin(a * 11)); rr = 0.97 * r * (1 + 0.025 * r * math.sin(a * 5 + 1) + 0.012 * r * math.sin(a * 11))
            P[i, j] = (rr * math.cos(a), rr * math.sin(a), 0.20 * r * r + 0.045 * r * r * math.sin(a * 5) + 0.018 * v * r)
            C[i, j] = np.array([0.76, 0.84, 0.76]) * (1 + 0.24 * (v < 0.16) * (1 - 0.6 * r) + 0.16 * max(0, 1 - r * 5) - 0.10 * r)
    L.grid(P[::-1], C[::-1]); L.mesh('lotus'); shoot('lotus', (-1.05, -1.05, 1.05, 1.05), (512, 512), az=(-0.7, 0.4, 0.9))


TILES = dict(leaves=dict(broad=(0, 0, 512, 512), fine=(512, 0, 512, 512), blossom=(0, 512, 512, 512), needle=(512, 512, 512, 256), bark=(512, 768, 256, 256), heart=(768, 768, 256, 256)),
             fronds=dict(coco=(0, 0, 1024, 256), banana=(0, 256, 1024, 256), fan=(0, 512, 512, 512), fern=(512, 512, 512, 256), lotus=(512, 768, 256, 256), palm=(768, 768, 256, 256)))


def bark_tile(path, size):
    """a neutral, seamless bark: the picture's light and dark, flattened so that it does not repeat visibly"""
    g = np.asarray(Image.open(path).convert('L').resize((512, 512), Image.LANCZOS), float) / 255
    g = g - ndimage.gaussian_filter(g, 40, mode='wrap'); g = g / (g.std() + 1e-6) * 0.105 + 0.68
    g = np.asarray(Image.fromarray((np.clip(g, 0.12, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS), float) / 255
    return np.dstack([g, g * 0.985, g * 0.96, np.ones_like(g)])


def compose():
    for atlas, tiles in TILES.items():
        A = np.zeros((1024, 1024, 4))
        for name, (x, y, w, h) in tiles.items():
            if name in ('bark', 'palm'): A[y:y + h, x:x + w] = bark_tile(f"{os.environ['BARK']}/{name}.jpg", w); continue
            im = Image.open(f'{OUT}/{name}.png').convert('RGBA'); a = np.asarray(im, float) / 255
            pm = np.dstack([a[..., :3] * a[..., 3:], a[..., 3:]])  # resize premultiplied: no dark rims
            chan = [np.asarray(Image.fromarray(pm[..., k].astype(np.float32), 'F').resize((w - 2 * PAD, h - 2 * PAD), Image.LANCZOS)) for k in range(4)]
            t = np.clip(np.dstack(chan), 0, 1); al = t[..., 3:]; rgb = np.where(al > 1e-3, t[..., :3] / np.maximum(al, 1e-3), 0)
            solid = al[..., 0] > 0.5; lum = rgb[solid].mean(); rgb = np.clip(rgb * (0.66 / lum), 0, 1)
            full = np.zeros((h, w, 4)); full[PAD:h - PAD, PAD:w - PAD, :3] = rgb; full[PAD:h - PAD, PAD:w - PAD, 3] = al[..., 0]
            idx = ndimage.distance_transform_edt(full[..., 3] < 0.6, return_distances=False, return_indices=True)  # colour spreads under the transparent part
            full[..., :3] = full[..., :3][idx[0], idx[1]]
            A[y:y + h, x:x + w] = full
        img = Image.fromarray((A * 255 + 0.5).astype(np.uint8), 'RGBA'); os.makedirs(DEST, exist_ok=True)
        img.save(f'{DEST}/{atlas}.webp', quality=86, alpha_quality=88, method=6, exact=True)
        img.save(f'{OUT}/{atlas}.png'); print(atlas, os.path.getsize(f'{DEST}/{atlas}.webp') // 1024, 'KB')


if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a != 'compose'] or ([] if 'compose' in sys.argv else ['broad', 'fine', 'blossom', 'needle', 'heart', 'coco', 'banana', 'fan', 'fern', 'lotus'])
    for w in want: bl.reset(); globals()[w]()
    if 'compose' in sys.argv or not sys.argv[1:]: compose()
