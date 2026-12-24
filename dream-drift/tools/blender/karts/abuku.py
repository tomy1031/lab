"""abuku — "Bathtub Marine": a claw-foot bathtub turned submarine, full of foam: golden claws hold the wheels, a propeller pushes, a
shower head stands guard and a rubber duck looks out behind.
    python tools/blender/karts/abuku.py"""
from lib import *
from lib_parts import *
from lib_paint import dist_poly, noise3, smooth

SEA, WHITE, CORAL, IVORY, DEEP = '#0fb0aa', '#fff8ec', '#ff6a47', '#fff0d6', '#0a6f7c'
k = Kart('abuku')
sea, white, whitep = M('enamel', SEA), M('enamel', WHITE), M('enamel', WHITE, tex=False)
gold, chrome, dark, foam = M('gold'), M('chrome'), M('dark'), M('cloth', '#ffffff', tex=False)
FW, RW = (.775, .40, .86), (.775, .45, -.78)

# ---- the tub: an egg-shaped rim, higher behind the captain's back, closing to a round keel
ZF, ZR, HW = 1.20, -1.14, .530
def rim_at(a, s=1.0):
    """rim point at angle a (0 = the kart's left, 90 = front): narrower at the bow; its height falls from the back and rises again to the bow"""
    c, q = math.cos(a), math.sin(a); f = lambda v, e: math.copysign(abs(v) ** (2 / e), v)
    z = f(q, 2.7 if q > 0 else 3.1) * (ZF if q > 0 else -ZR) * s; x = f(c, 2.7 if q > 0 else 3.1) * HW * s * (1 - .16 * max(0, z / ZF) ** 2)
    return x, .80 + .25 * smooth(-.35, -1.08, z) + .07 * smooth(.3, 1.15, z), z
def tub(prof, mat, n=40, flip=False):
    """prof: [(how far in from the rim, 0 … 1 of the way down)]"""
    vs = []; A = np.radians(np.arange(n) * 360 / n - 90)
    for s, v in prof: vs += [(x, y + (.27 - y) * v, z) for x, y, z in (rim_at(a, s) for a in A)]
    m = len(prof); fs = [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(m - 1) for j in range(n)] + [tuple(range((m - 1) * n, m * n))]
    if not flip: fs = [f[::-1] for f in fs]
    return ob(vs, fs, mat)
hull = tub([(1, 0), (.995, .16), (.985, .34), (.955, .55), (.885, .75), (.76, .89), (.55, .98), (.30, 1)], sea)
k.add(hull, 'hull', sym=True, far=.42, angle=60, density=1.1); shell = bvh(hull)
k.add(tub([(.94, .0), (.90, .30), (.86, .52)], whitep, 32, True), 'inside', sym=True, far=.3, angle=60)
R = [rim_at(a) for a in np.radians(np.arange(36) * 10 - 90)]
k.add(tube([(x * .985, y + .006, z * .995) for x, y, z in R], .050, whitep, n=8, closed=True, squash=.85, up=(0, 1, 0)), 'rim', far=.4)
k.add(tube([(x * 1.012, y - .062, z * 1.006) for x, y, z in R], .013, gold, n=3, closed=True), 'rimLine', far=.35)
# the water he sits in: turquoise, with foam along the edge
wat = M('enamel', '#4fd6cf', tex=False); k.add(ob([(0, .705, 0)] + [(x * .90, .70, z * .92) for x, y, z in R], [(0, 1 + (i + 1) % 36, 1 + i) for i in range(36)], wat), 'water', far=.5)

# ---- foam: heaps on the stern, a tongue that runs down the outside, blobs along the rim
rng = np.random.default_rng(4); fo = []
def blob(x, y, z, r): fo.append(ball(r, foam, (x, y, z), 9 if r > .07 else 7, 6 if r > .07 else 4, tuple(rng.uniform(0, 90, 3))))
for x, y, z, r in ((.33, 1.065, -.98, .13), (.20, 1.055, -1.07, .105), (.43, 1.025, -.84, .11), (.29, 0.995, -1.13, .085), (.40, 0.975, -1.02, .085), (.31, 0.905, -1.145, .060), (.36, 0.845, -1.10, .042), (.10, 1.060, -1.10, .070),
                   (-.38, 1.045, -.95, .115), (-.45, 0.995, -.80, .085), (-.30, 1.045, -1.06, .080), (-.43, 0.945, -.99, .060), (-.46, 0.915, -.62, .065), (.47, 0.945, -.66, .075), (.02, 1.055, -1.10, .045)): blob(x, y, z, r)
for i, (a, r) in enumerate(((8, .072), (24, .052), (70, .080), (92, .068), (110, .076), (164, .062), (177, .078))):
    x, y, z = rim_at(rad(a), .86); blob(x, .735, z, r)
k.add(fo, 'foam', far=.22, angle=180)

# ---- the duck on watch: wobbles on its own
dk, by = M('enamel', '#ffd21f', tex=False), (-.17, 1.095, -1.095); k.bone('duck', by)
beak, eye = M('enamel', '#ff7a1c', tex=False), M('enamel', '#1b1a24', tex=False)
duck = [move(ball(.100, dk, seg=11, rings=6), (0, .062, -.005), (12, 0, 0), (.92, .80, 1.18)), move(ball(.072, dk, seg=10, rings=6), (0, .185, -.050)), move(ball(.034, beak, seg=8, rings=5), (0, .170, -.122), (0, 0, 0), (1.15, .42, 1.1)),
        lathe([(0, .040), (.085, .006)], dk, 7, axis='z')] + [move(ball(.012, eye, seg=6, rings=4), (s * .032, .207, -.108)) for s in (-1, 1)] + [move(ball(.058, dk, seg=6, rings=4), (s * .078, .078, .012), (14, s * 10, 0), (.42, .62, 1.1)) for s in (-1, 1)]
move(duck[3], (0, .085, .085), (-42, 0, 0)); d = join(duck); move(d, rot=(0, 14, 0)); k.add(d, 'duck', at=by, bone='duck', far=.4, angle=180)

# ---- claw feet: a leg from the tub, a knuckle over the wheel, four toes that hold the tyre (they steer with it)
def claw(R, W, a0, a1):
    """a fat paw that sits on a turquoise mudguard: a pad, three toes that curl over the outer shoulder, ivory nails"""
    guard = arch(R + .030, W + .05, .028, a0, a1, sea, 8, 0, .03); R += .045
    pad = ball(1, gold, seg=10, rings=6); move(pad, (-.015, R + .045, 0), (0, 0, -6), (W * .52, .098, R * .58)); drop_faces(pad, lambda c, n: math.hypot(c.y, c.z) < R - .01); out = [pad]; h = W / 2
    for a in (-34, 0, 34):
        on = lambda t, r, x: (x, r * math.cos(rad(a * t)), r * math.sin(rad(a * t)))
        C = curve([on(.62, R + .075, h * .25), on(.86, R + .078, h * .92), on(1.02, R * .97, h + .068), on(1.06, R * .76, h + .082)], 6)
        out.append(tube(C, [.062, .078, .074, .072, .080, .058], gold, n=6, caps=False))
        e, d = C[-1], C[-1] - C[-2]; d /= np.linalg.norm(d); out.append(horn([tuple(e - d * .02), tuple(e + d * .045), tuple(e + d * .085 + np.array([-.030, 0, 0]))], .044, M('enamel', IVORY, tex=False), None, 6, 3))
    return join([guard] + out)
def leg(w, R): x, y, z = w; s = -.06 if z > 0 else .06; return [tube([(.40, .60, z + s * 2), (.47, .74, z + s * 1.4), (.60, y + R + .150, z + s * .5), (x - .01, y + R + .105, z)], [.130, .108, .088, .084], gold, n=8, seg=6), move(ball(.10, gold, seg=10, rings=5), (.455, .665, z + s * 1.7), (0, 0, 24), (.42, 1.25, 1.35))]
for ax, w, R_, W in (('F', FW, .40, .32), ('R', RW, .45, .40)):
    rr = R_ * .60; f = W * .36; btn = M('enamel', '#ff4a3a' if ax == 'R' else '#2f7de0', tex=False)
    tap = [lathe([(f + .012, rr * .34), (f + .052, rr * .30), (f + .060, 0)], gold, 10)]
    for i in range(4): tap += [move(lathe([(rr * .2, .034), (rr * .60, .026), (rr * .74, .050), (rr * .90, .036), (rr * .92, 0)], gold, 4, axis='y'), (f + .030, 0, 0), (90 * i + 45, 0, 0))]
    tap.append(lathe([(f + .058, rr * .25), (f + .078, rr * .20), (f + .084, 0)], btn, 9))
    k.wheel(ax, [(tyre(R_, W, rr, seg=17 if ax == 'F' else 18, round_=.28, color='#2c3440'), dict(name=f'tyre{ax}', far=.24, density=.85)), (rim(rr, W, 'disc', whitep, None, gold, seg=16), dict(name=f'rim{ax}', far=.3)), (join(tap), dict(name=f'tap{ax}', far=.3))], w, R_, W, caliper=claw(R_, W, *((38, 146) if ax == 'F' else (34, 166))))
    k.parts[-1].far = .18; k.add(leg(w, R_), f'leg{ax}', mirror=True, far=.35, angle=60)
k.suspension('F', (.36, .40, .86), r=.026); k.suspension('R', (.36, .44, -.78), r=.028)

# ---- the stern: a cone, a propeller in a lifebuoy, two bath taps for pipes
py, pz = .505, -1.36; k.bone('propeller', (0, py, pz)); k.info['spin'] = {'propeller': ['z', .55]}
k.info['live'] = {'duck': ['sway', 2.3, .10, .016, .020], 'shower': ['sway', 3.2, .07, .005, .007], 'periscope': ['steer', 'y', 1.6]}
k.add(lathe([(-.02, 0), (0, .070), (.12, .110), (.27, .19), (.40, .25)], sea, 16, axis='z'), 'cone', at=(0, py, pz + .10), far=.5)
k.add(propeller(.235, 3, gold, M('enamel', CORAL, tex=False)), 'propeller', at=(0, py, pz), bone='propeller', ao='self', far=.5)
sr = lathe([(.062 * math.sin(a), .275 + .040 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)], whitep, 28, axis='z', closed=True)
paint_faces(sr, M('enamel', CORAL, tex=False), lambda c, n: (math.degrees(math.atan2(c.y, c.x)) + 22.5) % 90 < 45)
k.add([sr] + [move(tube([(0, .265, .02), (0, .16, .24)], .022, gold, n=5, caps=False), rot=(0, 0, a)) for a in (45, 135, 225, 315)], 'shroud', at=(0, py, pz), far=.5, angle=80)
pp, m, d = exhaust([(.38, .50, -.86), (.42, .46, -1.06), (.43, .39, -1.20), (.435, .345, -1.33), (.44, .34, -1.44)], .066, gold, None, flare=1.42, n=9, seg=7, tip_len=.13, bore=.2)
hd = [lathe([(0, .042), (.07, .046), (.09, .026), (.13, .024)], gold, 8, axis='y')] + [move(lathe([(0, .016), (.052, .015), (.066, .027), (.085, .022), (.090, 0)], chrome, 5, axis='z'), (0, .128, 0), (0, a, 0)) for a in (0, 90, 180, 270)]
def tap(c): b = lathe([(.128, .030), (.150, .034), (.158, 0)], M('enamel', c, tex=False), 10, axis='y'); return move(join([copy(h) for h in hd] + [b]), (0, 0, 0), (-20, 0, 0), 1.18)
k.add(pp, 'pipe', mirror=True, far=.4); k.add(tap('#ff4a3a'), 'tapHot', at=(.428, .46, -1.12), far=.3); k.add(tap('#2f7de0'), 'tapCold', at=(-.428, .46, -1.12), far=.3)
for h in hd: bpy.data.objects.remove(h, do_unlink=True)
k.empty('exhaust.L', m, r=.095); k.empty('exhaust.R', (-m[0], m[1], m[2]), r=.095)
def port(r, kind, mat=None, n=6, **kw):
    """a porthole: a thick brass ring with bolts round a lamp"""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False) + .2
    return join([lamp(r, kind, gold, seg=14, ring=.42, glow=mat, **kw), bolts([(r * 1.20 * math.cos(q), r * 1.20 * math.sin(q), .004) for q in a], (0, 0, 1), .015, M('gold', '#c98a35'), n=4)])
k.add(port(.092, 'tail', dome=.55, segments=gold), 'taillamp', at=(.350, .800, -1.135), rot=(6, 180 - 16, 0), mirror=True, far=.35)

# ---- shower: rises beside him, looks over the wheel
k.bone('shower', (.42, .92, -.92)); P = [(.42, .78, -.90), (.42, 1.0, -.92), (.425, 1.42, -.95), (.46, 1.67, -.98), (.56, 1.755, -1.02), (.67, 1.71, -1.05), (.70, 1.64, -1.06)]
sh = [tube(P, .034, chrome, n=7, seg=12), lathe([(.05, 0), (.045, .035), (.0, .055), (-.055, .135), (-.085, .142), (-.092, .120)][::-1], chrome, 18, axis='y'), lathe([(-.090, 0), (-.0905, .124)], M('enamel', '#dff6ff', tex=False), 18, axis='y')]
sh += [move(lathe([(-.002, 0), (0, .013)], dark, 5, axis='y'), (r * math.cos(a), -.092, r * math.sin(a))) for r, n in ((.045, 5), (.092, 9)) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
for o in sh[1:]: move(o, (.718, 1.60, -1.065), (14, 0, 16), 1.22)
sh += [lathe([(-.022, .052), (.022, .052)], gold, 10, axis='y') for _ in range(2)]; move(sh[-1], (.423, 1.30, -.94)); move(sh[-2], (.42, 1.06, -.925))
k.add(sh, 'shower', bone='shower', far=.3)

# ---- periscope on the bow: turns with the wheel
k.bone('periscope', (.24, .90, .74)); kp = [tube([(0, -.22, 0), (0, .20, 0), (0, .275, .015), (0, .30, .075)], .040, gold, n=10, seg=9), lamp(.050, 'accent', gold, depth=.05, seg=12, ring=.26, dome=.3, glow=M('accent', '#5ff0ff')), lathe([(.02, .054), (.05, .054)], whitep, 10, axis='y')]
move(kp[1], (0, .302, .105)); k.add(kp, 'periscope', at=(.24, .90, .74), bone='periscope', far=.4)

# ---- the bow: two porthole lamps, a lifebuoy round the overflow plate, a pipe for a bumper
k.add(port(.112, 'head', lens=False), 'headlamp', at=(.300, .640, 1.115), rot=(4, 20, 0), mirror=True, far=.35)
bz = 1.245; ring = lathe([(.056 * math.sin(a), .165 + .056 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)], whitep, 20, axis='z', closed=True)
paint_faces(ring, M('enamel', CORAL, tex=False), lambda c, n: (math.degrees(math.atan2(c.y, c.x)) + 22.5) % 90 < 45); k.add(ring, 'buoy', at=(0, .53, bz), rot=(-4, 0, 0), far=.4, angle=80)
k.add([lathe([(-.03, .125), (.012, .115), (.018, .05), (.034, 0)], chrome, 12, axis='z')] + [move(lathe([(.0165, .016), (.017, 0)], dark, 6, axis='z'), (.082 * math.cos(a), .082 * math.sin(a), 0)) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)], 'overflow', at=(0, .53, bz - .01), far=.3)
k.add([tube([(-.50, .29, 1.18), (-.34, .275, 1.36), (0, .27, 1.42), (.34, .275, 1.36), (.50, .29, 1.18)], .044, gold, n=7, seg=11)] + [ball(.064, whitep, (s * .50, .29, 1.17), 8, 5) for s in (-1, 1)] + [tube([(s * .24, .28, 1.38), (s * .20, .36, 1.05)], .024, gold, n=5) for s in (-1, 1)], 'bumperF', far=.35)
k.add([tube([(-.52, .235, -1.20), (-.30, .215, -1.38), (.30, .215, -1.38), (.52, .235, -1.20)], .036, gold, n=7, seg=9)], 'bumperR', far=.35)

# ---- flanks: portholes with lit water behind them, the captain's sign, a wooden step
def side(z, y): h = shell.ray_cast(V((2, y, z)), V((-1, 0, 0))); return h[0], h[1]
for i, z in enumerate((-.32, .36)):
    p, n = side(z, .60); k.add(port(.078, 'accent', M('accent', '#28cfe6'), 4, dome=.16), f'porthole{i}', at=tuple(p + n * .006), rot=(0, 90, 0), mirror=True, far=.3)
disc = [(x, y) for x, y in superring(.115, .115, .115, 2, 2, 20)]
for s in (1, -1): k.add(sticker(shell, (s * .5, .61, .02), (-s, 0, 0), (0, 1, 0), disc, white, rings=1), f'number{"LR"[s < 0]}', far=0, density=1.5)
fpl, face = number_plate(.25, .105, gold, IVORY); k.add(fpl, 'plateF', at=(0, .245, -1.425), far=0); k.add(face, 'plate', at=(0, .245, -1.425), far=0, density=1.2)

# ---- his place: a bath pillow and a ship's wheel
k.add([pillow((.56, .20, .13), M('cloth', CORAL), at=(0, 1.0, -.72), rot=(-14, 0, 0), puff=1.1, n=2), rbox((.60, .05, .60), whitep, 0, at=(0, .55, -.38))], 'pillow', far=.4, density=.7)
wd = M('wood', '#8a4a24', tex=False); w = [steering_wheel(.19, wd, wd, gold, spokes=(), seg=20, thick=.024)]
for a in range(0, 360, 60): w.append(move(lathe([(.03, .014), (.185, .016), (.205, .012), (.225, .021), (.265, .019), (.287, 0)], wd, 5, axis='y'), rot=(0, 0, a + 30)))
k.add(tube([(0, .60, .86), (0, .90, .40)], .045, gold, n=8), 'column', far=.4)
k.steer(w, (0, .965, .235), .19, 36); k.seat((0, .625, -.28), -.16, (.17, .52, .52), .56)


def fish(p, m, x, y, r, back, fg):
    """the emblem: a goldfish and its bubbles"""
    p.fill(m, back, 1, np.hypot(x, y) - r * .90); p.fill(m, '#ffffff', 1, np.abs(np.hypot(x, y) - r * .80) - r * .025)
    b = np.hypot((x - r * .14) / 1.28, y + r * .06) - r * .30; t = dist_poly(np.c_[x, y], smooth_outline([(-r * .10, -r * .06), (-r * .62, r * .36), (-r * .50, -r * .04), (-r * .64, -r * .46)], r * .10))
    p.fill(m, fg, 1, np.minimum(b, t)); p.fill(m, fg, 1, dist_poly(np.c_[x, y], smooth_outline([(-r * .12, r * .14), (r * .02, r * .48), (r * .30, r * .16)], r * .06)))
    p.fill(m, '#ffffff', 1, np.hypot(x - r * .34, y - r * .02) - r * .085); p.fill(m, '#1b1a24', 1, np.hypot(x - r * .36, y - r * .02) - r * .05)
    for a, b_, c in ((.52, .34, .075), (.42, .54, .05)): p.fill(m, '#ffffff', 1, np.abs(np.hypot(x - r * a, y - r * b_) - r * c) - r * .022)


def paint(p):
    h = p.on('hull'); ax = np.abs(p.x); a = np.arctan2(p.z / 1.15, ax / .5); s = a * (.62 + .30 * np.abs(np.cos(a)))            # runs along the waterline
    wave = lambda y0, amp, L, ph=0: p.y - y0 - amp * (np.abs(np.sin((s / L + ph) * math.pi)) * 1.6 - .8)
    p.fill(h, '#0d99a0', .85, wave(.545, .030, .155, .5)); p.fill(h, WHITE, 1, wave(.500, .034, .155)); p.stripe(h, wave(.500, .034, .155) - .017, .007, '#ffcf6a')
    p.fill(h & (p.y > .6), '#45d4c8', .55 * np.clip((p.y - .66) / .25, 0, 1))
    g = p.on('caliperF', 'caliperR') & p.kind('enamel'); p.stripe(g, np.abs(ax - .775) - .150, .030, WHITE); q = noise3(p.P, .05, 3)
    s_ = p.on('pillow') & p.kind('cloth'); p.fill(s_ & ((p.x / .09) % 1 < .5), '#fff3e2'); p.h += s_ * .002 * q
    for n in ('numberL', 'numberR'): fish(p, p.on(n), p.uv[:, 0], p.uv[:, 1], .115, DEEP, '#ff8a3c')
    p.number('plate', 'AWA-88', '#0a6f7c')
    for x in 'FR': p.tyre(f'tyre{x}', ['BATHTUB MARINE', 'DREAM DRIFT'], '#8ff0e6', 'moon', size=.40, ring=(SEA, .90, .014))


if __name__ == '__main__': k.build(paint)
