"""goro — "Rock Roller": a steam loader as heavy as its driver. In front a carved stone drum in red loader arms, a riveted boiler with
brass bands; behind, a furnace with a deadpan face that glows, slab mudguards, a short fat chimney, jade for coal.
    python tools/blender/karts/goro.py"""
from lib import *
from lib_parts import *
from lib_paint import dist_poly, noise3, smooth

RED, BRASS, STONE, JADE, CREAM, MOSS = '#e23a2c', '#e2b557', '#a49d8c', '#5fe0b4', '#ffe9c4', '#7f9f3e'
k = Kart('goro')
red, redp, brass, iron = M('enamel', RED), M('enamel', RED, tex=False), M('gold', BRASS, rough=.26), M('cast', '#5b534c', rough=.55); steel, dark, copper = M('steel'), M('dark'), M('copper'); fire = M('accent', '#ff7420')
FW, RW = (.735, .42, .56), (.795, .52, -.80)

# ---- frame and cab: thick plates
k.add(rbox((.62, .16, 2.02), iron, .025, 1, at=(0, .42, -.12)), 'frame', far=.8)
ST = [(-.86, .70, .52, .22, .25, 6, 6), (-.30, .70, .53, .22, .25, 6, 6), (.34, .70, .50, .24, .25, 6, 6)]
cab = loft(ST, red, n=32, rows=5, cap=(.02, .02), cap_rings=1); shell = bvh(cab)
c = plate([(x, z - .22) for x, z in superring(.45, .47, .40, 5, 5, 28)], 1.0, M('dark', '#2a1d1c'), 0); move(c, rot=(90, 0, 0)); move(c, (0, 1.06, 0)); cut(cab, c); drop_faces(cab, lambda c, n: c.y < .46 and n.y < -.8)
k.add(cab, 'cab', sym=True, far=.35, angle=42, density=1.1)
k.add(tube(project(shell, [(x, 1.6, z - .22) for x, z in superring(.465, .485, .415, 5, 5, 22)], (0, -1, 0), .004), .034, brass, n=6, closed=True), 'coaming', far=.35)
k.add(rbox((.90, .05, .88), M('dark', '#3a3230'), 0, at=(0, .56, -.20)), 'floor', far=1)

# ---- boiler with bands, smoke box, dome, whistle
BY, BR, B0, B1 = .80, .340, .30, .93
k.add(lathe([(B0, BR), (B1, BR)], red, 26, axis='z'), 'boiler', at=(0, BY, 0), far=.6, density=.9)
k.add([lathe([(z - .020, BR), (z - .014, BR * 1.045), (z + .014, BR * 1.045), (z + .020, BR)], brass, 24, axis='z') for z in (.36, .62, .88)], 'bands', at=(0, BY, 0), far=.3)
k.add([lathe([(.93, BR * 1.06), (1.055, BR * 1.06), (1.075, BR * 1.0), (1.078, BR * .84)], iron, 24, axis='z'), lathe([(1.070, BR * .90), (1.092, BR * .86), (1.092, BR * .80), (1.078, BR * .76)], brass, 24, axis='z'), lathe([(1.078, BR * .80), (1.115, BR * .52), (1.125, 0)], redp, 22, axis='z')], 'smokebox', at=(0, BY, 0), far=.4)
a = np.linspace(0, 5.2 * math.pi, 40); rr = .165 * (1 - a / a[-1]) ** .9 + .012; k.add(tube(np.c_[rr * np.cos(a), rr * np.sin(a), 1.112 + .016 * (1 - rr / .17)], .015, brass, n=4), 'spiral', at=(0, BY, 0), far=.35)
k.add(bolts([(BR * .95 * math.cos(q), BY + BR * .95 * math.sin(q), 1.076) for q in np.linspace(0, 2 * math.pi, 12, endpoint=False)], (0, 0, 1), .017, brass, .014, 5), 'rivetsF', far=0)
k.add([lathe([(0, .115), (.020, .100), (.11, .098), (.165, .070), (.185, 0)], brass, 16, axis='y'), move(lathe([(0, .026), (.09, .024), (.10, .036), (.17, .034), (.185, .012), (.20, 0)], brass, 9, axis='y'), (0, 0, .175))], 'dome', at=(0, BY + BR - .010, .49), far=.4)

# ---- the flywheel on the boiler's left, a cylinder on its right
def fly(r, w, n=6): return [lathe([(-w, r * .82), (-w, r), (w, r), (w, r * .82)], redp, 24), lathe([(w * .9, r * .82), (-w * .9, r * .82)], redp, 24), lathe([(-w * 1.5, 0), (-w * 1.5, r * .20), (w * 1.5, r * .20), (w * 2, 0)], brass, 10), lathe([(-w * .5, r * 1.0), (-w * .4, r * 1.03), (w * .4, r * 1.03), (w * .5, r * 1.0)], brass, 24)] + [move(rbox((w * .9, r * .72, r * .13), brass, 0), (0, r * .48, 0)) if a is None else move(move(rbox((w * .9, r * .70, r * .15), redp, 0), (0, r * .48, 0)), rot=(a, 0, 0)) for a in range(0, 360, 360 // n)]
k.bone('flywheel', (.435, 1.03, .50)); k.info['spin'] = {'flywheel': ['x', 1.0], 'drum': ['x', 2.36]}
k.add(fly(.235, .032), 'flywheel', at=(.435, 1.03, .50), bone='flywheel', ao='self', far=.35)
k.add([tube([(.42, 1.03, .50), (-.36, 1.03, .50)], .030, steel, n=7), rbox((.10, .12, .13), iron, .02, 1, at=(.27, 1.00, .50)), rbox((.10, .12, .13), iron, .02, 1, at=(-.27, 1.00, .50)), move(lathe([(0, 0), (0, .070), (.03, .080), (.30, .080), (.33, .070), (.33, 0)], copper, 12, axis='z'), (-.36, 1.00, .36))], 'shaft', far=.4)

# ---- the drum: rock, carved with his spirals; red loader arms carry it
DZ, DR, DW = 1.235, .220, 1.30; k.bone('drum', (0, .232, DZ)); stone = M('cloth', STONE, rough=.86)
pr = [(-DW / 2, 0), (-DW / 2, DR * .86), (-DW / 2 + .03, DR), (-.225, DR), (-.205, DR * .94), (-.185, DR)]; k.add(lathe(pr + [(-t, r) for t, r in pr[::-1]], stone, 26), 'drum', at=(0, .232, DZ), bone='drum', far=.5, density=.9, ao='self')
arm = [(.555, .74, .10), (.60, .94, .36), (.665, .965, .64), (.735, .80, .98), (.745, .50, 1.17), (.735, .25, DZ)]
k.add([tube(arm, [.070, .076, .078, .074, .066, .070], redp, n=8, seg=12, squash=.62, up=(1, 0, 0)), lathe([(-.05, .085), (.045, .085), (.062, .062), (.066, 0)], brass, 14)], 'armLoader', mirror=True, far=.5, angle=60)
move(k.last, (0, 0, 0)); me = k.last.data
for v in me.vertices:
    if abs(v.co.x) < .10 and abs(v.co.y) < .12 and abs(v.co.z) < .12: v.co += V((.735, .25, DZ))
k.add([lathe([(-.046, .060), (.046, .060), (.058, .036), (.060, 0)], brass, 10), move(lathe([(-.046, .060), (.046, .060), (.058, .036), (.060, 0)], brass, 10), (.0, .20, .26))], 'armPins', at=(.555 + .03, .76, .12), mirror=True, far=.3)
k.add([tube([(.60, .52, .16), (.66, .72, .58)], .044, brass, n=8), tube([(.66, .72, .58), (.715, .82, .86)], .024, steel, n=6)], 'piston', mirror=True, far=.35)

# ---- iron wheels with red spokes and slanting cleats
lug = M('cast', '#8f8274', rough=.6)
def iron_wheel(R, W, n=11):
    out = [cart_wheel(R - .022, W, redp, iron, brass, spokes=8, seg=22)]
    for i in range(n):
        for s in (-1, 1): b = rbox((W * .54, .056, .062), lug, 0); drop_faces(b, lambda c, q: q.y < -.5); move(b, (s * W * .24, R - .029, 0), (0, s * 24, 0)); out.append(move(b, rot=(360 / n * (i + (.25 if s > 0 else -.25)), 0, 0)))
    out.append(lathe([(W * .50, R * .74), (W * .54, R * .80), (W * .50, R * .86)], brass, 22)); return join(out)
k.wheel('F', [(iron_wheel(.42, .33, 11), dict(name='wheelF', far=.2))], FW, .42, .33); k.wheel('R', [(iron_wheel(.52, .42, 12), dict(name='wheelR', far=.22))], RW, .52, .42)
k.suspension('F', (.28, .42, .56), r=.030, arm_mat=iron); k.suspension('R', (.28, .50, -.80), r=.036, arm_mat=iron)

# ---- slab mudguards, bent like the plates of a tractor
def slab(P, W, t, mat, hem):
    P = [np.array(p, float) for p in P]; n = len(P); vs = []; T = [(P[min(i + 1, n - 1)] - P[max(i - 1, 0)]) for i in range(n)]; sec = [(-W / 2, 0), (-W / 2, t), (W / 2, t), (W / 2, 0)]
    for p, d in zip(P, T): d = d / np.linalg.norm(d); nn = np.array([d[1], -d[0]]); vs += [(x, p[1] + nn[1] * h, p[0] + nn[0] * h) for x, h in sec]
    f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n - 1) for j in range(4)] + [(3, 2, 1, 0), tuple(range(4 * n - 4, 4 * n))]
    o = ob(vs, f, mat); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); bevel(o, .012, 1, 60)
    e = [(W / 2, y + .016, z) for z, y in P]; return o, tube(e, .027, hem, n=5)
gP = [(-.22, .90), (-.27, 1.03), (-.40, 1.115), (-.98, 1.115), (-1.13, 1.05), (-1.335, .76), (-1.36, .66)]; o, hm = slab(gP, .50, .036, red, brass)
k.add(o, 'slab', at=(RW[0], 0, 0), mirror=True, far=.8, density=1.0); k.add(hm, 'slabHem', at=(RW[0], 0, 0), mirror=True, far=.5)
k.add(tube([(RW[0] - .25, .665, -1.365), (RW[0] + .25, .665, -1.365)], .027, brass, n=5), 'slabEnd', mirror=True, far=.5)

# ---- the furnace: an arched iron stove with a face
def archway(w, y0, y1, top, n=14): return [(w, y0), (w, y1)] + [(w * math.cos(q), y1 + (top - y1) * math.sin(q)) for q in np.linspace(0, math.pi, n)[1:-1]] + [(-w, y1), (-w, y0)]
ZF = -1.240
k.add(plate(archway(.515, .36, .80, 1.085), .40, red, .022, 1), 'furnace', at=(0, 0, ZF + .20), sym=True, far=.5, density=1.15)
AP = [(x, y, 0) for x, y in archway(.500, .37, .80, 1.070, 12)]; k.add([tube(AP, .040, brass, n=6)], 'furnaceRim', at=(0, 0, ZF), far=.4)
PP = curve(AP, 60); dd = np.r_[0, np.cumsum(np.linalg.norm(np.diff(PP, axis=0), axis=1))]
k.add(bolts([tuple(PP[int(np.argmin(np.abs(dd - q)))] + np.array([0, 0, ZF - .038])) for q in np.linspace(.10, dd[-1] - .10, 11)], (0, 0, -1), .021, M('gold', '#fff0c0', rough=.3), .018, 6), 'rivetsR', far=.3)
door = [plate(archway(.375, .43, .76, .965, 14), .050, iron, .014, 1)]
eye = [(.112 * math.cos(q), .100 * math.sin(q)) for q in np.linspace(math.pi, 2 * math.pi, 9)]     # half-closed: only the lower halves glow
for s in (-1, 1):
    door.append(move(plate([(x * 1.0, y) for x, y in eye], .012, fire, 0), (s * .175, .845, -.028))); door.append(rbox((.275, .046, .042), iron, .010, 1, at=(s * .175, .862, -.040), rot=(0, 0, s * -3)))
    door.append(move(lathe([(-.006, 0), (0, .030)], iron, 8, axis='z'), (s * .175, .815, -.036)))
door.append(plate(smooth_outline([(-.255, .535), (.255, .535), (.255, .690), (-.255, .690)], .035, 2), .062, fire, 0)); mg = [(x, y, -.034) for x, y in smooth_outline([(-.265, .525), (.265, .525), (.265, .700), (-.265, .700)], .04, 2)]
door += [tube(mg, .020, iron, n=5, closed=True)] + [rbox((.030, .165, .026), iron, 0, at=(x, .612, -.038)) for x in (-.17, -.085, 0, .085, .17)]
door += [rbox((.060, .050, .050), brass, .012, 1, at=(s * .375, y, -.012)) for s in (-1, 1) for y in (.55, .76)]
k.add(door, 'furnaceDoor', at=(0, 0, ZF - .012), far=.6)

# ---- jade for coal, a chimney, two whistles
rng = np.random.default_rng(3); rk = []; rm, jd = [M('cloth', q, tex=False) for q in ('#6f6a5e', '#8b8576')], M('accent', JADE)
for i, (x, y, z, r) in enumerate(((-.12, 1.09, -1.06, .085), (.06, 1.10, -1.10, .095), (.24, 1.06, -1.05, .080), (.15, 1.085, -.93, .085), (-.02, 1.09, -.95, .075), (.33, 1.03, -.96, .065), (-.21, 1.06, -.95, .070))):
    q = ball(1, jd if i in (0, 2, 4) else rm[i % 2], seg=6, rings=4); q.data.transform(Matrix.Diagonal((r, r * .85, r * .95, 1)))
    for v in q.data.vertices: v.co *= rng.uniform(.86, 1.14)
    rk.append(move(q, (x, y, z), tuple(rng.uniform(0, 180, 3))))
k.add(rk, 'coal', far=.5, angle=20)
ch = chimney(.105, .50, iron, brass, 15); sm = lathe([(.02, .150), (.055, .150), (.075, .118)], brass, 15, axis='y'); m = Matrix.Translation((-.375, .955, -1.07)) @ Matrix.Rotation(rad(7), 4, 'Z') @ Matrix.Rotation(rad(-9), 4, 'X'); ch = join([ch, sm]); ch.data.transform(m)
k.add(ch, 'chimney', far=.6); mouth = m @ V((0, .50, 0)); k.empty('smoke', tuple(mouth), r=.13)
wh = lambda h: lathe([(0, .030), (.03, .018), (h * .45, .018), (h * .5, .036), (h * .92, .036), (h, .018), (h * 1.04, 0)], brass, 9, axis='y'); k.add([move(wh(.26), (.375, .99, -1.10)), move(wh(.20), (.445, .93, -1.09))], 'whistles', far=.4)

# ---- two copper steam pipes, railway lanterns
pp, mm, d = exhaust([(.26, .46, -.96), (.30, .37, -1.16), (.335, .300, -1.31), (.345, .285, -1.45)], .078, copper, brass, flare=1.32, n=11, seg=7, tip_len=.13, bore=.2)
k.add(pp, 'pipe', mirror=True, far=.4); k.empty('exhaust.L', mm, r=.10); k.empty('exhaust.R', (-mm[0], mm[1], mm[2]), r=.10)
k.add([lamp(.088, 'tail', brass, seg=14, dome=.55, ring=.28, segments=brass), rbox((.16, .13, .10), iron, .02, 1, at=(0, 0, -.075)), tube([(-.055, .09, -.04), (-.045, .145, -.04), (.045, .145, -.04), (.055, .09, -.04)], .013, brass, n=4)], 'taillamp', at=(.795, .80, -1.392), rot=(30, 180, 0), mirror=True, far=.4)
k.add([tube([(-.62, .30, -1.18), (-.50, .27, -1.34), (.50, .27, -1.34), (.62, .30, -1.18)], .046, iron, n=7, seg=9)], 'bumperR', far=.4)
fpl, face = number_plate(.27, .11, brass, CREAM); k.add(fpl, 'plateF', at=(0, .30, -1.395), far=0); k.add(face, 'plate', at=(0, .30, -1.395), far=0, density=1.2)

# ---- front: one big lantern on the smoke box, two small ones on the arms
k.add([lamp(.118, 'head', brass, seg=18, ring=.26, lens=True), lathe([(-.115, .040), (-.105, .085), (-.05, .124)], brass, 14, axis='z'), rbox((.09, .12, .09), brass, .015, 1, at=(0, -.15, -.05))], 'headlamp', at=(0, BY + BR + .155, 1.00), far=.45)
k.add(lamp(.075, 'head', brass, seg=14, ring=.30), 'sidelamp', at=(.44, .60, 1.02), rot=(0, 6, 0), mirror=True, far=.4); k.add([tube([(.30, .62, .98), (.44, .60, .97)], .026, iron, n=6), rbox((.42, .10, .10), iron, .02, 1, at=(.17, .47, .95))], 'lampArm', mirror=True, far=.4)

# ---- his place: a wide bench, an iron wheel, gauges
k.add(bucket_seat(1.0, .34, .46, -10, M('leather', '#7a4426'), M('leather', '#5a2f1a', tex=False), None, iron, bolster=.075), 'seat', at=(0, .73, -.44), far=.25, density=.6)
k.add([move(lamp(r, 'accent', brass, depth=.03, seg=12, dome=.10, glow=M('accent', c)), (x, y, 0)) for x, y, r, c in ((0, .02, .055, '#fff0c8'), (-.14, 0, .040, '#ffd08a'), (.14, 0, .040, JADE))], 'gauges', at=(0, 1.02, .275), rot=(-14, 180, 0), far=0)
k.add([tube([(-.30, .74, .24), (-.33, 1.02, .16)], .017, steel, n=5), ball(.036, redp, (-.33, 1.045, .155), 8, 6)], 'lever', far=0)
k.steer(steering_wheel(.215, M('cast', '#33353e', rough=.6), brass, brass, spokes=(45, 135, 225, 315), seg=20, thick=.026), (0, 1.115, .17), .215, 34)
k.seat((0, .775, -.34), -.17, (.22, .64, .34), .84)
disc = [(x, y) for x, y in superring(.105, .105, .105, 2, 2, 20)]
for s in (1, -1): k.add(sticker(shell, (s * .5, .71, -.10), (-s, 0, 0), (0, 1, 0), disc, M('enamel', CREAM), rings=1), f'number{"LR"[s < 0]}', far=0, density=1.4)


def spiral(p, m, x, y, r, col, w=.13, turns=2.4):
    """the sign on his chest"""
    q, a = np.hypot(x, y) / r, np.arctan2(y, x) / (2 * math.pi); d = (q * turns - a + .5) % 1 - .5; e = np.maximum((np.abs(d) - w * turns / 1.2) * r / turns, (q - .98) * r); p.fill(m, col, 1, e); return e


def paint(p):
    b, f, s = p.on('cab'), p.on('furnace'), p.on('slab'); r_ = p.kind('enamel'); ax = np.abs(p.x)
    # lining: a dark frame with a brass and a cream line, like an old locomotive
    side = b & r_ & (np.abs(p.N[:, 0]) > .6); d = np.maximum(np.abs(p.z + .27) - .50, np.abs(p.y - .70) - .155); p.fill(b & r_, '#8e1f1f', 1, -d - .034 if False else .0 * d + 1); p.stripe(side, d, .012, BRASS); p.stripe(side, d + .024, .005, CREAM); p.fill(side, '#bf2c24', .8, -d)
    p.rivets(side, [(sx * .53, y, z) for sx in (1,) for y in (.50, .90) for z in np.arange(-.76, .30, .105)], .014, .004)
    bo = p.on('boiler'); th = np.arctan2(p.x, p.y - BY)
    for z in (.42, .56, .68, .82): p.stripe(bo, p.z - z, .008, BRASS)
    p.rivets(bo, [(BR * math.sin(q), BY + BR * math.cos(q), z) for z in (.49, .75) for q in np.radians(np.arange(-168, 180, 24))], .012, .003)
    e = 1e3 * np.ones(len(p.x)); m = s & (np.abs(p.N[:, 0]) < .5); u = ax - RW[0]; p.stripe(m, np.abs(u) - .185, .012, BRASS); p.stripe(m, np.abs(u) - .163, .005, CREAM); p.fill(m & (np.abs(u) < .155), '#bf2c24', .8)
    p.rivets(m, [(RW[0] + v, y + .036, z) for v in (-.222, .215) for z, y in ((-.45, 1.115), (-.58, 1.115), (-.71, 1.115), (-.84, 1.115), (-.97, 1.115))] + [(RW[0] + v, 1.05 - .29 * t + .02, -1.13 - .205 * t - .03) for v in (-.222, .215) for t in (.15, .5, .85)], .014, .004)
    p.fill(f & (np.abs(p.N[:, 2]) < .5) & (p.y > .9), '#bf2c24', .6)
    # moss where the rain stays
    n = noise3(p.P, .085, 11); mo = (s & (p.N[:, 1] > .75)) | (f & (p.N[:, 1] > .5)); g = np.clip((n - .60) * 9, 0, 1) * mo; p.fill(mo, MOSS, g); p.h += g * .006 * noise3(p.P, .012, 4)
    # the drum: worn rock with spirals, moss in the grooves
    q = p.on('drum'); y, z = p.y - .232, p.z - DZ; t = np.arctan2(z, y) * DR; n1, n2 = noise3(p.P, .10, 2), noise3(p.P, .022, 5); p.rgb *= (1 + q * ((n1 - .5) * .55 + (n2 - .5) * .35))[:, None]; p.h += q * (n2 * .006 + n1 * .006); L = 2 * math.pi * DR
    band = q & (np.abs(p.N[:, 0]) < .5)
    for c0, w in ((0, .150), (.43, .165), (-.43, .165)):
        cnt = 4; cc = L / cnt; v = (t / cc) % 1 * cc - cc / 2; x = p.x - c0; mm_ = band & (np.abs(x) < w); rad_ = min(w, cc / 2) * .92; a = np.arctan2(v, x) / (2 * math.pi); qq = np.hypot(x, v) / rad_; dd_ = np.abs((qq * 2.3 - a + .5) % 1 - .5) * rad_ / 2.3; e = np.maximum(dd_ - .013, (qq - 1) * rad_)
        p.fill(mm_, '#4f5a45', .85, e); p.h -= mm_ * .016 * smooth(.006, -.006, e)
    p.fill(q, MOSS, np.clip((n1 - .62) * 7, 0, .85)); p.stripe(q & (np.abs(p.N[:, 0]) > .6), np.hypot(y, z) - .12, .02, '#4f5a45')
    for nm in ('numberL', 'numberR'):
        q = p.on(nm); x, y = p.uv[:, 0], p.uv[:, 1]; p.fill(q, '#2f7d63', 1, np.hypot(x, y) - .094); p.fill(q, BRASS, 1, np.abs(np.hypot(x, y) - .086) - .004); spiral(p, q, x, y, .066, '#c9fff0', .12)
    p.number('plate', '1000', '#8e1f1f')
    s = p.on('seat') & p.kind('leather'); v = np.where(p.N[:, 1] > .7, p.z, p.y); p.stitches(s, (p.x / .16 + .5) % 1 * .16 - .08, v, .024, .005, '#e8b98a')


if __name__ == '__main__': k.build(paint)
