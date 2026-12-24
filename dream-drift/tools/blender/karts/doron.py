"""doron — "Surprise Box": a magic cabinet on wheels. The stern is a little theatre: golden arch with bulbs, red curtains, a star on the
doors, playing cards of his own suits fanned out for fins, and a boxing glove on a spring that waits for whoever follows.
    python tools/blender/karts/doron.py"""
from lib import *
from lib_parts import *
from lib_paint import dist_poly, noise3

VIOLET, DEEP, GOLD, RED, IVORY, INK = '#7b3cf2', '#4319a6', '#ffcf4a', '#e0243f', '#fffaf0', '#231a3c'
k = Kart('doron')
vio, viop, gold, dark = M('paint', VIOLET), M('paint', VIOLET, tex=False), M('gold'), M('dark')
velvet, redp, ivory = M('cloth', RED, tex=False), M('enamel', RED, tex=False), M('enamel', IVORY, tex=False)
FW, RW = (.77, .39, .86), (.78, .45, -.80)

# ---- the long box: he saws people in half in it. Diamonds on the lid, golden straps on both sides of the cut
ST = [(-.80, .60, .47, .22, .20, 5, 5), (-.20, .60, .48, .22, .20, 5, 5), (.45, .60, .46, .24, .20, 5, 5), (1.12, .57, .37, .21, .17, 4.5, 5)]
box = loft(ST, vio, n=32, rows=9, cap=(.02, .05), cap_rings=2); shell = bvh(box)
c = plate([(x, z - .13) for x, z in superring(.375, .42, .37, 4, 4, 28)], 1.0, M('dark', '#2a1238'), 0); move(c, rot=(90, 0, 0)); move(c, (0, .96, 0)); cut(box, c); drop_faces(box, lambda c, n: c.y < .42 and n.y < -.8)
k.add(box, 'box', sym=True, far=.35, angle=42, density=1.1)
k.add(tube(project(shell, [(x, 1.6, z - .13) for x, z in superring(.39, .435, .385, 4, 4, 22)], (0, -1, 0), .004), .030, gold, n=6, closed=True), 'coaming', far=.35)
k.add(rbox((.74, .04, .80), M('dark', '#3a1a30'), 0, at=(0, .46, -.10)), 'floor', far=1)
def hoop(z, r=.016, lift=.004):
    P = [(1.2, y, z) for y in (.46, .60, .74)]; T = [(x, 1.5, z) for x in np.linspace(.40, -.40, 7)]
    return tube(project(shell, P, (-1, 0, 0), lift) + project(shell, T, (0, -1, 0), lift) + project(shell, [(-x, y, q) for x, y, q in P[::-1]], (1, 0, 0), lift), r, gold, n=4)
k.add([hoop(.50), hoop(.62), hoop(1.12, .020)], 'straps', far=.35)

# ---- three swords through the lid
def sword(at, rot):
    s = [lathe([(-.02, .010), (.22, .010)], M('chrome'), 4, axis='y'), rbox((.17, .030, .034), gold, .010, 1, at=(0, .20, 0)), lathe([(.21, .020), (.27, .026), (.33, .020)], redp, 7, axis='y'), ball(.032, gold, (0, .350, 0), 7, 5)]
    for x in (-1, 1): s.append(ball(.022, gold, (x * .088, .203, 0), 6, 4))
    return move(join(s), at, rot)
k.add([sword((.20, .74, .74), (0, 35, -30)), sword((-.02, .76, .88), (12, -30, -14)), sword((-.22, .74, .73), (-6, 20, 26))], 'swords', far=.4)

# ---- the theatre behind him: an arched cabinet, golden proscenium with bulbs, star doors, curtains
def archway(w, y0, y1, top, n=14): return [(w, y0), (w, y1)] + [(w * math.cos(a), y1 + (top - y1) * math.sin(a)) for a in np.linspace(0, math.pi, n)[1:-1]] + [(-w, y1), (-w, y0)]
ZC = -1.235
cab = plate(archway(.52, .40, .86, 1.10), .52, vio, .02, 1); k.add(cab, 'cabinet', at=(0, 0, -.975), sym=True, far=.5, density=1.25)
A = [(x, y, 0) for x, y in archway(.525, .38, .86, 1.115, 12)]
k.add([tube(A, .050, gold, n=6), move(tube(A, .026, gold, n=5), (0, 0, -.050))], 'arch', at=(0, 0, ZC - .01), far=.4)
P = curve(A, 60); P = P[(P[:, 1] > .47)]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; B = [P[int(np.argmin(np.abs(d - q)))] for q in np.linspace(.02, d[-1] - .02, 13)]
bulbs = M('accent', '#ffd98a'), M('blink', '#ffd98a'); k.add([move(lathe([(0, .031), (.020, .028), (.036, 0)], bulbs[i % 2], 7, axis='z'), (x * 1.0, y, 0), (0, 180, 0)) for i, (x, y, _) in enumerate(B)], 'bulbs', at=(0, 0, ZC - .058), far=.4)
k.add(rbox((1.16, .070, .13), gold, .018, 1, at=(0, .395, ZC - .02)), 'stage', far=.6)
st = smooth_outline(star_outline(.215, .105), .016, 1)
s = plate(st, .040, gold, .012, 1, crown=.02); k.add(s, 'star', at=(0, .755, ZC - .012), rot=(0, 180, 0), far=.45)
k.add([ball(.026, gold, (x, .57, ZC - .02), 7, 5) for x in (-.05, .05)], 'knobs', far=.3)
cr = curtain(.36, .52, velvet, folds=4, depth=.026, gather=.80, n=6, seg=12)
for nm, sx in (('curtainL', 1), ('curtainR', -1)): k.bone(nm, (sx * .43, .96, ZC - .045))
L = Matrix.Translation((.30, .965, ZC - .040)); k.add(cr, 'curtain', copies=[(L, 'curtainL'), (Matrix.Diagonal((-1, 1, 1, 1)) @ L, 'curtainR')], far=.3, angle=70)
tie = tube([(.12, 0, .03), (.04, -.02, -.05), (-.06, -.01, -.045), (-.09, 0, .02)], .016, gold, n=5); L2 = Matrix.Translation((.40, .655, ZC - .045)); k.add(tie, 'tie', copies=[(L2, 'curtainL'), (Matrix.Diagonal((-1, 1, 1, 1)) @ L2, 'curtainR')], far=.3)
sc = [(-.44, .02)] + [(-.44 + .88 * i / 24, -.052 - .030 * abs(math.sin(i / 24 * 6 * math.pi)) + .030 * math.cos((i / 24 - .5) * math.pi) - .02) for i in range(25)] + [(.44, .02), (.30, .085), (0, .135), (-.30, .085)]
k.add(plate(sc, .030, velvet, 0), 'valance', at=(0, .945, ZC - .075), far=.4)
k.add(tube([(x, y, -.018) for x, y in sc[1:26]], .011, gold, n=4), 'fringe', at=(0, .945, ZC - .075), far=.3)

# ---- the boxing glove on its spring
k.bone('glove', (0, .515, ZC - .02)); k.bone('gloveSpring', (0, .515, ZC + .01)); gl = M('enamel', '#ff3048', tex=False, coat=.8)
k.add(lathe([(-.05, .088), (-.02, .105), (.02, .105), (.03, .075), (-.02, .070)], gold, 16, axis='z', closed=True), 'gloveHole', at=(0, .515, ZC - .02), far=.4)
t = np.linspace(0, 1, 20); sp = tube(np.c_[.050 * np.cos(t * 7 * math.pi), .050 * np.sin(t * 7 * math.pi), .02 - .115 * t], .010, M('chrome'), n=4)
k.add(sp, 'gloveSpring', at=(0, .515, ZC + .01), bone='gloveSpring', far=.3)
fist = [lathe([(-.120, .072), (-.092, .078), (-.085, .060)], ivory, 12, axis='z'), move(ball(.108, gl, seg=13, rings=8), (0, .008, -.200), (0, 0, 0), (1.06, .96, .92)), move(ball(.062, gl, seg=9, rings=6), (0, -.045, -.140), (0, 0, 0), (1.2, 1.0, 1)), tube([(.060, .02, -.135), (.112, .035, -.165), (.112, .042, -.225), (.070, .045, -.262)], [.036, .042, .042, .034], gl, n=7, seg=6), ball(.034, gl, (.068, .045, -.264), 7, 5)]
k.add(move(join(fist), scale=(1.12, 1.12, 1.0)), 'glove', at=(0, .515, ZC + .01), bone='glove', far=.5, angle=80)

k.info['live'] = {'glove': ['punch', 'gloveSpring', .10], 'curtainL': ['sway', 1.7, .12, -.002, -.010], 'curtainR': ['sway', 1.9, .12, -.002, -.010], 'cardsL': ['flap', 1, .45], 'cardsR': ['flap', -1, .45]}

# ---- fins: playing cards of his own four suits, three a side
CARDS = ((.345, 8, -.000), (.375, 38, -.022), (.350, 68, -.044)); CW, CH = .285, .400; card = M('enamel', IVORY, coat=.6)
for nm, sx in (('cardsL', 1), ('cardsR', -1)): k.bone(nm, (sx * .50, .90, -1.15))
for i, (r, a, z) in enumerate(CARDS):
    q = plate(smooth_outline([(-CW / 2, -CH / 2), (CW / 2, -CH / 2), (CW / 2, CH / 2), (-CW / 2, CH / 2)], .040, 3), .016, card, .004, 1)
    m = Matrix.Translation((.50, .90, -1.15)) @ Matrix.Rotation(rad(-12), 4, 'X') @ Matrix.Rotation(rad(-a), 4, 'Z') @ Matrix.Translation((0, r, z))
    k.add(q, f'card{i}', copies=[(m, 'cardsL'), (Matrix.Diagonal((-1, 1, 1, 1)) @ m, 'cardsR')], far=.7, density=1.0)
k.add(lathe([(-.07, .045), (-.07, .062), (.03, .062), (.045, 0)], gold, 12, axis='z'), 'cardHub', at=(.51, .90, -1.18), rot=(0, 180, 0), mirror=True, far=.4)

# ---- mudguards with golden hems, wheels that hypnotise
def guard(R, W, a0, a1): return arch(R + .055, W, .030, a0, a1, vio, 9, 0, .03)
for nm, at, R, W, a0, a1 in (('F', FW, .39, .40, 36, 150), ('R', RW, .45, .47, 28, 158)):
    k.add(guard(R, W, a0, a1), f'guard{nm}', at=at, mirror=True, far=.4, density=.8)
    E = np.radians(np.linspace(a0, a1, 10)); hem = [(W / 2 - .004, (R + .062) * math.sin(a), (R + .062) * math.cos(a)) for a in E]
    k.add([tube(hem, .021, gold, n=4)] + ([tube([(x, (R + .068) * math.sin(E[-1]), (R + .068) * math.cos(E[-1])) for x in (-W / 2, W / 2)], .021, gold, n=4)] if nm == 'R' else []), f'hem{nm}', at=at, mirror=True, far=.4)
for ax, w, R, W in (('F', FW, .39, .32), ('R', RW, .45, .40)):
    r = R * .66; f = W * .34; hub = plate(smooth_outline(star_outline(r * .34, r * .17), r * .03, 1), .04, gold, .012, 1, crown=.02); drop_faces(hub, lambda c, n: n.z < -.5); move(hub, rot=(0, 90, 0)); move(hub, (f + .045, 0, 0))
    disc = [lathe([(W * .40, r * .93), (f + .006, r * .88), (f + .026, r * .45), (f + .034, 0)], M('enamel', IVORY), 22), lathe([(W * .40, r * .93), (W * .485, r * .985), (W * .40, r * 1.07)], gold, 22), hub]
    k.wheel(ax, [(tyre(R, W, r, seg=22, round_=.26, color='#2f2938'), dict(name=f'tyre{ax}', far=.24, density=.8)), (join(disc), dict(name=f'rim{ax}', far=.32, density=.9))], w, R, W)
k.suspension('F', (.34, .40, .86), r=.024, arm_mat=gold); k.suspension('R', (.36, .44, -.80), r=.026)

# ---- two fat wands for pipes
pp, m, d = exhaust([(.30, .36, -.86), (.33, .33, -1.10), (.37, .295, -1.30), (.41, .285, -1.47)], .060, M('enamel', '#1d1830', tex=False), ivory, flare=1.12, n=11, seg=6, tip_len=.13, band=gold, bore=.2)
k.add(pp, 'wandPipe', mirror=True, far=.4); k.empty('exhaust.L', m, r=.07); k.empty('exhaust.R', (-m[0], m[1], m[2]), r=.07)
k.add(lamp(.082, 'tail', gold, seg=16, dome=.6, ring=.26, segments=gold), 'taillamp', at=(.545, .52, -1.315), rot=(4, 180, 0), mirror=True, far=.4)

# ---- the face: footlight eyes, a bow tie, a golden moustache for a bumper
k.add([lamp(.125, 'head', gold, seg=18, ring=.20), brow(.125, viop, (12, 168), .12, 10)], 'headlamp', at=(.37, .70, 1.17), rot=(-4, 8, 0), mirror=True, far=.35)
tieL = plate(smooth_outline([(.035, -.035), (.20, -.105), (.215, 0), (.20, .105), (.035, .035)], .03, 2), .070, redp, .026, 1, crown=.025)
k.add(tieL, 'bow', at=(0, .545, 1.215), mirror=True, far=.4); k.add(pillow((.085, .095, .095), redp, at=(0, .545, 1.225), n=1), 'knot', far=.5)
mo = curve([(0, .335, 1.30), (.17, .285, 1.355), (.36, .285, 1.33), (.52, .365, 1.26), (.575, .47, 1.22), (.525, .535, 1.23), (.465, .505, 1.25)], 15); q = np.linspace(0, 1, 15)
k.add([tube(mo, .030 + .058 * np.sin(np.clip(q * 1.25, 0, 1) * math.pi) ** .8 * (1 - q * .35) - .012 * q, gold, n=9), ball(.030, gold, tuple(mo[-1]), 7, 5)], 'moustache', mirror=True, far=.4)
k.add([tube([(s * .16, .30, 1.33), (s * .16, .40, 1.05)], .022, gold, n=5) for s in (-1, 1)], 'stays', far=0)

# ---- his seat: buttoned velvet; a golden star wheel, a wand to change gears
k.add(bucket_seat(.54, .42, .42, -12, M('leather', '#c81f3c'), M('leather', '#f7c948', tex=False), None, gold, bolster=.06), 'seat', at=(0, .64, -.42), far=.25, density=.75)
k.add([tube([(.27, .60, .12), (.285, .86, .16)], .015, M('enamel', '#1d1830', tex=False), n=6), tube([(.285, .86, .16), (.290, .93, .17)], .016, ivory, n=6), move(lathe([(0, .045), (.03, .02)], gold, 8, axis='y'), (.27, .50, .12))], 'wand', far=0)
k.add(rbox((.66, .13, .07), M('plastic', '#35156e'), .025, 1, at=(0, .785, .27), rot=(14, 0, 0)), 'dash', far=0)
k.add([move(lamp(.042, 'accent', gold, depth=.02, seg=10, dome=.15, glow=M('accent', c)), (x, 0, 0)) for x, c in ((-.12, '#ff9ad0'), (0, '#ffe08a'), (.12, '#b9a2ff'))], 'gauges', at=(0, .80, .232), rot=(-14, 180, 0), far=0)
k.steer(steering_wheel(.19, gold, gold, M('paint', RED, tex=False), spokes=(90, 162, 234, 306, 18), seg=20, thick=.020), (0, 1.0, .22), .19, 36)
k.seat((0, .66, -.33), -.21, (.13, .54, .46), .46)
disc = [(x, y) for x, y in superring(.115, .115, .115, 2, 2, 20)]
for s in (1, -1): k.add(sticker(shell, (s * .5, .61, .19), (-s, 0, 0), (0, 1, 0), disc, M('enamel', IVORY), rings=1), f'number{"LR"[s < 0]}', far=0, density=1.5)
fpl, face = number_plate(.24, .10, gold, IVORY); k.add(fpl, 'plateF', at=(0, .285, -1.315), far=0); k.add(face, 'plate', at=(0, .285, -1.315), far=0, density=1.2)
k.add(tube([(-.40, .30, -1.27), (.40, .30, -1.27)], .034, gold, n=7), 'bumperR', far=.4)


def hat(p, m, x, y, r, fg, band):
    """the emblem: a bent top hat over a smile"""
    H = smooth_outline([(-.52, .04), (-.30, .10), (-.36, .62), (.26, .70), (.27, .10), (.50, .02), (.48, -.07), (-.50, -.05)], .07, 2); p.fill(m, fg, 1, dist_poly(np.c_[x, y], [(a * r, b * r) for a, b in H]))
    p.fill(m & (y > .10 * r) & (y < .24 * r), band, 1, np.maximum(-.33 * r - x, x - .28 * r)); a = np.arctan2(-(y + .12 * r), np.abs(x)); p.fill(m & (a > .25), fg, 1, np.abs(np.hypot(x, y + .12 * r) - .36 * r) - .055 * r)


def suit(p, m, x, y, r, kind):
    """his suits: star, moon, hat (the fourth card is always up his sleeve)"""
    if kind == 0: p.fill(m, '#e0243f', 1, dist_poly(np.c_[x, y], star_outline(r, r * .48)))
    elif kind == 1: a = np.hypot(x, y) - r * .92; b = np.hypot(x - r * .42, y - r * .16) - r * .74; p.fill(m, '#6a2be0', 1, np.maximum(a, -b))
    else: hat(p, m, x, y + r * .30, r * 1.35, INK, '#e0243f')


def paint(p):
    b, c = p.on('box'), p.on('cabinet'); pn = p.kind('paint'); ax = np.abs(p.x)
    # diamonds on the lid, stars on the flanks
    lid = b & pn & (p.N[:, 1] > .55) & (p.z > .60); u, v = p.x / .150, (p.z - .60) / .215; dm = (np.floor(u + v + .5) + np.floor(u - v + .5)) % 2
    p.fill(lid & (dm < .5), DEEP); e = np.minimum(np.abs((u + v) % 1 - .5), np.abs((u - v) % 1 - .5)) * .12; p.fill(lid, GOLD, 1, e - .0045)
    side = b & pn & (p.N[:, 1] < .55); p.fill(side & (p.y < .50), DEEP); p.stripe(side, p.y - .50, .010, GOLD)
    rng = np.random.default_rng(7)
    def stars(m, a, h, box_, n, r0=.012, r1=.028):
        for _ in range(n):
            x, y, r, t = rng.uniform(box_[0], box_[1]), rng.uniform(box_[2], box_[3]), rng.uniform(r0, r1), rng.uniform(0, 72); p.fill(m & (np.hypot(a - x, h - y) < r * 1.2), GOLD, 1, dist_poly(np.c_[a, h], [(x + q, y + w) for q, w in star_outline(r, r * .45, 5, t)]))
    stars(side, p.z, p.y, (-.75, 1.1, .54, .76), 22)
    for nm, w, R in (('guardF', FW, .39), ('guardR', RW, .45)): g = p.on(nm); t = np.arctan2(p.y - w[1], p.z - w[2]) * (R + .06); stars(g, t, p.x - w[0], (.35, 1.5, -.17, .17), 16, .016, .034)
    # the doors
    back = c & (p.N[:, 2] < -.6); d_ = p.outline(back, 'xy', archway(.44, .45, .84, 1.035)); p.fill(back, DEEP, 1, d_); p.stripe(back, d_, .012, GOLD); p.stripe(back, d_ + .035, .005, GOLD); p.line(back & (d_ < 0), p.x, .012, .006)
    p.fill(back & (d_ < -.05), '#6a2be0', .9 * np.clip(1 - np.hypot(p.x, p.y - .755) / .34, 0, 1))
    stars(back & (d_ < -.05), p.x, p.y, (.10, .40, .46, .98), 14, .010, .022); stars(c & (ax > .505), p.z, p.y, (-1.2, -.75, .46, .92), 9)
    # the cards: laid out flat again, back to front
    for i, (r, a, z) in enumerate(CARDS):
        q = p.on(f'card{i}'); M_ = np.array((Matrix.Translation((.50, .90, -1.15)) @ Matrix.Rotation(rad(-12), 4, 'X') @ Matrix.Rotation(rad(-a), 4, 'Z') @ Matrix.Translation((0, r, z))).inverted()); l = p.P @ M_[:3, :3].T + M_[:3, 3]; x, y = l[:, 0], l[:, 1]; s_ = np.where(p.N @ np.array([0, 0, 1.0]) > 0, 1, -1)
        e = np.maximum(np.abs(x) - CW / 2, np.abs(y) - CH / 2); p.stripe(q, e + .020, .008, GOLD); p.fill(q, '#d8c6ff', .35 * np.clip((y + CH / 2) / -.2 + 1, 0, 1)); suit(p, q, x * -s_, y, .104, i)
        for sg in (-1, 1): suit(p, q & (np.abs(y - sg * .150) < .032) & (np.abs(x + sg * .095) < .032), (x + sg * .095) * -s_ * sg, (y - sg * .150) * sg, .020, i)
    # wheels: a spiral
    for ax_, w, R in (('F', FW, .39), ('R', RW, .45)):
        q = p.on(f'rim{ax_}') & p.kind('enamel'); y, z = p.y - w[1], p.z - w[2]; rr = np.hypot(y, z) / (R * .66); t = (np.arctan2(y, z) / math.pi - rr * 2.3) % 1; e = np.minimum(np.abs(t - .25), .5) - .25; p.fill(q, '#6426d9', 1, (np.abs(t - .5) - .25) * np.maximum(rr, .1) * R * 1.6)
        p.tyre(f'tyre{ax_}', ['SURPRISE BOX', 'DREAM DRIFT'], '#ffd76a', 'tech', font='race', size=.46)
    s = p.on('seat') & p.kind('leather'); v = np.where(p.N[:, 1] > .7, p.z, p.y); p.quilt(s, p.x, v, .12, .012, '#8a1026')
    for n in ('numberL', 'numberR'):
        q = p.on(n); x, y = p.uv[:, 0], p.uv[:, 1]; p.fill(q, '#ffcf4a', 1, np.hypot(x, y) - .104); p.fill(q, '#ffffff', 1, np.abs(np.hypot(x, y) - .092) - .003); hat(p, q, x, y + .022, .105, INK, '#e0243f')
    p.number('plate', '?-?-?', '#4319a6')


if __name__ == '__main__': k.build(paint)
