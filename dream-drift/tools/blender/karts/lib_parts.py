"""tools/blender/karts/lib_parts.py — the kart kit, part 2: ready-made car parts (tyres, rims, pipes, lamps, seats, engines, suspension …).
Every function returns one object (or a list) modelled round its own origin in kart space; place it with Kart.add(at=, rot=, mirror=)."""
import math
import numpy as np
from lib import *

# ------------------------------------------------------------------------------------------------- wheels
# model round the origin, axle along x, the outside faces +x


def tyre(R, W, rim_r, seg=28, round_=0.3, color='#34343b', knobs=None, white=None, bulge=0.012, inside=False):
    """a tyre with rounded shoulders. rim_r: radius of the rim opening; round_: shoulder radius as a share of W; white: colour of a
    white-wall band. Its texture strips (tread, both side walls) are laid out so that Painter.tyre() can draw tread and lettering.
    knobs: dict(n, h, rows) → blocks of rubber standing on the tread (off-road tyres)"""
    h = W / 2; r = W * round_
    side = [(h * 0.80, rim_r), (h * 0.98, rim_r + (R - rim_r) * 0.13), (h + bulge, rim_r + (R - rim_r) * 0.50), (h * 0.985, R - r * 0.75)]
    sh = [(h - r * (1 - math.cos(a)) * 0.95, R - r * 0.75 + r * 0.75 * math.sin(a)) for a in (rad(35), rad(65))]
    crown = [(h * 0.42, R + 0.005)]
    pr = side + sh + crown            # from the rim out to the middle of the tread, +x side
    inn = pr if inside else pr[2:]            # the side that faces the kart ends at half height unless inside=True
    full = [(-x, y) for x, y in inn] + pr[::-1]  # -x rim → over the tread → +x rim
    rub = M('rubber', color)
    o = lathe(full, rub, n=seg, axis='x')
    # strips: u = along the circumference, v = across. Tread: repeats every quarter turn; side walls: every half turn
    me = o.data; uv = me.uv_layers.new(name='UVMap'); m = len(full)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(full), axis=0).T))]; sv = float(s[m - 1] - s[m - len(side)])
    ns = len(side); ni = len(inn) - len(pr) + ns; q4, q2 = max(1, seg // 4), max(1, seg // 2)
    for p in me.polygons:
        idx = [me.loops[l].vertex_index for l in p.loop_indices]
        rows = [i // seg for i in idx]; cols = [i % seg for i in idx]
        lo = min(rows); wrap = max(cols) - min(cols) > 1
        cols = [c + seg if wrap and c == 0 else c for c in cols]
        inner = lo < ni - 1; outer = lo >= m - ns
        rep = q2 if (inner or outer) else q4
        base = (min(cols) // rep) * rep
        for l, i, c in zip(p.loop_indices, rows, cols):
            u = (c - base) / seg * 2 * math.pi * (R * 0.8 if (inner or outer) else R)
            v = s[m - 1] - s[i] if outer else sv + s[i] - s[ni - 1] if inner else s[i] - s[ni - 1]   # both side walls share one strip, rim at v = 0
            uv.data[l].uv = (u + (0 if (inner or outer) else 50), v)
    o['uv'] = 'own'; o['tyre'] = json.dumps(dict(R=R, W=W, rim=rim_r, side=sv, across=float(s[m - ns] - s[ni - 1])))
    if white:
        w = M('enamel', white, tex=True, coat=0.4)
        paint_faces(o, w, lambda c, n: abs(n.x) > 0.75 and math.hypot(c.y, c.z) < rim_r + (R - rim_r) * 0.52)
    parts = [o]
    if not inside: parts.append(lathe([(-h * 0.72, 0), (-inn[0][0], inn[0][1])], M('dark', '#1d1e25'), seg))  # the back of the wheel
    if knobs:
        n, hh, rows = knobs['n'], knobs.get('h', 0.03), knobs.get('rows', 2)
        kn = M('rubber', color, tex=False)
        for i in range(n):
            for j in range(rows):
                a = 360 / n * (i + 0.5 * (j % 2))
                b = rbox((W * 0.54, hh * 2, 2 * math.pi * R / n * 0.50), kn, 0); sx = -1 if j % 2 else 1
                for v in b.data.vertices:  # the outer end follows the shoulder, the block runs slantwise like an arrow
                    if v.co.x > 0: v.co.y -= r * (0.42 if v.co.y > 0 else 0.95); v.co.z += 0.035
                    elif v.co.y > 0: v.co.z *= 0.8
                drop_faces(b, lambda c, n: c.y < -hh * 0.5 and n.y < -0.5); move(b, (W * 0.275, R - 0.004, 0))
                if sx < 0: move(b, scale=(-1, 1, 1))
                move(b, rot=(a, 0, 0)); parts.append(b)
    return join(parts) if len(parts) > 1 else o


def rim(r, W, style='five', mat=None, hub=None, lip=None, depth=0.05, seg=28, spokes=5, face=0.36):
    """a wheel rim of radius r for a tyre of width W. style: 'five' (fat spokes), 'star' (a star plate), 'disc' (smooth cover),
    'steelie' (dish with round holes), 'wire' (thin spokes), 'wood' (cart wheel). face: x position of the face as a share of W"""
    mat = mat or M('gold'); lip = lip or M('chrome'); hub = hub or M('chrome'); dk = M('dark')
    x = W * face; out = []
    # barrel + rolled lip
    if style in ('five', 'wire', 'wood', 'star'): out.append(lathe([(x - depth * 1.6, 0), (x - depth * 1.6, r * 0.86), (W * 0.40, r * 0.93)], dk, seg))
    out.append(lathe([(W * 0.40, r * 0.93), (W * 0.47, r * 0.985), (W * 0.40, r * 1.07)], lip, seg))
    if style in ('five', 'wire', 'wood'):
        n = spokes; w0, w1, th = dict(five=(0.36, 0.25, 0.05), wire=(0.07, 0.05, 0.02), wood=(0.2, 0.26, 0.05))[style]
        for i in range(n):
            s = rbox((th, r * 0.80, r * w0 * 1.2), mat, 0.012 if style != 'wire' else 0, 1, taper=(0.6, w1 / w0))
            move(s, (x - 0.012, r * 0.53, 0)); move(s, rot=(360 / n * i, 0, 0)); out.append(s)
        out.append(lathe([(x - 0.02, r * 0.34), (x + 0.02, r * 0.32), (x + 0.03, r * 0.2), (x + 0.03, 0)], mat, seg // 2))
    elif style == 'star':
        s = plate(smooth_outline(star_outline(r * 0.98, r * 0.50, 5, 90), r * 0.13, 2), 0.05, mat, 0.016, 1, crown=0.045)
        drop_faces(s, lambda c, n: n.z < -.5); move(s, (0, 0, 0), (0, 90, 0)); move(s, (x + 0.005, 0, 0)); out.append(s)
    elif style in ('disc', 'steelie'):
        d = depth
        out.append(lathe([(W * 0.42, r * 0.94), (x + 0.012, r * 0.86), (x - d * 0.1, r * 0.7), (x, r * 0.42), (x + 0.026, r * 0.26)] + ([] if hub else [(x + 0.03, 0)]), mat, seg))
        if style == 'steelie':
            for i in range(spokes):
                h = lathe([(x + 0.004, r * 0.115), (x + 0.0045, 0)], dk, 10); move(h, (0, r * 0.6, 0)); move(h, rot=(360 / spokes * i, 0, 0)); out.append(h)
    if hub:
        out.append(lathe([(x + 0.016, r * 0.27), (x + 0.050, r * 0.21), (x + 0.068, 0)], hub, 12))
    # wheel nuts
    if style in ('five', 'steelie'):
        for i in range(5):
            b = lathe([(x + 0.02, r * 0.055), (x + 0.044, r * 0.045), (x + 0.045, 0)], M('steel'), 5); move(b, (0, r * 0.28, 0)); move(b, rot=(72 * i + 36, 0, 0)); out.append(b)
    return join(out)


def brake(r, x, color='#ff5a2b'):
    """a brake disc (add it to the wheel) and its caliper (Kart.wheel(caliper=…): it does not turn)"""
    disc = lathe([(x - 0.012, r * 0.35), (x - 0.012, r), (x + 0.012, r), (x + 0.012, r * 0.35)], M('steel'), 24)
    cal = rbox((0.07, r * 0.5, r * 0.75), M('plastic', color, rough=0.35), 0.015, 1, at=(x, r * 0.55, -r * 0.55), rot=(-45, 0, 0))
    return disc, cal


# ------------------------------------------------------------------------------------------------- bars, pipes, springs
def exhaust(points, r, mat=None, lip=None, flare=1.25, n=12, seg=8, bore=0.16, tip_len=0.12, band=None, core=None):
    """a pipe along points whose LAST point is the mouth: polished pipe, flared rolled tip, a real bore with a glowing core.
    Returns (object, mouth position, direction)"""
    mat = mat or M('chrome'); lip = lip or mat
    P = curve(points, seg); d = P[-1] - P[-2]; d /= np.linalg.norm(d)
    body = tube(P, r, mat, n=n, caps=False)
    if hasattr(r, '__len__'): r = r[-1]
    R = r * flare
    t = lathe([(-tip_len, r * 1.0), (-0.03, R * 0.99), (0.0, R * 1.03), (0.004, R * 0.90), (-0.02, R * 0.80)], lip, n + 2, axis='z')
    inside = lathe([(-0.02, R * 0.80), (-bore, R * 0.70)], M('dark', '#17181d'), n, axis='z')
    glow = lathe([(-bore * 0.92, R * 0.73), (-bore * 0.75, 0)], core or M('pipe'), n, axis='z')
    parts = [t, inside, glow]
    if band: parts.append(lathe([(-tip_len * 1.35, r * 1.12), (-tip_len * 1.1, r * 1.16), (-tip_len * 0.95, r * 1.12)], band, n, axis='z'))
    e = V(P[-1])
    for o in parts: aim(o, e, e + V(d))
    return join([body] + parts), tuple(P[-1]), tuple(d)


def coil(L, R=0.055, r=0.012, turns=4, mat=None, n=3, per=6):
    """a coil spring with its damper, hanging down from the origin along -y (length L)"""
    mat = mat or M('plastic', '#ff3b30', rough=0.35)
    t = np.linspace(0, 1, turns * per + 1)
    s = tube(np.c_[R * np.cos(t * turns * 2 * np.pi), -L * (0.12 + 0.74 * t), R * np.sin(t * turns * 2 * np.pi)], r, mat, n=n)
    d1 = lathe([(0, 0), (-0.0, R * 0.5), (-L * 0.5, R * 0.5)][::-1], M('steel'), 7, axis='y'); d2 = lathe([(-L, R * 0.3), (-L * 0.45, R * 0.3)], M('chrome'), 6, axis='y')
    c = [lathe([(-L * 0.10, R * 1.2), (-L * 0.06, R * 1.15), (-L * 0.05, 0)], M('plastic', '#3a3d49'), 9, axis='y'), lathe([(-L * 0.89, 0), (-L * 0.87, R * 1.2), (-L * 0.85, R * 1.15)], M('plastic', '#3a3d49'), 9, axis='y')]
    return join([s, d1, d2] + c)


def wishbone(inner, hub, r=0.022, mat=None, spread=0.16, rise=0.055):
    """upper and lower A-arm from the chassis (inner) to the wheel (hub)"""
    mat = mat or M('steel'); i, h = V(inner), V(hub); out = []
    for dy in (-rise, rise):
        for dz in (-spread, spread): out.append(tube([i + V((0, dy, dz)), h + V((0, dy * 0.8, dz * 0.12))], r, mat, n=6))
    out.append(rbox((0.05, rise * 2 + 0.09, 0.11), M('cast'), 0.012, 1, at=tuple(h)))
    out.append(tube([i, h], r * 0.9, M('dark'), n=6))
    return join(out)


# ------------------------------------------------------------------------------------------------- lamps and small things
def lamp(r, kind='head', bezel=None, depth=0.07, seg=16, ring=0.18, dome=0.35, glow=None, segments=None, lens=False):
    """a round lamp facing +z, centre of its rim at the origin: housing ring, reflector, glowing core and (lens=True) a clear cover"""
    bez = bezel or M('chrome'); g = glow or M(kind)
    out = [lathe([(-depth, r * 0.9), (-0.012, r * (1 + ring)), (0.014, r * (1 + ring * 0.75)), (-0.004, r)], bez, seg, axis='z')]
    if kind == 'head':
        out.append(lathe([(-0.004, r), (-0.036, r * 0.55)], M('chrome', '#fff6e0'), seg, axis='z'))
        out.append(lathe([(-0.036, r * 0.64), (-0.008, r * 0.42), (0.008, 0)], g, max(8, seg - 4), axis='z'))
    else:
        d = r * dome
        out.append(lathe([(-0.004, r), (d * 0.60, r * 0.76), (d, 0)], g, seg, axis='z'))
        if segments:  # a dark ring that splits the lens
            out.append(lathe([(d * 0.66, r * 0.64), (d * 0.95, r * 0.56), (d * 0.86, r * 0.45)], segments, seg, axis='z'))
    if lens: out.append(lathe([(0.004, r * 0.99), (0.026, r * 0.7), (0.042, 0)], M('glass'), seg, axis='z'))
    return join(out)


def bolts(points, normal, r=0.014, mat=None, h=0.008, n=6):
    """a row of domed bolt heads at points, facing `normal` (one for all, or one each)"""
    mat = mat or M('steel'); out = []
    for i, p in enumerate(points):
        nn = normal[i] if hasattr(normal[0], '__len__') else normal
        b = lathe([(0, r), (h * 0.7, r * 0.8), (h, 0)], mat, n, axis='z'); aim(b, p, V(p) + V(nn)); out.append(b)
    return join(out)


def number_plate(w=0.34, h=0.16, frame=None, face='#fff7e8'):
    """facing -z (read from behind); the face gets texture space: Painter.plate(name, text)"""
    f = plate(smooth_outline([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], 0.025), 0.022, frame or M('chrome'), 0.006, 1)
    s = ob([(-x, y, -0.0118) for x, y in smooth_outline([(-w * 0.46, -h * 0.42), (w * 0.46, -h * 0.42), (w * 0.46, h * 0.42), (-w * 0.46, h * 0.42)], 0.02)][::1], [tuple(range(16))], M('enamel', face, tex=True, coat=0.3))
    return f, s


def tow_hook(mat=None, r=0.05):
    mat = mat or M('plastic', '#ffcf3a', rough=0.4)
    a = np.radians(np.linspace(-150, 110, 12))
    return tube(np.c_[np.zeros(12), r * np.sin(a) - r, -r * np.cos(a) - r], 0.016, mat, n=6)


def mirror(stalk=(0.10, 0.10), r=0.06, mat=None, glass=None):
    """a wing mirror on the left side: foot at the origin, the glass looks back"""
    mat = mat or M('chrome')
    s = tube([(0, 0, 0), (stalk[0] * 0.6, stalk[1] * 0.5, 0), (stalk[0], stalk[1], 0)], 0.011, mat, n=5, seg=5)
    b = lathe([(-0.018, 0), (-0.016, r * 0.86), (0, r), (0.03, r * 0.72), (0.045, 0)], mat, 14, axis='z')
    g = lathe([(-0.0185, r * 0.8), (-0.019, 0)][::-1], glass or M('chrome', '#cfe9ff'), 14, axis='z')
    for o in (b, g): move(o, (stalk[0], stalk[1] + r * 0.4, 0))
    return join([s, b, g])


def grille(outline, frame, bars=None, depth=0.05, n=7, vertical=True, r=0.012, back=None, frame_r=0.02):
    """a radiator grille in the x-y plane facing +z: outline [(x, y)], a frame tube, a dark back and bars"""
    P = np.array(outline); out = [tube([(x, y, 0) for x, y in outline], frame_r, frame, n=8, closed=True)]
    b = ob([(x, y, -depth) for x, y in outline], [tuple(range(len(outline)))], back or M('dark', '#14151a'))
    if b.data.polygons[0].normal.z < 0: b.data.flip_normals()
    out.append(b)
    lo, hi = P.min(0), P.max(0); ax = 0 if vertical else 1
    for q in np.linspace(lo[ax], hi[ax], n + 2)[1:-1]:
        ys = []
        for a, c in zip(P, np.roll(P, -1, 0)):
            if (a[ax] - q) * (c[ax] - q) < 0: ys.append(a[1 - ax] + (c[1 - ax] - a[1 - ax]) * (q - a[ax]) / (c[ax] - a[ax]))
        if len(ys) >= 2:
            e = [(q, min(ys), -0.012), (q, max(ys), -0.012)] if vertical else [(min(ys), q, -0.012), (max(ys), q, -0.012)]
            out.append(tube(e, r, bars or frame, n=5, caps=False))
    return join(out)


def steering_wheel(r=0.2, rim_mat=None, spoke_mat=None, hub_mat=None, thick=0.022, spokes=(90, 210, 330), seg=26, flat=False):
    """as the driver sees it (z towards the driver)"""
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    y = r * np.sin(a)
    if flat: y = np.maximum(y, -r * 0.72)
    out = [tube(np.c_[r * np.cos(a), y, np.zeros(seg)], thick, rim_mat or M('leather', '#2a2430', tex=False), n=6, closed=True)]
    for s in spokes:
        c, q = math.cos(rad(s)), math.sin(rad(s))
        e = r * (0.98 if not (flat and q < -0.6) else 0.72)
        out.append(tube([(c * r * 0.16, q * r * 0.16, -0.02), (c * e, q * e, 0)], [thick * 0.95, thick * 0.6], spoke_mat or M('steel'), n=6, squash=0.5, up=(0, 0, 1)))
    out.append(lathe([(-0.05, r * 0.2), (0.0, r * 0.29), (0.018, r * 0.25), (0.024, 0)], hub_mat or M('paint', tex=False), 14, axis='z'))
    out.append(tube([(0, 0, -0.03), (0, 0, -0.3)], r * 0.12, M('dark'), n=8))
    return join(out)


# ------------------------------------------------------------------------------------------------- seats
def bucket_seat(w=0.6, h=0.62, d=0.5, back=-14, mat=None, side=None, piping=None, shell=None, bolster=0.09, head=False, puff=1.1):
    """a padded bucket seat: cushion, back and rolled bolsters in a hard shell. Origin: middle of the cushion's top at the back
    (where the hips go); back: degrees the backrest leans back. Cushion and back get texture space (names …quilt)"""
    mat = mat or M('leather'); side = side or mat; out = []; t = 0.13
    out.append(pillow((w * 0.86, t, d), mat, at=(0, -t * 0.42, d * 0.42), rot=(-4, 0, 0), puff=puff, n=2))
    b = [pillow((w * 0.84, h, t), mat, at=(0, h * 0.47, 0), puff=puff, n=2)]
    # the rolled edge: up one side, round the top, down the other
    k = [(-w / 2, 0.02), (-w / 2 * 1.04, h * 0.5), (-w / 2 * 0.86, h * 0.88), (0, h * 1.02), (w / 2 * 0.86, h * 0.88), (w / 2 * 1.04, h * 0.5), (w / 2, 0.02)]
    b.append(tube([(x, y, 0.035) for x, y in k], [bolster * 0.8, bolster, bolster * 0.95, bolster * 0.7, bolster * 0.95, bolster, bolster * 0.8], side, n=8, seg=15))
    sh = [(x * 1.06, y * 1.02) for x, y in superring(w * 0.53, h * 0.56, h * 0.5, 3.2, 4, 18)]
    b.append(move(plate([(x, y + h * 0.5) for x, y in sh], 0.05, shell or M('plastic'), 0.02, 1, crown=0.03), (0, 0, -t * 0.42)))
    if piping: b.append(tube([(x * 1.02, y, 0.035 - bolster * 0.72) for x, y in k], 0.011, piping, n=4, seg=16))
    if head: b.append(pillow((w * 0.46, 0.17, 0.12), side, at=(0, h * 1.14, 0.01), puff=puff))
    for o in b: move(o, rot=(back, 0, 0))
    out += b
    for s in (-1, 1):
        out.append(tube([(s * w * 0.47, 0.0, 0.02), (s * w * 0.49, 0.035, d * 0.4), (s * w * 0.42, -0.01, d * 0.86)], [bolster * 0.8, bolster * 0.8, bolster * 0.55], side, n=8, seg=6))
    return join(out)


# ------------------------------------------------------------------------------------------------- engines
def v8(w=0.6, h=0.4, d=0.56, block=None, covers=None, trumpets=None, stacks=4, stack_h=0.24, pulley=None, belt=True):
    """a V8 seen as a toy sees it: block, two banks with ribbed valve covers, intake with `stacks` trumpets a side, pulleys and a belt in
    front. Origin: bottom centre, front +z"""
    block = block or M('cast'); covers = covers or M('paint', '#ffd23f', tex=False); trumpets = trumpets or M('chrome'); out = []
    out.append(rbox((w * 0.5, h * 0.62, d * 0.94), block, 0.02, 1, at=(0, h * 0.31, 0), taper=(0.9, 1)))
    out.append(rbox((w * 0.62, h * 0.16, d * 0.86), M('dark'), 0.015, 1, at=(0, h * 0.08, 0)))
    for s in (-1, 1):
        a = s * -42
        bank = [rbox((w * 0.30, h * 0.42, d * 0.92), block, 0.015, 1, at=(0, h * 0.52, 0)),
                rbox((w * 0.27, h * 0.16, d * 0.90), covers, 0.025, 1, at=(0, h * 0.78, 0), taper=(0.75, 0.96))]
        for i in range(5): bank.append(rbox((w * 0.17, 0.014, 0.022), trumpets, 0, at=(0, h * 0.865, (i - 2) * d * 0.16)))
        for o in bank: move(o, rot=(0, 0, a)); move(o, (s * 0.01, h * 0.16, 0))
        out += bank
        for i in range(stacks):
            z = (i - (stacks - 1) / 2) * d * 0.225
            t = lathe([(0, 0.030), (stack_h * 0.70, 0.033), (stack_h, 0.064), (stack_h * 0.80, 0.033)], trumpets, 10, axis='y')
            c = lathe([(stack_h * 0.80, 0.034), (stack_h * 0.801, 0)], M('dark'), 6, axis='y')
            for o in (t, c): move(o, rot=(0, 0, s * -16)); move(o, (s * w * 0.105, h * 0.88, z)); out.append(o)
    out.append(rbox((w * 0.42, h * 0.16, d * 0.92), M('steel'), 0.02, 1, at=(0, h * 0.84, 0)))
    if belt:
        P = [(0, h * 0.2, 0.075), (w * 0.24, h * 0.62, 0.05), (-w * 0.18, h * 0.72, 0.045)]; z = d * 0.5
        for x, y, r in P: out.append(move(lathe([(-0.02, 0), (-0.02, r), (-0.008, r * 0.86), (0.008, r * 0.86), (0.02, r), (0.012, 0)], pulley or M('steel'), 10, axis='z'), (x, y, z + 0.02)))
        out.append(tube([(P[0][0] - 0.05, P[0][1] - 0.05, z + .02), (P[0][0] + 0.07, P[0][1] - 0.03, z + .02), (P[1][0] + 0.05, P[1][1], z + .02), (P[1][0], P[1][1] + 0.052, z + .02), (P[2][0], P[2][1] + 0.047, z + .02), (P[2][0] - 0.047, P[2][1], z + .02)], 0.012, M('rubber', '#1c1c20', tex=False), n=4, seg=14, closed=True))
    return join(out)


# ------------------------------------------------------------------------------------------------- body work
def arch(R, W, t, a0=10, a1=170, mat=None, n=14, flat=0.0, lip=0.03):
    """a mudguard: a curved shell round the x axis (radius R inside, width W, thickness t) from angle a0 (0 = front, 90 = up) to a1,
    with rolled edges. Origin: wheel centre. flat: how much its ends straighten out"""
    s = [(-W / 2, -lip), (-W / 2, t * 0.6), (-W / 2 + t * 0.6, t), (W / 2 - t * 0.6, t), (W / 2, t * 0.6), (W / 2, -lip), (W / 2 - t * 0.7, -lip), (W / 2 - t * 0.7, 0), (-W / 2 + t * 0.7, 0), (-W / 2 + t * 0.7, -lip)]
    m = len(s); vs = []
    for a in np.radians(np.linspace(a0, a1, n)):
        k = R * (1 + flat * abs(math.cos(a)) ** 3)
        vs += [(x, (k + h) * math.sin(a), (k + h) * math.cos(a)) for x, h in s]
    fs = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)]
    fs += [tuple(range(m))[::-1], tuple(range((n - 1) * m, n * m))]
    o = ob(vs, fs, mat or M('paint')); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o


def turbine(r, L, casing=None, ring=None, blades=9, blade_mat=None, core=None, ribs=3, n=22):
    """a jet engine along z: mouth at the origin facing -z, the casing runs to z = L. Returns (casing, fan): the fan turns about z"""
    casing = casing or M('steel'); ring = ring or M('chrome'); dk = M('dark', '#15171d')
    pr = [(L, r * 0.62), (L * 0.96, r * 0.80), (L * 0.80, r * 0.92)]
    for i in range(ribs):
        z = L * (0.70 - i * 0.17); pr += [(z + 0.016, r * 0.93), (z + 0.010, r * 1.0), (z - 0.010, r * 1.0), (z - 0.016, r * 0.93)]
    pr += [(L * 0.22, r * 0.93)]
    body = lathe(pr[::-1], casing, n, axis='z')
    noz = lathe([(-0.0, r * 0.84), (-0.035, r * 0.92), (-0.03, r * 1.04), (0.03, r * 1.09), (L * 0.16, r * 1.03), (L * 0.22, r * 0.93)], ring, n, axis='z')
    inn = lathe([(L * 0.40, 0), (L * 0.40, r * 0.80), (0.0, r * 0.84)], dk, n, axis='z')
    fan = [lathe([(-L * 0.02, 0), (L * 0.03, r * 0.13), (L * 0.18, r * 0.24), (L * 0.36, r * 0.27)], core or M('pipe'), 14, axis='z')]
    for i in range(blades):
        b = rbox((r * 0.30, r * 0.60, 0.012), blade_mat or M('steel'), 0, taper=(1.25, 1)); move(b, (0, 0, 0), (0, 38, 0)); move(b, (0, r * 0.50, L * 0.24)); move(b, rot=(0, 0, 360 / blades * i)); fan.append(b)
    return join([body, noz, inn]), join(fan)


def brow(r, mat, a=(10, 170), depth=0.10, tilt=0, thick=0.02):
    """an eyelid over a round lamp of radius r (same origin and direction as lamp()): gives a front a mood. tilt: degrees"""
    o = lathe([(-depth * .6, r * 1.12), (depth * .15, r * 1.24), (depth * .55, r * 1.20), (depth * .62, r * 1.14), (depth * .45, r * 1.08), (-depth * .1, r * 1.06)], mat, 14, axis='z', arc=a)
    return move(o, rot=(0, 0, tilt))


def light_strip(o, points, direction, mat, r=0.011, base=None, lift=0.002, seg=None):
    """a glowing line that follows a surface, in a dark bed"""
    d = V(direction); P = project(o, points, direction, lift); out = [tube(P, r, mat, n=6, seg=seg, squash=0.9, up=-d)]
    if base: out.append(tube(P, r * 1.9, base, n=6, seg=seg, squash=0.3, up=-d))
    return join(out)


# ------------------------------------------------------------------------------------------------- props
def yarn(r, color, seg=12):
    """a ball of wool: Painter.yarn(name) winds the threads"""
    return ball(r, M('cloth', color), seg=seg, rings=8)


def cloth(points_u, drop, mat, waves=0.018, n=(14, 7), thick=0.022, freq=2.5, seed=0.0):
    """a blanket hung over an edge: points_u = the path of its middle line [(y, z), …] from its front hem over the edge to the lower hem,
    drop = its width in x. It ripples more towards the lower hem"""
    C = curve([(0, y, z) for y, z in points_u], n[1] + 1); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    vs = []
    for j, (c, t) in enumerate(zip(C, T)):
        nn = np.array([0, t[2], -t[1]]); k = (j / n[1]) ** 1.5
        for i in range(n[0] + 1):
            u = i / n[0] - .5
            w = math.sin(u * freq * 2 * math.pi + seed) * waves * (0.25 + k * 1.2) + abs(u) ** 3 * 0.10 * k
            vs.append(tuple(c + np.array([u * drop, 0, 0]) + nn * w))
    m = n[0] + 1
    fs = [(j * m + i, (j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1) for j in range(n[1]) for i in range(n[0])]
    o = ob(vs, fs, mat); uv = o.data.uv_layers.new(name='UVMap'); L = float(np.linalg.norm(np.diff(C, axis=0), axis=1).sum())
    for l in o.data.loops: j, i = divmod(l.vertex_index, m); uv.data[l.index].uv = ((i / n[0] - .5) * drop, j / n[1] * L)
    o['uv'] = 'own'
    if thick: solidify(o, thick, 0)
    return o


def lens(size, mat, n=7):
    """a petal or leaf: a flat lens, 2 n triangles"""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False) + np.pi / 2; x, y, z = [q / 2 for q in size]
    vs = [(0, y, 0), (0, -y, 0)] + [(x * math.cos(b), 0, z * math.sin(b)) for b in a]
    return ob(vs, [(0, 2 + (i + 1) % n, 2 + i) for i in range(n)] + [(1, 2 + i, 2 + (i + 1) % n) for i in range(n)], mat)


def flower(r, petals, heart, n=5, h=0.10, stem=None, tilt=(0, 0), leaf=None):
    """a big simple flower on a stalk, foot at the origin"""
    out = []
    for i in range(n):
        p = lens((r * 0.98, r * 0.22, r * 1.12), petals); move(p, (0, 0, r * 0.60), (-14, 0, 0)); move(p, rot=(0, 360 / n * i, 0)); out.append(p)
    out.append(ball(r * 0.40, heart, seg=7, rings=3)); move(out[-1], scale=(1, 0.7, 1)); move(out[-1], (0, r * 0.10, 0))
    f = join(out); move(f, rot=(tilt[0], 0, tilt[1])); move(f, (tilt[1] * -h * 0.012, h, tilt[0] * h * 0.012))
    s = tube([(0, -0.03, 0), (tilt[1] * -h * 0.004, h * 0.55, tilt[0] * h * 0.004), (tilt[1] * -h * 0.012, h, tilt[0] * h * 0.012)], r * 0.10, stem or M('leaf'), n=3, seg=4, caps=False)
    parts = [f, s]
    if leaf:
        for s in (-1, 1): q = lens((r * 0.5, r * 0.10, r * 1.1), leaf); move(q, (0, 0, r * 0.6)); move(q, rot=(-32, 90 * s + tilt[0], 0)); move(q, (0, h * 0.25, 0)); parts.append(q)
    return join(parts)


def horn(points, r0, mat, tip=None, n=9, seg=10, broken=False, rings=None):
    """a curved horn, thick at the root; broken: ends in a blunt, jagged stump"""
    P = curve(points, seg); q = np.linspace(0, 1, seg); r = r0 * (1 - q ** 1.4 * (0.45 if broken else 0.93))
    o = tube(P, r, mat, n=n, caps=False); d = P[-1] - P[-2]; d /= np.linalg.norm(d); out = [o]
    c = lathe([(0, r[-1]), (r[-1] * (0.5 if broken else 0.6), r[-1] * (0.62 if broken else 0.35)), (r[-1] * (0.2 if broken else 0.8), 0)], tip or mat, n, axis='z')
    if broken:
        for i, v in enumerate(c.data.vertices): v.co.z += (0.5 if i % 2 else -0.2) * r[-1] * (np.hypot(v.co.x, v.co.y) > r[-1] * .3)
    aim(c, P[-1], P[-1] + d); out.append(c)
    if rings: out += [tube(np.array([P[i] + (a * math.cos(t) + b * math.sin(t)) * r[i] * 1.02 for t in np.linspace(0, 2 * np.pi, n, endpoint=False)]), r0 * 0.14, rings[1], n=5, closed=True)
                      for i in rings[0] for _, a, b in [[q[i] for q in frames(P)]]]
    return join(out)


def planks(points, r0, r1, n, mat, gap=0.12, thick=0.03, bev=0.006):
    """staves round the z axis between radius r0 at the back and r1 at the front (a barrel, a paddle, a slatted body)"""
    (z0, z1) = points; out = []
    for i in range(n):
        a = 2 * math.pi * i / n; w0, w1 = [math.pi * r * (1 - gap) / n for r in (r0, r1)]
        q = ob([(-w0, r0, z0), (w0, r0, z0), (w1, r1, z1), (-w1, r1, z1), (-w0, r0 + thick, z0), (w0, r0 + thick, z0), (w1, r1 + thick, z1), (-w1, r1 + thick, z1)],
               [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mat)
        bevel(q, bev, 1); out.append(move(q, rot=(0, 0, math.degrees(a))))
    return join(out)


def cart_wheel(R, W, mat=None, tread=None, hub=None, spokes=6, seg=26):
    """a wooden wheel: rim of wood with an iron or rubber band, fat spokes, a hub. Model for Kart.wheel() like tyre() and rim()"""
    mat = mat or M('wood'); h = W / 2; out = []
    out.append(lathe([(-h, R * 0.70), (-h, R * 0.95), (h, R * 0.95), (h, R * 0.70)], mat, seg)); out.append(lathe([(h * 0.9, R * 0.70), (-h * 0.9, R * 0.70)], mat, seg))
    out.append(lathe([(-h * 1.04, R * 0.94), (-h * 0.8, R), (h * 0.8, R), (h * 1.04, R * 0.94)], tread or M('rubber', tex=False), seg))
    for i in range(spokes): out.append(move(move(rbox((W * 0.44, R * 0.62, R * 0.17), mat, 0.01, 1, taper=(1, 0.75)), (0, R * 0.42, 0)), rot=(360 / spokes * i, 0, 0)))
    out.append(lathe([(-h * 1.05, 0), (-h * 1.05, R * 0.20), (h * 1.05, R * 0.20), (h * 1.3, R * 0.15), (h * 1.42, 0)], hub or M('gold'), 12))
    return join(out)


def roller(R, W, mat=None, ribs=5, seg=30, cap=None):
    """a road roller's drum, axle along x; use it as the only wheel object of an axle with at=(0, R, z) (Kart.wheel puts one on each
    side: give half the width)"""
    h = W / 2; pr = [(-h, R * 0.86), (-h, R * 0.97), (-h + 0.02, R)]
    for i in range(ribs): x = -h + W * (i + 1) / (ribs + 1); pr += [(x - 0.03, R), (x - 0.022, R * 0.965), (x + 0.022, R * 0.965), (x + 0.03, R)]
    pr += [(h - 0.02, R), (h, R * 0.97), (h, R * 0.86)]
    return join([lathe(pr, mat or M('cast', tex=True), seg), lathe([(h - 0.05, 0), (h - 0.05, R * 0.86), (h, R * 0.86)][::1], cap or M('plastic'), seg), lathe([(-h, R * 0.86), (-h + 0.05, R * 0.86), (-h + 0.05, 0)], cap or M('plastic'), seg)])


def boiler(r, L, mat=None, bands=None, dome=None, n=24):
    """a steam boiler along z, back end at the origin: riveted drum with brass bands, smoke-box door in front, steam dome on top"""
    mat = mat or M('enamel', '#c8342b'); bands = bands or M('gold')
    out = [lathe([(0, 0), (0, r * 0.94), (0.02, r), (L - 0.03, r), (L, r * 0.94), (L + 0.02, r * 0.55), (L + 0.03, 0)], mat, n, axis='z')]
    for q in (0.12, 0.5, 0.88): out.append(lathe([(L * q - 0.018, r), (L * q - 0.012, r * 1.045), (L * q + 0.012, r * 1.045), (L * q + 0.018, r)], bands, n, axis='z'))
    d = lathe([(0, r * 0.36), (r * 0.30, r * 0.36), (r * 0.52, r * 0.24), (r * 0.58, 0)], dome or bands, 14, axis='y'); out.append(move(d, (0, r * 0.93, L * 0.42)))
    return join(out)


def chimney(r, h, mat=None, crown=None, n=16):
    """a steam engine's chimney standing at the origin, with a crown and a bore. Put a Kart.empty('smoke', …) or an exhaust at its mouth"""
    mat = mat or M('dark'); crown = crown or M('gold')
    return join([lathe([(0, r * 1.25), (h * 0.08, r), (h * 0.80, r * 0.92)], mat, n, axis='y'), lathe([(h * 0.78, r * 0.95), (h * 0.84, r * 1.35), (h * 0.96, r * 1.5), (h, r * 1.42), (h * 0.99, r * 1.1), (h * 0.80, r * 0.8)], crown, n, axis='y'),
                 lathe([(h * 0.98, r * 1.1), (h * 0.7, r * 0.75), (h * 0.7, 0)], M('dark', '#15151a'), n, axis='y')])


def propeller(r, blades=3, mat=None, hub=None):
    """a ship's screw facing -z, centre at the origin: put it on its own bone (Kart.bone) and let info['spin'] turn it"""
    mat = mat or M('gold'); out = [lathe([(-r * 0.35, 0), (-r * 0.22, r * 0.16), (0, r * 0.24), (r * 0.16, r * 0.24), (r * 0.18, 0)], hub or mat, 12, axis='z')]
    for i in range(blades):
        b = plate(smooth_outline([(-r * .10, r * .12), (r * .10, r * .12), (r * .34, r * .70), (r * .08, r * 1.0), (-r * .26, r * .72)], r * .10, 2), r * .05, mat, r * .02, 1)
        move(b, rot=(0, 28, 0)); out.append(move(b, rot=(0, 0, 360 / blades * i)))
    return join(out)


def wind_up_key(r, mat=None, shaft=0.16):
    """a clockwork key: the shaft runs along +z from the origin into the body, the two wings face the viewer behind. Own bone, spin axis z"""
    mat = mat or M('gold'); out = [tube([(0, 0, shaft), (0, 0, -r * .3)], r * .13, mat, n=8), rbox((r * .5, r * .22, r * .16), mat, r * .05, 1, at=(0, 0, -r * .32))]
    for s in (-1, 1):
        a = np.linspace(0, 2 * np.pi, 16, endpoint=False); out.append(tube(np.c_[s * (r * .68 + r * .40 * np.cos(a)), r * .46 * np.sin(a), np.full(16, -r * .32)], r * .12, mat, n=6, closed=True))
    return join(out)


def curtain(w, h, mat, folds=7, depth=0.03, gather=0.0, n=4, seg=None):
    """a hanging curtain in the x-y plane (top edge at y = 0, folds towards ±z). gather: 0 = straight, 1 = pulled to the +x side at mid height"""
    seg = seg or folds * 4; vs = []
    for j in range(n + 1):
        v = j / n; g = 1 - gather * math.sin(min(1, v * 1.25) * math.pi * 0.62) * 0.75
        for i in range(seg + 1):
            u = i / seg; x = w / 2 - (1 - u) * w * g
            vs.append((x, -v * h, depth * (0.5 + 0.5 * v) * math.cos(u * folds * 2 * math.pi)))
    m = seg + 1; o = ob(vs, [(j * m + i, (j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1) for j in range(n) for i in range(seg)], mat)
    return solidify(o, 0.008, 0)


def cap_scales(R, mat, rows=3, n=12, flat=0.55, lift=0.012):
    """the scaly cup of an acorn: a dome of overlapping scales, open side down, centre at the origin (flat: height as a share of R)"""
    out = [move(ball(R * 0.97, mat, seg=18, rings=10), scale=(1, flat, 1))]; drop_faces(out[0], lambda c, q: c.y < -0.01)
    for j in range(rows):
        e = math.radians(12 + 62 * j / rows)
        for i in range(max(6, int(n * math.cos(e)))):
            m_ = max(6, int(n * math.cos(e))); a = 2 * math.pi * (i + 0.5 * (j % 2)) / m_
            s = lens((2 * math.pi * R * math.cos(e) / m_ * 1.05, lift * 2.2, R * 0.42), mat, 6)
            move(s, rot=(math.degrees(e) * 0.75 - 90, 0, 0)); p = V((0, math.sin(e) * R * flat, math.cos(e) * R)); move(s, tuple(p)); out.append(move(s, rot=(0, math.degrees(a), 0)))
    return join(out)
