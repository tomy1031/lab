"""tools/blender/racers/bolt.py — Bolt, a battered robot with an old television for a head. The face is the picture on the
tube (drawn by js/race/racers/face.js, kind 'screen'); the right arm belonged to something much bigger.
    python tools/blender/racers/bolt.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('bolt')
CREAM, CREAM_D, BLUE, BLUE_D, ORANGE, DARK, STEEL, COPPER, TAPE = '#f4e8cc', '#d8c69c', '#2f66f0', '#1c3fae', '#ff7a1e', '#232838', '#b9c4d6', '#d98a4e', '#ffe05a'
m.mat('enamel', rough=0.30, coat=0.8); m.mat('screen', rough=0.10, coat=1.0); m.mat('rubber', rough=0.72); m.mat('steel', rough=0.32, metal=0.95); m.mat('copper', rough=0.38, metal=0.9)
m.mat('lamp', rough=0.25, glow=1.6); m.mat('worn', rough=0.48, coat=0.25); m.mat('tape', rough=0.8, cloth=0.2)

b = Body(m, spine=0.09, chest=0.20, neck=0.43, head=0.52, shoulder=(0.235, 0.335, 0.0), arm=(0.28, 0.28), elbow=(0.85, -0.5, -0.2), angle=1.2)
R_ = v3(-1, 1, 1)

def wear(P, c, under=STEEL, amount=0.42, edge=None):
    """enamel with a past: chips along the edges, fine scratches, a little dirt"""
    n = fbm(P, 26, 3, 4); chip = (n > 0.80 - amount * 0.1).astype(f32) * (noise(P, 7, 9) > 0.62)
    if edge is not None: chip = np.maximum(chip, (edge + 0.9 * (n - 0.5) > 0.72).astype(f32))
    s = np.abs(np.sin((P[:, 0] * 0.8 + P[:, 1] * 1.7 + P[:, 2] * 0.6) * 130 + 9 * noise(P, 5, 2))) > 0.9988
    c = c * (0.94 + 0.10 * noise(P, 9, 1)[:, None]); return mixc(mixc(c, lin(under) * 0.8, 0.85 * chip), c * 1.25, 0.5 * s)
def corner(sdf, r):
    """1 along the sharp edges of a shape (where it bends within r metres)"""
    return lambda P: np.clip((sdf(P - grad(sdf, P, 0.002) * r) - sdf(P) + r) / (r * 0.42), 0, 1)

# ---------------------------------------------------------------- the television
TV = v3(0, 0.845, 0.0); SC = v3(0.052, 0.852, 0.0); SW, SH = 0.236, 0.190     # the case, the picture
q_ = (SC[0], SC[1] - TV[1]); o_ = (0, 0)
RG = [(-0.352, 0.165, 0.118, 0.05, (0, -0.012)), (-0.345, 0.187, 0.140, 0.055, (0, -0.012)), (-0.322, 0.203, 0.156, 0.06, (0, -0.012)), (-0.236, 0.224, 0.178, 0.06, (0, -0.010)), (-0.220, 0.240, 0.192, 0.065, (0, -0.008)), (-0.211, 0.292, 0.226, 0.07, o_),
      (-0.198, 0.322, 0.246, 0.075, o_), (-0.165, 0.342, 0.262, 0.078, o_), (0.148, 0.345, 0.265, 0.078, o_), (0.151, 0.337, 0.257, 0.072, o_), (0.160, 0.337, 0.257, 0.072, o_), (0.163, 0.350, 0.270, 0.080, o_), (0.170, 0.355, 0.275, 0.082, o_), (0.218, 0.355, 0.275, 0.082, o_),
      (0.234, 0.349, 0.269, 0.078, o_), (0.241, 0.335, 0.255, 0.070, o_), (0.242, 0.280, 0.234, 0.070, q_), (0.238, 0.266, 0.220, 0.066, q_)]
caseM = loft([rrect(w, h, r, 5, 1) for _, w, h, r, _ in RG], [g[0] for g in RG], TV, offs=[g[4] for g in RG], cap1=False)
case_ = box(TV + v3(0, 0, -0.02), (0.345, 0.265, 0.185), 0.06) | box(TV + v3(0, 0, 0.200), (0.355, 0.275, 0.040), 0.026) | box(TV + v3(0, -0.012, -0.26), (0.215, 0.170, 0.09), 0.05)     # (the same, roughly, as a field: where the edges are)
cE = corner(case_, 0.012)
def tv_col(P, N):
    c = np.tile(lin(CREAM), (len(P), 1)); q = P - TV
    c = mixc(c, lin(CREAM_D), 0.55 * (P[:, 2] < -0.20)); c = mixc(c, lin(BLUE), ((np.abs(q[:, 1] + 0.205) < 0.018) & (q[:, 2] < 0.17)).astype(f32))
    c = wear(P, c, '#8a6a4a', 0.5, cE(P) * 0.92)
    v = (np.abs(q[:, 2] + 0.02) < 0.13) & (np.abs(q[:, 0]) > 0.33) & (np.abs(q[:, 1] - 0.06) < 0.115); c = mixc(c, lin(DARK), (v & (np.abs(((q[:, 1] / 0.026) % 1) - 0.5) < 0.26)).astype(f32) * 0.92)      # louvres
    bv = (q[:, 2] < -0.33) & (np.abs(q[:, 0]) < 0.15) & (np.abs(q[:, 1] - 0.055) < 0.075); c = mixc(c, lin(DARK), (bv & (np.abs(((q[:, 1] / 0.030) % 1) - 0.5) < 0.27)).astype(f32) * 0.92)
    k = np.stack([q[:, 0], q[:, 1] + 0.098], 1) / 0.072; d = np.hypot(k[:, 0], k[:, 1]); bk = q[:, 2] < -0.30       # a sticker on the back, the thing one sees of him in a race: his sign, a bolt
    flash = poly2([(-0.10, 0.78), (0.46, 0.78), (0.18, 0.18), (0.52, 0.18), (-0.24, -0.82), (-0.04, -0.12), (-0.44, -0.12)])(k)
    c = mixc(c, lin(BLUE_D), (bk & (d < 1.0)).astype(f32)); c = mixc(c, lin(TAPE), (bk & (d < 0.88)).astype(f32)); return mixc(c, lin(BLUE_D), (bk & (flash < 0)).astype(f32))
def tv_bump(P): q = P - TV; v = ((np.abs(q[:, 0]) > 0.33) & (np.abs(q[:, 2] + 0.02) < 0.13) & (np.abs(q[:, 1] - 0.06) < 0.115)); return -0.003 * v * (np.abs(((q[:, 1] / 0.026) % 1) - 0.5) < 0.26)
m.part('tv', None, mesh=caseM, col=tv_col, mat='enamel', w=rigid('head'), far=0.22, bump=tv_bump, ao_tint='#8a6a45', dens=0.85, neps=0.002)
bezM = loft([rrect(w, h, 0.066 - i * 0.004, 5, 1) for i, (w, h, _) in enumerate(((0.266, 0.220, 0), (0.258, 0.212, 0), (0.246, 0.200, 0), (0.238, 0.192, 0)))], [0.238, 0.2435, 0.236, 0.196], v3(SC[0], SC[1], 0), cap0=False, cap1=False)
bezM = (bezM[0], bezM[1][:, ::-1], -bezM[2]) if bezM[2][:, 2].mean() < 0 else bezM                                 # a funnel: loft() takes its outside for the front
m.part('bezel', None, mesh=bezM, col=DARK, mat='rubber', w=rigid('head'), far=0.3, dens=0.6)
picM = loft([rrect(SW * k + 0.004, SH * k + 0.004, 0.058 * k, 5, 1) for k in (1, 0.86, 0.62, 0.32)], [0.198, 0.209, 0.219, 0.225], v3(SC[0], SC[1], 0), cap0=False, crease=0)
m.part('picture', None, mesh=picM, col='#10222c', mat='screen', role='face', w=rigid('head'), far=0, ao=0.5, nmap=False, dens=0.5)
kn = lambda x, y, r, L, a: join(revolve([(r, 0), (r * 0.94, L * 0.80), (r * 0.80, L), (0, L)], (x, y, 0.232), (0, 0, 1), 18), moved(revolve([(r * 0.20, -r * 0.72), (r * 0.26, 0), (r * 0.20, r * 0.72), (0, r * 0.74)], (0, 0, 0), (0, 1, 0), 6), (x, y, 0.232 + L), (0, 0, a)))
m.part('knobs', None, mesh=join(kn(-0.262, 0.955, 0.041, 0.040, -0.6), kn(-0.262, 0.850, 0.033, 0.034, 0.9)), col=lambda P, N: mixc(lin(DARK), lin('#f4f8ff'), (P[:, 2] > np.where(P[:, 1] > 0.90, 0.2735, 0.2675)).astype(f32)), mat='enamel', w=rigid('head'), far=0.12, dens=0.8)
m.part('speaker', None, mesh=join(*[rbox((-0.264, 0.745 - i * 0.022, 0.241), (0.040, 0.0055, 0.0045), 0.004, n=2) for i in range(4)]), col=DARK, mat='rubber', w=rigid('head'), far=0, dens=0.5)
# the cracked corner, held together with sticky tape
tq = euler(0, 0, -0.62); tape = (box(TV + v3(0.292, 0.222, 0.18), (0.105, 0.021, 0.085), 0.006, tq) | box(TV + v3(0.300, 0.208, 0.18), (0.021, 0.090, 0.085), 0.006, euler(0, 0, -0.52))) & (case_.grow(0.005) - case_.grow(-0.004))
m.part('tape', tape, col=lambda P, N: lin(TAPE) * (0.88 + 0.2 * noise(P, 90)[:, None]), mat='tape', w=rigid('head'), tris=260, h=0.006, far=0, dens=0.8)
# two aerials on a dome, one of them badly bent
AL = [v3(0.055, 1.13, -0.03), v3(0.155, 1.30, -0.06), v3(0.265, 1.44, -0.08), v3(0.345, 1.60, -0.10)]
AR = [v3(-0.055, 1.13, -0.03), v3(-0.150, 1.29, -0.05), v3(-0.305, 1.355, -0.03), v3(-0.270, 1.235, 0.00)]
m.part('dome', None, mesh=revolve([(0.100, -0.012), (0.098, 0.010), (0.080, 0.034), (0.046, 0.050), (0.0, 0.055)], (0, 1.112, -0.03), (0, 1, 0), 18), col=DARK, mat='rubber', w=rigid('head'), far=0.3, dens=0.5)
for nm, pts in (('A', AL), ('B', AR)):
    for i in range(3): m.bone(f'aerial{nm}{i}', 'head' if i == 0 else f'aerial{nm}{i - 1}', pts[i])
    rod = join(sweep(pts, [0.013, 0.0105, 0.009, 0.0075], 6, 12), revolve([(0.0, -0.031), (0.018, -0.025), (0.030, -0.008), (0.030, 0.008), (0.018, 0.025), (0, 0.031)], pts[-1], pts[-1] - pts[-2], 12))
    m.part('aerial ' + nm, None, mesh=rod, col=lambda P, N, e=pts[-1]: mixc(lin('#e6edf8'), lin(ORANGE), (np.linalg.norm(P - e, axis=1) < 0.034).astype(f32)), mat='steel', w=strand([f'aerial{nm}{i}' for i in range(3)], pts, root=None), far=0.5, dens=0.5)
# the neck is a real spring: it stretches when the head pops up
hl = [v3(0.062 * math.cos(t * 22), 0.40 + 0.185 * t, 0.062 * math.sin(t * 22)) for t in np.linspace(0, 1, 46)]
nk = lambda P: {'chest': 1 - sstep(0.40, 0.58, P[:, 1]), 'head': sstep(0.40, 0.58, P[:, 1])}
m.part('spring', None, mesh=sweep(hl, 0.0125, 6), col=STEEL, mat='steel', w=nk, far=0.0, dens=0.45)

# ---------------------------------------------------------------- the chest
CH_ = v3(0, 0.245, -0.005); chest = box(CH_, (0.205, 0.165, 0.150), 0.045); chE = corner(chest, 0.012)
chestM = join(rbox(CH_, (0.205, 0.165, 0.150), 0.042, r2=0.055, n=5), rbox(CH_ + v3(0, 0.166, 0), (0.140, 0.026, 0.100), 0.018, n=3))
def chest_col(P, N):
    q = P - CH_; c = np.tile(lin(BLUE), (len(P), 1)); fr = q[:, 2] > 0.10
    c = mixc(c, lin(CREAM), ((np.abs(q[:, 0] + 0.125) < 0.018) | (np.abs(q[:, 0] + 0.165) < 0.007)).astype(f32))                # a racing stripe, off centre
    c = wear(P, c, STEEL, 0.55, chE(P) * 0.95)
    for x in (-0.17, 0.17):
        for y in (-0.13, 0.12): d = np.hypot(q[:, 0] - x, q[:, 1] - y); c = mixc(c, lin(STEEL), (d < 0.011).astype(f32)); c = mixc(c, lin(BLUE_D), ((d > 0.011) & (d < 0.015)).astype(f32))      # rivets
    bk = q[:, 2] < -0.10; c = mixc(c, lin(CREAM), (bk & (np.abs(np.hypot(q[:, 0], q[:, 1] - 0.01) - 0.082) < 0.008)).astype(f32))         # 01 on the back
    d0 = np.abs(np.hypot((q[:, 0] - 0.032) / 0.72, q[:, 1] - 0.01) - 0.036) - 0.010; d1 = np.maximum(np.abs(q[:, 0] + 0.034) - 0.0095, np.abs(q[:, 1] - 0.01) - 0.045); return mixc(c, lin(CREAM), (bk & (np.minimum(d0, d1) < 0)).astype(f32))
def chest_bump(P): q = P - CH_; o = 0; return sum(0.004 * sstep(0.013, 0.007, np.hypot(q[:, 0] - x, q[:, 1] - y)) for x in (-0.17, 0.17) for y in (-0.13, 0.12))
m.part('chest', None, mesh=chestM, col=chest_col, mat='enamel', w=rigid('chest'), far=0.25, bump=chest_bump, ao_tint='#0d1f66', neps=0.002)
G1, G2 = v3(0.072, 0.325, 0.145), v3(-0.045, 0.335, 0.145)
gz = lambda g, r: revolve([(r, 0), (r, 0.014), (r * 0.93, 0.021), (r * 0.80, 0.021), (r * 0.76, 0.012), (0, 0.012)], g, (0, 0, 1), 22)
def gauge_col(P, N):
    c = np.tile(lin(STEEL), (len(P), 1))
    for g, r, a0 in ((G1, 0.044, -1.05), (G2, 0.032, 0.9)):
        q = P[:, :2] - g[:2]; d = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(-q[:, 0], q[:, 1]); face_ = d < r; c = mixc(c, lin('#fffbe8'), face_.astype(f32)); tick = face_ & (d > r * 0.74) & (np.abs(((a / 0.45 + 0.5) % 1) - 0.5) < 0.13) & (np.abs(a) < 2.3); c = mixc(c, lin(DARK), tick.astype(f32))
        c = mixc(c, lin('#ff3b3b'), (face_ & (d > r * 0.74) & (a < -1.2) & (a > -2.3)).astype(f32) * 0.8); u = v3(-math.sin(a0), math.cos(a0)); s = q @ u; w = np.abs(q[:, 0] * u[1] - q[:, 1] * u[0]); c = mixc(c, lin('#ff3b3b'), ((s > -0.008) & (s < r * 0.82) & (w < 0.0042)).astype(f32)); c = mixc(c, lin(DARK), (d < 0.008).astype(f32))
    return c
m.part('gauges', None, mesh=join(gz(G1, 0.058), gz(G2, 0.043)), col=gauge_col, mat='enamel', w=rigid('chest'), far=0.0, dens=1.5)
lamp = lambda x: revolve([(0.019, 0), (0.017, 0.009), (0.009, 0.015), (0, 0.016)], (x, 0.225, 0.143), (0, 0, 1), 10)
m.part('lamps', None, mesh=join(*[lamp(0.105 - i * 0.050) for i in range(4)]), col=lambda P, N: np.where((P[:, 0] > 0.08)[:, None], lin('#ff4a3a'), np.where((P[:, 0] > 0.03)[:, None], lin('#ffd23a'), lin('#39f0ff'))), mat='lamp', w=rigid('chest'), far=0, ao=0.3, dens=0.5)
patch = plate([(-0.055, -0.045), (0.050, -0.052), (0.058, 0.040), (-0.048, 0.050)], (0.118, 0.158, 0.146), (0, 0, 1), 0.012, 0.004)
m.part('patch', patch, col=lambda P, N: wear(P, np.tile(lin(COPPER), (len(P), 1)), DARK, 0.3) * np.where((np.minimum(np.abs(np.abs(P[:, 0] - 0.118) - 0.042), 9) < 0.007)[:, None] & (np.abs(np.abs(P[:, 1] - 0.158) - 0.036) < 0.007)[:, None], 0.45, 1), mat='copper', w=rigid('chest'), tris=90, h=0.006, far=0, dens=0.9)
def bellows(r, L, n, amp=0.008):
    """a rubber hose with folds, from height 0 to L"""
    return [(r + (amp if i % 2 else -amp), L * i / (2 * n)) for i in range(2 * n + 1)]
m.part('waist', None, mesh=revolve(bellows(0.122, 0.095, 3, 0.010), (0, 0.010, -0.005), (0, 1, 0), 18, crease=0.2), col=DARK, mat='rubber', w=lambda P: {'hips': 1 - sstep(0.03, 0.10, P[:, 1]), 'spine': sstep(0.03, 0.10, P[:, 1])}, far=0.2, dens=0.4)
m.part('pelvis', None, mesh=rbox((0, -0.020, 0.0), (0.155, 0.062, 0.120), 0.030, n=3), col=lambda P, N: wear(P, np.tile(lin(BLUE_D), (len(P), 1)), STEEL, 0.4), mat='worn', w=rigid('hips'), far=0.4, dens=0.45)
# a mains lead with its plug for a tail, swinging behind the seat
CD = [v3(-0.10, 0.60, -0.30), v3(-0.19, 0.47, -0.43), v3(-0.27, 0.40, -0.55), v3(-0.33, 0.47, -0.68), v3(-0.35, 0.60, -0.76)]; CD[0] = v3(-0.12, 0.72, -0.335)
for i in range(4): m.bone(f'cord{i}', 'head' if i == 0 else f'cord{i - 1}', CD[i])
pd = norm(CD[4] - CD[3]); pR = frame(pd); pin = lambda x: sweep([CD[4] + pd * 0.055 + pR[:, 0] * x, CD[4] + pd * 0.110 + pR[:, 0] * x], 0.0068, 6)
plug = join(revolve([(0.012, -0.012), (0.024, 0.0), (0.036, 0.040), (0.036, 0.060), (0.028, 0.068), (0, 0.068)], CD[4], pd, 12), pin(0.016), pin(-0.016))
m.part('cord', None, mesh=join(sweep(CD, 0.0135, 6, 18), plug), col=lambda P, N: mixc(lin(DARK), lin(COPPER), (((P - CD[4]) @ pd) > 0.070).astype(f32)), mat='rubber', w=strand([f'cord{i}' for i in range(4)], CD, root=None), far=0.35, dens=0.45)

# ---------------------------------------------------------------- the left arm: thin, blue, his own
aL = norm(b.E - b.S); wL = norm(b.W - b.E); LA = float(np.linalg.norm(b.E - b.S)); LF = float(np.linalg.norm(b.W - b.E))
bl = lambda c, r, sg=10, st=5: revolve([(r * math.sin(a), -r * math.cos(a)) for a in np.linspace(0, math.pi, st + 1)], c, (0, 0, 1), sg)      # a ready ball
m.part('L shoulder', None, mesh=join(bl(b.S, 0.068, 14, 7), revolve([(0.040, -0.030), (0.052, -0.024), (0.052, 0.0), (0.040, 0.006)], b.S - v3(0.050, 0, 0), (1, 0, 0), 14)), col=lambda P, N: wear(P, np.tile(lin(BLUE), (len(P), 1))), mat='enamel', w=rigid('armL'), far=0.3, dens=0.6)
m.part('L hose', None, mesh=revolve(bellows(0.034, LA, 11, 0.0055), b.S, aL, 9, crease=0.2), col=DARK, mat='rubber', w=rigid('armL'), far=0.12, dens=0.35)
fcP = [(0.0, -0.034), (0.030, -0.030), (0.046, -0.016), (0.050, 0.0), (0.050, 0.050), (0.0465, 0.054), (0.0465, 0.062), (0.051, 0.066), (0.062, LF - 0.082), (0.067, LF - 0.078), (0.067, LF - 0.062), (0.060, LF - 0.055), (0.044, LF - 0.055), (0.036, LF - 0.030), (0.0, LF - 0.030)]
def ring_wear(P, c, o, ax, hs):   # chips along the turned edges at heights hs
    h = (P - o) @ ax; return wear(P, c, STEEL, 0.5, np.max([np.clip(1 - np.abs(h - x) / 0.007, 0, 1) for x in hs], 0) * 0.62)
m.part('L forearm', None, mesh=revolve(fcP, b.E, wL, 16), col=lambda P, N: ring_wear(P, mixc(lin(BLUE), lin(CREAM), (np.abs((P - b.E) @ wL - 0.135) < 0.013).astype(f32)), b.E, wL, (0.052, 0.066, LF - 0.078, LF - 0.060)), mat='enamel', w=rigid('foreL'), far=0.25, dens=0.8)
fL = fist(0.98, WHEEL['rim'], finger=0.027, fingers=3)
for sd, x in (('L', 1), ('R', -1)): m.bone('fist' + sd, 'hand' + sd, b.W * v3(x, 1, 1)); m.bone('open' + sd, 'hand' + sd, b.W * v3(x, 1, 1))
def glove(c0): return lambda P, N: wear(P, np.tile(lin(c0), (len(P), 1)), DARK, 0.3)
m.part('L fist', fL.at(b.G, b.GF).u(ball(b.W, 0.034), 0.01), col=glove('#dfe6f2'), mat='worn', w=rigid('fistL'), tris=560, h=0.0055, far=0.14, dens=0.8)

# ---------------------------------------------------------------- the right arm: orange, borrowed from a digger
T = lambda P: P * R_
def rpart(name, sh, col, mat, w, **k):
    c2 = col if isinstance(col, str) else (lambda P, N: col(T(P), N)); w2 = lambda P: {(b_[:-1] + 'R' if b_.endswith('L') else b_): x for b_, x in w(T(P)).items()}
    return m.part(name, sh.flip(), col=c2, mat=mat, w=w2, **k) if isinstance(sh, S) else m.part(name, None, mesh=flipped(sh), col=c2, mat=mat, w=w2, **k)
shC, shR = b.S + v3(0.034, 0.030, 0), euler(0, 0, -0.18); shE = corner(box(shC, (0.112, 0.105, 0.110), 0.030, shR), 0.012)
bolt4 = join(*[moved(revolve([(0.016, 0), (0.016, 0.008), (0.010, 0.012), (0, 0.012)], (0, 0, 0), (1, 0, 0), 6), shC + shR @ v3(0.111, y, z), shR) for y in (-0.060, 0.060) for z in (-0.065, 0.065)])
rpart('R shoulder', join(rbox(shC, (0.112, 0.105, 0.110), 0.026, shR, n=4, r2=0.045), bolt4), lambda P, N: wear(P, np.tile(lin(ORANGE), (len(P), 1)), STEEL, 0.6, shE(P) * 0.95), 'enamel', rigid('armL'), far=0.25, dens=0.8, ao_tint='#8a2c08')
rpart('R elbow', join(sweep([b.S, b.E], 0.050, 10), revolve([(0, -0.080), (0.050, -0.080), (0.064, -0.070), (0.064, 0.070), (0.050, 0.080), (0, 0.080)], b.E, (0, 0, 1), 16)), lambda P, N: np.tile(lin('#59627a'), (len(P), 1)), 'steel', rigid('armL'), far=0.3, dens=0.45)
foP = [(0.0, 0.030), (0.066, 0.030), (0.076, 0.040), (0.082, 0.085), (0.094, LF - 0.120), (0.104, LF - 0.115), (0.104, LF - 0.070), (0.096, LF - 0.060), (0.064, LF - 0.060), (0.050, LF - 0.030), (0.0, LF - 0.030)]
def haz(P, N):
    s = (P - b.E) @ wL; Fr = frame(wL); a = np.arctan2((P - b.E) @ Fr[:, 0], (P - b.E) @ Fr[:, 1]); band = (s > LF - 0.116) & (s < LF - 0.068); c = mixc(lin(ORANGE), np.where((((a * 5 / math.pi + s * 24) % 1) < 0.5)[:, None], lin('#ffd23a'), lin(DARK)), band.astype(f32))
    return ring_wear(P, c, b.E, wL, (0.040, LF - 0.118, LF - 0.062))
rpart('R forearm', revolve(foP, b.E, wL, 18), haz, 'enamel', rigid('foreL'), far=0.25, dens=0.9, ao_tint='#8a2c08')
pa, pb = b.S + v3(0.03, -0.080, 0.02), b.E + wL * 0.10 + v3(0, -0.088, 0)
rpart('R piston', join(sweep([pa, (pa + pb) / 2], 0.026, 8), sweep([(pa + pb) / 2, pb], 0.013, 8)), STEEL, 'steel', soft([('armL', cap(b.S, b.E, 0.05)), ('foreL', cap(b.E, b.W, 0.05))], 0.03), far=0.0, dens=0.4)
fR = fist(1.42, WHEEL['rim'], finger=0.029, fingers=3, thick=1.1)
rpart('R fist', fR.at(b.G, b.GF).u(ball(b.W, 0.048), 0.01), glove('#6d7890'), 'worn', rigid('fistL'), tris=640, h=0.0065, far=0.14, dens=0.8)
d = norm(b.W - b.E); Rh = frame(np.cross(d, v3(1, 0, 0)), d); Rh = np.stack([np.cross(d, Rh[:, 2]), d, Rh[:, 2]], 1)
m.part('L open', open_hand(0.98, finger=0.027, fingers=3).at(b.W, Rh), col=glove('#dfe6f2'), mat='worn', w=rigid('openL'), tris=360, h=0.0065, far=0, solid=False, dens=0.6)
rpart('R open', open_hand(1.42, finger=0.029, fingers=3).at(b.W, Rh), glove('#6d7890'), 'worn', rigid('openL'), tris=380, h=0.0075, far=0, solid=False, dens=0.55)

# ---------------------------------------------------------------- thin steel legs in big blue boots
m.part('legs', None, mesh=join(sweep([b.H, b.K], 0.030, 8), sweep([b.K, b.A], 0.026, 8), bl(b.K, 0.055)), col=STEEL, mat='steel', w=b.leg_w(), far=0.2, mirror=True, dens=0.35)
up_, so_, BR = boot(b, 1.18, tall=0.05)
bE = corner(up_, 0.012)
m.part('boot', up_, col=lambda P, N: wear(P, mixc(lin(BLUE), lin(CREAM), (((P - b.A) @ BR)[:, 2] > 0.135).astype(f32)), STEEL, 0.5), mat='enamel', w=rigid('footL'), tris=300, h=0.010, far=0.2, mirror=True, dens=0.6)
m.part('sole', so_, col=DARK, mat='rubber', w=rigid('footL'), tris=120, h=0.010, far=0.25, mirror=True, dens=0.35)

m.extras['open'] = Rh.T.round(4).tolist()
m.extras.update(
    top=[0, 1.40, 0], face=dict(kind='screen', screen=dict(x=float(SC[0]), y=float(SC[1] - b.head[1]), w=SW, h=SH, dark='#0b3444'), led='#6ff6ff'), portrait=dict(yaw=0.38, y=0.36, dist=3.5),
    chains=[dict(bones=['aerialA0', 'aerialA1', 'aerialA2'], k=420, c=5.5, inertia=0.5, wind=0.16, flutter=0.05, sway=0.02, gain=1.1), dict(bones=['aerialB0', 'aerialB1', 'aerialB2'], k=330, c=4.5, inertia=0.5, wind=0.16, flutter=0.05, sway=0.02, gain=1.1),
            dict(bones=['cord0', 'cord1', 'cord2', 'cord3'], k=45, c=4.2, inertia=0.5, wind=0.10, flutter=0.09, sway=0.05)],
    style='bolt')

if __name__ == '__main__': finish(m)
