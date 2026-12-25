#!/usr/bin/env python3
# temple.py — the sunken temple: columns like auger shells, fans, running waves; an arcade and a round hall with an open dome.
#   python tools/blender/courses/coral/temple.py raw.glb [names, comma]
import sys
from ocean import *
model, done = book(sys.argv); rng = np.random.default_rng(5)

IVORY, PINK, SEA, GOLD, DEEP = '#f1e6da', '#eec4c4', '#5fc4bf', '#f0c060', '#2f7f96'
def stone(c=IVORY, k=0.0):   # weathered: paler where it looks up, green-blue stains low down and under ledges
    return lambda P, N: (lambda t, g: (ramp(t, mixc(c, '#8f86a0', 0.42), c, mixc(c, '#ffffff', 0.45)) * (1 - g) + rgb('#6fb8a4') * g))(cl(0.42 + 0.30 * N[:, 1] + 0.32 * nz(P, 0.5, 2) + k), (0.42 * ss(0.12, 0.75, nz(P, 0.22, 7) + 0.2 * nz(P, 0.9, 8)))[:, None])
gold = lambda P, N: ramp(cl(0.5 + 0.35 * N[:, 1] + 0.2 * nz(P, 1.2, 4)), '#a8743a', GOLD, '#ffe9a8')

def column(b, H, R, x=0, z=0, seg=40, nv=12):   # an auger shell: a ridge that winds up the shaft; a fan of petals carries the load
    with b.at((x, 0, z)):
        b.lathe([(R * 1.75, -0.6), (R * 1.75, 0.35), (R * 1.62, 0.45), (R * 1.62, 0.62), (R * 1.38, 0.72), (R * 1.45, 0.95), (R * 1.30, 1.15), (R * 1.06, 1.22)], stone(), seg=20, surf='marble', cap=False)
        h0, h1 = 1.1, H - 1.9
        def f(u, v): a = u * TAU; tw = a * 6 + v * (h1 - h0) / R * 1.5; r = R * (1.0 - 0.14 * v) * (0.93 + 0.13 * np.abs(np.sin(tw / 2)) ** 0.6); return np.stack([np.cos(a) * r, h0 + (h1 - h0) * v, np.sin(a) * r], 1)
        b.sheet(f, seg, nv, stone(k=0.05), 'marble')
        if b.N[-1][:, 0] @ b.V[-1][:, 0] < 0: b.N[-1] = -b.N[-1]
        b.F[-1] = b.F[-1][:, ::-1] if np.einsum('ij,ij->i', np.cross(b.V[-1][b.F[-1][:, 1] - b.F[-1].min()] - b.V[-1][b.F[-1][:, 0] - b.F[-1].min()], b.V[-1][b.F[-1][:, 2] - b.F[-1].min()] - b.V[-1][b.F[-1][:, 0] - b.F[-1].min()]), b.N[-1][b.F[-1][:, 0] - b.F[-1].min()]).mean() < 0 else b.F[-1]
        b.lathe([(R * 0.92, h1), (R * 1.12, h1 + 0.1), (R * 1.12, h1 + 0.28), (R * 0.9, h1 + 0.36)], gold, seg=18, surf='flat', cap=False, gloss=0.7)
        b.lathe([(R * 0.86, h1 + 0.3), (R * 1.0, h1 + 0.8), (R * 1.35, H - 0.62), (R * 1.75, H - 0.42)], stone(PINK), seg=18, surf='marble', cap=False)
        for i in range(8):
            a = i * TAU / 8
            with b.at((np.sin(a) * R * 1.02, h1 + 0.42, np.cos(a) * R * 1.02), ry=a, rx=0.42): scallop(b, R * 0.98, 1.25, stone(IVORY, 0.12), ribs=4, seg=2, thick=0.08, span=2.2)
        b.box(0, H - 0.45, 0, R * 3.1, 0.45, R * 3.1, stone(), 'marble', bevel=0.07)

BAY = 8.2
def frieze(b, x0, x1, y, z, h, n, back=False):
    s = (x1 - x0) / n
    for i in range(n): wave(b, (x0 + s * (i + 0.5)) * (1 if not back else 1), y, z, min(s, h * 1.18), gold if i % 1 == 0 else stone(), 'flat', gloss=0.6, ry=np.pi if back else 0.0)

def side(b, broken=0):   # one bay of the arcade's side: +z looks to the road, x along it; its column stands at the left end
    column(b, 8.4, 0.92, -BAY / 2)
    if broken == 2: return
    hw = BAY / 2
    if broken:   # the wall ends in a ragged edge
        for y, x1 in ((8.4, -0.6), (9.2, -1.4), (10.0, -0.9), (10.8, -2.2)): b.box((-hw + x1) / 2, y, 0, x1 + hw, 0.78, 1.3, stone(), 'marble', bevel=0.06)
        return
    for s in (0, 1):
        with b.at(ry=np.pi * s): b.wall(-hw, hw, 8.4, 12.0, 0.62, stone(), holes=[(-3.0, 3.0, 8.4, 11.2, 2.75)], depth=0.62, surf='marble', seg=9)
    for i in range(11):   # the stones of the small arch
        a = (i + 0.5) / 11 * np.pi
        with b.at((np.cos(a) * 3.12, 8.45 + np.sin(a) * 2.86, 0), rz=a - np.pi / 2): b.box(0, -0.12, 0, 0.88, 0.62, 1.55, stone(PINK if i % 2 else IVORY), 'marble', bevel=0.05, faces='xXyYzZ')
    b.box(0, 12.0, 0, BAY, 0.28, 1.75, stone(), 'marble', bevel=0.06); b.box(0, 12.28, 0, BAY, 1.05, 1.3, stone(SEA, 0.1), 'marble'); b.box(0, 13.33, 0, BAY, 0.34, 2.05, stone(), 'marble', bevel=0.08)
    frieze(b, -hw, hw, 12.32, 0.70, 0.95, 7)
    with b.at((0, 12.1, 0.72)): scallop(b, 1.9, 1.75, stone(PINK, 0.15), ribs=7, seg=2, thick=0.1); b.ball((0, 0.25, 0.32), 0.2, '#fff4e4', seg=8, surf='flat', gloss=0.9, glow=0.75)
model('bay', 420, reach=1.6)(lambda b: side(b)); model('bayA', 260, reach=1.6)(lambda b: side(b, 1)); model('post', 170, reach=1.6)(lambda b: side(b, 2))

SPAN = 16.6
def arch(b, a0=0.0, a1=1.0):   # a rib over the road (x across, z along the road), from the cornices at y = 13.6 up to 21
    n = 24
    for i in range(n):
        t = (i + 0.5) / n
        if not a0 <= t <= a1: continue
        a = np.pi * t; p = np.array([-np.cos(a) * SPAN, 13.4 + np.sin(a) ** 0.85 * 7.2]); q = np.array([-np.cos(a + 0.02) * SPAN, 13.4 + np.sin(min(a + 0.02, np.pi)) ** 0.85 * 7.2]) - p; r = np.arctan2(q[1], q[0]); L = np.pi / n * np.hypot(SPAN * np.sin(a), 7.2 * np.cos(a)) + 0.12
        with b.at((p[0], p[1], 0), rz=r): b.box(0, -0.62, 0, L * 0.985, 1.24, 1.5, stone(IVORY if i % 2 else '#e8d6cc', 0.05), 'marble', bevel=0.09); b.box(0, 0.62, 0, L * 0.985, 0.24, 1.0, stone(SEA), 'marble', bevel=0.05)
        if i % 3 == 1:
            with b.at((p[0], p[1], 0), rz=r + np.pi):
                for s in (-1, 1): wave(b, 0, -0.45, s * 0.79, 1.0, gold, 'flat', gloss=0.6, ry=0 if s > 0 else np.pi)
@model('rib', 330, reach=1.6, ground=False)
def _(b):
    arch(b)
    for s in (0, 1):
        with b.at((0, 19.5, 0.86 * (1 - 2 * s)), ry=np.pi * s): scallop(b, 4.2, 3.7, stone(PINK, 0.15), ribs=9, thick=0.2); b.ball((0, 0.55, 0.62), 0.42, '#fff6ea', seg=12, surf='flat', gloss=0.9, glow=0.85)
model('ribA', 160, reach=1.6, ground=False)(lambda b: arch(b, 0, 0.36))

# ---- the round hall: the road goes through along z
R = 28.0
def flip_out(b, s):   # faces of the last sheet look away from (s = 1) or to (−1) the middle axis
    V, F, o = b.V[-1], b.F[-1], b.F[-1].min(); f = F - o; n = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]); c = V[f].mean(1) - np.array([0, 14.0, 0])
    if (n * c).sum(1).mean() * s < 0: b.F[-1] = F[:, ::-1]
    N = b.N[-1]; e = V - np.array([0, 14.0, 0])
    if (N * e).sum(1).mean() * s < 0: b.N[-1] = -N

def ringpt(a, r, y): return np.array([np.sin(a) * r, y, np.cos(a) * r])
model('pillar', 200, reach=1.6)(lambda b: column(b, 11.6, 1.15, seg=36, nv=10))
model('breaker', 0, ao=0, ground=False)(lambda b: wave(b, 0, 0, 0, 1.0, gold, 'flat', gloss=0.6))
@model('hall', 2400, reach=4.0, ao=0.5)
def _(b):
    b.lathe([(R - 1.7, 13.0), (R - 1.7, 11.6), (R + 1.7, 11.6), (R + 1.7, 12.1), (R + 1.35, 12.2), (R + 1.35, 13.9), (R + 1.9, 14.1), (R + 2.1, 14.5), (R + 2.1, 14.9), (R + 0.4, 15.1)], stone(), seg=72, surf='marble', cap=False, smooth=False)
    b.lathe([(R - 0.9, 15.2), (R - 1.9, 14.9), (R - 1.9, 14.4), (R - 1.35, 14.2), (R - 1.35, 12.6), (R - 1.7, 12.5), (R - 1.7, 11.6)], stone(SEA, 0.1), seg=72, surf='marble', cap=False, smooth=False)
    H, r0, lob = 14.0, 7.0, 16
    def dome(u, v, r_in=0.0):   # sixteen lobes like a scallop shell, open at the top
        a = u * TAU; k = v; c = np.sqrt(np.maximum(1 - (k * 0.985) ** 2, 0)); r = r0 + (R + 0.4 - r0) * c ** 0.9; lobe = np.abs(np.cos(a * lob / 2)) ** 0.7; r = r * (0.955 + 0.06 * lobe) - r_in; return np.stack([np.sin(a) * r, 15.0 + H * k ** 1.02 - r_in * 0.4 * k, np.cos(a) * r], 1)
    scale = lambda u, v: (lambda t, l: ramp(cl(t), '#38b4cc', '#86ecdc', '#ffb8cc', '#fff0dc') * (0.84 + 0.22 * l[:, None]))(v * 0.95 + 0.10 * np.sin(u * TAU * 8), np.abs(np.cos(u * np.pi * lob)) ** 0.7)
    b.sheet(lambda u, v: dome(u, v), 96, 10, scale, 'scales', toward=None, gloss=0.35); flip_out(b, 1)
    inner = lambda u, v: ramp(cl(v * 1.02), '#f0dccc', '#a8d8dc', '#4f9fc4', '#2f6fae') * (0.86 + 0.16 * (np.sin(v * 40) > 0))[:, None]
    b.sheet(lambda u, v: dome(u, v, 0.7), 64, 8, inner, 'marble'); flip_out(b, -1)
    for i in range(lob):   # golden ribs outside, pearls inside
        a = (i + 0.5) * TAU / lob; t = np.linspace(0, 1, 10); u = np.full(10, a / TAU); b.tube(dome(u, t) + np.array([0, 0.1, 0]), np.linspace(0.42, 0.26, 10), stone(IVORY, 0.2), seg=6, surf='marble')
        for v in (0.16, 0.42, 0.68): q = dome(np.array([i / lob]), np.array([v]), 1.0)[0]; b.ball(tuple(q), 0.34 - 0.1 * v, '#fff4dc', seg=8, surf='flat', gloss=0.9, glow=0.8)
    top = 15.0 + H; b.lathe([(r0 + 0.1, top - 0.9), (r0 - 0.7, top - 0.5), (r0 - 0.7, top + 0.5), (r0 + 0.9, top + 0.5), (r0 + 1.1, top - 0.4)], gold, seg=48, surf='flat', cap=False, smooth=False, gloss=0.6)
    for i in range(16):   # a crown of fans round the opening
        a = i * TAU / 16; v = ringpt(a, r0 + 0.2, top + 0.4)
        with b.at(tuple(v), ry=a, rx=0.25): scallop(b, 2.9, 2.5, stone(PINK, 0.2), ribs=6, seg=2, thick=0.16)
    for a in (0, np.pi):   # a great fan over both gates, with a pearl
        v = ringpt(a, R + 1.9, 12.6)
        with b.at(tuple(v), ry=a, rx=-0.05):
            scallop(b, 15, 8.6, stone(IVORY, 0.18), ribs=13, seg=3, thick=0.5, dome=0.10); b.ball((0, 1.2, 1.3), 1.0, '#fff2dc', seg=16, surf='flat', gloss=0.95, glow=0.7)
            for s in (-1, 1):
                with b.at((s * 9.2, 0, 0.1), rz=-s * 0.22): scallop(b, 6, 4.6, stone(PINK, 0.12), ribs=8, seg=2, thick=0.35)
    for s in (-1, 1): b.lathe([(R + 3.4, -1.2), (R + 3.4, 0.35), (R + 2.9, 0.42), (R + 2.9, 0.85), (R - 3.0, 0.9), (R - 3.0, 0.42), (R - 3.6, 0.35), (R - 3.6, -1.2)], stone(), seg=28, surf='marble', cap=False, smooth=False, a0=s * np.pi / 2 - 0.80, a1=s * np.pi / 2 + 0.80)

# ---- statues and what has fallen
@model('seahorse', 520, reach=1.2)
def _(b):   # a guardian of the temple, 7.5 m with its base; it looks to +z
    b.box(0, -0.5, 0, 3.6, 1.0, 3.6, stone(), 'marble', bevel=0.12); b.box(0, 0.5, 0, 2.9, 0.9, 2.9, stone(SEA), 'marble', bevel=0.1); b.box(0, 1.4, 0, 3.2, 0.3, 3.2, stone(), 'marble', bevel=0.08)
    P = sc.spline(np.array([[0, 5.9, 0.35], [0, 5.55, -0.35], [0, 4.75, -0.42], [0, 3.95, 0.02], [0, 3.2, 0.12], [0, 2.55, -0.18], [0, 2.1, -0.62], [0, 2.05, -1.1], [0, 2.4, -1.32], [0, 2.68, -1.08], [0, 2.52, -0.86]]), 34); r = np.interp(np.linspace(0, 1, 34), [0, 0.12, 0.24, 0.36, 0.5, 0.7, 1], [0.46, 0.46, 0.62, 0.86, 0.64, 0.36, 0.13])
    s = sc.union(*[sc.cap(P[i], P[i + 1], r[i], r[i + 1]) for i in range(33)], k=0.12); t = np.linspace(0, 1, 34)
    def bands(Q): q = np.linalg.norm(Q[:, None] - P[None], axis=2); w = np.exp(-(q - q.min(1, keepdims=True)) * 14); d = (w * t).sum(1) / w.sum(1); return 0.05 * np.sin(d * 62) * ss(0.12, 0.2, d)
    head = sc.union(sc.ball((0, 6.05, 0.42), (0.46, 0.52, 0.62)), sc.cap((0, 5.95, 0.8), (0, 5.72, 1.65), 0.24, 0.17), sc.ball((0, 5.7, 1.72), (0.24, 0.22, 0.2)), k=0.16); crown = sc.union(*[sc.cap((0, 6.35, 0.3 - 0.1 * i), (0, 6.95 - 0.13 * i, 0.32 - 0.34 * i), 0.13, 0.05) for i in range(4)], *[sc.cap((q * 0.2, 6.4, 0.3), (q * 0.42, 6.85, 0.25), 0.11, 0.05) for q in (-1, 1)], k=0.06)
    b.soft(sc.union(s.disp(bands, 0.08), head, crown, k=0.08), 0.085, 2300, stone(IVORY, 0.08), 'marble')
    with b.at((0, 4.55, -0.8), ry=np.pi, rx=0.1): scallop(b, 1.7, 1.5, stone(PINK, 0.1), ribs=6, seg=2, thick=0.1)
    for q in (-1, 1): b.ball((q * 0.36, 6.12, 0.62), 0.13, '#5fe8e0', seg=8, surf='flat', gloss=0.9, glow=0.5)
@model('drum', 70, reach=1)
def _(b):   # a piece of a fallen column, lying (along x)
    with b.at((-1.3, 0.7, 0), rz=-np.pi / 2):
        def f(u, v): a = u * TAU; r = 0.95 * (0.93 + 0.13 * np.abs(np.sin((a * 6 + v * 4.4) / 2)) ** 0.6); return np.stack([np.cos(a) * r, v * 2.6 + 0.12 * np.sin(a * 3) * v, np.sin(a) * r], 1)
        b.sheet(f, 36, 3, stone(), 'marble'); c = b.V[-1] - b.V[-1].mean(0)
        b.N[-1] = b.N[-1] * np.sign(np.einsum('ij,ij->i', b.N[-1][:, 1:], c[:, 1:]).mean()); ff = b.F[-1] - b.F[-1].min(); V = b.V[-1]; nn = np.cross(V[ff[:, 1]] - V[ff[:, 0]], V[ff[:, 2]] - V[ff[:, 0]])
        if (nn[:, 1:] * c[ff[:, 0]][:, 1:]).sum(1).mean() < 0: b.F[-1] = b.F[-1][:, ::-1]
        b.raw([(0, 2.6, 0)] + [(np.sin(a) * 0.9, 2.6, np.cos(a) * 0.9) for a in np.linspace(0, TAU, 19)], [(0, 1, 0)] * 20, [[0, i + 1, i + 2] for i in range(18)], stone(), 'marble'); b.raw([(0, 0, 0)] + [(np.sin(a) * 0.9, 0, np.cos(a) * 0.9) for a in np.linspace(0, TAU, 19)], [(0, -1, 0)] * 20, [[0, i + 2, i + 1] for i in range(18)], stone(), 'marble')
@model('block', 60, reach=1)
def _(b):
    with b.at((0, 0.1, 0), rx=0.16, rz=0.1): b.box(0, -0.3, 0, 2.6, 1.1, 1.3, stone(), 'marble', bevel=0.12); b.box(0, 0.8, 0, 2.6, 0.24, 1.5, stone(SEA), 'marble', bevel=0.06); frieze(b, -1.2, 1.2, -0.1, 0.68, 0.8, 3)
@model('urn', 90, reach=1)
def _(b):   # a tall jar with a wave round its belly
    b.lathe([(0.34, 0), (0.42, 0.06), (0.28, 0.2), (0.62, 0.8), (0.72, 1.25), (0.5, 1.75), (0.24, 1.98), (0.24, 2.2), (0.40, 2.34), (0.34, 2.36), (0.18, 2.2)], stone('#e8a88a'), seg=16, surf='flat', cap=False, gloss=0.3)
    b.lathe([(0.735, 1.12), (0.75, 1.25), (0.70, 1.4)], '#2f8f9e', seg=16, surf='flat', cap=False, gloss=0.4)
    for q in (-1, 1): b.tube([(q * 0.22, 2.1, 0), (q * 0.62, 2.12, 0), (q * 0.72, 1.8, 0), (q * 0.56, 1.6, 0)], 0.055, stone('#e8a88a'), seg=5, surf='flat')
done()
