"""arch.py — a small builder for the buildings of the Phnom Penh course. Everything is emitted as faces with one colour and one
surface each; large faces are cut up so that the shade baked into the corners has something to live on.
x = right, y = away from the viewer (the front of a building looks to -y), z = up, metres.
Materials are only names: 'tiles|0.3|0|0' = surface of the kit (SURF) | gloss | metal | glow; js/courses/phnompenh/arch.js reads them.

  python tools/blender/courses/phnompenh/build.py [name …]      builds, bakes, exports and packs (see build.py)"""
import math, os, sys, zlib
from contextlib import contextmanager
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import bpy, bl
from mathutils import Matrix, Vector

V = Vector
GOLD, GOLD2, TEAL, TEAL2 = '#d9a441', '#f0c768', '#4fa396', '#9fd0c4'
TILE, GREEN, BLUE = 'tiles|0.35|0|0', '#3f5a35', '#26345e'
def g(gloss=0.0, surf='plaster', metal=0.0, glow=0.0): return f'{surf}|{gloss}|{metal}|{glow}'
AU = g(0.55, 'smooth', 0.35)
BULB = g(0, 'smooth', 0, 0.9)


class Arch:
    def __init__(s, near=True, cut=1.7):
        s.v, s.f, s.near, s.cut, s.M, s.tag = [], [], near, cut if near else 5.0, Matrix.Identity(4), ''

    @contextmanager
    def at(s, loc=(0, 0, 0), rz=0.0, scale=1.0, mirror=False, rot=None):
        old = s.M; sc = scale if hasattr(scale, '__len__') else (scale,) * 3
        m = Matrix.Translation(loc) @ (Matrix.Rotation(rz, 4, 'Z') if rot is None else rot) @ Matrix.Diagonal((sc[0] * (-1 if mirror else 1), sc[1], sc[2], 1))
        s.M = old @ m
        try: yield s
        finally: s.M = old

    # Symmetry keeps the files small: only the first copy is written ('_m' = mirror it in x, '_t4' = turn it four times), the game
    # makes the others. All copies are there while the shade is baked. None = a copy that is dropped.
    @contextmanager
    def tagged(s, tag):
        old = s.tag
        if old == '' or tag == '': s.tag = tag
        try: yield s
        finally: s.tag = old
    def both(s, fn):  # the same on the left and the right
        top = s.tag == '' and s.M == Matrix.Identity(4)
        with s.tagged('_m' if top else s.tag): fn()
        with s.tagged(None if top else s.tag), s.at(mirror=True): fn()
    def turn(s, n, fn):  # n times round the middle
        top = s.tag == '' and s.M == Matrix.Identity(4)
        for i in range(n):
            with s.tagged((f'_t{n}' if i == 0 else None) if top else s.tag), s.at(rz=2 * math.pi * i / n): fn()

    # ---- faces
    def verts(s, pts):
        o = len(s.v); s.v += [tuple(s.M @ V(p)) for p in pts]; return o
    def face(s, idx, c, m, smooth=False):
        s.f.append((tuple(reversed(idx)) if s.M.determinant() < 0 else tuple(idx), c, m, smooth, s.tag))
    def poly(s, pts, c, m=g()):
        o = s.verts(pts); s.face(range(o, o + len(pts)), c, m)
    def quad(s, a, b, c, d, col, m=g(), cut=None):
        a, b, c, d = V(a), V(b), V(c), V(d); k = (cut or s.cut) if s.near else max(cut or 0, s.cut)
        lu, lv = max((b - a).length, (c - d).length), max((d - a).length, (c - b).length)
        nu = 1 if lu < k * 1.3 else min(24, math.ceil(lu / k)); nv = 1 if lv < k * 1.3 else min(24, math.ceil(lv / k))
        o = s.verts([(a.lerp(b, i / nu)).lerp(d.lerp(c, i / nu), j / nv) for j in range(nv + 1) for i in range(nu + 1)])
        for j in range(nv):
            for i in range(nu): q = o + j * (nu + 1) + i; s.face((q, q + 1, q + nu + 2, q + nu + 1), col, m)
    def box(s, x0, x1, y0, y1, z0, z1, c, m=g(), skip='', cut=None):
        P = lambda x, y, z: (x, y, z)
        if 'f' not in skip: s.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), c, m, cut)
        if 'k' not in skip: s.quad(P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), c, m, cut)
        if 'l' not in skip: s.quad(P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), c, m, cut)
        if 'r' not in skip: s.quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), c, m, cut)
        if 't' not in skip: s.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c, m, cut)
        if 'b' not in skip: s.quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0), P(x0, y0, z0), c, m, cut)
    def cbox(s, x, y, z, w, d, h, c, m=g(), skip='', cut=None): s.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, c, m, skip, cut)
    def beam(s, a, b, w, h, c, m=g(), up=(0, 0, 1)):  # a square bar from a to b, h upwards
        a, b, up = V(a), V(b), V(up); t = (b - a).normalized(); r = t.cross(up).normalized() * (w / 2); u = r.cross(t).normalized() * h
        P = [a - r, a + r, a + r + u, a - r + u]; Q = [p + (b - a) for p in P]
        for i in range(4): j = (i + 1) % 4; s.quad(P[j], P[i], Q[i], Q[j], c, m)
        s.poly(P, c, m); s.poly(list(reversed(Q)), c, m)
    def extrude(s, pts, y0, y1, c, m=g(), side=None, back=False):  # outline in x, z (anticlockwise seen from the front)
        s.poly([(x, y0, z) for x, z in pts], c, m)
        if back: s.poly([(x, y1, z) for x, z in reversed(pts)], c, m)
        for i in range(len(pts)): (ax, az), (bx, bz) = pts[i], pts[(i + 1) % len(pts)]; s.poly([(bx, y0, bz), (ax, y0, az), (ax, y1, az), (bx, y1, bz)], side or c, m)

    # ---- turned and stacked things
    PLANS = {'square': [(1, -1), (1, 1), (-1, 1), (-1, -1)]}
    @staticmethod
    def plan(p):
        if isinstance(p, int): return [(math.cos(2 * math.pi * i / p), math.sin(2 * math.pi * i / p)) for i in range(p)]
        if p == 'oct': return [(math.cos(t) * 1.082, math.sin(t) * 1.082) for t in (math.radians(-22.5 + 45 * i) for i in range(8))]  # flat sides to the four winds
        if p == 'redent':  # a square whose corners step back twice, as every Khmer tower has
            q = [(1, -.56), (1, .56), (.84, .56), (.84, .74), (.74, .74), (.74, .84), (.56, .84)]
            return [(x * c - y * d, x * d + y * c) for c, d in ((1, 0), (0, 1), (-1, 0), (0, -1)) for x, y in q]
        if p == 'redent1': q = [(1, -.6), (1, .6), (.8, .6), (.8, .8), (.6, .8), (.6, 1)][:5]; return [(x * c - y * d, x * d + y * c) for c, d in ((1, 0), (0, 1), (-1, 0), (0, -1)) for x, y in q]
        return Arch.PLANS[p]
    def stack(s, prof, c, m=g(), plan=8, x=0, y=0, z=0, smooth=None, cap=True):  # prof: [(radius, z[, colour])]; colour from there upwards
        P = s.plan(plan); n = len(P); smooth = isinstance(plan, int) and plan > 6 if smooth is None else smooth; col = c
        rings = [s.verts([(x + px * q[0], y + py * q[0], z + q[1]) for px, py in P]) for q in prof] if smooth else None
        for i in range(len(prof) - 1):
            if len(prof[i]) > 2: col = prof[i][2]
            if smooth:
                for j in range(n): a, b = rings[i] + j, rings[i] + (j + 1) % n; k = rings[i + 1] - rings[i]; s.face((a, b, b + k, a + k), col, m, True)
            else:
                (r0, z0), (r1, z1) = prof[i][:2], prof[i + 1][:2]; four = isinstance(plan, str) and s.tag == '' and abs(x) + abs(y) == 0 and s.M == Matrix.Identity(4)
                for j in range(n):
                    if four: s.tag = '_t4' if j < n // 4 else None
                    (ax, ay), (bx, by) = P[j], P[(j + 1) % n]; A = [(x + ax * r0, y + ay * r0, z + z0), (x + bx * r0, y + by * r0, z + z0), (x + bx * r1, y + by * r1, z + z1), (x + ax * r1, y + ay * r1, z + z1)]
                    if r1 < 1e-4: s.poly(A[:3], col, m)
                    elif plan == 'square': s.quad(*A, col, m)
                    else: s.poly(A, col, m)
                if four: s.tag = ''
        if cap and prof[-1][0] > 1e-3: s.poly([(x + px * prof[-1][0], y + py * prof[-1][0], z + prof[-1][1]) for px, py in P], col, m)
    def tube(s, pts, r, c, m=g(), n=6):  # r: one radius or one per point
        pts = [V(p) for p in pts]; R = r if hasattr(r, '__len__') else [r] * len(pts); rings = []; up = V((0, 0, 1))
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = t.cross(up); a = (a if a.length > 1e-3 else t.cross(V((1, 0, 0)))).normalized(); b = a.cross(t)
            rings.append(s.verts([p + (a * math.cos(q) + b * math.sin(q)) * R[i] for q in (2 * math.pi * j / n for j in range(n))]))
        for i in range(len(rings) - 1):
            for j in range(n): k = (j + 1) % n; s.face((rings[i] + k, rings[i] + j, rings[i + 1] + j, rings[i + 1] + k), c, m, True)

    # ---- the vocabulary of Khmer roofs
    def panel(s, a, b, c, d, field='#d9932f', rim=0.42, line=0.13, m=TILE, green=GREEN, blue=BLUE):
        """a roof plane (a, b along the eave, c, d along the ridge): field, thin blue line, wide green border"""
        a, b, c, d = map(V, (a, b, c, d))
        def inset(q):
            out = []
            for i in range(4):
                p, l, r = Q[i], Q[i - 1], Q[(i + 1) % 4]; u, w = (l - p), (r - p); sn = max(0.2, u.normalized().cross(w.normalized()).length); out.append(p + u.normalized() * min(q / sn, u.length * .45) + w.normalized() * min(q / sn, w.length * .45))
            return out
        Q = [a, b, c, d]; q0, q1 = inset(rim), inset(rim + line)
        for A, B, col in ((Q, q0, green), (q0, q1, blue)):
            for i in range(4): j = (i + 1) % 4; s.quad(A[i], A[j], B[j], B[i], col, m, s.cut * 1.6)
        s.quad(*q1, field, m, s.cut * 1.6)
    def horn(s, x, y, z, dx, dy, h=1.8, r=0.13, c=GOLD2):
        """a ridge horn: leans out, swings back in and ends in a point"""
        n = 7 if s.near else 4; l = math.hypot(dx, dy) or 1; dx, dy = dx / l, dy / l
        P = [(0, 0), (.16, .16), (.2, .36), (.1, .56), (0.0, .74), (-.02, .88), (.05, 1)] if n == 7 else [(0, 0), (.18, .35), (0, .74), (.05, 1)]
        s.tube([(x + dx * u * h, y + dy * u * h, z + w * h) for u, w in P], [r * k for k in ((1, .95, .8, .62, .45, .28, .04) if n == 7 else (1, .8, .4, .04))], c, AU, 5 if s.near else 3)
        if s.near: s.stack([(r * 1.7, 0), (r * 1.9, .12), (r * 1.1, .24)], GOLD, AU, 6, x, y, z - .06)
    def flame(s, x, y, z, h=0.7, c=GOLD2):  # a corner finial
        s.stack([(h * .13, 0), (h * .2, h * .22), (h * .1, h * .55), (0, h)], c, AU, 4, x, y, z)
    def bulbs(s, pts, gap=0.8, r=0.05, c='#ffdf9a'):
        if not s.near: return
        for a, b in zip(pts, pts[1:]):
            a, b = V(a), V(b); n = max(1, round((b - a).length / gap))
            for i in range(n):
                p = a.lerp(b, (i + .5) / n); o = s.verts([p + V((r, 0, 0)), p + V((0, r, 0)), p + V((-r, 0, 0)), p + V((0, -r, 0)), p + V((0, 0, r * 1.5))])
                for j in range(4): k = (j + 1) % 4; s.face((o + j, o + k, o + 4), c, BULB, True)
    def carve(s, pts, c=GOLD, c2='#a8742a', cell=0.5, y=None, depth=0.09, m=AU):
        """a panel in the plane y = const (points x, z, convex, anticlockwise from the front) filled with small raised leaves"""
        Y = y; s.poly([(px, Y, pz) for px, pz in pts], c2, m)
        if not s.near: return
        xs, zs = [p[0] for p in pts], [p[1] for p in pts]; nrow = max(1, round((max(zs) - min(zs)) / (cell * .8))); hh = (max(zs) - min(zs)) / nrow
        inside = lambda px, pz: all((bx - ax) * (pz - az) - (bz - az) * (px - ax) > 0.02 for (ax, az), (bx, bz) in zip(pts, pts[1:] + pts[:1]))
        for j in range(nrow + 1):
            z = min(zs) + (j + .5) * hh; n = round((max(xs) - min(xs)) / cell) + 2
            for i in range(-n, n + 1):
                x = (max(xs) + min(xs)) / 2 + (i + (j % 2) * .5) * cell; w, h = cell * .43, hh * .62
                if not all(inside(px, pz) for px, pz in ((x, z), (x - w * .9, z - h * .3), (x + w * .9, z - h * .3), (x, z + h * .9), (x, z - h * .9))): continue
                o = s.verts([(x, Y - depth, z), (x, Y, z - h), (x + w, Y, z - h * .25), (x, Y, z + h), (x - w, Y, z - h * .25)])
                for q in range(4): s.face((o, o + 1 + q, o + 1 + (q + 1) % 4), GOLD2 if (i + j) % 3 == 0 else c, m)
    def rail(s, a, b, h=0.9, c='#eef0e6', top=None, gap=0.3, post=2.9, w=0.16, m=g(0.1)):
        """a balustrade between two points: foot, turned balusters, hand rail"""
        a, b = V(a), V(b); L = (b - a).length; t = (b - a) / L; top = top or c
        s.beam(a, b, w * 1.3, h * .14, top, m); s.beam(a + V((0, 0, h * .84)), b + V((0, 0, h * .84)), w * 1.3, h * .16, top, m)
        if not s.near:
            s.beam(a + V((0, 0, h * .14)), b + V((0, 0, h * .14)), w * .35, h * .7, tuple(np.array(bl.srgb(c)[:3]) * .5) if isinstance(c, str) else c, m); return
        n = max(1, int(L / gap)); np_ = max(1, round(L / post))
        for i in range(n):
            p = a + t * ((i + .5) * L / n); s.stack([(w * .24, h * .14), (w * .56, h * .4), (w * .24, h * .84)], c, m, 4, p.x, p.y, p.z, cap=False)
        for i in range(np_ + 1):
            p = a + t * (i * L / np_); s.cbox(p.x, p.y, p.z, w * 1.7, w * 1.7, h * 1.04, top, m, 'b')

    # ---- out
    def object(s, name, ao=6.0, samples=40, dark=0.3, warm=(1.06, 0.97, 0.9)):
        me = bpy.data.meshes.new('all'); me.from_pydata(s.v, [], [f[0] for f in s.f]); names = sorted({f[2] for f in s.f})
        for n in names: me.materials.append(bpy.data.materials.get(n) or bl.mat(n, '#%06x' % (zlib.crc32(n.encode()) & 0xffffff)))
        mi = {n: i for i, n in enumerate(names)}; me.polygons.foreach_set('material_index', [mi[f[2]] for f in s.f]); me.polygons.foreach_set('use_smooth', [f[3] for f in s.f]); me.update()
        ob = bpy.data.objects.new('all', me); bpy.context.collection.objects.link(ob)
        lin = {}; col = np.ones((len(me.loops), 4), np.float32); tot = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', tot)
        for f in s.f:
            if f[1] not in lin: lin[f[1]] = bl.srgb(f[1])[:3] if isinstance(f[1], str) else f[1]
        col[:, :3] = np.repeat(np.array([lin[f[1]] for f in s.f], np.float32), tot, 0); lit = np.repeat(np.array([f[2].endswith('0.9') for f in s.f]), tot)
        for o in bpy.context.scene.objects: o.hide_render = o is not ob
        bl.bake_ao_vertex(ob, 'AO', samples, ao); a = np.empty(len(me.loops) * 4, np.float32); me.color_attributes['AO'].data.foreach_get('color', a); a = a.reshape(-1, 4)[:, 0]
        me.color_attributes.remove(me.color_attributes['AO']); k = dark + (1 - dark) * np.clip(a * 1.12, 0, 1) ** 1.15; k = np.round(np.where(lit, 1, k) * 22)[:, None] / 22; col[:, :3] = np.clip(col[:, :3] * k * (np.array(warm) * (1 - k) + k), 0, 1)
        out = []; start = np.cumsum(np.concatenate([[0], tot[:-1]]))
        for tag in sorted({f[4] for f in s.f if f[4] is not None}):  # the copies the game makes itself are left out
            F = [i for i, f in enumerate(s.f) if f[4] == tag]; used = sorted({q for i in F for q in s.f[i][0]}); new = {q: n for n, q in enumerate(used)}; e = bpy.data.meshes.new(name + tag)
            e.from_pydata([s.v[q] for q in used], [], [[new[q] for q in s.f[i][0]] for i in F]); [e.materials.append(bpy.data.materials[n]) for n in names]
            e.polygons.foreach_set('material_index', [mi[s.f[i][2]] for i in F]); e.polygons.foreach_set('use_smooth', [s.f[i][3] for i in F]); e.update(); o = bpy.data.objects.new(name + tag, e); bpy.context.collection.objects.link(o)
            bl.vcolor(o, 'Color').data.foreach_set('color', np.concatenate([col[start[i]:start[i] + tot[i]] for i in F]).ravel()); out.append(o)
        T = lambda t: sum(len(f[0]) - 2 for f in s.f if t(f[4])); print(name, T(lambda t: True), 'triangles,', T(lambda t: t is not None), 'in the file'); bpy.data.objects.remove(ob); return out
