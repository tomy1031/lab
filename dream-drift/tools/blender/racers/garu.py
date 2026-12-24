"""tools/blender/racers/garu.py — Garu, the forest monster with the softest
heart: a big shaggy pear, two blunt tusks, one long and one broken horn with a flower tied to it.
    python tools/blender/racers/garu.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('garu', normal=512)
MOSS, MOSS_D, MOSS_L, BELLY, SKIN, HORN, HORN_D, PINK, CLAW = '#46a85a', '#14573a', '#a4dd62', '#e2eda0', '#c4e296', '#f3e2b4', '#a8804a', '#ff8fb8', '#4a3a34'
m.mat('fur', rough=0.88, cloth=0.55, sss=0.35, hair=0.18); m.mat('skin', rough=0.6, sss=0.7); m.mat('horn', rough=0.45, coat=0.3); m.mat('petal', rough=0.6, sss=0.6, cloth=0.3); m.mat('pads', rough=0.7)

b = Body(m, spine=0.14, chest=0.32, neck=0.62, head=0.68, shoulder=(0.335, 0.50, 0.03), arm=(0.34, 0.33), elbow=(1.0, -0.45, -0.1), angle=1.25, wrist=(-0.015, 0.085, 0.125), lean=0.06, headz=0.05, hip=(0.20, 0.0, 0.10), leg=(0.36, 0.38), knee=(0.4, 1, 0.1))
Hc = v3(0, 0.880, 0.125)
# ---------------------------------------------------------------- the coat
pear = ball((0, 0.190, -0.05), (0.520, 0.390, 0.400)).u(ball((0, 0.52, 0.0), (0.415, 0.300, 0.320)), 0.12)
skull = ball(Hc, (0.325, 0.285, 0.285)); arm_ = cap(b.S, b.E, 0.145, 0.120).u(cap(b.E, b.W - norm(b.W - b.E) * 0.05, 0.120, 0.098), 0.04)
rnd = np.random.default_rng(4)
def coat(sdf, o, rows, L, w, down=(0, -1, 0), skip=lambda p: False, **kw):
    """rows of soft locks round the point o, lowest row first, each row half a step further round: [(elevation, how many), …]"""
    out_ = []
    for r, (el, n) in enumerate(rows):
        for i in range(n):
            az = (i + 0.5 * (r % 2) + rnd.uniform(-0.14, 0.14)) / n * 2 * math.pi; e = el + rnd.uniform(-0.05, 0.05); p, nn = surface(sdf, o, (math.sin(az) * math.cos(e), math.sin(e), math.cos(az) * math.cos(e)))
            if skip(p): continue
            k = rnd.uniform(0.88, 1.15); out_.append(tuft(p, nn, v3(down) + v3(rnd.uniform(-0.22, 0.22), 0, rnd.uniform(-0.1, 0.1)) + nn * v3(1, 0, 1) * 0.5, L * k, w * rnd.uniform(0.92, 1.1), id=len(out_) + 1, **kw))
    return out_
def fur(P, k=1.0):
    """fine strands running down: 0 … 1"""
    q = P * v3(1, 0.13, 1); return np.clip(0.5 + k * (0.9 * (noise(q, 75) - 0.5) + 0.7 * (noise(q + 3.1, 34, 2) - 0.5)), 0, 1)
def coat_col(P): return mixc(mixc(lin(MOSS_D), lin(MOSS), 0.62 + 0.38 * fur(P)), lin(MOSS_L), 0.30 * sstep(0.62, 0.95, fur(P)))
def lock_col(P, N, A):
    """as the coat where the lock grows out of it, sunlit towards the tip"""
    s = A[:, 0]; f = fur(P, 1.2); v = np.sin(A[:, 2] * 12.9898) * 0.5 + 0.5; c = mixc(coat_col(P), lin(MOSS), 0.5 * sstep(0.1, 0.4, s)); c = mixc(c, lin(MOSS_L), (0.42 + 0.28 * v) * sstep(0.35, 1.0, s + 0.22 * (f - 0.5))); return c * (0.90 + 0.10 * A[:, 1])[:, None]
down = lambda P: np.tile(v3(0, -1, 0), (len(P), 1)) + 0.4 * norm(P * v3(1, 0, 1))
def bw(P):
    y = P[:, 1]; k = sstep(0.16, 0.46, y); h = sstep(0.18, 0.02, y); return {'chest': k, 'hips': (1 - k) * h, 'spine': (1 - k) * (1 - h)}
belly = lambda P: sstep(0.29, 0.20, np.hypot(P[:, 0], (P[:, 1] - 0.30) * 0.72)) * (P[:, 2] > 0.1)
fuzz = lambda P: 0.0045 * fur(P)
m.part('body', pear, col=lambda P, N: mixc(coat_col(P), mixc(lin('#bccd7e'), lin(BELLY), fur(P)), belly(P)), mat='fur', w=bw, tris=500, h=0.018, far=0.22, neps=0.004, flow=down, bump=fuzz, ao=0.55, ao_tint='#12512c', dens=0.6)
hid = lambda p: (p[2] > 0.20 and abs(p[0]) < 0.24 and 0.02 < p[1] < 0.58) or p[1] < 0.03                                # the belly shows; what sits in the kart is never seen
C1 = Locks(*coat(pear, (0, 0.30, -0.02), [(-0.12, 15), (0.18, 15), (0.50, 13), (0.88, 9)], 0.230, 0.072, skip=hid, lift=0.045, curl=0.050, lobes=2, per=3, seg=4, thick=0.55))
m.part('coat', None, **C1.part, col=lock_col, mat='fur', w=lambda P, A: bw(P), far=0.16, ao=0.55, ao_tint='#12512c', dens=0.55)
aw = soft([('chest', pear), ('armL', cap(b.S, b.E, 0.13)), ('foreL', cap(b.E, b.W, 0.11))], 0.03); Ra = frame(norm(b.W - b.S)); al = []
for k, (t0, n) in enumerate(((0.80, 5), (0.52, 6), (0.24, 6), (0.0, 5))):                                              # sleeves of locks, pointing at the hand
    for i in range(n):
        a = (i + 0.5 * (k % 2)) / n * 2 * math.pi; o = b.S + (b.W - b.S) * t0 if t0 < 0.45 else b.E + (b.W - b.E) * (t0 - 0.45) * 1.5
        p, nn = surface(arm_, o, Ra[:, 0] * math.cos(a) + Ra[:, 1] * math.sin(a), 0.4); al.append(tuft(p, nn, norm(b.W - b.S) + v3(0, -0.45, 0), 0.170 * rnd.uniform(0.9, 1.15), 0.054, lift=0.034, curl=0.040, lobes=2, seg=4, thick=0.55, id=len(al) + 1))
m.part('arm', arm_, col=lambda P, N: coat_col(P), mat='fur', w=aw, tris=240, h=0.016, far=0.3, neps=0.004, mirror=True, flow=down, bump=fuzz, ao=0.55, ao_tint='#12512c', dens=0.5)
AL = Locks(*al); m.part('arm coat', None, **AL.part, col=lock_col, mat='fur', w=lambda P, A: aw(P), far=0.16, mirror=True, ao=0.55, ao_tint='#12512c', dens=0.5)
# ---------------------------------------------------------------- head: a smooth muzzle looks out of the fur; heavy underjaw
mz = ball(Hc + v3(0, 0.000, 0.110), (0.275, 0.225, 0.205)).u(ball(Hc + v3(0, -0.130, 0.165), (0.235, 0.110, 0.160)), 0.05).u(ball(Hc + v3(0, -0.020, 0.322), (0.058, 0.040, 0.040)), 0.02)
def mcol(P, N):
    q = P - Hc; c = np.tile(lin(SKIN), (len(P), 1)); c = mixc(c, lin('#d6ecb0'), 0.6 * sstep(0.16, 0.06, np.hypot(q[:, 0] * 0.8, q[:, 1] + 0.10))); nose = ball(Hc + v3(0, -0.020, 0.322), (0.060, 0.043, 0.043)); c = mixc(c, lin('#5b3a3e'), (nose(P) < 0.002).astype(f32) * 0.95)
    c = mixc(c, lin(PINK), 0.75 * np.exp(-(((np.abs(q[:, 0]) - 0.205) / 0.05) ** 2 + ((q[:, 1] + 0.070) / 0.036) ** 2)) * (q[:, 2] > 0.05)); return c
m.part('muzzle', mz, col=mcol, mat='skin', role='face', w=rigid('head'), tris=1100, h=0.010, dens=0.9, keep=lambda C: C[:, 2] > Hc[2] + 0.0, ao_tint='#5f9a4a', ao=0.8)
hood_ = skull.cut(ball(Hc + v3(0, -0.035, 0.300), (0.240, 0.215, 0.245)), 0.03)
m.part('hood', hood_, col=lambda P, N: coat_col(P), mat='fur', w=rigid('head'), tris=340, h=0.016, far=0.3, neps=0.004, flow=down, bump=fuzz, ao=0.55, ao_tint='#12512c', dens=0.6)
fc = lambda p: p[2] > Hc[2] + 0.13 and p[1] < Hc[1] + 0.20
ml = coat(skull, Hc, [(-0.48, 14), (-0.12, 14), (0.24, 12), (0.62, 10), (1.02, 7)], 0.195, 0.063, skip=fc, lift=0.042, curl=0.052, lobes=2, seg=4, thick=0.55)
for az in np.linspace(-1.10, 1.10, 9):                                                                                # the fringe parts over the eyes
    p, nn = surface(skull, Hc, (math.sin(az) * 0.72, 0.80, math.cos(az) * 0.66)); ml.append(tuft(p, nn, v3(math.sin(az) * 0.9 + 0.12 * np.sign(az), -0.55, 0.62), 0.150 + 0.040 * abs(az), 0.050, seg=4, lift=0.048, curl=0.016, lobes=2, id=60 + az))
for sg in (1, -1):
    for i in range(3): p, nn = surface(skull, Hc, (sg * 0.80, 0.12 - i * 0.30, 0.55)); ml.append(tuft(p, nn, v3(sg * 0.75, -0.75, 0.15), 0.19, 0.056, seg=4, lift=0.045, curl=0.055, lobes=2, id=70 + i))   # whiskers
for i, (x, y, z) in enumerate(((0.03, 1, 0.1), (-0.10, 0.9, -0.15), (0.12, 0.9, -0.3))): p, nn = surface(skull, Hc, (x, 1, z * 0.4)); ml.append(tuft(p, nn, v3(x * 5, 0.0, -1), 0.22, 0.055, lift=0.10, curl=0.08, lobes=2, id=80 + i))    # a cowlick
M1 = Locks(*ml); m.part('mane', None, **M1.part, col=lock_col, mat='fur', w=lambda P, A: soft([('head', skull), ('chest', ball((0, 0.5, 0), (0.4, 0.16, 0.3)))], 0.05)(P), far=0.16, ao=0.55, ao_tint='#12512c', dens=0.6)
T0 = surface(mz, Hc + v3(0.088, -0.128, 0.1), (0.05, 0, 1))[0]
m.part('tusk', tube([T0 + v3(0, -0.030, -0.030), T0 + v3(0.012, 0.004, 0.016), T0 + v3(0.012, 0.046, 0.024), T0 + v3(0.004, 0.082, 0.014)], [0.034, 0.034, 0.027, 0.012], n=12), col=lambda P, N: mixc(lin('#fffdf2'), lin('#d9b878'), 0.8 * sstep(0.02, -0.03, P[:, 1] - T0[1])), mat='horn', w=rigid('head'), tris=170, h=0.0075, far=0.3, mirror=True, dens=0.6, ao=0.7, ao_tint='#8a6a3a')
hornC = lambda C: (lambda P, N: mixc(lin(HORN), lin(HORN_D), 0.75 * (np.abs(np.sin(along(P, C)[0] * 30)) > 0.93) + 0.45 * sstep(0.35, 0.0, along(P, C)[0])))
HL = np.array([(0.165, 1.10, 0.06), (0.285, 1.23, 0.04), (0.375, 1.38, 0.03), (0.375, 1.565, 0.08)], f32); HR = np.array([(-0.165, 1.10, 0.06), (-0.270, 1.20, 0.04), (-0.335, 1.285, 0.03)], f32)
m.part('horn long', tube(HL, [0.078, 0.066, 0.050, 0.012], n=18), col=hornC(HL), mat='horn', w=rigid('head'), tris=330, h=0.010, far=0.3, dens=0.5)
brk = tube(HR, [0.078, 0.069, 0.062], n=12) - half(HR[2] - v3(-0.030, 0.035, 0), (0.62, -0.78, 0.05)).disp(lambda P: 0.018 * (cells(P, 26, 3)[0] - 0.5), 0.02)
m.part('horn broken', brk, col=hornC(HR), mat='horn', w=rigid('head'), tris=260, h=0.009, far=0.3, dens=0.5)
fc_, fd = v3(-0.300, 1.262, 0.135), norm(v3(-0.25, 0.25, 0.93)); FR = frame(fd)
petals = union(*[ball((0, 0, 0), (0.043, 0.062, 0.016)).at(fc_ + FR @ v3(0.062 * math.sin(a), 0.062 * math.cos(a), 0.0), FR @ euler(0.25, 0, 0) @ euler(0, 0, -a)) for a in np.arange(5) * 2 * math.pi / 5])
m.part('flower', petals.u(ball(fc_ + fd * 0.012, 0.030), 0.004), col=lambda P, N: mixc(lin(PINK), lin('#ffd84a'), (np.linalg.norm(P - fc_ - fd * 0.012, axis=1) < 0.034).astype(f32)), mat='petal', w=rigid('head'), tris=420, h=0.007, far=0.25, dens=0.7)
m.part('ribbon', ring(HR[1] + v3(-0.030, 0.035, 0), 0.072, 0.014, norm(HR[2] - HR[1]), 1.6), col='#fff4f8', mat='petal', w=rigid('head'), tris=170, h=0.008, far=0, dens=0.4)
# ---------------------------------------------------------------- legs and paws
lg = cap(b.H, b.K, 0.150, 0.125).u(cap(b.K, b.A, 0.125, 0.115), 0.04).disp(lambda P: 0.03 * shag(P, 0.1, 9, 5, b.K * v3(1, 0, 1)), 0.04)
m.part('leg', lg, col=lambda P, N: mixc(lin(MOSS_D), lin(MOSS), shag(P, 0.1, 9, 5, b.K * v3(1, 0, 1))), mat='fur', w=b.leg_w(), tris=130, h=0.018, far=0.2, mirror=True, dens=0.3)
up_, so_, BR = boot(b, 1.45, tall=0.03); toes = union(*[ball((x, -0.050, 0.225), (0.036, 0.040, 0.046)) for x in (-0.062, 0.0, 0.062)]).at(b.A, BR)
m.part('foot', up_.u(toes, 0.02), col=lambda P, N: mixc(lin(MOSS), lin(CLAW), (((P - b.A) @ BR)[:, 2] > 0.236).astype(f32)), mat='fur', w=rigid('footL'), tris=300, h=0.012, far=0.18, mirror=True, dens=0.4)
def paw_col(P, N):
    """fur on the back of the paw, bare fingers"""
    q = (np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1) - b.G) @ b.GF; return mixc(coat_col(P), lin(SKIN), sstep(0.035, 0.005, q[:, 2] + 0.012 * noise(P, 30)))
hands(m, b, 'fur', paw_col, k=1.50, finger=0.028, fingers=3, thick=1.05, cuff=0.062, tris=440, open_tris=320, h=0.008, dens=0.7, ao=0.55, ao_tint='#12512c')
pc = []
for i in range(6): a = i / 6 * 2 * math.pi; R = frame(norm(b.W - b.E)); d = R[:, 0] * math.cos(a) + R[:, 1] * math.sin(a); pc.append(tuft(b.W + d * 0.075, d, b.W - b.E, 0.115, 0.046, lift=0.034, curl=0.03, lobes=2, seg=4, thick=0.55, id=90 + i))   # the coat ends in a fringe over the wrists
PC = Locks(*pc); m.part('paw fringe', None, **PC.part, col=lock_col, mat='fur', w=lambda P, A: {'foreL': np.full(len(P), 0.6, f32), 'handL': np.full(len(P), 0.4, f32)}, far=0.16, mirror=True, ao=0.55, ao_tint='#12512c', dens=0.5)

m.extras.update(top=[0, 1.45, 0], portrait=dict(y=0.24, dist=3.9),
    face=dict(kind='eyes', eye=dict(x=0.122, y=float(Hc[1] + 0.050 - b.head[1]), rx=0.062, ry=0.074, iris='#6a3a1e', iris2='#e0a050', ring='#2c140a', pupil='#180c0a', line='#2a3a1c', lash=0.0, size=0.95, white='#fffef6', shine=1.25, pup=1.25), brow=dict(y=0.094, len=0.056, w=0.034, color='#1d6a40', taper=0.1),
              mouth=dict(y=float(Hc[1] - 0.118 - b.head[1]), w=0.098, line='#4a5a2a', inside='#7a2434', tongue='#ff8f9a', teeth='#fff6dc', tooth=0.7), skin=SKIN, lid='#a6cc78',
              moods=dict(all=dict(bt=-0.45), normal=dict(m=-0.30, tl=0.96, tr=0.96, cut=1.25, slant=-0.12, bt=-0.75, bl=0.2, br=0.2), focus=dict(m=-0.35, bt=-0.7, slant=-0.12, cut=0.8), happy=dict(bt=-0.35, m=0.6, ob=0.8), laugh=dict(bt=-0.3, m=0.55), grin=dict(bt=-0.35, m=0.65, ob=0.45, slant=-0.08, cut=1.0))),
    chains=[], style='garu')

if __name__ == '__main__': finish(m, q=68)
