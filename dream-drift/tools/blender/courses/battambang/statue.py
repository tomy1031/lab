#!/usr/bin/env python3
# statue.py — Ta Dambong with his black stick on the lotus pedestal (docs/cambodia/battambang.md §2.1).
#   . blend/bin/activate && python tools/blender/courses/battambang/statue.py raw.glb   then   node …/pack.mjs raw.glb assets/courses/battambang/statue.glb
# The figure is written in units of its own height (crown included) and scaled to 7.3 m; the whole stands 11 m. Front = +z.
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..')]
import sculpt as sc
from lib import Builder, write_glb, rgb, mixc, hash01

H, TOP = 7.3, 3.7
BLACK, RED, GOLD, LIPS, PED = '#1B1A20', '#B02A2A', '#D9A93A', '#A83A34', '#D9D8CC'
SKIN, CLOTH, GILT = dict(surf='smooth', gloss=.62), dict(surf='cloth', gloss=.1), dict(surf='smooth', gloss=.66, metal=.5)
two = lambda f: sc.union(f(1), f(-1))


def figure(b):
    n = 1 if b.near else .16; add = lambda s, h, t, c, **k: b.raw(*mesh(s, h, max(60, int(t * n))), c, **k)

    def mesh(s, h, t):
        V, F = sc.mesh_sdf(s, h if b.near else h * 1.6, t); return V, sc._vnorm(V, F), F
    # ---- the lap: he kneels and sits back on his heels, knees spread very wide; cloth over all but the knees. No shin or foot in front:
    # they lie folded under the thighs, and from behind both soles show
    thigh = lambda s: sc.cap((s * .09, .190, -.03), (s * .350, .118, .115), .126, .108).u(sc.ball((s * .408, .100, .140), (.112, .100, .106)), .05)
    lap = sc.union(sc.ball((0, .195, -.050), (.225, .125, .155)), thigh(1), thigh(-1), sc.ball((0, .080, .085), (.20, .092, .100)), k=.085)
    shin = lambda s: sc.cap((s * .392, .062, .095), (s * .120, .058, -.185), .062, .046).u(sc.cap((s * .108, .112, -.222), (s * .104, .036, -.238), .038, .036), .02).u(sc.ball((s * .104, .060, -.236), (.050, .056, .030)), .015)
    toes = lambda s: sc.union(*[sc.ball((s * (.066 + i * .0195), .012 + .003 * (i == 0), -.262 + .004 * i), (.0118 - .0009 * i + .003 * (i == 0), .0125, .017)) for i in range(5)], k=.004)
    add(two(lambda s: shin(s).u(toes(s), .008)), .0065, 2200, BLACK, **SKIN)
    edge = lambda P: np.abs(P[:, 0]) - (.335 + .05 * np.clip((P[:, 2] - .02) * 3, -1, 1) - (P[:, 1] - .1) * .12)      # where the cloth ends above the knee
    bare = sc.S(lambda P: np.maximum(lap(P), -edge(P)), lap.lo, lap.hi)
    def pleat(P): return .0016 * np.sin(np.arctan2(P[:, 1] - .0, np.abs(P[:, 0]) * .25 + .06 + np.abs(P[:, 2]) * .15) * 95) * (np.abs(P[:, 0]) > .07)
    dress = sc.S(lambda P: np.maximum(lap(P) - .009 - pleat(P), edge(P)), lap.lo - .012, lap.hi + .012)
    add(bare, .0085, 2600, BLACK, **SKIN); fold = lambda V, N: rgb(RED)[None] * (1 + 60 * pleat(V))[:, None]; add(dress, .008, 3400, fold, **CLOTH)
    hem = sc.S(lambda P: np.maximum(np.abs(lap(P) - .010) - .010, np.abs(edge(P)) - .012), lap.lo - .02, lap.hi + .02); add(hem, .006, 1700, GOLD, **GILT)
    # ---- body, neck, arms
    torso = sc.union(sc.ball((0, .285, -.055), (.135, .11, .098)), sc.ball((0, .455, -.055), (.172, .15, .112)), two(lambda s: sc.ball((s * .185, .548, -.055), (.078, .062, .070))), k=.07)
    torso = torso.u(two(lambda s: sc.ball((s * .078, .492, .022), (.082, .056, .034))), .035).u(sc.cap((0, .56, -.05), (0, .755, -.02), .074, .066), .04)
    arm = lambda s: sc.cap((s * .222, .540, -.05), (s * .305, .365, .005), .066, .054).u(sc.cap((s * .305, .362, .008), (s * .115, .500, .195), .055, .034), .03).u(sc.ball((s * .262, .46, -.02), (.062, .075, .058)), .03)
    add(sc.union(torso, arm(1), arm(-1), k=.018), .0085, 3800, BLACK, **SKIN)
    hand = lambda s: sc.union(sc.ball((s * .080, .528, .232), (.036, .050, .030), rot=(0, 0, s * .5)), sc.cap((s * .115, .500, .195), (s * .085, .52, .226), .034, .036), *[sc.tube([(s * .088, .562 - i * .021, .243), (s * .052, .563 - i * .021, .285), (s * .012, .556 - i * .021, .298 - .004 * i)], [.0135, .0125, .010], 8) for i in range(4)], k=.010)
    add(two(hand), .005, 2600, BLACK, **SKIN)
    # ---- head: long, broad cheekbones, looking straight ahead
    head = sc.union(sc.ball((0, .858, -.006), (.087, .098, .095)), sc.ball((0, .782, .018), (.071, .070, .070)), k=.05).u(two(lambda s: sc.ball((s * .052, .806, .048), (.034, .032, .032))), .03).u(sc.ball((0, .728, .056), (.034, .026, .026)), .03)
    head = head.u(two(lambda s: sc.cap((s * .012, .872, .083), (s * .062, .874, .068), .013, .009)), .014)                                # brows
    head = head.cut(two(lambda s: sc.ball((s * .037, .848, .094), (.027, .017, .014))), .010)                                               # eye hollows
    nose = sc.union(sc.cap((0, .862, .088), (0, .806, .109), .0095, .0175), two(lambda s: sc.ball((s * .019, .801, .100), (.0135, .0105, .014))), k=.010)
    ears = two(lambda s: sc.union(sc.ball((s * .094, .835, -.008), (.013, .038, .026)), sc.cap((s * .098, .81, -.004), (s * .092, .735, .006), .013, .0165), k=.012))
    head = head.u(nose, .012).u(ears, .008)
    add(head, .0050, 4000, BLACK, **SKIN)
    add(two(lambda s: sc.tube([(s * .004, .785, .105), (s * .026, .786, .100), (s * .046, .772, .088), (s * .056, .755, .075)], [.0045, .0065, .0055, .002], 10)), .0032, 700, '#08080a', surf='smooth', gloss=.25)
    add(sc.union(*[sc.cap((x, .716 - .3 * abs(x), .070 - 2 * x * x), (x * .5, .684 + .3 * abs(x), .068), .0085, .002) for x in (-.03, -.015, 0, .015, .03)], k=.004), .0038, 500, '#08080a', surf='smooth', gloss=.2)
    add(sc.union(two(lambda s: sc.cap((s * .006, .7690, .100), (s * .029, .7650, .087), .0072, .0025)), sc.cap((-.009, .7565, .098), (.009, .7565, .098), .0085, .0085), two(lambda s: sc.cap((s * .010, .7565, .097), (s * .027, .7630, .087), .0072, .0025)), k=.003), .0032, 700, LIPS, surf='smooth', gloss=.45)
    for s in (-1, 1):
        add(sc.ball((s * .037, .847, .0785), (.0240, .0118, .0105), rot=(0, s * .30, 0)), .0030, 360, '#f4f1ea', surf='smooth', gloss=.6)
        add(sc.tube([(s * .012, .8470, .0880), (s * .024, .8590, .0885), (s * .040, .8605, .0850), (s * .055, .8540, .0760), (s * .062, .8445, .0690)], [.003, .0052, .0056, .0048, .002], 12), .0026, 420, BLACK, **SKIN)   # upper lid
        add(sc.ball((s * .0372, .8485, .0822), (.0100, .0102, .0082), rot=(0, s * .25, 0)), .0022, 260, '#060608', surf='smooth', gloss=.8)
    # ---- crown: a band low on the forehead, two rows of flame leaves, highest in the middle
    ell = lambda a, r: (np.sin(a) * .0905 * r, np.cos(a) * .099 * r - .005)
    for k, (y0, y1, r) in enumerate(((.898, .926, 1.035), (.892, .901, 1.07), (.922, .930, 1.06))):
        t = np.linspace(0, 2 * np.pi, 33 if b.near else 13)
        for a, c in zip(t, t[1:]): p, q = ell(a, r), ell(c, r); b.quad((p[0], y0, p[1]), (q[0], y0, q[1]), (q[0], y1, q[1]), (p[0], y1, p[1]), GOLD, step=9, **GILT); u, v = ell(a, r - .06), ell(c, r - .06); b.quad((p[0], y1, p[1]), (q[0], y1, q[1]), (v[0], y1, v[1]), (u[0], y1, u[1]), GOLD, step=9, **GILT)
    m = 26 if b.near else 12
    for row, (r0, lift, hh, off) in enumerate(((1.05, .924, .034, 0), (.97, .938, .052, .5))):
        for i in range(m):
            a = (i + off) / m * 2 * np.pi; f = .55 + .45 * max(0, np.cos(a)) ** 1.5 + 0; h = hh * f * 1.05; w = .0135 * 26 / m; x, z = ell(a, r0)
            with b.at((x, lift, z), ry=np.arctan2(x, z), rx=-.10):
                L = [(-w, 0), (-w * 1.12, h * .42), (-w * .72, h * .80), (0, h), (w * .72, h * .80), (w * 1.12, h * .42), (w, 0)]; mid = (0, h * .35, .007)
                for p, q in zip(L, L[1:]): b.poly([(p[0], p[1], 0), mid, (q[0], q[1], 0)], GOLD, **GILT); b.poly([(q[0], q[1], -.004), (0, h * .35, -.004), (p[0], p[1], -.004)], mixc(GOLD, '#000000', .3), **GILT)
    b.lathe([(.090, .925), (.080, .962), (.052, .984), (0, .993)], mixc(GOLD, '#5a3a10', .22), (0, 0, -.005), 18, cap=False, **GILT)
    # ---- the stick, level at the height of his chin and shoulders: smooth with two gold collars on his right, a spiral groove on his left
    r, y, z = .0300, .652, .118; L0, L1 = -.485, .480
    add(sc.cap((L0 + .035, y, z), (.03, y, z), .0275, .0290).u(sc.cap((L0 + .01, y, z), (L0 + .04, y, z), .018, .026), .01), .006, 700, BLACK, **SKIN)
    m = 130 if b.near else 12; k = 12 if b.near else 6; X = np.linspace(.0, L1, m); a = np.linspace(0, 2 * np.pi, k + 1); XX, AA = np.meshgrid(X, a, indexing='ij'); ph = (XX / (L1 / 7.0) + AA / (2 * np.pi)) % 1.0; g = np.exp(-((ph - .5) / .10) ** 2); R = r * (1.0 + .05 * XX / L1) - .0068 * g * b.near
    P = np.stack([XX, y + np.cos(AA) * R, z + np.sin(AA) * R], -1).reshape(-1, 3); N = np.stack([np.zeros_like(AA), np.cos(AA), np.sin(AA)], -1).reshape(-1, 3); i = (np.arange(m - 1)[:, None] * (k + 1) + np.arange(k)).ravel()
    b.raw(P, N, np.concatenate([np.stack([i, i + 1, i + k + 2], 1), np.stack([i, i + k + 2, i + k + 1], 1)]), lambda V, N: rgb(BLACK)[None] * (1 - .6 * g.reshape(-1, 1)), **SKIN)
    b.poly([(L1, y + np.cos(q) * r, z + np.sin(q) * r) for q in np.linspace(0, 2 * np.pi, 13)[:-1]], '#26242b', **SKIN)
    for x, w in ((L0 + .055, .012), (-.245, .024)):
        with b.at((x - w, y, z), rz=-np.pi / 2): b.lathe([(.029, 0), (.037, .002), (.033, .006), (.036, w), (.033, 2 * w - .006), (.037, 2 * w - .002), (.029, 2 * w)], GOLD, seg=16, cap=False, **GILT)
    # ---- the footed bowl in both hands, in front of the stick
    lotus = lambda V, N: rgb(GOLD)[None] * np.where(V[:, 1] > .575, .82 + .22 * np.cos(np.arctan2(V[:, 0], V[:, 2]) * 11) ** 2, 1)[:, None]
    b.lathe([(0, .438), (.076, .438), (.080, .446), (.076, .456), (.050, .470), (.030, .482), (.026, .505), (.031, .528), (.028, .550), (.046, .566), (.084, .584), (.106, .612), (.113, .645), (.110, .664), (.116, .672), (.122, .680), (.121, .690), (.114, .690), (.108, .672), (.096, .640), (0, .625)], lotus, (0, 0, .272), 32, cap=False, **GILT)
    if b.near:
        for i in range(11):
            a = (i + .5) / 11 * 2 * np.pi
            with b.at((np.sin(a) * .1115, .628, .272 + np.cos(a) * .1115), ry=a, rx=.16): b.ball((0, 0, -.002), (.022, .024, .006), GOLD, 8, **GILT)
    # ---- bands: arms, wrists, belt with its flower, the flaps in a V
    def band(p, d, r, w, flat=1.0):
        d = sc.norm(sc.v3(d)); rx = np.arccos(np.clip(d[1], -1, 1)); ry = np.arctan2(d[0], d[2])
        with b.at(p, ry=ry, rx=rx, s=(1, 1, 1)): b.lathe([(r * .94, -w), (r * 1.10, -w), (r * 1.04, -w * .5), (r * 1.10, 0), (r * 1.04, w * .5), (r * 1.10, w), (r * .94, w)], GOLD, seg=22, cap=False, **GILT)
    for s in (-1, 1): band((s * .247, .488, -.037), (s * .083, -.175, .055), .070, .013); band((s * .150, .473, .160), (-s * .19, .138, .187), .0415, .017)
    belt = [(np.sin(a) * .166, .292 + .004 * np.cos(a), np.cos(a) * .128 - .045) for a in np.linspace(0, 2 * np.pi, 29)]
    for p, q in zip(belt, belt[1:]):
        for y0, y1, k in ((-.024, .024, 1.0), (.022, .031, 1.06), (-.031, -.022, 1.06)):
            o = lambda v, kk=k: (v[0] * kk, v[1], (v[2] + .045) * kk - .045); a_, c_ = o(p), o(q); b.quad((a_[0], a_[1] + y0, a_[2]), (c_[0], c_[1] + y0, c_[2]), (c_[0], c_[1] + y1, c_[2]), (a_[0], a_[1] + y1, a_[2]), GOLD, step=9, **GILT)
            u, v = o(p, k - .07), o(q, k - .07); b.quad((a_[0], a_[1] + y1, a_[2]), (c_[0], c_[1] + y1, c_[2]), (v[0], v[1] + y1, v[2]), (u[0], u[1] + y1, u[2]), GOLD, step=9, **GILT)
    with b.at((0, .292, .083), rx=np.pi / 2 - .06):
        b.lathe([(.041, -.01), (.041, .008), (.034, .012), (.030, .008), (.016, .010), (.011, .017), (0, .019)], GOLD, seg=20, cap=False, **GILT)
        for i in range(10 if b.near else 0): a = i / 10 * 2 * np.pi; b.ball((np.sin(a) * .022, .010, np.cos(a) * .022), (.0062, .004, .0062), GOLD, 6, **GILT)
    fan = [(np.sin(a) * .058 * (1 + .12 * (i % 2)), .318 + np.cos(a) * .050 * (1 + .12 * (i % 2))) for i, a in enumerate(np.linspace(-1.75, 1.75, 15))]
    b.prism([(p[0], p[1]) for p in fan[::-1]], .062, .074, RED, **CLOTH)      # the stiff fan of cloth above the belt
    zs = np.linspace(.0, .34, 341); yy = np.linspace(0, .29, 30)
    reach = lambda y: max(zs[lap(np.stack([np.full(341, x), np.full(341, y), zs], 1)) < 0].max(initial=.07) for x in (0, .04, .075)); rz = np.minimum.accumulate([max(reach(y), .088) for y in yy]) + .004
    front = lambda y: float(np.interp(y, yy, rz))        # how far out the lap stands at this height (the middle panel lies on it)
    def strip(pts, col, z=.0, **k):
        for (p0, p1), (q0, q1) in zip(pts, pts[1:]): b.quad(*[(p[0], p[1], front(p[1]) + z) for p in (q0, q1, p1, p0)], col, step=9, **k)
    ys = np.linspace(.268, .008, 12); strip([((-.052 - .02 * (1 - y / .268), y), (.052 + .02 * (1 - y / .268), y)) for y in ys], '#a02626', .012, **CLOTH)
    for s in (-1, 1):   # gold edges of the panel with their step, and the two flaps from the belt meeting in a V
        e = [(s * x, y) for x, y in ((.100, .262), (.086, .215), (.060, .172), (.022, .150), (0, .146))]; f = [(s * x, y) for x, y in ((.066, .262), (.054, .218), (.036, .188), (.012, .172), (0, .170))]
        w = list(zip(e, f)); strip([(p if s < 0 else p[::-1]) for p in w], GOLD, .022, **GILT)
        e = [(s * x, y) for x, y in ((.052, .160), (.056, .125), (.086, .082), (.072, .050), (.094, .010))]; w = [((x, y), (x - s * .024, y)) for x, y in e]; strip([(p if s < 0 else p[::-1]) for p in w], GOLD, .020, **GILT)


def pedestal(b):
    n = 1 if b.near else 0; dirty = lambda c: (lambda V, N: mixc(c, '#8b9078', .28 * hash01(np.round(np.arctan2(V[:, 0], V[:, 2]) * 9), np.round(V[:, 1] * 3))[:, None])); R = 5.66; D = 4.09
    # low mound of rough white rocks
    m, k = (72, 7) if n else (20, 3); a, t = np.meshgrid(np.linspace(0, 2 * np.pi, m + 1), np.linspace(0, 1, k), indexing='ij'); nz = hash01(np.floor(a / (2 * np.pi) * 24) % 24, np.floor(t * 3.2)); rr = D - .1 + t * 1.75 + .16 * nz * t; yy = .62 * (1 - t ** 1.7) + .16 * (nz - .4) * (1 - t) ** .4 * (t > 0); yy[:, -1] = -.02
    P = np.stack([np.sin(a) * rr, yy, np.cos(a) * rr], -1); P[-1] = P[0]
    for i in range(m):
        for j in range(k - 1): b.quad(P[i, j + 1], P[i + 1, j + 1], P[i + 1, j], P[i, j], '#dedcd2', 'rock', step=9)
    # drum: mouldings, a lattice of diamonds with a flower in each, beads
    b.lathe([(D + .16, .3), (D + .20, .52), (D + .12, .66), (D + .16, .72), (D + .16, .80), (D, .86), (D, 1.86), (D + .06, 1.90), (D + .06, 2.06), (D + .16, 2.10), (D + .16, 2.18)], dirty(PED), seg=60, cap=False, surf='concrete')
    if n:
        q = 30
        for i in range(q):
            for s in (-1, 1): a0 = i / q * 2 * np.pi; b.tube([(np.sin(a0 + s * u * 2 * np.pi / q) * (D + .02), .87 + u * .98, np.cos(a0 + s * u * 2 * np.pi / q) * (D + .02)) for u in (0, .5, 1)], .035, PED, 4, 'concrete')
            a0 = i / q * 2 * np.pi
            with b.at((np.sin(a0) * D, 1.36 if True else 0, np.cos(a0) * D), ry=a0, rx=np.pi / 2):
                pass
            a0 = (i + .5) / q * 2 * np.pi
            with b.at((np.sin(a0) * D, 1.36, np.cos(a0) * D), ry=a0, rx=np.pi / 2): b.lathe([(.17, 0), (.15, .05), (.07, .03), (.05, .07), (0, .08)], PED, seg=8, cap=False, surf='concrete')
        for i in range(96): a0 = i / 96 * 2 * np.pi; b.ball((np.sin(a0) * (D + .09), 1.98, np.cos(a0) * (D + .09)), (.09, .06, .07), PED, 5, 'concrete')
    # the bowl of upright lotus petals, each with a curl inside
    pet = 22; u, v = (15, 13) if n else (4, 4); A, T = np.meshgrid(np.linspace(0, 1, pet * (u - 1) + 1), np.linspace(0, 1, v), indexing='ij'); c = (A * pet) % 1 * 2 - 1; c[-1] = -1; odd = np.floor(A * pet) % 2
    prof = lambda t: (D + .10 + (R - .28 - D - .10) * (.18 * t + .82 * np.sin(t * np.pi / 2) ** 1.25 * (.35 + .65 * t)), 2.18 + 1.12 * t)
    w = np.clip(1 - T ** 3.2, 0, 1) ** .55 * (.93 + .05 * np.sin(T * 3)); e = np.clip((w - np.abs(c)) / .16, 0, 1); inner = np.clip(1 - (T / .80) ** 3, 0, 1) ** .55 * .62; e2 = np.clip((inner - np.abs(c)) / .14, 0, 1); groove = np.exp(-((np.abs(c) - inner * .95) / .10) ** 2) * (T < .82); rib = np.exp(-(c / .10) ** 2) * (T < .62)
    rise = .16 * e + .05 * e2 - .06 * groove + .05 * rib; r0, y0 = prof(T); r0 = r0 + rise * n; al = A * 2 * np.pi; P = np.stack([np.sin(al) * r0, y0 - .04 * rise, np.cos(al) * r0], -1); P[-1] = P[0]
    dA, dT = np.gradient(P, axis=0), np.gradient(P, axis=1); N = np.cross(dA, dT); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9); ww = v; i = (np.arange(A.shape[0] - 1)[:, None] * ww + np.arange(v - 1)).ravel(); shade = np.clip(1 - .55 * (1 - e) - .35 * groove, .3, 1)
    if (N * np.stack([np.sin(al), al * 0, np.cos(al)], -1)).sum() < 0: N = -N
    col = rgb(PED)[None] * shade.reshape(-1, 1) + rgb('#7b7f66')[None] * (1 - shade.reshape(-1, 1)) * .8
    b.raw(P.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([np.stack([i, i + ww, i + ww + 1], 1), np.stack([i, i + ww + 1, i + 1], 1)]), lambda V, N: col, surf='concrete')
    # rim: a chain of four-petal flowers, the top
    b.lathe([(R - .30, 3.28), (R - .06, 3.32), (R, 3.36), (R, 3.64), (R - .05, TOP), (R - .30, TOP), (0, TOP)], dirty(PED), seg=60, cap=False, smooth=False, surf='concrete')
    if n:
        q = 76
        for i in range(q):
            a0 = i / q * 2 * np.pi
            with b.at((np.sin(a0) * (R + .01), 3.50, np.cos(a0) * (R + .01)), ry=a0):
                for s in range(4): f = s * np.pi / 2 + np.pi / 4; g = lambda q_, r_: (np.cos(f + q_) * r_, np.sin(f + q_) * r_, 0); tip, m_ = g(0, .175), np.array(g(0, .09)) + (0, 0, .05); L = [(0, 0, 0), g(-.5, .11), tip, g(.5, .11)]; [b.poly([L[k_], L[(k_ + 1) % 4], m_], '#e8e7dc', 'concrete') for k_ in range(4)]


def plaza(b):
    """the painted ring of bands, the offering table under its yellow umbrella"""
    s = 12
    for i in range(s):
        t = np.linspace(i / s, (i + 1) / s, 6) * 2 * np.pi; c = '#C99A3A' if i % 2 else '#A8403C'
        for a, e in zip(t, t[1:]):
            for r0, r1 in ((5.4, 7.6), (7.6, 9.9)): b.quad(*[(np.sin(q) * r, .07, np.cos(q) * r) for q, r in ((a, r1), (e, r1), (e, r0), (a, r0))], c, 'concrete', n=np.array([0, 1., 0]), step=9)
    b.lathe([(10.15, -.1), (10.15, .24), (9.9, .24), (9.9, .06)], '#d8d2c4', seg=48, cap=False, smooth=False, surf='concrete')
    if not b.near: b.box(0, .0, 7.2, 7, .85, 1.1, '#8a4a40'); b.lathe([(2.0, 2.3), (1.1, 2.9), (0, 3.1)], '#E8B52E', (0, 0, 6.9), 8, cap=False, surf='cloth'); return
    b.box(0, .78, 7.2, 7.2, .09, 1.15, '#cfc8bd', 'concrete', bevel=.02)
    for x in (-3.4, -1.7, 0, 1.7, 3.4):
        for z in (6.75, 7.65): b.box(x, .07, z, .06, .72, .06, '#b03a34', 'smooth', faces='xXzZ')
    for z in (6.75, 7.65): b.box(0, .3, z, 6.8, .05, .05, '#b03a34', 'smooth')
    b.tube([(.2, 0, 6.6), (.2, 2.95, 6.6)], .035, '#d8d8d4', 6)     # one big yellow umbrella, no brand
    for i in range(8):
        a, e = i / 8 * 2 * np.pi, (i + 1) / 8 * 2 * np.pi; p = lambda q, r, y: (.2 + np.sin(q) * r, y, 6.6 + np.cos(q) * r); y_ = '#E8B52E' if i % 2 else '#f0c548'
        b.quad(p(a, 2.0, 2.28), p(e, 2.0, 2.28), p(e, 1.05, 2.78), p(a, 1.05, 2.78), y_, 'cloth', step=9); b.poly([p(a, 1.05, 2.78), p(e, 1.05, 2.78), (.2, 3.02, 6.6)], y_, 'cloth'); b.quad(p(e, 2.0, 2.26), p(a, 2.0, 2.26), p(a, .1, 2.95), p(e, .1, 2.95), '#b98a24', 'cloth', step=9); b.quad(p(a, 2.0, 2.08), p(e, 2.0, 2.08), p(e, 2.0, 2.28), p(a, 2.0, 2.28), y_, 'cloth', step=9)
    r = lambda i, k=0: hash01(i, k, 4.2)
    for i in range(9): # hands of bananas in a heap
        x, z, y = 1.5 + r(i) * 1.3, 6.95 + r(i, 1) * .5, .87 + .13 * (i % 3)
        for k in range(5): a = -.6 + k * .3 + r(i, 2); b.tube([(x + np.cos(a) * .05, y + .10, z + np.sin(a) * .05), (x + np.cos(a) * .15, y + .13, z + np.sin(a) * .15), (x + np.cos(a) * .22, y + .05, z + np.sin(a) * .22)], [.018, .03, .012], ['#d8b63a', '#a9b04a', '#e0c24a'][i % 3], 5)
    for i in range(7): # coconuts with a pink lotus bud
        x, z = -3.2 + (i % 4) * .34, 6.95 + (i // 4) * .36; b.ball((x, 1.0, z), (.13, .14, .13), ['#8a9a4a', '#a88448'][i % 2], 8); b.tube([(x, 1.12, z), (x, 1.32, z)], .008, '#5a8a3a', 4); b.lathe([(.0, 0), (.035, .03), (.028, .08), (0, .13)], '#e0689a', (x, 1.30, z), 7, cap=False, surf='smooth')
    for i, c in enumerate(('#b8382e', '#2a5aa8', '#e8e4da', '#b8382e')):
        for k in range(5): b.lathe([(.10, 0), (.17, .035), (.165, .04)], c, (-1.75 + i * .38, .87 + k * .03, 7.05 + .22 * (i % 2)), 12)
    for x in (-.75, .95): b.lathe([(.07, 0), (.11, .12), (.06, .3), (.09, .38)], '#e8d8d0', (x, .87, 7.0), 10); [b.tube([(x, 1.2, 7.0), (x + .16 * np.sin(k * 1.26), 1.55 + .06 * (k % 2), 7.0 + .16 * np.cos(k * 1.26))], .008, '#4a7a34', 4) for k in range(5)]; [b.ball((x + .16 * np.sin(k * 1.26), 1.6 + .06 * (k % 2), 7.0 + .16 * np.cos(k * 1.26)), (.045, .07, .045), ['#e0689a', '#f0a0c0'][k % 2], 6) for k in range(5)]
    b.lathe([(.16, 0), (.10, .05), (.08, .16), (.18, .24), (.17, .26)], GOLD, (.2, .87, 7.25), 14, metal=.5, gloss=.6, surf='smooth'); [b.tube([(.2 + .05 * np.sin(k), 1.1, 7.25 + .05 * np.cos(k)), (.2 + .07 * np.sin(k), 1.45, 7.25 + .07 * np.cos(k))], .005, '#c87a4a', 4) for k in range(7)]


def statue(lod):
    b = Builder(lod, 1.0)
    pedestal(b)
    with b.at((0, TOP, 0), s=H): figure(b)
    return b


if __name__ == '__main__':
    out = {}
    for lod, nm in ((0, 'statue'), (1, 'statue_far')): out[nm] = statue(lod).finish(ao=.75, reach=2.2, rays=28 if lod == 0 else 20, streak=.0)
    for lod, nm in ((0, 'plaza'), (1, 'plaza_far')): b = Builder(lod, 2); plaza(b); out[nm] = b.finish(ao=.7, reach=2.0, rays=20)
    write_glb(sys.argv[1], out)
