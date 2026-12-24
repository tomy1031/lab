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


def fist(k=1.0, rim=0.03, finger=0.024, thick=1.0, fingers=4):
    """a left hand closed round the rim, in the grip's frame: x along the rim (up), y away from the wheel's middle, z towards the driver.
    k scales the hand, not the rim"""
    r = rim; f = finger * k; w = 0.052 * k * thick
    palm = ball((0, r + w * 0.95, r * 0.4 + 0.022 * k), (0.066 * k, w, 0.05 * k)).u(ball((-0.004, r + w * 0.95, 0.055 * k), (0.055 * k, 0.042 * k, 0.045 * k)), 0.03 * k)
    s = palm; span = 0.108 * k
    for i in range(fingers):
        x = (i / (fingers - 1) - 0.5) * span if fingers > 1 else 0; e = 1 - 0.10 * abs(i - 1.2)
        q = r + f * 0.92
        s = s.u(tube([(x, r + w * 1.25, 0.006 * k), (x, r + w * 0.8, -q * 0.9), (x, 0.004, -q * 1.12), (x, -q * 0.98, -q * 0.45), (x, -q * 0.92, q * 0.32)], [f * 1.05, f * 1.1 * e, f * 1.05 * e, f * e, f * 0.86 * e], n=12), 0.007 * k)
    thumb = tube([(0.028 * k, r + w * 0.7, 0.05 * k), (0.062 * k, r * 0.6 + 0.012, r + f * 1.05), (0.085 * k, -r * 0.7, r + f * 0.62)], [f * 1.3, f * 1.25, f * 1.02], n=8)
    return s.u(thumb, 0.012 * k)


def open_hand(k=1.0, finger=0.024, spread=0.26, thick=1.0, fingers=4):
    """an open left hand waving, at the wrist's own origin: fingers along +y, palm facing +z, thumb towards −x (inside). Hidden until a gesture needs it"""
    f = finger * k; s = ball((0, 0.075 * k, 0), (0.062 * k, 0.07 * k, 0.034 * k * thick))
    for i in range(fingers):
        u = (i / (fingers - 1) - 0.5) * 2 if fingers > 1 else 0; a = u * spread; L = (0.09 - 0.014 * abs(u - 0.0)) * k; x0 = u * 0.044 * k
        p0 = v3(x0, 0.115 * k, 0); d = v3(math.sin(a), math.cos(a), 0)
        s = s.u(tube([p0, p0 + d * L * 0.6 + v3(0, 0, 0.004), p0 + d * L + v3(0, 0, 0.014 * k)], [f * 1.1, f * 1.08, f * 0.95], n=7), 0.010 * k)
    return s.u(tube([(-0.035 * k, 0.045 * k, 0.012 * k), (-0.085 * k, 0.085 * k, 0.022 * k), (-0.108 * k, 0.125 * k, 0.022 * k)], [f * 1.3, f * 1.2, f], n=7), 0.014 * k)


def hands(m, b, mat, col, tris=620, k=1.0, open_tris=460, h=0.005, far=0.14, wave=True, bump=None, **kw):
    """both fists on the wheel, and the open pair the game swaps in for waving (bones openL / openR, scaled to nothing until then)"""
    op = {x: kw.pop(x) for x in ('finger', 'thick', 'fingers') if x in kw}; s = fist(k, WHEEL['rim'], **op).at(b.G, b.GF)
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


def out(name): return os.path.join(ROOT, 'assets/racers', name + '.glb')


def finish(m, **kw):
    """build (or, with --data, only refresh the numbers), honouring --draft"""
    if DATA: return patch_extras(out(m.name), {**m.extras, 'mats': [x[1] for x in m.mats], 'matNames': [x[0] for x in m.mats]})
    if DRAFT: m.tex, m.normal, m.ss = 512, 512, 1; kw.setdefault('ao', False)
    for a in sys.argv:
        if a.startswith('--out='): return m.build(a[6:], **kw)
    return m.build(out(m.name), **kw)
