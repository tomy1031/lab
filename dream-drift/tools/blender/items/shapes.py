"""tools/blender/items/shapes.py — the small modelling kit of the items: every part is a grid of points or a lathe with a
paint (colour + how it reacts to light), parts are collected in a Toy, and a Toy becomes
  - one mesh for the game: vertex colours (ambient occlusion included) and a second attribute _PBR = roughness, metalness,
    glow, translucency, so all opaque items share one material (js/race/items/look.js);
  - real Cycles materials for the icon pictures.
Axes as everywhere: z up, front = -Y."""
import math
import numpy as np
import bpy
from mathutils import Vector, noise
import bl

TAU = math.tau


class Paint:
    """colour: '#hex', or a function (points Nx3) → Nx3 sRGB 0..1; glow: a number, or a function (points) → N"""
    def __init__(s, color, rough=0.32, metal=0.0, glow=0.0, trans=0.0, coat=1.0, glass=False, ior=1.33, ao=1.0):
        s.color, s.rough, s.metal, s.glow, s.trans, s.coat, s.glass, s.ior, s.ao = color, rough, metal, glow, trans, coat, glass, ior, ao

    def cols(s, P):
        if callable(s.color): return np.clip(s.color(P), 0, 1)
        return np.tile(hexc(s.color), (len(P), 1))

    def glows(s, P): return np.asarray(s.glow(P), float) if callable(s.glow) else np.full(len(P), float(s.glow))


def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    a = hexc(a) if isinstance(a, str) else a; b = hexc(b) if isinstance(b, str) else b
    t = np.clip(np.asarray(t, float), 0, 1)[..., None]
    return a * (1 - t) + b * t


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def rot(P, rx=0, ry=0, rz=0):
    P = np.asarray(P, float)
    for a, (i, j) in ((rx, (1, 2)), (ry, (2, 0)), (rz, (0, 1))):
        if a:
            c, s = math.cos(a), math.sin(a); Q = P.copy()
            Q[..., i] = P[..., i] * c - P[..., j] * s; Q[..., j] = P[..., i] * s + P[..., j] * c; P = Q
    return P


class Part:
    def __init__(s, V, F, paint, flat=False):
        s.V, s.F, s.paint, s.flat = np.asarray(V, float), [tuple(f) for f in F], paint, flat

    def at(s, pos=(0, 0, 0), r=(0, 0, 0), scale=1):
        s.V = rot(s.V * np.asarray(scale if np.ndim(scale) else [scale] * 3, float), *r) + np.asarray(pos, float); return s

    def bend(s, fn): s.V = fn(s.V); return s

    def copy(s): return Part(s.V.copy(), list(s.F), s.paint, s.flat)

    def outward(s):
        """a closed body built inside out shows its unlit inner side in the game: turn its faces round"""
        T = np.array([(f[0], f[i], f[i + 1]) for f in s.F for i in range(1, len(f) - 1)]); a, b, c = (s.V[T[:, i]] for i in range(3))
        A = np.cross(b - a, c - a); closed = np.linalg.norm(A.sum(0)) < 0.01 * np.linalg.norm(A, axis=1).sum()
        if closed and np.einsum('ij,ij->', a, np.cross(b, c)) < 0: s.F = [f[::-1] for f in s.F]
        return s


def grid(P, paint, closed_u=False, closed_v=False, flip=False, flat=False):
    """P: (nv, nu, 3) points → quads"""
    nv, nu = P.shape[:2]; F = []
    for j in range(nv if closed_v else nv - 1):
        for i in range(nu if closed_u else nu - 1):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            c, d = ((j + 1) % nv) * nu + (i + 1) % nu, ((j + 1) % nv) * nu + i
            F.append((a, d, c, b) if flip else (a, b, c, d))
    return Part(P.reshape(-1, 3), F, paint, flat)


def spline(pts, n):
    """Catmull-Rom through the points, n samples, ends included"""
    p = np.asarray(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, len(pts) - 1 - 1e-9, n); i = t.astype(int); f = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def lathe(prof, paint, seg=32, smooth=0, mod=None):
    """profile [(r, z) …] from the bottom to the top, turned round z. smooth: number of samples of a spline through it.
    mod(theta, r, z) → r: lobes and folds. Points on the axis are welded."""
    pr = spline(prof, smooth) if smooth else np.array(prof, float)
    pr[:, 0] = np.maximum(pr[:, 0], 0)
    th = np.arange(seg) / seg * TAU
    V = []; rings = []
    for r, z in pr:
        if r < 1e-5: rings.append([len(V)]); V.append((0, 0, z)); continue
        rr = np.full(seg, r) if mod is None else np.broadcast_to(mod(th, r, z), seg)
        rings.append(list(range(len(V), len(V) + seg)))
        V += [(rr[k] * math.cos(th[k]), rr[k] * math.sin(th[k]), z) for k in range(seg)]
    F = []
    for A, B in zip(rings, rings[1:]):
        for k in range(seg):
            q = (k + 1) % seg
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: F.append((A[0], B[q], B[k]))
            elif len(B) == 1: F.append((A[k], A[q], B[0]))
            else: F.append((A[k], A[q], B[q], B[k]))
    return Part(V, F, paint)


def ball(paint, r=1, seg=20, rings=12, scale=(1, 1, 1), pos=(0, 0, 0), rr=(0, 0, 0)):
    a = np.linspace(-math.pi / 2, math.pi / 2, rings + 1)
    return lathe([(math.cos(x) * r if 0 < i < rings else 0, math.sin(x) * r) for i, x in enumerate(a)], paint, seg).at(pos, rr, scale)


def tube(path, rad, paint, seg=10, n=0, closed=False, caps=True, squash=1.0, up=(0, 0, 1)):
    """a tube along the path; rad: number or function(s 0..1) (or a list to be interpolated)"""
    P = spline(path, n) if n else np.asarray(path, float)
    m = len(P); s = np.linspace(0, 1, m)
    R = np.array([rad(x) for x in s]) if callable(rad) else np.interp(s, np.linspace(0, 1, len(rad)), rad) if np.ndim(rad) else np.full(m, float(rad))
    T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    N = np.zeros_like(P); u = np.asarray(up, float)
    if abs(T[0] @ u) > 0.95: u = np.array([1.0, 0, 0])
    for i in range(m):
        ref = u if i == 0 else N[i - 1]
        v = ref - T[i] * (ref @ T[i]); N[i] = v / (np.linalg.norm(v) + 1e-12)
    B = np.cross(T, N); th = np.arange(seg) / seg * TAU
    G = P[:, None] + (N[:, None] * np.cos(th)[None, :, None] * squash + B[:, None] * np.sin(th)[None, :, None]) * R[:, None, None]
    part = grid(G, paint, closed_u=True, closed_v=closed, flip=False)
    if caps and not closed:
        for k, sgn in ((0, -1), (m - 1, 1)):
            base = len(part.V)
            # a round cap: two rings and a pole
            rings = [k * seg + np.arange(seg)]
            for f in (0.5,):
                pts = P[k] + (N[k] * np.cos(th)[:, None] * squash + B[k] * np.sin(th)[:, None]) * R[k] * math.cos(math.asin(f)) + T[k] * sgn * R[k] * f
                part.V = np.vstack([part.V, pts]); rings.append(np.arange(base, base + seg)); base += seg
            part.V = np.vstack([part.V, P[k] + T[k] * sgn * R[k] * 0.9])
            for A, C in zip(rings, rings[1:]):
                for q in range(seg):
                    w = (q + 1) % seg; f = (A[q], A[w], C[w], C[q]); part.F.append(tuple(int(x) for x in (f if sgn > 0 else f[::-1])))
            A = rings[-1]
            for q in range(seg):
                w = (q + 1) % seg; f = (int(A[q]), int(A[w]), base); part.F.append(f if sgn > 0 else f[::-1])
    return part


def star_outline(n=5, r1=1.0, r2=0.5, round_=0.35, seg=8, phase=math.pi / 2):
    """closed outline (N, 2) of a star with soft tips and soft valleys (counter-clockwise)"""
    c = [(r * math.cos(phase + i * math.pi / n), r * math.sin(phase + i * math.pi / n)) for i in range(2 * n) for r in [r1 if i % 2 == 0 else r2]]
    out = []
    for i in range(2 * n):
        a, b, d = np.array(c[i - 1]), np.array(c[i]), np.array(c[(i + 1) % (2 * n)])
        k = round_ * (1.0 if i % 2 == 0 else 0.55)
        p, q = b + (a - b) * k * 0.5, b + (d - b) * k * 0.5
        for t in np.linspace(0, 1, seg): out.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q)
    return np.array(out)


def twisted(part, fn):
    """wring a part round z: fn(z) → angle. Stripes painted along the vertices follow the twist"""
    a = fn(part.V[:, 2]); x, y = part.V[:, 0].copy(), part.V[:, 1].copy()
    part.V[:, 0], part.V[:, 1] = x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a); return part


def inflate(outline, depth, paint, rings=5, power=2.2, flat_back=False, ridge=0.0, center=None):
    """a puffy body from a 2D outline in the xz plane, front towards -Y. ridge > 0 keeps creases from the middle to the
    corners (cut-gem look)"""
    o = np.asarray(outline, float); ctr = np.zeros(2) if center is None else np.asarray(center, float)
    n = len(o); V = []; F = []
    fr = 1 - (1 - np.linspace(0, 1, rings + 1)[1:]) ** 1.7          # finer near the rim
    rr = np.hypot(*(o - ctr).T); rn = rr / rr.max()
    for side in ((-1, 1) if not flat_back else (-1,)):
        base = len(V); V.append((ctr[0], side * depth, ctr[1]))
        for f in fr:
            h = depth * max(0.0, 1 - f ** power) ** (1 / power)
            for k in range(n):
                hh = h * (1 - ridge * (1 - rn[k]) * f) if ridge else h
                p = ctr + (o[k] - ctr) * f; V.append((p[0], side * hh, p[1]))
        for k in range(n):
            q = (k + 1) % n; f = (base, base + 1 + k, base + 1 + q); F.append(f if side < 0 else f[::-1])
        for j in range(rings - 1):
            for k in range(n):
                q = (k + 1) % n; a = base + 1 + j * n
                f = (a + k, a + n + k, a + n + q, a + q); F.append(f if side < 0 else f[::-1])
    if not flat_back:                                                  # weld the two halves at the rim
        off = 1 + rings * n; a = 1 + (rings - 1) * n; m = {off + a + k: a + k for k in range(n)}
        F = [tuple(m.get(i, i) for i in f) for f in F]
    return Part(V, F, paint)


def plate(outline, thick, paint, bevel=0.03, steps=3, dome=0.0):
    """a flat body of a 2D outline (xz plane, front -Y) with rounded rims"""
    o = np.asarray(outline, float); n = len(o)
    c = o.mean(0); e = np.roll(o, -1, 0) - np.roll(o, 1, 0); nrm = np.stack([e[:, 1], -e[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    rings = []
    for a in np.linspace(0, math.pi / 2, steps + 1): rings.append((o - nrm * bevel * (1 - math.sin(a)), -(thick / 2 - bevel) - bevel * math.cos(a)))
    rings += [(p, -y) for p, y in rings[::-1]]
    V = [(p[k][0], y, p[k][1]) for p, y in rings for k in range(n)]
    F = [(j * n + k, (j + 1) * n + k, (j + 1) * n + (k + 1) % n, j * n + (k + 1) % n) for j in range(len(rings) - 1) for k in range(n)]
    a = len(V); V += [(c[0], -thick / 2 - dome, c[1]), (c[0], thick / 2 + dome, c[1])]
    m = (len(rings) - 1) * n
    F += [(a, k, (k + 1) % n) for k in range(n)] + [(a + 1, m + (k + 1) % n, m + k) for k in range(n)]
    return Part(V, F, paint)


def swirl(paint, r=0.3, h=0.42, lobes=7, twist=2.6, depth=0.16, seg=42, rings=18, tip=0.0):
    """a dollop of piped whipped cream: round below, ribs winding up into a soft point"""
    th = np.arange(seg) / seg * TAU; P = [np.tile([0, 0, h * 0.02], (seg, 1))]
    for i in range(rings + 1):
        t = i / rings; low = sstep(-0.02, 0.13, t)
        env = (1 - t) ** 0.78 * (1 + 0.10 * math.sin(t * math.pi * 4.6 - 0.4)) * (0.62 + 0.38 * low)
        rr = (r * env if i < rings else 0.0) * (1 + depth * (0.35 + 0.65 * low) * np.cos(lobes * (th + twist * t)))
        P.append(np.stack([rr * np.cos(th) + tip * t * t * h, rr * np.sin(th), np.full(seg, t * h)], 1))
    return grid(np.array(P), paint, closed_u=True)


class Toy:
    def __init__(s, name): s.name, s.parts = name, []
    def add(s, *parts):
        for p in parts: s.parts += p if isinstance(p, list) else [p]
        return s

    def mesh(s, name=None, ao=True, ao_dist=0.6, samples=40, ao_tint='#6a3a5a', ground=False):
        """one Blender object with the attributes Color (sRGB numbers, AO included) and _PBR on corners"""
        for p in s.parts: p.outward()
        V = np.vstack([p.V for p in s.parts]); F = []; o = 0; C = []; Q = []; A = []; flat = []
        for p in s.parts:
            F += [tuple(i + o for i in f) for f in p.F]; o += len(p.V); flat += [p.flat] * len(p.F)
            C.append(p.paint.cols(p.V)); q = p.paint
            Q.append(np.column_stack([np.full(len(p.V), q.rough), np.full(len(p.V), q.metal), q.glows(p.V), np.full(len(p.V), q.trans)])); A.append(np.full(len(p.V), q.ao))
        C, Q, A = np.vstack(C), np.vstack(Q), np.concatenate(A)
        ob = bl.obj_from(name or s.name, V, F)
        me = ob.data
        me.polygons.foreach_set('use_smooth', [not f for f in flat]); me.update()
        if ao:
            ob.data.materials.append(bl.mat('ao-tmp'))
            g = bl.obj_from('ao-ground', [(-9, -9, V[:, 2].min() - .01), (9, -9, V[:, 2].min() - .01), (9, 9, V[:, 2].min() - .01), (-9, 9, V[:, 2].min() - .01)], [(0, 1, 2, 3)]) if ground else None
            at = bl.bake_ao_vertex(ob, 'AO', samples, ao_dist)
            a = np.empty(len(at.data) * 4, np.float32); at.data.foreach_get('color', a); a = a.reshape(-1, 4)[:, 0]
            li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
            s_, c_ = np.zeros(len(V)), np.zeros(len(V)); np.add.at(s_, li, a); np.add.at(c_, li, 1)
            av = np.clip(s_ / np.maximum(c_, 1), 0, 1) ** 0.8
            av = 1 - (1 - av) * A
            C = C * (hexc(ao_tint) * (1 - av[:, None]) * 0.9 + av[:, None])
            me.color_attributes.remove(at); me.materials.clear()
            if g: bpy.data.objects.remove(g, do_unlink=True)
        s.C, s.Q = C, Q
        return ob

    def arrays(s, ob):
        """corner arrays → unique vertices: position, normal, colour (sRGB), pbr, triangles; game axes (y up, front +z)"""
        me = ob.data; me.calc_loop_triangles()
        nl = len(me.loops); li = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', li)
        N = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3)
        P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
        T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T)
        X = np.hstack([P[li], N, s.C[li], s.Q[li]])
        key = np.round(X * np.array([1e4] * 3 + [64] * 3 + [255] * 7)).astype(np.int64)
        _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); X = X[idx]; T = inv.ravel()[T].reshape(-1, 3)
        T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
        yup = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
        return dict(pos=yup(X[:, :3]), nor=yup(X[:, 3:6]), col=X[:, 6:9], pbr=X[:, 9:13], tri=T)

    def render_objects(s):
        """the same parts as separate objects with Cycles materials (icons and previews)"""
        out = []
        for i, p in enumerate(s.parts):
            ob = bl.obj_from(f'{s.name}-r{i}', p.V, p.F); me = ob.data
            if p.flat: me.polygons.foreach_set('use_smooth', [False] * len(me.polygons))
            c = p.paint.cols(p.V); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
            at.data.foreach_set('color', np.hstack([lin, np.ones((len(c), 1))]).astype(np.float32).ravel())
            gl = me.attributes.new('Glow', 'FLOAT', 'POINT'); gl.data.foreach_set('value', p.paint.glows(p.V).astype(np.float32))
            me.materials.append(cycles_mat(p.paint)); out.append(ob)
        return out


_mats = {}
def cycles_mat(p):
    key = (p.rough, p.metal, bool(p.glow), p.trans, p.coat, p.glass, p.ior)
    if key in _mats and _mats[key].name in bpy.data.materials: return _mats[key]
    m = bpy.data.materials.new(f'paint{len(_mats)}'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = p.rough; b.inputs['Metallic'].default_value = p.metal
    b.inputs['Coat Weight'].default_value = 0.0 if p.metal > 0.5 else p.coat * 0.8; b.inputs['Coat Roughness'].default_value = 0.06
    if p.glow:
        g, k = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeMath'); g.attribute_name = 'Glow'; k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0.8
        nt.links.new(g.outputs['Fac'], k.inputs[0]); nt.links.new(k.outputs[0], b.inputs['Emission Strength']); nt.links.new(a.outputs['Color'], b.inputs['Emission Color'])
    if p.trans: b.inputs['Subsurface Weight'].default_value = p.trans * 0.9; b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.2); b.inputs['Subsurface Scale'].default_value = 0.22
    if p.glass: b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['IOR'].default_value = p.ior; b.inputs['Roughness'].default_value = min(p.rough, 0.08)
    _mats[key] = m
    return m
