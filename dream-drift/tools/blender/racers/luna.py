"""tools/blender/racers/luna.py — Luna, the moon pilot who ran away from home: hair like a crescent moon, goggles on the
forehead, a bomber jacket far too big for her, moon boots, and a grin with a gap in it.
    python tools/blender/racers/luna.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('luna')
RASP, RASP_D, CREAM, PLUM, HAIR, HAIR_D, GOLD, SKIN, NAVY = '#e23a7c', '#b81f5e', '#fff0d6', '#3a2358', '#c6b4fb', '#8f78d8', '#f2b033', '#ffd0b0', '#39356e'
m.mat('skin', rough=0.55, sss=0.85); m.mat('hair', rough=0.42, hair=1.0, sss=0.15); m.mat('jacket', rough=0.5, cloth=0.35, coat=0.15); m.mat('fleece', rough=0.95, cloth=1.0, sss=0.3)
m.mat('cloth', rough=0.85, cloth=0.5); m.mat('leather', rough=0.45, cloth=0.1); m.mat('gold', rough=0.28, metal=0.9); m.mat('lens', rough=0.06, coat=1.0); m.mat('rubber', rough=0.75)

b = Body(m, spine=0.09, chest=0.21, neck=0.42, head=0.49, shoulder=(0.165, 0.335, -0.01), arm=(0.29, 0.27), angle=1.22, lean=0.03)
HX = b.head

# ---------------------------------------------------------------- head: skull, cheeks, chin, button nose, ears, neck
Hc = v3(0, 0.79, 0.045)
skull = ball(Hc + v3(0, 0.02, -0.03), (0.272, 0.262, 0.262))
face = skull.u(ball(Hc + v3(0, -0.09, 0.055), (0.218, 0.185, 0.185)), 0.09)
face = face.u(ball(Hc + v3(0.105, -0.115, 0.125), (0.098, 0.082, 0.088)).sym(), 0.07).u(ball(Hc + v3(0, -0.215, 0.135), (0.075, 0.05, 0.062)), 0.07)
face = face.u(ball(Hc + v3(0, -0.075, 0.258), (0.023, 0.018, 0.022)), 0.026)
ear = ball((0.262, 0.70, 0.02), (0.032, 0.062, 0.045), (0, 0.35, -0.12)).cut(ball((0.292, 0.705, 0.035), (0.022, 0.040, 0.026)), 0.012).sym()
head = face.u(ear, 0.02).u(cap((0, 0.40, 0.0), (0, 0.60, 0.02), 0.088, 0.082), 0.05)
EYE = v3(0.108, 0.762, 0)

def skin_col(P, N):
    c = np.tile(lin(SKIN), (len(P), 1)); q = P - Hc
    blush = np.exp(-(((np.abs(P[:, 0]) - 0.150) / 0.052) ** 2 + ((P[:, 1] - 0.678) / 0.032) ** 2)) * (P[:, 2] > 0.1)
    c = mixc(c, lin('#ff7f7c'), 0.62 * blush)
    c = mixc(c, lin('#ff8d78'), 0.45 * np.exp(-((q[:, 0] / 0.030) ** 2 + ((q[:, 1] + 0.077) / 0.020) ** 2)) * (q[:, 2] > 0.2))       # the nose
    c = mixc(c, lin('#f58a72'), 0.5 * (np.abs(P[:, 0]) > 0.262) * (P[:, 2] < 0.09))                                                          # ears
    for x, y, r in ((0.128, 0.704, 5.2), (0.160, 0.712, 4.4), (0.183, 0.696, 4.6), (0.145, 0.686, 4.0), (0.172, 0.678, 3.6)):               # freckles
        d = np.hypot(np.abs(P[:, 0]) - x, P[:, 1] - y); c = mixc(c, lin('#d9775a'), 0.75 * sstep(r * 1.25, r * 0.55, d * 1000) * (P[:, 2] > 0.05))
    return c

m.part('head', head, col=skin_col, mat='skin', role='face', tris=1700, h=0.007, dens=1.45, w=soft([('head', skull | ear), ('neck', cap((0, 0.36, 0), (0, 0.47, 0.01), 0.085))], 0.02),
       keep=lambda C: ~((C[:, 2] < -0.05) & (C[:, 1] > 0.62)), neps=0.004, ao_tint='#c4583f')

# ---------------------------------------------------------------- hair: a swept-back cap that grows into a crescent moon
Mc, Mr, Myaw = v3(0.0, 0.80, -0.20), 0.445, -0.42       # the moon's middle, radius, and how much it is turned to the side
RY = euler(-0.10, Myaw, 0)
def moon(th, dr=0.0, dz=0.0):
    """a point on the crescent, th in degrees as seen from behind (0 = her right, 90 = up, 180 = her left)"""
    a = math.radians(th); return Mc + RY @ v3(-math.cos(a) * (Mr + dr), math.sin(a) * (Mr + dr), dz)
def lock(t0, t1, r, dr=(0, 0), dz=(0, 0), n=11, flat=0.8, peak=0.45):
    """a strand along the crescent between two angles: thick in the middle, pointed at both ends"""
    ts = np.linspace(0, 1, n); pts = [moon(t0 + (t1 - t0) * t, dr[0] + (dr[1] - dr[0]) * t, dz[0] + (dz[1] - dz[0]) * t) for t in ts]
    rad = [r * max(0.02, math.sin(math.pi * t ** (math.log(0.5) / math.log(peak))) ** 0.75) for t in ts]
    return tube(pts, rad, n=30, flat=flat, up=RY @ v3(0, 0, 1))
moonL = [lock(50, 336, 0.130, (0.02, 0.03), (0, 0), peak=0.52),                                                        # the core, then the big strands that lie on it
         lock(36, 286, 0.084, (0.090, 0.110), (-0.030, -0.020), peak=0.5), lock(60, 318, 0.080, (0.085, 0.110), (0.055, 0.050), peak=0.55), lock(80, 326, 0.082, (-0.070, -0.055), (-0.055, -0.040), peak=0.5),
         lock(94, 302, 0.074, (-0.080, -0.045), (0.060, 0.050), peak=0.45), lock(58, 300, 0.080, (0.010, 0.030), (-0.105, -0.095), peak=0.5), lock(66, 344, 0.078, (0.015, 0.010), (0.105, 0.085), peak=0.52),
         lock(24, 128, 0.040, (0.140, 0.070), (0.010, 0.010), peak=0.62), lock(248, 354, 0.042, (0.090, 0.120), (0.030, 0.040), peak=0.4)]
crescent = union(*moonL, k=0.010)

shellR = 0.030
scalp = ball(Hc + v3(0, 0.028, -0.045), (0.298, 0.285, 0.288))
opening = ball(Hc + v3(0, -0.105, 0.27), (0.252, 0.238, 0.30)).u(ball(Hc + v3(0, -0.24, 0.10), (0.31, 0.16, 0.20)), 0.05)     # where the face looks out
capH = scalp.cut(opening, 0.022)
def rays(P):
    """grooves of the swept-back cap: rays from a point in front of the forehead"""
    q = P - v3(0, 0.93, 0.30); a = np.arctan2(q[:, 0], -q[:, 2] + 0.12); return a
def cap_disp(P): return 0.003 * np.abs(np.sin(rays(P) * 9)) * sstep(0.30, 0.10, P[:, 2])
capH = capH.disp(cap_disp, 0.03)
front = [tube([(0.02, 0.99, 0.275), (0.10, 1.065, 0.24), (0.19, 1.03, 0.10), (0.24, 0.94, -0.06)], [0.012, 0.055, 0.075, 0.05], flat=0.6, up=(0, 1, 0.2)),
         tube([(-0.02, 1.00, 0.275), (-0.12, 1.06, 0.22), (-0.21, 0.99, 0.08), (-0.25, 0.90, -0.08)], [0.012, 0.050, 0.070, 0.05], flat=0.6, up=(0, 1, 0.2)),
         tube([(0.205, 0.93, 0.20), (0.285, 0.85, 0.14), (0.315, 0.73, 0.06), (0.30, 0.60, 0.05)], [0.02, 0.045, 0.042, 0.004], flat=0.6, up=(1, 0, 0.3)),       # side locks in front of the ears
         tube([(-0.205, 0.93, 0.20), (-0.285, 0.84, 0.14), (-0.318, 0.72, 0.07), (-0.315, 0.585, 0.08)], [0.02, 0.045, 0.040, 0.004], flat=0.6, up=(1, 0, -0.3)),
         tube([(0.03, 1.00, 0.265), (-0.02, 0.985, 0.31), (-0.085, 0.925, 0.325), (-0.12, 0.862, 0.312)], [0.030, 0.034, 0.028, 0.004], flat=0.55, up=(0, 0.3, 1))]   # one stubborn lock on the forehead
# broad strands combed back over the head into the moon's root
combed = [tube([(x, 0.955 - abs(x) * 0.45, 0.250 - abs(x) * 0.55), (x * 1.20, 1.070 - abs(x) * 0.55, 0.08), (x * 1.15 + 0.02, 1.010 - abs(x) * 0.62, -0.20), (x * 0.70 + 0.09, 0.850 - abs(x) * 0.5, -0.330), (x * 0.30 + 0.16, 0.700 - abs(x) * 0.3, -0.335)],
               [0.030, 0.062, 0.070, 0.066, 0.040], n=18, flat=0.55, up=np.stack([norm(v3(x * 2.0 * (1 - t), 1 - 0.9 * t, 0.35 - 1.5 * t)) for t in np.linspace(0, 1, 17)])) for x in (-0.255, -0.165, -0.075, 0.015, 0.105, 0.195, 0.275)]
hairS = capH.u(union(*combed, k=0.006), 0.010).u(union(*front, k=0.008), 0.010).u(crescent, 0.03)
moonC = np.stack([moon(t) for t in np.linspace(52, 334, 40)])
def hair_flow(P):
    s, d = along(P, moonC); i = np.clip((s * 38).astype(int), 0, 38); tm = norm(moonC[i + 1] - moonC[i]);
    q = P - v3(0, 0.95, 0.42); tc = norm(np.stack([q[:, 0] * 0.6, q[:, 1] * 0.25 - 0.05, -np.abs(q[:, 2]) - 0.1], 1)); k = sstep(0.24, 0.13, d)[:, None]
    return norm(tc * (1 - k) + tm * k)
def strands(P):
    s, d = along(P, moonC); q = P - moonC[np.clip((s * 39).astype(int), 0, 39)]; r = np.hypot(P[:, 0] - Mc[0], P[:, 1] - Mc[1]); a = np.arctan2(q @ (RY @ v3(0, 0, 1)), r - Mr)
    g1 = np.abs(np.sin(a * 9 + 3 * s)) ; g2 = np.abs(np.sin(rays(P) * 26 + 6 * P[:, 1])); k = sstep(0.24, 0.13, d)
    return 0.0022 * (g1 * k + g2 * (1 - k)) + 0.0010 * np.abs(np.sin(a * 31 + 2 * s)) * k
def hair_col(P, N):
    g = strands(P) / 0.0032; s, d = along(P, moonC); k = sstep(0.24, 0.12, d)
    c = mixc(lin(HAIR_D), lin(HAIR), 0.35 + 0.65 * np.clip(g, 0, 1)); tip = sstep(0.26, 0.02, s) + sstep(0.76, 0.98, s)
    c = mixc(c, lin('#f6d6ff'), 0.75 * tip * k); return mixc(c, lin('#a78fee'), 0.35 * sstep(0.95, 0.60, P[:, 1]) * (1 - k))
up = [moon(t, 0.02) for t in (128, 100, 76, 58)]; dn = [moon(t, 0.02) for t in (236, 268, 298, 322)]
for i, p in enumerate(up): m.bone(f'hairA{i}', 'head' if i == 0 else f'hairA{i - 1}', p)
for i, p in enumerate(dn): m.bone(f'hairB{i}', 'head' if i == 0 else f'hairB{i - 1}', p)
def hair_w(P):
    s, d = along(P, moonC); k = sstep(0.23, 0.15, d); th = 52 + 282 * s; W = {'head': np.ones(len(P), f32)}
    for nm, ts, sg in (('hairA', (128, 100, 76, 58), -1), ('hairB', (236, 268, 298, 322), 1)):
        for i, t in enumerate(ts):
            f = sstep(-14, 14, (th - t) * sg) * k; prev = 'head' if i == 0 else f'{nm}{i - 1}'; w = W[prev] * f; W[prev] = W[prev] - w; W[f'{nm}{i}'] = w
    return W
m.part('hair', hairS, col=hair_col, mat='hair', w=hair_w, tris=3000, h=0.009, far=0.16, flow=hair_flow, bump=strands, ao_tint='#5b3fa8', dens=0.85,
       keep=lambda C: (face(C) > -0.012))

# ---------------------------------------------------------------- goggles pushed up on the forehead
Gc = v3(0.092, 0.985, 0.262); Gd = norm(v3(0.30, 0.50, 0.81)); GR = frame(Gd)
rimP = [(0.061, -0.004), (0.061, -0.034), (0.082, -0.034), (0.091, -0.022), (0.091, 0.004), (0.084, 0.017), (0.074, 0.020), (0.067, 0.012), (0.063, -0.002)]
rimM = revolve(rimP, Gc, Gd, 22); lensM = revolve([(0.066, 0.000), (0.052, 0.009), (0.030, 0.015), (0.0, 0.017)], Gc, Gd, 18)
bridge = sweep([(-0.040, 1.000, 0.312), (0, 1.008, 0.326), (0.040, 1.000, 0.312)], 0.012, 7, 5)
m.part('goggle rim', None, mesh=join(rimM, flipped(rimM), bridge), col=GOLD, mat='gold', w=rigid('head'), far=0.12, ao=0.8, dens=0.7)
m.part('goggle lens', None, mesh=join(lensM, flipped(lensM)), col=lambda P, N: mixc(mixc(lin('#43f0e4'), lin('#1b48d8'), sstep(0.93, 1.05, P[:, 1])), lin('#ffffff'), 0.9 * ((np.abs((np.abs(P[:, 0]) - 0.066) * 0.8 + (P[:, 1] - 1.0)) < 0.009) | (np.abs((np.abs(P[:, 0]) - 0.044) * 0.8 + (P[:, 1] - 1.0)) < 0.0035))),
       mat='lens', w=rigid('head'), far=0.3, ao=0.4)
SA = np.linspace(0.42, 2.0, 11); strapC = [v3(0.327 * math.sin(a), 0.985 - 0.115 * (1 - math.cos(a)) * 0.9, 0.010 + 0.322 * math.cos(a) - 0.02) for a in SA]
strapM = sweep(strapC, 0.027, 8, None, 0.36, np.stack([norm(v3(math.sin(a), 0.30, math.cos(a))) for a in SA]))
m.part('goggle strap', None, mesh=join(strapM, flipped(strapM)), col=lambda P, N: mixc(lin(PLUM), lin(RASP), (np.abs(P[:, 1] - np.interp(P[:, 2], [-0.12, 0.3], [0.825, 0.976])) < 0.006).astype(f32)), mat='cloth', w=rigid('head'), far=0.0, dens=0.7)

# ---------------------------------------------------------------- the bomber jacket: puffy, too big, ribbed hem and cuffs
def folds(P):
    """soft creases where a loose jacket bends: round the elbows and above the hem"""
    e = np.exp(-((np.linalg.norm(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1) - b.E, axis=1) / 0.095) ** 2)); d = norm(b.W - b.S); s = (np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1) - b.S) @ d
    f = 0.0075 * e * np.sin(s * 95 + 7 * noise(P, 14)); y = P[:, 1]
    f = f + 0.0065 * np.exp(-(((y - 0.13) / 0.045) ** 2)) * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 15 + 5 * noise(P, 9, 3)) * (np.abs(P[:, 0]) < 0.25)
    return f + 0.004 * (fbm(P, 11, 2, 5) - 0.5)
torsoB = ball((0, 0.245, 0.005), (0.208, 0.178, 0.168)).u(ball((0, 0.150, 0.0), (0.215, 0.105, 0.178)), 0.05).u(ball((0, 0.325, 0.0), (0.195, 0.085, 0.140)), 0.05)
sleeve = cap(b.S, b.E, 0.096, 0.094).u(cap(b.E, b.W + (b.E - b.W) * 0.20, 0.094, 0.074), 0.03)
jacket = torsoB.u(sleeve.sym(), 0.035).disp(folds, 0.02)
def star_d(P, c, r): return poly2(star(r, 0.48))(P[:, :2] - v3(c))
def jacket_col(P, N):
    c = np.tile(lin(RASP), (len(P), 1)); ax = np.abs(P[:, 0]); s = (np.stack([ax, P[:, 1], P[:, 2]], 1) - b.S) @ norm(b.E - b.S); sl = cap(b.S, b.E, 0.094)(np.stack([ax, P[:, 1], P[:, 2]], 1)) < torsoB(P)
    c = mixc(c, lin(CREAM), (sl & (np.abs(s - 0.145) < 0.020)).astype(f32)); c = mixc(c, lin(PLUM), (sl & (np.abs(s - 0.178) < 0.006)).astype(f32))      # stripe round each sleeve
    front = (P[:, 2] > 0) & ~sl; c = mixc(c, lin(GOLD), (front & (ax < 0.007)).astype(f32)); c = mixc(c, lin(RASP_D), (front & (np.abs(ax - 0.013) < 0.003)).astype(f32))   # zip
    c = mixc(c, lin(RASP_D), (~sl & (np.abs(P[:, 1] - 0.318 + 0.25 * ax * ax) < 0.0032)).astype(f32) * 0.9)                                            # yoke seam
    back = (P[:, 2] < 0) & ~sl; q = P[:, :2] - v3(0.0, 0.225)                                                                                            # a moon and a star on the back
    d1 = np.hypot(q[:, 0], q[:, 1]) - 0.084; d2 = np.hypot(q[:, 0] + 0.040, q[:, 1] - 0.024) - 0.068; moonD = np.maximum(d1, -d2)
    c = mixc(c, lin(CREAM), (back & (moonD < 0)).astype(f32)); c = mixc(c, lin(GOLD), (back & (poly2(star(0.030, 0.48))(q - v3(-0.036, 0.020)) < 0)).astype(f32))
    return c * (0.96 + 0.08 * noise(P, 60)[:, None])
def jacket_bump(P): return 0.0006 * np.sin(P[:, 1] * 900) * np.sin(P[:, 0] * 900)
m.part('jacket', jacket, col=jacket_col, mat='jacket', w=lambda P: _jw(P), tris=1900, h=0.009, far=0.18, dens=1.0, ao_tint='#7a0f45')
def _jw(P):
    """chest and both sleeves; the hem follows the hips"""
    A = v3(-1, 1, 1); t = soft([('t', torsoB), ('armL', cap(b.S, b.E, 0.088)), ('foreL', cap(b.E, b.W, 0.08)), ('armR', cap(b.S * A, b.E * A, 0.088)), ('foreR', cap(b.E * A, b.W * A, 0.08))], 0.02)(P)
    x = t.pop('t'); k = sstep(0.10, 0.27, P[:, 1]); h = sstep(0.13, 0.05, P[:, 1]); t['chest'] = x * k; t['hips'] = x * (1 - k) * h; t['spine'] = x * (1 - k) * (1 - h); return t
rib = lambda P: 0.0045 * np.abs(np.sin(np.arctan2(P[:, 0], P[:, 2]) * 24))
m.part('hem', ring((0, 0.068, 0.0), 0.178, 0.030, flat=1.35).at(scale=1).disp(rib, 0.01), col=PLUM, mat='cloth', w=rigid('hips'), tris=420, h=0.008, far=0.12, ao_tint='#120822')
wd = norm(b.W - b.E); cuffC = b.W - wd * 0.030; cR = frame(wd)
cuffrib = lambda P: 0.004 * np.abs(np.sin(np.arctan2((P - cuffC) @ cR[:, 0], (P - cuffC) @ cR[:, 1]) * 11))
m.part('cuff', ring(cuffC, 0.042, 0.027, wd, 1.3).disp(cuffrib, 0.01), col=PLUM, mat='cloth', w=lambda P: {'foreL': np.full(len(P), 0.75, f32), 'handL': np.full(len(P), 0.25, f32)}, tris=260, h=0.006, far=0.12, mirror=True)
fluffy = lambda P: 0.020 * (1 - np.minimum(cells(P, 24, 2)[0], 1)) + 0.005 * (noise(P, 60) - 0.5)
collar = ring((0, 0.418, -0.022), 0.122, 0.058, norm(v3(0, 0.93, 0.34)), 1.05).u(ball((0.085, 0.365, 0.105), (0.052, 0.080, 0.036), (0.1, 0.3, 0.45)).sym(), 0.03)
m.part('fleece', collar.disp(fluffy, 0.02), col=lambda P, N: mixc(lin('#e2c4a0'), lin('#fff6e4'), np.clip(fluffy(P) / 0.018, 0, 1)), mat='fleece', w=soft([('chest', half((0, 0.42, 0), (0, 1, 0))), ('neck', half((0, 0.44, 0), (0, -1, 0)))], 0.05), tris=1000, h=0.0075, far=0.12, ao_tint='#c08868')
m.part('buckle', plate(star(0.040, 0.52), (0, 0.070, 0.207), (0, 0.12, 1), 0.020, 0.006, dome=0.25), col=GOLD, mat='gold', w=rigid('hips'), tris=180, h=0.004, far=0.0)

# ---------------------------------------------------------------- trousers, moon boots, gloves
legs = cap(b.H, b.K, 0.090, 0.078).u(cap(b.K, b.A + (b.K - b.A) * 0.30, 0.078, 0.070), 0.02).u(ball((0.05, 0.015, 0.0), (0.12, 0.085, 0.13)), 0.05)
m.part('trousers', legs.disp(lambda P: 0.005 * np.sin(P[:, 1] * 80 + 6 * noise(P, 10)) * np.exp(-((np.linalg.norm(P - b.K, axis=1) / 0.1) ** 2)), 0.01), col=NAVY,
       mat='cloth', w=b.leg_w(), tris=360, h=0.010, far=0.14, mirror=True, dens=0.55)
up_, so_, BR = boot(b, 1.12)
bq = lambda P: (P - b.A) @ BR
def boot_col(P, N):
    q = bq(P); c = np.tile(lin(CREAM), (len(P), 1)); y = q[:, 1]
    c = mixc(c, lin(RASP), ((np.abs(y - 0.045) < 0.012) | (np.abs(y - 0.088) < 0.012)).astype(f32)); return c
m.part('boot', up_.disp(lambda P: 0.006 * np.sin(bq(P)[:, 1] * 146 + 1.0) * (bq(P)[:, 1] > -0.02), 0.01), col=boot_col, mat='cloth', w=rigid('footL'), tris=430, h=0.008, far=0.14, mirror=True, dens=0.7)
m.part('sole', so_, col=RASP_D, mat='rubber', w=rigid('footL'), tris=130, h=0.008, far=0.2, mirror=True, dens=0.45)
def glove_col(P, N): return np.tile(lin('#fff4e0'), (len(P), 1))
hands(m, b, 'leather', glove_col, k=1.06, tris=640, dens=0.95, ao_tint='#c78a63')

# ---------------------------------------------------------------- what the game needs to know (js/race/racers/*.js)
m.extras.update(
    top=[0, 1.42, -0.1],
    face=dict(kind='eyes', eye=dict(x=0.106, y=0.258, rx=0.070, ry=0.090, turn=0.08, iris='#ffb21c', iris2='#ffe58a', ring='#8a3c10', pupil='#2a1030', white='#fffaf4', line='#3d1a44', lash=1.0, size=0.80),
              brow=dict(y=0.112, len=0.056, w=0.018, color='#7a5fc4', taper=0.35), mouth=dict(y=0.092, w=0.064, line='#8a2c36', inside='#7c1430', tongue='#ff7a86', teeth='#fffdf6', gap=0.10), skin=SKIN, lid='#f7b795', moods=dict(grin=dict(slant=0.05, cut=1.2, bt=0.12, ob=0.62, m=1.0, tl=0.98, tr=0.98, b=0.85, w=1.05, sk=0.12))),
    chains=[dict(bones=['hairA0', 'hairA1', 'hairA2', 'hairA3'], k=70, c=5.5, wind=0.10, drag=[0.012, 0, 0], sway=0.05), dict(bones=['hairB0', 'hairB1', 'hairB2', 'hairB3'], k=60, c=5.0, wind=0.14, sway=0.05)],
    style='luna')

if __name__ == '__main__': finish(m)
