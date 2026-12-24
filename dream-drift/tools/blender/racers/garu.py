"""tools/blender/racers/garu.py — BLOCKOUT (final proportions, pose, colours). Garu, the forest monster with the softest
heart: a big shaggy pear, two blunt tusks, one long and one broken horn with a flower tied to it.
    python tools/blender/racers/garu.py [--draft] [--data] [--out=file.glb]"""
from common import *

m = Model('garu', normal=512, ss=1)
MOSS, MOSS_D, MOSS_L, BELLY, SKIN, HORN, HORN_D, PINK, CLAW = '#4fae5c', '#1f6a3c', '#9fd86a', '#d9e89a', '#b9d98a', '#f3e2b4', '#a8804a', '#ff8fb8', '#4a3a34'
m.mat('fur', rough=0.92, cloth=0.8, sss=0.3); m.mat('skin', rough=0.6, sss=0.7); m.mat('horn', rough=0.45, coat=0.3); m.mat('petal', rough=0.6, sss=0.6, cloth=0.3); m.mat('pads', rough=0.7)

b = Body(m, spine=0.14, chest=0.32, neck=0.62, head=0.68, shoulder=(0.335, 0.50, 0.03), arm=(0.34, 0.33), elbow=(1.0, -0.45, -0.1), angle=1.25, wrist=(-0.015, 0.085, 0.125), lean=0.06, headz=0.05, hip=(0.20, 0.0, 0.10), leg=(0.36, 0.38), knee=(0.4, 1, 0.1))
Hc = v3(0, 0.880, 0.125)
# ---------------------------------------------------------------- the coat
pear = ball((0, 0.190, -0.05), (0.520, 0.390, 0.400)).u(ball((0, 0.52, 0.0), (0.415, 0.300, 0.320)), 0.12)
skull = ball(Hc, (0.325, 0.285, 0.285)); arm_ = cap(b.S, b.E, 0.145, 0.120).u(cap(b.E, b.W - norm(b.W - b.E) * 0.05, 0.120, 0.098), 0.04)
sk = lambda P: shag(P, 0.105, 20, 0, (0, 0, -0.02)); sk2 = lambda P: shag(P, 0.085, 17, 3, (0, 0, 0.1))
tf = []
for x, y, z, dx, dy, dz, r in ((0.40, 0.62, -0.02, 0.17, -0.10, -0.05, 0.075), (0.46, 0.40, -0.10, 0.16, -0.14, -0.06, 0.080), (0.30, 0.68, -0.20, 0.10, -0.10, -0.16, 0.075), (0.26, 0.42, -0.36, 0.05, -0.16, -0.15, 0.085), (0.50, 0.22, -0.16, 0.13, -0.15, -0.08, 0.085), (0.0, 0.66, -0.30, 0.0, -0.10, -0.18, 0.085)):
    tf.append(lock([(x - dx * 0.5, y - dy * 0.4, z - dz * 0.5), (x + dx * 0.3, y + dy * 0.2, z + dz * 0.3), (x + dx, y + dy, z + dz)], r, 0.7, (dx, 0.3, dz)))
body_ = pear.disp(lambda P: 0.052 * sk(P), 0.06).u(union(*tf).sym(), 0.03)
def coat(k, row=0.105): return lambda P, N: _coat(P, N, k)
def _coat(P, N, k):
    h = k(P); c = mixc(lin(MOSS_D), lin(MOSS), sstep(0.05, 0.75, h)); c = mixc(c, lin(MOSS_L), 0.65 * sstep(0.72, 1.0, h)); return c * (0.92 + 0.16 * noise(P, 40)[:, None])
def belly_col(P, N): c = _coat(P, N, sk); w = sstep(0.27, 0.17, np.hypot(P[:, 0] * 0.95, (P[:, 1] - 0.30) * 0.75)) * (P[:, 2] > 0.1); h = sk(P); return mixc(c, mixc(lin('#a8b866'), lin(BELLY), h), w)
down = lambda P: np.tile(v3(0, -1, 0), (len(P), 1)) + 0.4 * norm(P * v3(1, 0, 1))
def bw(P):
    y = P[:, 1]; k = sstep(0.16, 0.46, y); h = sstep(0.18, 0.02, y); return {'chest': k, 'hips': (1 - k) * h, 'spine': (1 - k) * (1 - h)}
m.part('body', body_, col=belly_col, mat='fur', w=bw, tris=1900, h=0.016, far=0.16, neps=0.006, flow=down, bump=lambda P: 0.004 * np.abs(np.sin(np.arctan2(P[:, 0], P[:, 2]) * 60 + 5 * noise(P, 12))), ao_tint='#0d3a26', dens=0.6)
ak = lambda P: shag(np.stack([(P - b.E) @ frame(norm(b.W - b.S))[:, 0], -((P - b.S) @ norm(b.W - b.S)), (P - b.E) @ frame(norm(b.W - b.S))[:, 1]], 1), 0.085, 9, 2)
atf = union(lock([b.E + v3(-0.02, 0.0, 0), b.E + v3(0.07, -0.07, -0.03), b.E + v3(0.13, -0.17, -0.05)], 0.080, 0.7), lock([b.S + v3(0.02, 0.05, 0), b.S + v3(0.14, 0.02, 0), b.S + v3(0.23, -0.09, 0.02)], 0.085, 0.7))
m.part('arm', arm_.disp(lambda P: 0.036 * ak(P), 0.045).u(atf, 0.03), col=coat(ak), mat='fur', w=soft([('chest', pear), ('armL', cap(b.S, b.E, 0.13)), ('foreL', cap(b.E, b.W, 0.11))], 0.03), tris=720, h=0.013, far=0.16, neps=0.006, mirror=True, flow=down, ao_tint='#0d3a26', dens=0.55)
# ---------------------------------------------------------------- head: a smooth muzzle looks out of the fur; heavy underjaw
mz = ball(Hc + v3(0, -0.015, 0.115), (0.262, 0.215, 0.205)).u(ball(Hc + v3(0, -0.135, 0.180), (0.205, 0.095, 0.150)), 0.05).u(ball(Hc + v3(0, -0.008, 0.330), (0.060, 0.042, 0.042)), 0.02)
def mcol(P, N):
    q = P - Hc; c = np.tile(lin(SKIN), (len(P), 1)); c = mixc(c, lin(CLAW), (ball(Hc + v3(0, -0.008, 0.330), (0.062, 0.045, 0.045))(P) < 0.002).astype(f32) * 0.92); return mixc(c, lin(PINK), 0.55 * np.exp(-(((np.abs(q[:, 0]) - 0.190) / 0.05) ** 2 + ((q[:, 1] + 0.055) / 0.034) ** 2)) * (q[:, 2] > 0.05))
m.part('muzzle', mz, col=mcol, mat='skin', role='face', w=rigid('head'), tris=1200, h=0.010, dens=0.9, keep=lambda C: C[:, 2] > Hc[2] + 0.02, ao_tint='#3f7a3a')
hood_ = skull.disp(lambda P: 0.045 * sk2(P), 0.06).cut(ball(Hc + v3(0, -0.045, 0.300), (0.225, 0.205, 0.235)), 0.03)
ht = [lock([(x * 0.5, 1.13, 0.0), (x * 0.9, 1.17, -0.04), (x, y, z)], 0.07, 0.65) for x, y, z in ((0.10, 1.28, -0.12), (-0.06, 1.30, -0.06), (0.20, 1.20, -0.14), (-0.18, 1.22, -0.10))]
ck = union(*[lock([(0.28, 0.90 - i * 0.075, 0.14), (0.36, 0.86 - i * 0.085, 0.12), (0.45 - i * 0.02, 0.75 - i * 0.085, 0.10)], 0.065, 0.65, (0, 0.4, 1)) for i in range(3)])
fr = union(*[lock([(x * 0.75, 1.13, 0.26), (x, 1.065, 0.385), (x * 1.12 + 0.01, y, 0.40)], 0.052, 0.5, (0, 0.3, 1)) for x, y in ((-0.20, 0.945), (-0.115, 0.985), (-0.03, 0.96), (0.055, 0.99), (0.135, 0.95), (0.215, 0.94))])
m.part('mane', hood_.u(union(*ht), 0.03).u(ck.sym(), 0.03).u(fr, 0.02), col=lambda P, N: mixc(_coat(P, N, sk2), lin(MOSS_L), 0.5 * sstep(0.35, 0.42, P[:, 2])), mat='fur', w=soft([('head', skull), ('chest', ball((0, 0.5, 0), (0.4, 0.2, 0.3)))], 0.03), tris=1900, h=0.013, far=0.16, neps=0.006, flow=down, ao_tint='#0d3a26', dens=0.7)
m.part('tusk', tube([(0.098, 0.715, 0.330), (0.112, 0.760, 0.352), (0.108, 0.812, 0.352)], [0.034, 0.030, 0.018], n=10), col=HORN, mat='horn', w=rigid('head'), tris=170, h=0.007, far=0.25, mirror=True, dens=0.5)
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
m.part('leg', lg, col=lambda P, N: _coat(P, N, lambda Q: shag(Q, 0.1, 9, 5, b.K * v3(1, 0, 1))), mat='fur', w=b.leg_w(), tris=360, h=0.015, far=0.15, mirror=True, dens=0.4)
up_, so_, BR = boot(b, 1.45, tall=0.03); toes = union(*[ball((x, -0.050, 0.225), (0.036, 0.040, 0.046)) for x in (-0.062, 0.0, 0.062)]).at(b.A, BR)
m.part('foot', up_.u(toes, 0.02), col=lambda P, N: mixc(lin(MOSS), lin(CLAW), (((P - b.A) @ BR)[:, 2] > 0.236).astype(f32)), mat='fur', w=rigid('footL'), tris=300, h=0.012, far=0.18, mirror=True, dens=0.4)
hands(m, b, 'fur', lambda P, N: mixc(lin(MOSS), lin(MOSS_L), 0.35 * noise(P, 25)), k=1.55, finger=0.033, fingers=3, thick=1.1, tris=520, open_tris=360, h=0.008, dens=0.6, ao_tint='#0d3a26')

m.extras.update(top=[0, 1.45, 0], portrait=dict(y=0.24, dist=3.9),
    face=dict(kind='eyes', eye=dict(x=0.112, y=float(Hc[1] + 0.052 - b.head[1]), rx=0.050, ry=0.056, iris='#5a3420', iris2='#c98a4a', ring='#24100a', line='#1c3a20', lash=0.0, size=0.92, white='#fffef2'), brow=dict(y=0.080, len=0.050, w=0.026, color=MOSS_D, taper=0.2),
              mouth=dict(y=float(Hc[1] - 0.128 - b.head[1]), w=0.115, line='#2a4a24', inside='#6a2230', teeth='#fff6dc', tooth=0.7), skin=SKIN, lid='#93bd66', moods=dict(normal=dict(m=-0.15, bt=-0.45), focus=dict(m=-0.4, bt=-0.6, slant=-0.1))),
    chains=[], style='garu')

if __name__ == '__main__': finish(m)
