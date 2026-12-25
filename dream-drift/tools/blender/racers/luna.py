"""tools/blender/racers/luna.py — Luna, the moon pilot who ran away from home: hair like a crescent moon, goggles on the
forehead, a bomber jacket far too big for her, moon boots, and a grin with a gap in it.
    python tools/blender/racers/luna.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('luna')
RASP, RASP_D, CREAM, PLUM, HAIR, HAIR_D, HAIR_L, GOLD, SKIN, NAVY = '#e5367c', '#b01a58', '#fff0d6', '#3a2358', '#ae95f7', '#6a4fc6', '#e9dcff', '#f7b52e', '#ffd2b4', '#39356e'
m.mat('skin', rough=0.55, sss=0.9); m.mat('hair', rough=0.46, hair=0.8, sss=0.12); m.mat('jacket', rough=0.42, cloth=0.25, coat=0.25); m.mat('fleece', rough=0.95, cloth=1.0, sss=0.3)
m.mat('cloth', rough=0.85, cloth=0.5); m.mat('leather', rough=0.45, cloth=0.1); m.mat('gold', rough=0.28, metal=0.9); m.mat('lens', rough=0.06, coat=1.0); m.mat('rubber', rough=0.75)

b = Body(m, spine=0.08, chest=0.19, neck=0.395, head=0.47, shoulder=(0.152, 0.315, -0.01), arm=(0.29, 0.27), angle=1.22, lean=0.03)

# ---------------------------------------------------------------- head: a child's: big skull, cheeks low and full, small chin, a button of a nose
Hc = v3(0, 0.785, 0.045)
skull = ball(Hc + v3(0, 0.025, -0.030), (0.292, 0.268, 0.268))
face = skull.u(ball(Hc + v3(0, -0.085, 0.045), (0.268, 0.172, 0.196)), 0.09)
face = face.u(ball(Hc + v3(0.128, -0.118, 0.112), (0.112, 0.090, 0.096)).sym(), 0.07).u(ball(Hc + v3(0, -0.196, 0.120), (0.078, 0.052, 0.064)), 0.08)
face = face.u(ball(Hc + v3(0, -0.092, 0.250), (0.017, 0.013, 0.016)), 0.020)
ear = ball((0.285, 0.700, 0.02), (0.030, 0.056, 0.042), (0, 0.35, -0.12)).cut(ball((0.312, 0.704, 0.035), (0.020, 0.036, 0.024)), 0.012).sym()
head = face.u(ear, 0.02).u(cap((0, 0.38, 0.0), (0, 0.58, 0.02), 0.080, 0.076), 0.05)

def skin_col(P, N):
    c = np.tile(lin(SKIN), (len(P), 1)); q = P - Hc; ax = np.abs(P[:, 0]); front = P[:, 2] > 0.1
    c = mixc(c, lin('#ff8a80'), 0.60 * np.exp(-(((ax - 0.176) / 0.052) ** 2 + ((q[:, 1] + 0.112) / 0.034) ** 2)) * front)
    c = mixc(c, lin('#ff9a84'), 0.40 * np.exp(-((q[:, 0] / 0.026) ** 2 + ((q[:, 1] + 0.092) / 0.018) ** 2)) * (q[:, 2] > 0.2))                      # the nose
    c = mixc(c, lin('#f58a72'), 0.5 * (ax > 0.283) * (P[:, 2] < 0.09))                                                                              # ears
    for x, y, r in ((0.150, -0.084, 5.0), (0.180, -0.076, 4.4), (0.205, -0.090, 4.6)):                                                              # three freckles a side
        c = mixc(c, lin('#e08a68'), 0.75 * sstep(r * 1.25, r * 0.55, np.hypot(ax - x, q[:, 1] - y) * 1000) * front)
    return c

m.part('head', head, col=skin_col, mat='skin', role='face', tris=1500, h=0.007, dens=1.35, w=soft([('head', skull | ear), ('neck', cap((0, 0.34, 0), (0, 0.45, 0.01), 0.085))], 0.02),
       keep=lambda C: ~((C[:, 2] < -0.05) & (C[:, 1] > 0.62)), neps=0.004, ao_tint='#d06a52')

# ---------------------------------------------------------------- hair: clean locks combed back from the forehead, growing into a crescent moon
Mc, Mr, Myaw = v3(0.0, 0.80, -0.20), 0.445, -0.42       # the moon's middle, radius, and how much it is turned to the side
RY = euler(-0.10, Myaw, 0); Mz = RY @ v3(0, 0, 1)
def moon(th, dr=0.0, dz=0.0):
    """a point on the crescent, th in degrees as seen from behind (0 = her right, 90 = up, 180 = her left)"""
    a = math.radians(th); return Mc + RY @ v3(-math.cos(a) * (Mr + dr), math.sin(a) * (Mr + dr), dz)
def arc(t0, t1, r, dr=(0, 0), dz=(0, 0), peak=0.5, n=9, **kw):
    ts = np.linspace(0, 1, n); return Strand([moon(t0 + (t1 - t0) * t, dr[0] + (dr[1] - dr[0]) * t, dz[0] + (dz[1] - dz[0]) * t) for t in ts],
        [r * max(0.004, math.sin(math.pi * t ** (math.log(0.5) / math.log(peak)))) ** 0.8 for t in ts], up=Mz, **kw)
crescent = Locks(arc(30, 338, 0.172, (-0.005, 0.0), lobes=8, deep=0.20, per=3, n=20, twist=1.5, flat=0.80),
                 arc(14, 172, 0.060, (0.075, 0.105), (0.02, 0.01), lobes=3, deep=0.18, per=3, n=12, flat=0.75, peak=0.6, id=1), arc(200, 356, 0.058, (0.085, 0.120), (0.0, 0.03), lobes=3, deep=0.18, per=3, n=11, flat=0.75, peak=0.42, id=2),
                 arc(100, 300, 0.055, (0.0, 0.03), (-0.125, -0.12), lobes=3, deep=0.18, per=3, n=11, flat=0.8, id=3))
Sc = Hc + v3(0, 0.030, -0.050); rootd = norm(v3(0.80, -0.22, -0.56))                                                     # the skull under the hair, and where all of it runs together
def slerp(a, b, t): w = math.acos(float(np.clip(a @ b, -1, 1))); return (a * math.sin((1 - t) * w) + b * math.sin(t * w)) / math.sin(w)
def comb(i, az, el, w=0.092):
    """a lock from the hairline (azimuth from the middle of the forehead, + to her left; elevation) round the head to the moon's root"""
    d0 = v3(math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)); ts = np.linspace(0, 1, 9); ups = [slerp(d0, rootd, t) for t in ts]
    pts = [Sc + q * v3(0.298, 0.280, 0.290) * (0.985 + 0.055 * math.sin(math.pi * min(t * 1.6, 1)) + 0.012 * (i % 2)) for q, t in zip(ups, ts)]
    return Strand(pts, [w * f for f in (0.62, 0.92, 1.04, 1.10, 1.08, 1.0, 0.85, 0.65, 0.4)], flat=0.42, up=ups, lobes=3, deep=0.14, per=3, n=10, id=10 + i)
combed = [comb(i, *a) for i, a in enumerate(((-2.35, -0.50), (-2.05, -0.12), (-1.72, 0.22), (-1.38, 0.52), (-1.0, 0.72), (-0.55, 0.84), (0.0, 0.88), (0.55, 0.78), (1.05, 0.58), (1.5, 0.22)))]
# the fringe: two curtains from a parting left of the middle, and one lock that never stays where it belongs
fringe = [Strand([(-0.070, 1.045, 0.215), (0.035, 1.030, 0.290), (0.155, 0.955, 0.300), (0.250, 0.850, 0.215), (0.300, 0.735, 0.130), (0.345, 0.650, 0.135)], [0.022, 0.056, 0.066, 0.056, 0.036, 0.0], flat=0.5, up=[(0, 0.8, 0.6), (0, 0.6, 0.8), (0.3, 0.4, 0.9), (0.8, 0.2, 0.6), (1, 0, 0.3), (1, 0, 0.2)], lobes=3, deep=0.22, n=15),
          Strand([(-0.050, 1.045, 0.215), (-0.125, 1.015, 0.275), (-0.205, 0.930, 0.262), (-0.272, 0.825, 0.185), (-0.306, 0.715, 0.120), (-0.352, 0.625, 0.130)], [0.022, 0.050, 0.058, 0.050, 0.034, 0.0], flat=0.5, up=[(0, 0.8, 0.6), (-0.1, 0.6, 0.8), (-0.4, 0.4, 0.9), (-0.8, 0.2, 0.6), (-1, 0, 0.3), (-1, 0, 0.2)], lobes=3, deep=0.22, n=15),
          Strand([(-0.060, 1.040, 0.235), (-0.040, 1.010, 0.312), (-0.012, 0.945, 0.338), (-0.040, 0.880, 0.335)], [0.020, 0.032, 0.028, 0.0], flat=0.55, up=[(0, 0.8, 0.6), (0, 0.5, 0.9), (0, 0.1, 1), (0, 0, 1)], lobes=2, per=5, n=10)]
top = Locks(*combed, *fringe)
def hair_col(A):
    """dark in the grooves, fine streaks along the strands"""
    fine = 0.5 + 0.5 * np.sin(A[:, 3] * 150 + A[:, 2] * 7 + 3 * np.sin(A[:, 0] * 9)); return mixc(lin(HAIR_D), lin(HAIR), np.clip(0.10 + 0.86 * A[:, 1] ** 0.7 + 0.10 * (fine - 0.5), 0, 1))
def moon_col(P, N, A):
    s, c = A[:, 0], hair_col(A); tip = np.maximum(sstep(0.30, 0.02, s), sstep(0.72, 0.98, s)); w = s + 0.012 * np.sin(A[:, 3] * 50)
    c = mixc(c, lin('#ffd9f4'), 0.70 * tip); return mixc(c, lin(HAIR_L), 0.55 * (np.exp(-(((w - 0.36) / 0.045) ** 2)) + 0.8 * np.exp(-(((w - 0.60) / 0.04) ** 2))) * (0.35 + 0.65 * A[:, 1]))
def top_col(P, N, A):
    c = hair_col(A); s = A[:, 0]; fr = A[:, 2] < 5; band = np.where(fr, np.exp(-(((s - 0.36 + 0.010 * np.sin(A[:, 3] * 40)) / 0.055) ** 2)), np.exp(-(((s - 0.42 + 0.012 * np.sin(A[:, 3] * 40)) / 0.07) ** 2)))
    c = mixc(c, lin(HAIR_L), 0.60 * band * (0.35 + 0.65 * A[:, 1])); return mixc(c, lin('#ffd9f4'), 0.65 * sstep(0.62, 1.0, s) * fr)
up = [moon(t, 0.02) for t in (128, 100, 76, 58)]; dn = [moon(t, 0.02) for t in (236, 268, 298, 322)]; moonC = np.stack([moon(t) for t in np.linspace(20, 350, 45)])
for i, p in enumerate(up): m.bone(f'hairA{i}', 'head' if i == 0 else f'hairA{i - 1}', p)
for i, p in enumerate(dn): m.bone(f'hairB{i}', 'head' if i == 0 else f'hairB{i - 1}', p)
def moon_w(P, A):
    s, _ = along(P, moonC); th = 20 + 330 * s; W = {'head': np.ones(len(P), f32)}
    for nm, ts, sg in (('hairA', (128, 100, 76, 58), -1), ('hairB', (236, 268, 298, 322), 1)):
        for i, t in enumerate(ts):
            f = sstep(-14, 14, (th - t) * sg); prev = 'head' if i == 0 else f'{nm}{i - 1}'; w = W[prev] * f; W[prev] = W[prev] - w; W[f'{nm}{i}'] = w
    return W
m.part('moon', None, **crescent.part, col=moon_col, mat='hair', w=moon_w, far=0.20, ao_tint='#4f35a4', dens=0.8, ao=0.7)
m.part('hair', None, **top.part, col=top_col, mat='hair', w=lambda P, A: rigid('head')(P), far=0.14, ao_tint='#4f35a4', dens=0.8, ao=0.8)
m.part('scalp', ball(Sc, (0.303, 0.284, 0.292)).cut(ball(Hc + v3(0, -0.125, 0.27), (0.262, 0.25, 0.30)).u(ball(Hc + v3(0, -0.27, 0.10), (0.31, 0.16, 0.20)), 0.05), 0.02), col='#8f74e4', mat='hair', w=rigid('head'), tris=420, h=0.012, far=0.25, flow=lambda P: norm(P - Sc - rootd * 0.3), dens=0.4, ao_tint='#4f35a4', keep=lambda C: face(C) > -0.016)

# ---------------------------------------------------------------- goggles pushed up on the forehead
Gc = v3(0.098, 1.052, 0.232); Gd = norm(v3(0.26, 0.66, 0.70)); GR = frame(Gd)
rimP = [(0.066, -0.004), (0.066, -0.040), (0.090, -0.040), (0.099, -0.024), (0.099, 0.004), (0.092, 0.018), (0.081, 0.021), (0.073, 0.013), (0.069, -0.002)]
rimM = revolve(rimP, Gc, Gd, 22); lensM = revolve([(0.072, 0.000), (0.057, 0.010), (0.033, 0.017), (0.0, 0.019)], Gc, Gd, 18)
bridge = sweep([(-0.040, 1.066, 0.272), (0, 1.076, 0.284), (0.040, 1.066, 0.272)], 0.013, 7, 5)
m.part('goggle rim', None, mesh=join(rimM, flipped(rimM), bridge), col=GOLD, mat='gold', w=rigid('head'), far=0.12, ao=0.8, dens=0.7)
def lens_col(P, N):
    q = (np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1) - Gc) @ GR; c = mixc(lin('#1a49dc'), lin('#4ef2ea'), sstep(0.05, -0.06, q[:, 1])); t = q[:, 0] * np.sign(P[:, 0]) * 0.8 + q[:, 1] * 0.6
    return mixc(c, lin('#ffffff'), 0.92 * (((np.abs(t - 0.022) < 0.010) | (np.abs(t - 0.002) < 0.0035)) & (np.hypot(q[:, 0], q[:, 1]) < 0.058)))
m.part('goggle lens', None, mesh=join(lensM, flipped(lensM)), col=lens_col, mat='lens', w=rigid('head'), far=0.3, ao=0.3)
SA = np.linspace(0.50, math.pi, 15); strapC = [Sc + norm(v3(math.sin(a), 0.80 - 0.42 * (1 - math.cos(a)), math.cos(a))) * v3(0.336, 0.318, 0.326) for a in SA]
strapM = sweep(strapC, 0.030, 6, None, 0.36, np.stack([norm(p - Sc) for p in strapC]))
m.part('goggle strap', None, mesh=join(strapM, flipped(strapM)), col=RASP, mat='cloth', w=rigid('head'), far=0.25, dens=0.6)
sd = norm(v3(-0.06, 0.06, -1.0)); m.part('hair star', plate(star(0.105, 0.52), Sc + sd * v3(0.352, 0.334, 0.342), sd, 0.030, 0.010, dome=0.30), col=GOLD, mat='gold', w=rigid('head'), tris=220, h=0.006, far=0.35, dens=0.8, ao=0.4)   # a star in the crescent moon: what you see of her in every race

# ---------------------------------------------------------------- the bomber jacket: puffy, too big, ribbed hem and cuffs
mirr = lambda P: np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1)
sd1, sd2 = norm(b.E - b.S), norm(b.W - b.E); up_len = float(np.linalg.norm(b.E - b.S))
def folds(P):
    """clean soft folds: three rings in the crook of the elbow, a groove at the stripe, a few long ones above the hem"""
    q = mirr(P); s = (q - b.E) @ norm(b.W - b.S); d = np.linalg.norm(q - b.E, axis=1); f = 0.0060 * np.cos(s * 2 * math.pi / 0.050) * np.exp(-(s / 0.062) ** 2) * (d < 0.16)
    a = (q - b.S) @ sd1; f = f - 0.005 * np.exp(-(((a - 0.115) / 0.008) ** 2)) * (torsoB(P) > 0.0); y = P[:, 1]
    return f + 0.0055 * np.exp(-(((y - 0.125) / 0.05) ** 2)) * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 13) * (np.abs(P[:, 0]) < 0.25) * (cap(b.S, b.E, 0.09)(q) > 0.0)
torsoB = ball((0, 0.225, 0.005), (0.196, 0.165, 0.162)).u(ball((0, 0.140, 0.0), (0.208, 0.100, 0.176)), 0.05).u(ball((0, 0.300, 0.0), (0.178, 0.080, 0.132)), 0.05)
sleeve = cap(b.S, b.E, 0.088, 0.091).u(cap(b.E, b.W + (b.E - b.W) * 0.27, 0.091, 0.078), 0.03)
jacket = torsoB.u(sleeve.sym(), 0.030).disp(folds, 0.02)
def jacket_col(P, N):
    q = mirr(P); c = np.tile(lin(RASP), (len(P), 1)); ax = q[:, 0]; s = (q - b.S) @ sd1; sl = cap(b.S, b.E, 0.088)(q) < torsoB(P)
    c = mixc(c, lin(CREAM), (sl & (np.abs(s - 0.140) < 0.019)).astype(f32)); c = mixc(c, lin(PLUM), (sl & (np.abs(s - 0.172) < 0.006)).astype(f32))      # stripe round each sleeve
    front = (P[:, 2] > 0) & ~sl; c = mixc(c, lin(GOLD), (front & (ax < 0.008)).astype(f32)); c = mixc(c, lin(RASP_D), (front & (np.abs(ax - 0.015) < 0.0035)).astype(f32))  # zip
    c = mixc(c, lin(RASP_D), (~sl & (np.abs(P[:, 1] - 0.300 + 0.25 * ax * ax) < 0.0035)).astype(f32) * 0.9)                                             # yoke seam
    back = (P[:, 2] < 0) & ~sl; k = P[:, :2] - v3(0.0, 0.210)                                                                                          # a moon and a star on the back
    moonD = np.maximum(np.hypot(k[:, 0], k[:, 1]) - 0.084, 0.068 - np.hypot(k[:, 0] + 0.040, k[:, 1] - 0.024))
    c = mixc(c, lin(CREAM), (back & (moonD < 0)).astype(f32)); c = mixc(c, lin(GOLD), (back & (poly2(star(0.030, 0.48))(k - v3(-0.036, 0.020)) < 0)).astype(f32))
    bd = poly2(star(0.024, 0.5))(np.stack([P[:, 0] - 0.082, P[:, 1] - 0.225], 1)); dd = np.hypot(P[:, 0] - 0.082, P[:, 1] - 0.225); c = mixc(c, lin(PLUM), (front & (dd < 0.034)).astype(f32)); return mixc(c, lin(GOLD), (front & ((bd < 0) | (np.abs(dd - 0.033) < 0.0032))).astype(f32))   # a badge on her heart
m.part('jacket', jacket, col=jacket_col, mat='jacket', w=lambda P: _jw(P), tris=1700, h=0.009, far=0.18, dens=1.0, ao_tint='#7a0f45')
def _jw(P):
    """chest and both sleeves; the hem follows the hips"""
    A = v3(-1, 1, 1); t = soft([('t', torsoB), ('armL', cap(b.S, b.E, 0.088)), ('foreL', cap(b.E, b.W, 0.08)), ('armR', cap(b.S * A, b.E * A, 0.088)), ('foreR', cap(b.E * A, b.W * A, 0.08))], 0.02)(P)
    x = t.pop('t'); k = sstep(0.10, 0.25, P[:, 1]); h = sstep(0.13, 0.05, P[:, 1]); t['chest'] = x * k; t['hips'] = x * (1 - k) * h; t['spine'] = x * (1 - k) * (1 - h); return t
rib = lambda P: 0.0045 * np.abs(np.sin(np.arctan2(P[:, 0], P[:, 2]) * 24))
m.part('hem', ring((0, 0.062, 0.0), 0.172, 0.030, flat=1.35).disp(rib, 0.01), col=PLUM, mat='cloth', w=rigid('hips'), tris=260, h=0.009, far=0.12, ao_tint='#120822')
cR = frame(sd2); c0, c1 = b.W - sd2 * 0.066, b.W - sd2 * 0.018                                                      # the cuff closes the sleeve; the glove comes out of it
cuffrib = lambda P: 0.0042 * np.abs(np.sin(np.arctan2((P - c0) @ cR[:, 0], (P - c0) @ cR[:, 1]) * 10))
m.part('cuff', cyl(c0, c1, 0.066, 0.058, 0.018).disp(cuffrib, 0.01), col=PLUM, mat='cloth', w=lambda P: {'foreL': np.full(len(P), 0.75, f32), 'handL': np.full(len(P), 0.25, f32)}, tris=260, h=0.006, far=0.14, mirror=True)
fluffy = lambda P: 0.024 * (1 - np.minimum(cells(P, 17, 2)[0], 1)) ** 0.8 + 0.004 * (noise(P, 70) - 0.5)
collar = ring((0, 0.412, -0.020), 0.128, 0.064, norm(v3(0, 0.93, 0.34)), 1.05).u(ball((0.085, 0.342, 0.105), (0.052, 0.080, 0.036), (0.1, 0.3, 0.45)).sym(), 0.03)
m.part('fleece', collar.disp(fluffy, 0.03), col=lambda P, N: mixc(lin('#e9c9a2'), lin('#fff8ea'), np.clip(fluffy(P) / 0.018, 0, 1)), mat='fleece', w=soft([('chest', half((0, 0.40, 0), (0, 1, 0))), ('neck', half((0, 0.42, 0), (0, -1, 0)))], 0.05), tris=620, h=0.0075, far=0.12, ao_tint='#c08868')
m.part('buckle', plate(star(0.040, 0.52), (0, 0.064, 0.202), (0, 0.12, 1), 0.020, 0.006, dome=0.25), col=GOLD, mat='gold', w=rigid('hips'), tris=180, h=0.004, far=0.0)

# ---------------------------------------------------------------- trousers, moon boots, gloves
legs = cap(b.H, b.K, 0.090, 0.078).u(cap(b.K, b.A + (b.K - b.A) * 0.30, 0.078, 0.070), 0.02).u(ball((0.05, 0.015, 0.0), (0.12, 0.085, 0.13)), 0.05)
m.part('trousers', legs.disp(lambda P: 0.005 * np.sin(P[:, 1] * 80 + 6 * noise(P, 10)) * np.exp(-((np.linalg.norm(P - b.K, axis=1) / 0.1) ** 2)), 0.01), col=NAVY,
       mat='cloth', w=b.leg_w(), tris=220, h=0.012, far=0.2, mirror=True, dens=0.45)
up_, so_, BR = boot(b, 1.12)
bq = lambda P: (P - b.A) @ BR
def boot_col(P, N):
    q = bq(P); c = np.tile(lin(CREAM), (len(P), 1)); y = q[:, 1]
    c = mixc(c, lin(RASP), ((np.abs(y - 0.045) < 0.012) | (np.abs(y - 0.088) < 0.012)).astype(f32)); return c
m.part('boot', up_.disp(lambda P: 0.006 * np.sin(bq(P)[:, 1] * 146 + 1.0) * (bq(P)[:, 1] > -0.02), 0.01), col=boot_col, mat='cloth', w=rigid('footL'), tris=280, h=0.010, far=0.16, mirror=True, dens=0.7)
m.part('sole', so_, col=RASP_D, mat='rubber', w=rigid('footL'), tris=70, h=0.010, far=0.3, mirror=True, dens=0.45)
def glove_col(P, N):
    """mustard leather with a plum band round the wrist"""
    d = np.linalg.norm(mirr(P) - b.W, axis=1); return mixc(lin('#ffbd3c'), lin(PLUM), (d < 0.052).astype(f32))
hands(m, b, 'leather', glove_col, k=1.04, tris=520, open_tris=360, dens=0.95, ao_tint='#a8501e')

# ---------------------------------------------------------------- what the game needs to know (js/race/racers/*.js)
m.extras.update(
    top=[0, 1.42, -0.1], portrait=dict(y=0.29, dist=3.0),
    face=dict(kind='eyes', eye=dict(x=0.124, y=0.284, rx=0.064, ry=0.083, turn=0.06, iris='#e79a22', iris2='#ffe27a', ring='#9a4a12', pupil='#2c1230', white='#fffcf8', line='#4a2140', lash=0.8, size=0.88, pup=1.18),
              brow=dict(y=0.112, len=0.050, w=0.020, color='#7a5fd0', taper=0.4), mouth=dict(y=0.158, w=0.064, line='#a8404a', inside='#8c1838', tongue='#ff7f8c', teeth='#fffdf8', gap=0.17, tooth=1.15), skin=SKIN, lid='#fcbf9f',
              moods=dict(grin=dict(tl=0.96, tr=0.90, b=0.86, cut=1.05, slant=0.05, bl=0.0, br=0.40, bt=0.25, m=0.62, ot=0.0, ob=0.66, w=1.02, te=1, tg=0.8, sk=0.16, bu=0.3), laugh=dict(m=0.5, ob=1.25, w=1.25, ot=0.05), happy=dict(m=0.55, ot=0.02, ob=1.0, w=1.15))),
    chains=[dict(bones=['hairA0', 'hairA1', 'hairA2', 'hairA3'], k=70, c=5.5, wind=0.10, drag=[0.012, 0, 0], sway=0.05), dict(bones=['hairB0', 'hairB1', 'hairB2', 'hairB3'], k=60, c=5.0, wind=0.14, sway=0.05)],
    style='luna')

if __name__ == '__main__': finish(m, q=80)
