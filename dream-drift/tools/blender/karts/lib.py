"""tools/blender/karts/lib.py — the kart kit, part 1: shapes, finishes and the Kart that collects parts and becomes a GLB.

EVERYTHING HERE IS IN KART SPACE: +x = the kart's left, +y = up, +z = forward, metres, the road is y = 0.
(Blender is only used as a mesh kernel and AO baker, so its own z-up convention does not matter.)

    from lib import *; from lib_parts import *
    k = Kart('luna')
    k.add(loft([...]), sym=True, name='body')          # a shape that is symmetric about x = 0
    k.add(lamp(...), at=(0.6, 0.7, 1.2), mirror=True)   # one on each side
    k.wheel('F', tyre(...), rim(...), at=(0.84, 0.4, 0.86), R=0.4)
    k.empty('exhaust.L', (0.3, 0.55, -1.45)) …
    k.build(paint=fn)                                   # AO, texture painting, far version, GLB, packing

A finish is a Blender material made by M(kind, colour): it stores roughness, metalness, clear coat and an effect class per
vertex, so one single game material (js/race/racers/paint.js) draws paint, chrome, rubber, leather and lamps in one draw call.
"""
import math, os, sys, json, subprocess, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE)); sys.path.insert(0, HERE)
import numpy as np
import bpy, bmesh
import bl
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
from scipy.interpolate import PchipInterpolator, CubicSpline

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
V = Vector
rad = math.radians

# ------------------------------------------------------------------------------------------------- finishes
# kind: (roughness, metalness, clear coat, effect, default colour, gets its own place in the texture?)
FX = dict(none=0, flake=1, head=2, tail=3, accent=4, pipe=5, blink=6, soft=7)
KINDS = {
    'paint':   (0.46, 0.0, 1.0, 'flake', '#ff4477', True),    # car paint: soft colour under a mirror-like clear coat
    'enamel':  (0.40, 0.0, 1.0, 'none', '#fff4e6', True),     # plain glossy enamel, no flakes
    'plastic': (0.52, 0.0, 0.0, 'none', '#30323e', False),
    'dark':    (0.72, 0.0, 0.0, 'none', '#20222b', False),    # insides, undersides
    'rubber':  (0.82, 0.0, 0.0, 'none', '#2b2b31', True),
    'leather': (0.55, 0.0, 0.18, 'none', '#f3e2cf', True),
    'cloth':   (0.95, 0.0, 0.0, 'none', '#f0d9c0', True),
    'chrome':  (0.15, 1.0, 0.0, 'none', '#e9eef6', False),
    'steel':   (0.34, 1.0, 0.0, 'none', '#aab1bf', False),    # brushed / satin metal
    'cast':    (0.58, 0.85, 0.0, 'none', '#8d929d', False),   # rough cast metal
    'gold':    (0.22, 1.0, 0.0, 'none', '#ffc861', False),
    'copper':  (0.26, 1.0, 0.0, 'none', '#f0935f', False),
    'wood':    (0.62, 0.0, 0.25, 'none', '#a96b3c', True),
    'leaf':    (0.6, 0.0, 0.0, 'none', '#57b04a', False),
    'head':    (0.2, 0.0, 0.0, 'head', '#fff3cf', False),     # lamps: they glow; setLamps() drives them
    'tail':    (0.2, 0.0, 0.0, 'tail', '#ff2a3c', False),
    'blink':   (0.3, 0.0, 0.0, 'blink', '#ffe9a8', False),    # goes on and off, fast in a boost
    'accent':  (0.3, 0.0, 0.0, 'accent', '#30e8ff', False),   # always glowing, brighter in a boost
    'pipe':    (0.6, 0.0, 0.0, 'pipe', '#ff8a3a', False),     # inside an exhaust: dark, glows in a boost
    'glow':    (0.40, 0.0, 1.0, 'soft', '#ffd977', True),     # enamel that shines a little in the dark
    'glass':   (0.05, 0.0, 0.0, 'none', '#bfe6ff', False),    # goes into the transparent mesh
}
FINISH = {}  # Blender material name → dict


def M(kind, color=None, tex=None, rough=None, metal=None, coat=None, alpha=None):
    """a finish. tex: give these faces room in the kart's texture (needed for decals, stripes, panel lines, texture AO);
    without it they are plain coloured with ambient occlusion per vertex, which costs no texture space"""
    r, m, c, fx, col, tx = KINDS[kind]
    color = color or col
    f = dict(kind=kind, color=color, rough=r if rough is None else rough, metal=m if metal is None else metal, coat=c if coat is None else coat,
             fx=FX[fx], tex=tx if tex is None else tex, alpha=(0.32 if kind == 'glass' else 1.0) if alpha is None else alpha)
    name = '|'.join(str(f[x]) for x in ('kind', 'color', 'rough', 'metal', 'coat', 'tex', 'alpha'))
    if name not in FINISH:
        FINISH[name] = f
        bl.mat(name, color, max(0.02, f['rough']), f['metal'])
    return bpy.data.materials.get(name) or bl.mat(name, color, max(0.02, f['rough']), f['metal'])


# ------------------------------------------------------------------------------------------------- meshes
_n = [0]


def ob(verts, faces, mat, name=None):
    _n[0] += 1
    o = bl.obj_from(name or f'p{_n[0]}', verts, faces, mat)
    return o


def _round(o):
    """turned and bent shapes stay smooth however few sides they have (lib_glb._smooth reads the mark)"""
    a = o.data.attributes.new('round', 'INT', 'FACE'); a.data.foreach_set('value', [1] * len(a.data)); return o


def join(objs):
    objs = [o for o in objs if o]
    return bl.join(objs) if len(objs) > 1 else objs[0]


def apply(o):
    return bl.apply_all(o, True, True)


def move(o, at=(0, 0, 0), rot=(0, 0, 0), scale=1):
    """place an object: euler degrees x, y, z (applied in that order), then the offset. Changes the mesh itself"""
    s = scale if hasattr(scale, '__len__') else (scale,) * 3
    m = Matrix.Translation(V(at)) @ Euler([rad(a) for a in rot], 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))
    o.data.transform(m)
    if s[0] * s[1] * s[2] < 0: o.data.flip_normals()
    o.data.update(); return o


def aim(o, frm, to, up=(0, 1, 0)):
    """turn an object modelled along +z so that it runs from `frm` towards `to`"""
    z = (V(to) - V(frm)).normalized(); u = V(up)
    if abs(z.dot(u)) > 0.99: u = V((0, 0, 1))
    x = u.cross(z).normalized(); y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = V(frm)
    o.data.transform(m); o.data.update(); return o


def copy(o):
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); return c


def bevel(o, width=0.012, seg=2, angle=35):
    bl.bevel(o, width, seg, angle); return apply(o)


def subsurf(o, level=1):
    md = o.modifiers.new('s', 'SUBSURF'); md.levels = md.render_levels = level; return apply(o)


def solidify(o, t, offset=-1):
    md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = t; md.offset = offset; return apply(o)


def decimate(o, ratio):
    md = o.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True; return apply(o)


def superring(w, t, b, et=2.4, eb=2.4, n=24):
    """a closed cross-section (x, y): half width w, height above / below the axis t / b, superellipse exponents (2 = ellipse,
    4 = boxy). Points are evenly spaced, start at the bottom centre, and are symmetric about x = 0"""
    a = np.linspace(-np.pi / 2, np.pi / 2, 241)
    c, s = np.cos(a), np.sin(a)
    ex = np.where(s >= 0, et, eb)
    x = w * np.abs(c) ** (2 / ex); y = np.where(s >= 0, t, b) * np.sign(s) * np.abs(s) ** (2 / ex)
    d = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    m = n // 2
    q = np.linspace(0, d[-1], m + 1)
    X, Y = np.interp(q, d, x), np.interp(q, d, y); X[0] = X[-1] = 0
    return np.r_[np.c_[X, Y], np.c_[-X[-2:0:-1], Y[-2:0:-1]]]


def loft(stations, mat, n=24, rows=None, cap=(0.0, 0.0), smooth=True, cap_rings=4):
    """a body shell along z. stations: list of dicts / tuples (z, y, w, t, b[, et, eb]) from the back to the front; a smooth
    curve runs through them. rows: how many rings in between (default 3 per station). cap: length of a rounded end at the back / front"""
    S = np.array([[*(s if len(s) > 5 else (*s, 2.4)), *([] if len(s) > 6 else [s[5] if len(s) > 5 else 2.4])] for s in stations], dtype=float)
    if S[0, 0] > S[-1, 0]: S = S[::-1]
    rows = rows or 3 * len(S)
    q = np.linspace(0, 1, rows); u = np.linspace(0, 1, len(S))
    # spread rings by a mix of arc length and station index
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S[:, :5], axis=0), axis=1))]; d /= d[-1]
    f = PchipInterpolator(d, S) if len(S) > 2 else (lambda x: np.array([S[0] + (S[1] - S[0]) * k for k in np.atleast_1d(x)]))
    R = f(q)
    if cap[0]:
        a = np.linspace(0.12, np.pi / 2, cap_rings, endpoint=False)
        e = np.repeat(R[:1], cap_rings, 0); e[:, 0] -= cap[0] * np.cos(a); e[:, 2:5] *= np.sin(a)[:, None]; R = np.r_[e, R]
    if cap[1]:
        a = np.linspace(0.12, np.pi / 2, cap_rings, endpoint=False)[::-1]
        e = np.repeat(R[-1:], cap_rings, 0); e[:, 0] += cap[1] * np.cos(a); e[:, 2:5] *= np.sin(a)[:, None]; R = np.r_[R, e]
    vs, fs = [], []
    for z, y, w, t, b, et, eb in R:
        r = superring(w, t, b, et, eb, n)
        vs += [(x, y + yy, z) for x, yy in r]
    m = len(R)
    for i in range(m - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            fs.append((a, b, b + n, a + n))
    # ends
    for i, flip in ((0, True), (m - 1, False)):
        r = list(range(i * n, i * n + n))
        c = len(vs); p = np.mean([vs[j] for j in r], 0)
        vs.append(tuple(p + (np.array([0, 0, (-cap[0] if flip else cap[1]) * 0.012]))))
        for j in range(n):
            a, b = r[j], r[(j + 1) % n]
            fs.append((c, b, a) if flip else (c, a, b))
    return ob(vs, fs, mat)


def curve(points, n=24, closed=False):
    """a smooth curve through points → array (n, 3)"""
    P = np.array(points, dtype=float)
    if len(P) == 2: return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    if closed: P = np.r_[P, P[:1]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    f = CubicSpline(d, P, bc_type='periodic' if closed else 'natural')
    q = np.linspace(0, d[-1], 8 * n + 1); X = f(q)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
    t = np.linspace(0, s[-1], n + (1 if closed else 0))
    out = np.c_[[np.interp(t, s, X[:, i]) for i in range(3)]].T
    return out[:-1] if closed else out


def frames(P, closed=False):
    """rotation-minimising frames along a polyline → tangents, normals, binormals"""
    P = np.asarray(P, float); n = len(P)
    T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    u = np.array([0, 1.0, 0]) if abs(T[0][1]) < 0.9 else np.array([1.0, 0, 0])
    N = np.zeros_like(P); N[0] = np.cross(np.cross(T[0], u), T[0]); N[0] /= np.linalg.norm(N[0])
    for i in range(1, n):
        v = N[i - 1] - T[i] * (N[i - 1] @ T[i]); N[i] = v / (np.linalg.norm(v) + 1e-12)
    B = np.cross(T, N)
    if closed:  # spread the twist that is left over
        a = math.atan2(np.dot(N[0], B[-1]), np.dot(N[0], N[-1]))
        for i in range(n):
            k = a * i / n; N[i], B[i] = N[i] * math.cos(k) + B[i] * math.sin(k), B[i] * math.cos(k) - N[i] * math.sin(k)
    return T, N, B


def tube(points, r, mat, n=8, seg=None, closed=False, caps=True, squash=1.0, up=None):
    """a round bar along points. r: one radius or one per point of `points` (interpolated); seg: rings; squash: flattens the section
    along its normal; up: keep the section's normal towards this direction"""
    P0 = np.array(points, float)
    P = curve(P0, seg, closed) if seg else P0
    m = len(P)
    rs = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(r)), r) if hasattr(r, '__len__') else np.full(m, r)
    T, N, B = frames(P, closed)
    if up is not None:
        U = np.array(up, float); N = U - T * (T @ U)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; B = np.cross(T, N)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    vs = (P[:, None] + rs[:, None, None] * (N[:, None] * (np.cos(a) * squash)[None, :, None] + B[:, None] * np.sin(a)[None, :, None])).reshape(-1, 3)
    fs = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % m) * n + (j + 1) % n, ((i + 1) % m) * n + j) for i in range(m if closed else m - 1) for j in range(n)]
    if caps and not closed: fs += [tuple(range(n))[::-1], tuple(range((m - 1) * n, m * n))]
    return _round(ob(vs, fs, mat))


def lathe(profile, mat, n=24, axis='x', closed=False, arc=(0, 360)):
    """turn a profile [(along the axis, radius), …] round an axis ('x', 'y' or 'z'). Runs so that the outside is outside when the
    axis coordinate grows. Radius 0 closes the end"""
    pr = np.array(profile, float); m = len(pr); full = abs(arc[1] - arc[0]) >= 360
    a = np.radians(np.linspace(arc[0], arc[1], n, endpoint=not full))
    vs, idx = [], []
    for t, r in pr:
        if r < 1e-6: idx.append([len(vs)] * n); vs.append((t, 0, 0))
        else: idx.append(list(range(len(vs), len(vs) + n))); vs += [(t, r * math.cos(b), r * math.sin(b)) for b in a]
    fs = []
    for i in range(m if closed else m - 1):
        p, q = idx[i], idx[(i + 1) % m]
        for j in range(n if full else n - 1):
            k = (j + 1) % n
            f = [p[j], p[k], q[k], q[j]]; g = [f[0]]
            for x in f[1:]:
                if x not in g: g.append(x)
            if len(g) > 2: fs.append(tuple(g))
    v = np.array(vs)
    if axis == 'y': v = np.c_[v[:, 1], v[:, 0], -v[:, 2]]
    if axis == 'z': v = np.c_[v[:, 1], v[:, 2], v[:, 0]]
    return _round(ob(v, fs, mat))


def rbox(size, mat, bev=0.02, seg=2, at=(0, 0, 0), rot=(0, 0, 0), taper=(1, 1)):
    """a box with rounded edges. taper: scale of the +y face in x and z"""
    x, y, z = [s / 2 for s in size]
    vs = [(sx * x * (taper[0] if sy > 0 else 1), sy * y, sz * z * (taper[1] if sy > 0 else 1)) for sy in (-1, 1) for sz in (-1, 1) for sx in (-1, 1)]
    o = ob(vs, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat)
    if bev: bevel(o, min(bev, min(size) * 0.49), seg)
    return move(o, at, rot)


def pillow(size, mat, at=(0, 0, 0), rot=(0, 0, 0), puff=1.0, n=3, power=3.2):
    """a soft cushion: a superellipsoid box, n = subdivisions per edge"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n, use_grid_fill=True)
    for v in bm.verts:
        c = np.array(v.co); c = np.sign(c) * np.sin(np.abs(c) * np.pi / 2) ** (1 / puff if puff else 1)
        k = (np.abs(c) ** power).sum() ** (1 / power)
        v.co = V(c / max(k, 1e-6) * np.array(size) / 2 * 1.0)
    o = ob([], [], mat); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
    return _round(move(o, at, rot))


def ball(r, mat, at=(0, 0, 0), seg=16, rings=10, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    o = ob([], [], mat); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
    return _round(move(o, at, rot, r))


def plate(outline, thick, mat, bev=0.008, seg=2, hole=None, crown=0.0):
    """a flat shape: outline = [(x, y), …] counter-clockwise, extruded along z (centred), with rounded edges. crown: how much the middle
    bulges on both sides"""
    P = [(x, y) for x, y in outline]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) < 0: P = P[::-1]
    n = len(P); z = thick / 2
    vs = [(x, y, -z) for x, y in P] + [(x, y, z) for x, y in P]
    fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = ob(vs, fs, mat)
    if bev: bevel(o, min(bev, thick * 0.48), seg, 25)
    if crown:
        c = np.mean(P, 0); R = max(np.hypot(x - c[0], y - c[1]) for x, y in P)
        bm = bmesh.new(); bm.from_mesh(o.data)
        big = [f for f in bm.faces if len(f.verts) > 4]
        for f in big:
            s = 1 if f.normal.z > 0 else -1
            r = bmesh.ops.poke(bm, faces=[f]); r['verts'][0].co.z += s * crown
        bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
    return o


def star_outline(R, r=None, pts=5, rot=90, round_=0.0):
    r = r or R * 0.5
    P = [((R if i % 2 == 0 else r) * math.cos(rad(rot + i * 180 / pts)), (R if i % 2 == 0 else r) * math.sin(rad(rot + i * 180 / pts))) for i in range(2 * pts)]
    return smooth_outline(P, round_, 3) if round_ else P


def smooth_outline(P, r, n=3):
    """round the corners of a polygon: r = distance from the corner where the rounding starts"""
    out = []; P = [np.array(p, float) for p in P]
    for i, p in enumerate(P):
        a, b = P[i - 1], P[(i + 1) % len(P)]
        da, db = np.linalg.norm(a - p), np.linalg.norm(b - p)
        s, e = p + (a - p) / da * min(r, da * 0.48), p + (b - p) / db * min(r, db * 0.48)
        for t in np.linspace(0, 1, n + 1): out.append(tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e))
    return out


def crescent_outline(R, thick, open_deg=100, n=20, tip=0.0):
    """a moon crescent lying on its back (horns up): outer radius R, thickness at the bottom, opening angle between the horns"""
    a0 = rad(90 + open_deg / 2); a1 = rad(450 - open_deg / 2)
    outer = [(R * math.cos(a), R * math.sin(a)) for a in np.linspace(a0, a1, n)]
    # the inner arc passes through the horn tips and is `thick` above the bottom
    tx, ty = outer[-1]; yb = -R + thick
    cy = (tx * tx + ty * ty - yb * yb) / (2 * (ty - yb)); r = cy - yb
    b0 = math.atan2(ty - cy, tx); b1 = math.pi - b0
    if b0 > -math.pi / 2: b1 = -math.pi - b0
    inner = [(r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(b0, b1, n)][1:-1]
    return outer + inner


def cut(o, *cutters, keep=False):
    """subtract closed shapes"""
    for c in cutters:
        md = o.modifiers.new('b', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = c; md.solver = 'EXACT'
        bl.active(o); bpy.ops.object.modifier_apply(modifier=md.name)
        if not keep: bpy.data.objects.remove(c, do_unlink=True)
    clean(o)
    return o


def clean(o, dist=0.0015):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=dist / 2)
    bm.to_mesh(o.data); bm.free(); o.data.update(); return o


def drop_faces(o, fn):
    """delete faces where fn(centre, normal) is true (the hidden side of a shell, the inside of a cut …)"""
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if fn(f.calc_center_median(), f.normal)], context='FACES')
    bm.to_mesh(o.data); bm.free(); o.data.update(); return o


def paint_faces(o, mat, fn):
    """give the faces where fn(centre, normal) is true another finish"""
    names = [m.name for m in o.data.materials]
    if mat.name not in names: o.data.materials.append(mat); names.append(mat.name)
    i = names.index(mat.name)
    for p in o.data.polygons:
        if fn(p.center, p.normal): p.material_index = i
    return o


def bvh(o):
    bm = bmesh.new(); bm.from_mesh(o.data); t = BVHTree.FromBMesh(bm); bm.free(); return t


def project(o, points, direction, lift=0.0, default=None):
    """drop points onto a surface along a direction → list of points (and lift them off it along the surface normal)"""
    t = o if isinstance(o, BVHTree) else bvh(o); d = V(direction).normalized(); out = []
    for p in points:
        h = t.ray_cast(V(p), d)
        if h[0] is None:
            if default is not None: out.append(default(p))
            continue
        out.append(tuple(h[0] + h[1] * lift))
    return out


def trim(o, points, direction, r, mat, n=6, lift=0.0, closed=True, seg=None, squash=1.0):
    """a bead, strip or seal that follows a surface"""
    P = project(o, points, direction, lift)
    return tube(P, r, mat, n=n, seg=seg, closed=closed, squash=squash)


def sticker(o, center, direction, up, outline, mat, lift=0.0025, name=None, rings=2):
    """a decal: a flat outline [(x, y) in metres] wrapped onto a surface. It keeps its own (never mirrored) place in the texture"""
    d = V(direction).normalized(); u = V(up); r = u.cross(-d).normalized(); u = (-d).cross(r)
    t = o if isinstance(o, BVHTree) else bvh(o); c = V(center)
    n = len(outline); P2 = [(0, 0)] + [(x * k / rings, y * k / rings) for k in range(1, rings + 1) for x, y in outline]
    vs = []
    for x, y in P2:
        p = c + r * x + u * y; h = t.ray_cast(p - d * 0.6, d)
        vs.append(tuple((h[0] + h[1] * lift) if h[0] else p))
    fs = [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)] + [(1 + i * n + j, 1 + (i + 1) * n + j, 1 + (i + 1) * n + (j + 1) % n, 1 + i * n + (j + 1) % n) for i in range(rings - 1) for j in range(n)]
    s = ob(vs, fs, mat, name)
    uv = s.data.uv_layers.new(name='UVMap')
    for l in s.data.loops: uv.data[l.index].uv = P2[l.vertex_index]
    s['uv'] = 'own'; s['frame'] = json.dumps([list(c), list(r), list(u)])
    return s


def wrap(o, surface, direction, up=(0, 1, 0), at=(0, 0, 0), lift=0.0):
    """bend something modelled flat (x = right and y = up as seen by someone who looks along `direction`, z = height above the surface)
    onto a surface: vents, grilles, badges. at: a point near the place"""
    d = V(direction).normalized(); u = V(up); r = u.cross(-d).normalized(); u = (-d).cross(r); c = V(at); t = surface if isinstance(surface, BVHTree) else bvh(surface)
    for v in o.data.vertices:
        x, y, z = v.co; h = t.ray_cast(c + r * x + u * y - d * 0.8, d)
        v.co = (h[0] + h[1] * (z + lift)) if h[0] else c + r * x + u * y - d * (z + lift)
    o.data.update(); return o


# ------------------------------------------------------------------------------------------------- the kart
class Part: pass


CORNERS = ('FL', 'FR', 'RL', 'RR')


class Kart:
    def __init__(k, id, **info):
        bl.reset(); FINISH.clear()
        bpy.context.scene.cycles.use_denoising = False
        k.id = id; k.parts = []; k.info = info; k.wheels = {}; k.empties = {}; k.t0 = time.time()
        k.bones = {'root': (None, (0, 0, 0), (0, 0, 0))}  # name: (parent, position in kart space, rotation xyz in degrees)
        k.last = None

    # ---- collecting
    def add(k, o, name=None, at=None, rot=(0, 0, 0), scale=1, sym=False, mirror=False, bone='root', far=0.3, density=1.0, angle=38, copies=None, ao='all'):
        """o: an object, or a list of them. sym: symmetric about x = 0 (both halves then share texture space; no writing on it).
        mirror: add a second one on the other side. bone: what it moves with (for mirrored ones write the left bone, e.g. 'arm.FL').
        far: share of triangles kept in the far version (0 = left out). density: texture resolution relative to the others.
        copies: [(Matrix, bone), …] instead of mirror. ao: 'all' = shaded by the whole kart, 'self' = only by itself (turning parts)"""
        if isinstance(o, (list, tuple)): o = join(list(o))
        if at is not None or rot != (0, 0, 0) or scale != 1: move(o, at or (0, 0, 0), rot, scale)
        p = Part(); p.ob = o; p.name = name or f'part{len(k.parts)}'; p.sym = sym; p.bone = bone; p.far = far; p.density = density; p.angle = angle; p.ao = ao
        p.copies = copies or ([(Matrix(), bone)] + ([(Matrix.Diagonal((-1, 1, 1, 1)), bone.replace('.FL', '.FR').replace('.RL', '.RR'))] if mirror else []))
        o.name = p.name
        k.parts.append(p); k.last = o
        return o

    def bone(k, name, at, rot=(0, 0, 0), parent='root'):
        """something that moves on its own (a propeller, a wind-up key, a smoke stack lid …): node `name` in the game"""
        k.bones[name] = (parent, tuple(at), tuple(rot)); return name

    def empty(k, name, at, **extras):
        k.empties[name] = (tuple(float(a) for a in at), extras)

    def wheel(k, axle, objs, at, R, W, caliper=None):
        """axle 'F' or 'R'; objs: wheel parts modelled round the origin, axle along x, outside facing +x; at: centre of the left wheel"""
        x, y, z = at
        for s, sx in (('L', 1), ('R', -1)):
            c = f'{axle}{s}'
            k.bones[f'pivot.{c}'] = ('root', (sx * x, y, z), (0, 0, 0)); k.bones[f'wheel.{c}'] = (f'pivot.{c}', (0, 0, 0), (0, 0, 0))
            k.wheels[c] = dict(R=R, W=W, at=(sx * x, y, z))
        L = Matrix.Translation((x, y, z)); Rm = Matrix.Translation((-x, y, z)) @ Matrix.Rotation(math.pi, 4, 'Y')
        for i, o in enumerate(objs):
            o, kw = o if isinstance(o, tuple) else (o, {})
            k.add(o, name=kw.pop('name', f'wheel{axle}{i}'), copies=[(L, f'wheel.{axle}L'), (Rm, f'wheel.{axle}R')], ao='self', **{'far': 0.3, **kw})
        if caliper:
            k.add(caliper, name=f'caliper{axle}', copies=[(L, f'pivot.{axle}L'), (Matrix.Translation((-x, y, z)) @ Matrix.Diagonal((-1, 1, 1, 1)), f'pivot.{axle}R')], far=0)

    def steer(k, objs, at, R, tilt=35, far=0.25):
        """the steering wheel, modelled as the driver sees it: x = right, y = up, z towards the driver, centre at the origin.
        tilt: degrees the top leans away from the driver (0 = upright, 90 = flat like a bus)"""
        k.bones['steerBase'] = ('root', tuple(at), (tilt, 180, 0)); k.bones['steer'] = ('steerBase', (0, 0, 0), (0, 0, 0))
        m = k.world('steer')
        for o in (objs if isinstance(objs, (list, tuple)) else [objs]): k.add(o, name='steer', copies=[(m, 'steer')], far=far)
        k.seat_wheel = dict(center=tuple(at), radius=R, tilt=rad(tilt))

    def seat(k, hips, back, pedals, width):
        """where the driver sits: hips (bottom of the pelvis), back = angle of the seat back (negative leans back), pedals = left foot
        (mirrored), width between the side bolsters"""
        k.empty('seat.hips', hips, back=back, width=width)
        x, y, z = pedals
        k.empty('seat.pedalL', (abs(x), y, z)); k.empty('seat.pedalR', (-abs(x), y, z))

    def local(k, name):
        p, at, rot = k.bones[name]
        r = Euler([rad(a) for a in rot], 'XYZ')
        if name == 'steerBase':  # turn round to face the driver, then lean
            return Matrix.Translation(V(at)) @ Matrix.Rotation(rad(rot[0]), 4, 'X') @ Matrix.Rotation(math.pi, 4, 'Y')
        return Matrix.Translation(V(at)) @ r.to_matrix().to_4x4()

    def world(k, name):
        p = k.bones[name][0]
        return (k.world(p) if p else Matrix()) @ k.local(name)

    # suspension: a double wishbone and a coil spring per wheel, hinged at the chassis, following the wheel in the game
    def suspension(k, axle, inner, arm_mat=None, spring_mat=None, spring=None, r=0.022, coil=(0.055, 0.013, 4)):
        """inner: chassis end (x, y, z) on the left; spring: (top (x, y, z), bottom on the arm 0…1) or None"""
        from lib_parts import wishbone, coil as mkcoil
        w = k.wheels[f'{axle}L']; hub = V(w['at']) - V((w['W'] * 0.42, 0, 0)); inn = V(inner)
        for s, sx in (('L', 1), ('R', -1)): k.bones[f'arm.{axle}{s}'] = ('root', (sx * inn.x, inn.y, inn.z), (0, 0, 0))
        k.add(wishbone(inn, hub, r, arm_mat or M('steel')), name=f'arm{axle}', mirror=True, bone=f'arm.{axle}L', far=0.25)
        k.info.setdefault('arm', {})[axle] = float((hub - inn).length)
        if spring:
            top, u = V(spring[0]), spring[1]; bot = inn.lerp(hub, u) + V((0, 0.02, 0))
            d = (top - bot); L = d.length
            m = d.to_track_quat('Y', 'Z')
            e = m.to_euler('XYZ')
            for s, sx in (('L', 1), ('R', -1)):
                k.bones[f'spring.{axle}{s}'] = ('root', (sx * top.x, top.y, top.z), (math.degrees(e.x), sx * math.degrees(e.y), sx * math.degrees(e.z)))
            o = mkcoil(L, *coil, spring_mat or M('plastic', '#ff3b30', rough=0.35))
            wm = k.world(f'spring.{axle}L')
            o.data.transform(wm); o.data.update()
            k.add(o, name=f'spring{axle}', mirror=True, bone=f'spring.{axle}L', far=0)
            k.info.setdefault('spring', {})[axle] = [float(L), float(u)]

    # ---- finishing
    def build(k, paint=None, tex=1024, q=86, qn=84, ao_samples=48, out=None, uv_margin=0.003, dirt=1.0, far_budget=2400):
        from lib_paint import Painter
        import lib_glb
        A = lib_glb.assemble(k, tex, uv_margin, far_budget)
        k.print_table(A)
        if os.environ.get('DRY'): return  # only count triangles
        P = Painter(k, A, tex)
        P.bake_ao(ao_samples)
        P.base()
        if paint: paint(P)
        P.finish(dirt)
        raw = f'/tmp/kart-{k.id}-{os.getpid()}.glb' if not os.environ.get('TMPDIR') else os.path.join(os.environ['TMPDIR'], f'kart-{k.id}.glb')
        lib_glb.write(k, A, P, raw)
        out = out or os.path.join(ROOT, 'assets', 'racers', 'karts', f'{k.id}.glb')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        subprocess.run(['node', os.path.join(HERE, 'pack.mjs'), raw, out, f'--q={q}', f'--qn={qn}'], check=True, cwd=ROOT)
        if os.environ.get('KEEP'): P.save(os.environ['KEEP']); os.replace(raw, f"{os.environ['KEEP']}{k.id}-raw.glb")  # (to try other qualities without building again)
        else: os.remove(raw)
        print(f'{k.id}: {time.time() - k.t0:.0f} s')
        return out

    def print_table(k, A):
        n = sum(t['near'] for t in A.table); f = sum(t['far'] for t in A.table)
        for t in sorted(A.table, key=lambda t: -t['near']): print(f"  {t['name']:<16}{t['near']:>6}{t['far']:>6}")
        print(f'{k.id}: near {n} triangles, far {f}')
