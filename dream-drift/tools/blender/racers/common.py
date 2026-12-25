"""tools/blender/racers/common.py — what the eight racers share: the seat they are modelled on, the skeleton, hands that
really hold a steering wheel, boots, stitches. Everything else is each racer's own (luna.py, bolt.py, …).

The nominal seat: hips at the origin, a wheel in front. The game moves hips, hands and feet to each kart's own seat.
"""
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from sculpt import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
DRAFT = '--draft' in sys.argv      # quick look: small texture, no occlusion, no normal map
DATA = '--data' in sys.argv        # only rewrite the data (style, face, materials) in the finished GLB

WHEEL = dict(center=v3(0, 0.34, 0.51), radius=0.195, tilt=0.62, rim=0.024)   # the middle of the eight karts (tools/blender/karts/*.py)
PEDAL = v3(0.16, -0.11, 0.79)      # left one; the right one is its mirror image


def wheel_frame(tilt=WHEEL['tilt']):
    """columns: right hand side of the picture (+x), up along the wheel, towards the driver"""
    X = v3(1, 0, 0); U = v3(0, math.cos(tilt), math.sin(tilt)); return np.stack([X, U, v3(0, math.sin(tilt), -math.cos(tilt))], 1)


def grip(angle, wheel=WHEEL):
    """left hand at `angle` (radians from the top of the wheel): the point on the rim and its frame (along the rim, outward, towards the driver)"""
    X, U, N = wheel_frame(wheel['tilt']).T; o = math.sin(angle) * X + math.cos(angle) * U; t = -math.cos(angle) * X + math.sin(angle) * U
    return wheel['center'] + wheel['radius'] * o, np.stack([t, o, N], 1).astype(f32)


def bend_limb(a, c, l1, l2, pole):
    """the middle joint of a two-bone limb from a to c"""
    a, c = v3(a), v3(c); d = c - a; L = float(np.linalg.norm(d)); u = d / L; L = min(L, (l1 + l2) * 0.999)
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); p = v3(pole); p = norm(p - u * float(p @ u)); return a + u * x + p * math.sqrt(max(l1 * l1 - x * x, 0))


class Body:
    """the usual skeleton. Lengths in metres; anything can be moved by giving it. Adds the bones to the model and keeps the
    joints as attributes: S E W (left shoulder, elbow, wrist), K A (left knee, ankle), G GF (left grip point and frame)"""
    def __init__(b, m, spine=0.10, chest=0.22, neck=0.42, head=0.48, z=0.0, shoulder=(0.17, 0.36, 0.0), arm=(0.29, 0.28), elbow=(0.75, -0.65, -0.1),
                 angle=1.25, wrist=(-0.015, 0.06, 0.115), leg=(0.38, 0.40), hip=(0.10, 0.02, 0.05), knee=(0.12, 1, 0.1), ankle=(0.16, -0.03, 0.69), lean=0.0, legs=True, wheel=WHEEL, headz=0.0):
        b.m, b.angle, b.wrist = m, angle, wrist
        m.bone('hips', None, (0, 0, z)); m.bone('spine', 'hips', (0, spine, z)); m.bone('chest', 'spine', (0, chest, z + lean * 0.5))
        m.bone('neck', 'chest', (0, neck, z + lean + headz * 0.5)); m.bone('head', 'neck', (0, head, z + lean + headz))
        b.head = m.bpos('head'); b.G, b.GF = grip(angle, wheel); b.S = v3(shoulder) + v3(0, 0, z + lean); b.W = b.G + b.GF @ v3(wrist); b.arm = arm
        b.E = bend_limb(b.S, b.W, *arm, elbow)
        for sd, x in (('L', 1), ('R', -1)):
            s = v3(x, 1, 1); m.bone('arm' + sd, 'chest', b.S * s); m.bone('fore' + sd, 'arm' + sd, b.E * s); m.bone('hand' + sd, 'fore' + sd, b.W * s)
        if legs:
            b.H, b.A = v3(hip) + v3(0, 0, z), v3(ankle); b.K = bend_limb(b.H, b.A, *leg, knee)
            for sd, x in (('L', 1), ('R', -1)):
                s = v3(x, 1, 1); m.bone('leg' + sd, 'hips', b.H * s); m.bone('shin' + sd, 'leg' + sd, b.K * s); m.bone('foot' + sd, 'shin' + sd, b.A * s)
        m.extras['seat'] = dict(center=wheel['center'].tolist(), radius=wheel['radius'], tilt=wheel['tilt'], angle=angle, grip=b.G.tolist(), elbow=list(elbow), foot=PEDAL.tolist())

    def arm_w(b, s=0.02, torso=None):
        """weights of a sleeve: chest → upper arm → forearm → hand"""
        f = [('armL', cap(b.S, b.E, 0.05)), ('foreL', cap(b.E, b.W, 0.05))]
        if torso is not None: f.insert(0, ('chest', torso))
        return soft(f, s)

    def leg_w(b, s=0.03): return soft([('hips', ball(b.H * v3(0.3, 1, 1), 0.1)), ('legL', cap(b.H, b.K, 0.06)), ('shinL', cap(b.K, b.A, 0.06))], s)


def fist(k=1.0, rim=0.03, finger=0.027, thick=1.0, fingers=3, wrist=(-0.015, 0.06, 0.115), cuff=0.050):
    """a left hand closed round the rim, in the grip's frame: x along the rim (up), y away from the wheel's middle, z towards the driver.
    Three fat fingers and a thumb: they still read as fingers from across the road. k scales the hand, not the rim; cuff: how thick the wrist is"""
    r = rim; f = finger * k; w = 0.050 * k * thick; span = f * 2.02 * (fingers - 1); K = r + w * 1.30     # K: the row of knuckles
    s = ball((0, r + w * 0.95, r * 0.4 + 0.024 * k), (max(0.062 * k, span * 0.5 + f * 0.85), w, 0.050 * k)).u(ball((-0.004, r + w * 0.95, 0.055 * k), (0.055 * k, 0.042 * k, 0.045 * k)), 0.03 * k)
    s = s.u(cap((-0.004, r + w * 0.95, 0.06 * k), wrist, 0.042 * k, cuff * k * 0.92), 0.02 * k)
    for i in range(fingers):
        x = (i / (fingers - 1) - 0.5) * span if fingers > 1 else 0; e = 1 - 0.07 * abs(i - (fingers - 1) / 2); q = r + f * 0.90
        s = s.u(tube([(x, K - 0.012 * k, 0.012 * k), (x * 1.02, K, -q * 0.55), (x * 1.02, r + w * 0.45, -q * 1.02), (x, -r * 0.35, -q * 1.02), (x, -q * 0.98, -q * 0.15), (x, -q * 0.70, q * 0.55)], [f * 0.98, f * 1.10 * e, f * 1.04 * e, f * e, f * 0.95 * e, f * 0.80 * e], n=15), 0.0035 * k)
    th = tube([(0.020 * k, r + w * 0.75, 0.055 * k), (0.056 * k, r * 0.7 + 0.014, r + f * 1.05), (0.078 * k, -r * 0.55, r + f * 0.72)], [f * 1.22, f * 1.16, f * 0.98], n=9)
    return s.u(th, 0.008 * k)


def open_hand(k=1.0, finger=0.027, spread=0.34, thick=1.0, fingers=3, cuff=0.050):
    """an open left hand waving, at the wrist's own origin: fingers along +y, palm facing +z, thumb towards −x (inside). Hidden until a gesture needs it"""
    f = finger * k; s = ball((0, 0.078 * k, 0), (0.060 * k, 0.062 * k, 0.034 * k * thick)).u(cap((0, 0.07 * k, 0), (0, 0, 0), 0.042 * k, cuff * k * 0.92), 0.03 * k)
    for i in range(fingers):
        u = (i / (fingers - 1) - 0.5) * 2 if fingers > 1 else 0; a = u * spread; L = (0.100 - 0.012 * abs(u)) * k; x0 = u * 0.040 * k
        p0 = v3(x0, 0.112 * k, 0); d = v3(math.sin(a), math.cos(a), 0)
        s = s.u(tube([p0, p0 + d * L * 0.6 + v3(0, 0, 0.004), p0 + d * L + v3(0, 0, 0.014 * k)], [f * 1.02, f * 1.08, f * 0.96], n=8), 0.006 * k)
    return s.u(tube([(-0.032 * k, 0.050 * k, 0.012 * k), (-0.082 * k, 0.088 * k, 0.022 * k), (-0.104 * k, 0.130 * k, 0.022 * k)], [f * 1.18, f * 1.14, f * 0.98], n=8), 0.010 * k)


def hands(m, b, mat, col, tris=620, k=1.0, open_tris=460, h=0.005, far=0.14, wave=True, bump=None, **kw):
    """both fists on the wheel, and the open pair the game swaps in for waving (bones openL / openR, scaled to nothing until then)"""
    op = {x: kw.pop(x) for x in ('finger', 'thick', 'fingers', 'cuff') if x in kw}; s = fist(k, WHEEL['rim'], wrist=b.wrist, **op).at(b.G, b.GF)
    for sd, x in (('L', 1), ('R', -1)): m.bone('fist' + sd, 'hand' + sd, b.W * v3(x, 1, 1))
    m.part('fist', s, col=col, mat=mat, w=rigid('fistL'), tris=tris, h=h, mirror=True, far=far, bump=bump, **kw)
    if wave:
        for sd, x in (('L', 1), ('R', -1)): m.bone('open' + sd, 'hand' + sd, b.W * v3(x, 1, 1))
        # rests along the forearm, palm turned forward
        d = norm(b.W - b.E); R = frame(np.cross(d, v3(1, 0, 0)), d); R = np.stack([np.cross(d, R[:, 2]), d, R[:, 2]], 1)
        m.part('open', open_hand(k, **op).at(b.W, R), col=col, mat=mat, w=rigid('openL'), tris=open_tris, h=h, mirror=True, far=0, solid=False, bump=bump, dens=kw.get('dens', 1) * 0.8)
        m.extras['open'] = R.T.round(4).tolist()


def boot(b, k=1.0, sole=0.022, tall=0.13, toe=1.0):
    """a chunky left boot standing on the pedal: (upper, sole) in place"""
    d = norm(PEDAL - v3(0, 0, 0.0) - b.A + v3(0, 0.02, 0.10)); up = norm(b.K - b.A); R = np.stack([v3(1, 0, 0), norm(np.cross(d, v3(1, 0, 0)) * 1), d], 1).astype(f32)
    # foot frame: x left, y up out of the instep, z towards the toe
    z = norm(v3(0.05, 0.42, 0.9)); x = norm(np.cross(v3(0, 1, 0), z)); y = np.cross(z, x); R = np.stack([x, y, z], 1).astype(f32); o = b.A
    up_l = R.T @ up
    foot = ball((0, -0.035 * k, 0.065 * k), (0.072 * k, 0.062 * k, 0.12 * k)).u(ball((0, -0.03 * k, 0.12 * k * toe), (0.078 * k, 0.066 * k, 0.075 * k)), 0.03 * k).u(cap((0, -0.02 * k, 0), up_l * tall * k, 0.066 * k, 0.074 * k), 0.035 * k)
    foot = foot & half((0, -0.075 * k, 0), (0, -1, 0))
    def out(P): return P
    so = ball((0, -0.08 * k, 0.065 * k), (0.082 * k, 0.05 * k, 0.142 * k)) & box((0, -0.08 * k, 0.06 * k), (0.2, sole * k, 0.3), 0.008)
    return foot.at(o, R), so.at(o, R), R


def stitches(P, d, along_, pitch=0.022, width=0.0035, dash=0.6):
    """a dashed seam: 1 on the thread. d = signed distance to the line, along_ = metres along it"""
    return (np.abs(d) < width) * ((along_ / pitch) % 1 < dash)


def shag(P, row=0.09, n=22, seed=0, c=(0, 0, 0), jag=0.62):
    """a shaggy coat as rows of pointed locks lying over each other like shingles: 0 … 1 = how far the hair stands out here.
    n locks go round the vertical axis through c, every `row` metres a new row; use it in disp(), bump and the colour alike"""
    q = P - v3(c); y = q[:, 1] / row; i = np.floor(y); v = y - i; h = _h1(i + seed); a = (np.arctan2(q[:, 0], q[:, 2]) / (2 * math.pi) * n + 0.5 * (i % 2) + h * 0.35)
    j = np.floor(a); w = 1 - np.abs(2 * (a - j) - 1); r = _h1(i * 17 + (j % n) * 3 + seed + 5); t = v - jag * (1 - w) * (0.75 + 0.5 * r)
    return np.where(t >= 0, 1 - 0.85 * np.clip(t, 0, 1), 0.10 * (1 + t)).astype(f32)
def _h1(i): x = np.sin(i * 127.1 + 11.7) * 43758.5453; return x - np.floor(x)


def right(shape_, w):
    """a part made on the left, wanted only on the right: (mirrored shape, weights on the bones …R)"""
    return shape_.flip(), (lambda P: {(b[:-1] + 'R' if b.endswith('L') else b): x for b, x in w(P * v3(-1, 1, 1)).items()})


def lock(pts, r, flat=0.6, up=(0, 1, 0), n=9, peak=0.35):
    """a pointed tuft of hair or fur through pts, thickest (r) at `peak` of its length"""
    m = len(pts); ts = np.linspace(0, 1, m); f = [r * max(0.03, math.sin(math.pi * t ** (math.log(0.5) / math.log(peak))) ** 0.8) if t > peak * 0.6 else r * 0.9 for t in ts]
    return tube(pts, f, n=n, flat=flat, up=up)


class Strand:
    """a clean lock of hair as a ready mesh: an oval through pts with grooves running along it, pointed where r goes to 0.
    lobes: ridges round it · deep: how deep the grooves cut · twist: turns (radians) from one end to the other · r: radii at pts · id: any number.
    **s.part goes into m.part(…): the mesh and, per vertex, A = (0…1 along, 0 in a groove … 1 on a ridge, id, round 0…1, direction xyz)"""
    def __init__(s, pts, r, flat=0.55, up=(0, 1, 0), lobes=4, deep=0.16, per=4, n=16, twist=0.0, id=0.0, coarse=False):
        s.coarse = Strand(pts, np.asarray(r, f32) * 1.12, flat, up, 3, 0.0, 1, 3, 0.0, id) if coarse else None                 # nine triangles, for the distant model
        C = spline(pts, n); R = np.maximum(spline(r, n)[:, 0], 8e-4); T = norm(np.gradient(C, axis=0)); seg = lobes * per; t = np.linspace(0, 1, n)
        ups = np.broadcast_to(v3(up), C.shape) if np.ndim(up) == 1 else spline(up, n); Y = norm(ups - (ups * T).sum(1)[:, None] * T); X = np.cross(Y, T)
        a0 = np.arange(seg) * 2 * math.pi / seg; g = np.abs(np.sin(lobes * a0 / 2)) ** 0.8; a = a0[None] + (twist * (t - 0.5))[:, None]; rho = (1 - deep * (1 - g))[None] * R[:, None]
        V = C[:, None] + (np.cos(a) * rho)[..., None] * X[:, None] + (np.sin(a) * rho * flat)[..., None] * Y[:, None]
        F = []; k = np.arange(seg); k1 = (k + 1) % seg
        for i in range(n - 1): b, d = i * seg, (i + 1) * seg; F += [np.stack([b + k, b + k1, d + k1], 1), np.stack([b + k, d + k1, d + k], 1)]
        V = V.reshape(-1, 3).astype(f32); F = np.concatenate(F).astype(np.int64); N = _vn(V, F); ctr = np.repeat(C, seg, 0)
        if ((V - ctr) * N).sum() < 0: F = F[:, ::-1]; N = -N
        F = F[np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > (8e-4 if lobes * per < 4 else -1)]                       # (the collapsed ones at the tip)
        tip = np.repeat(R, seg) < 2e-3; N[tip] = np.repeat(T * np.where(t < 0.5, -1, 1)[:, None], seg, 0)[tip]
        s.mesh = (V, F, N.astype(f32)); s.curve = C
        s.attr = np.concatenate([np.repeat(t, seg)[:, None], np.tile(g, n)[:, None], np.full((len(V), 1), id), np.tile(a0 / (2 * math.pi), n)[:, None], np.repeat(T, seg, 0)], 1).astype(f32); s._part()
    def _part(s):
        s.part = dict(mesh=s.mesh, attr=s.attr, flow=lambda P, A: A[:, 4:7])
        if s.coarse is not None: s.part['coarse'] = (s.coarse.mesh, s.coarse.attr)


class Locks(Strand):
    """several strands as one part"""
    def __init__(s, *L): s.coarse = Locks(*[x.coarse for x in L]) if all(x.coarse is not None for x in L) else None; s.mesh = join(*[x.mesh for x in L]); s.attr = np.concatenate([x.attr for x in L]); s._part()


def surface(sdf, o, d, far=1.0):
    """where a ray from o along d leaves the shape: (point, normal)"""
    o, d = v3(o), norm(v3(d)); t = np.linspace(0, far, 240).astype(f32); q = o + t[:, None] * d; f = sdf(q); i = np.flatnonzero(f < 0); i = int(i[-1]) if len(i) else 0; a, b = t[i], t[min(i + 1, 239)]
    for _ in range(12):
        m = (a + b) / 2
        if sdf((o + m * d)[None])[0] < 0: a = m
        else: b = m
    p = (o + a * d).astype(f32); return p, norm(grad(sdf, p[None], 0.01))[0]


def tuft(p, n, d, L, w, lift=0.055, curl=0.03, lobes=3, per=3, seg=6, thick=0.42, id=0.0, sink=0.03):
    """one soft lock of a coat: grows out of the point p (normal n), lies along d, its tip stands off again"""
    d = norm(v3(d) - n * float(v3(d) @ n)); q = [p - n * sink - d * L * 0.10, p + d * L * 0.22 + n * lift * 0.75, p + d * L * 0.62 + n * lift, p + d * L + n * (lift * 0.55 + curl)]
    return Strand(q, [w * 0.62, w * 1.0, w * 0.74, 0.0], flat=thick, up=n, lobes=lobes, deep=0.20, per=per, n=seg, id=id, coarse=True)


def _vn(V, F):
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], fn)
    return norm(n)


def out(name): return os.path.join(ROOT, 'assets/racers', name + '.glb')


def finish(m, **kw):
    """build (or, with --data, only refresh the numbers), honouring --draft"""
    if DATA: return patch_extras(out(m.name), {**m.extras, 'mats': [x[1] for x in m.mats], 'matNames': [x[0] for x in m.mats]})
    if DRAFT: m.tex, m.normal, m.ss = 512, 512, 1; kw.setdefault('ao', False)
    for a in sys.argv:
        if a.startswith('--out='): return m.build(a[6:], **kw)
    return m.build(out(m.name), **kw)
