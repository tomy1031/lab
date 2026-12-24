"""chili — "Hot Chili": a tangerine hot rod with an open V8, fat slicks, a patchwork quilt over the seat and her knitting on the back.
    python tools/blender/karts/chili.py"""
from lib import *
from lib_parts import *
from lib_paint import dist_poly, noise3

ORANGE, LEMON, RED, TEAL, CREAM = '#ff6414', '#ffdb45', '#d8322e', '#1fa39a', '#ffeccb'
k = Kart('chili')
orange, lemon = M('paint', ORANGE), M('paint', LEMON); chrome, steel, dark = M('chrome'), M('steel'), M('dark')
FW, RW = (.80, .34, 1.00), (.755, .54, -.74)

# ---- tub: a short upright bucket
ST = [(-.92, .66, .42, .24, .28, 3.4, 4), (-.55, .66, .47, .27, .30, 3.8, 4.4), (.05, .655, .46, .25, .29, 3.8, 4.4), (.40, .65, .40, .24, .27, 3.4, 4)]
tub = loft(ST, orange, n=32, rows=8, cap=(.13, .03)); shell = bvh(tub)
hole = [(x, z - .27) for x, z in superring(.375, .47, .50, 3.4, 4, 28)]
c = plate(hole, 1.0, M('dark', '#3a1d16'), 0); move(c, rot=(90, 0, 0)); move(c, (0, .96, 0)); cut(tub, c); drop_faces(tub, lambda c, n: c.y < .39 and n.y < -.8)
k.add(tub, 'tub', sym=True, far=.32, angle=42, density=1.2)
k.add(tube(project(shell, [(x, 1.6, z - .27) for x, z in superring(.39, .485, .515, 3.4, 4, 26)], (0, -1, 0), .004), .034, M('leather', '#8a2a1c', tex=False), n=6, closed=True), 'coaming', far=.35)
k.add(rbox((.70, .05, .90), M('dark', '#4a2a20'), 0, at=(0, .44, -.28)), 'floor', far=1)

# ---- frame rails, V8 with trumpets, radiator shell
k.add(tube([(.30, .36, -1.10), (.33, .36, -.5), (.30, .37, .4), (.22, .37, 1.30)], .042, dark, n=6, seg=7), 'rail', mirror=True, far=.6)
k.add(v8(.66, .44, .60, M('cast', '#9aa0ab'), M('paint', LEMON, tex=False), chrome, stacks=4, stack_h=.25), 'engine', at=(0, .40, .76), far=.13)
gs = superring(.215, .20, .24, 3.2, 2.6, 18); gs = [(x * (1 + .10 * (y > 0)), y) for x, y in gs]
g = grille([(x * .80, y * .84) for x, y in gs], chrome, chrome, depth=.02, n=7, r=.009, frame_r=.018); k.add(g, 'grille', at=(0, .64, 1.375), far=.3)
sh = plate(gs, .17, orange, .035, 2); k.add(sh, 'radiator', at=(0, .64, 1.275), far=.4, density=.9)
k.add(rbox((.07, .05, .05), chrome, .012, 1, at=(0, .885, 1.27)), 'cap', far=0)
# hoses and air cleaner lines
k.add([tube([(.09, .78, 1.20), (.13, .86, 1.10), (.12, .80, 1.02)], .024, M('rubber', '#23232a', tex=False), n=6, seg=6), tube([(-.12, .50, 1.20), (-.17, .47, 1.10), (-.12, .52, 1.04)], .024, M('rubber', '#23232a', tex=False), n=6, seg=6)], 'hoses', far=0)

# ---- headers: four pipes a side into a fat side pipe, out at the back as a megaphone
hd = [tube([(.25, .70, .76 + (i - 1.5) * .135), (.40, .68, .74 + (i - 1.5) * .135), (.475, .52, .62 + (i - 1.5) * .11), (.485, .41, .40 + (i - 1.5) * .06)], .034, chrome, n=6, seg=5) for i in range(4)]
k.add(hd, 'headers', mirror=True, far=.3)
k.add([tube([(.485, .40, .56), (.49, .375, .36), (.50, .36, .10), (.485, .36, -.12)], [.05, .066, .066, .05], chrome, n=10, seg=7), tube([(.499, .36, .20), (.502, .36, -.02)], .076, M('steel', '#c8cedb'), n=10)], 'sidepipe', mirror=True, far=.35)
pp, m, d = exhaust([(.485, .36, -.10), (.40, .33, -.55), (.33, .37, -1.0), (.315, .48, -1.44)], [.05, .06, .085, .105], chrome, None, flare=1.42, n=12, seg=7, tip_len=.16, bore=.22)
k.add(pp, 'pipe', mirror=True, far=.35); k.empty('exhaust.L', m, r=.13); k.empty('exhaust.R', (-m[0], m[1], m[2]), r=.13)

# ---- axles: a dropped chrome beam with a leaf spring in front, a proper back axle
k.add([tube([(-.66, .34, 1.0), (-.46, .30, 1.0), (.46, .30, 1.0), (.66, .34, 1.0)], .035, chrome, n=7, seg=8)] + [rbox((.90 - i * .22, .022, .07), steel, .004, 1, at=(0, .345 + i * .024, 1.0)) for i in range(3)], 'axleF', far=.35)
k.add([lathe([(-.55, .055), (-.17, .06), (-.12, .13), (0, .165), (.12, .13), (.17, .06), (.55, .055)], M('cast', '#7d838f'), 14), lathe([(-.03, .10), (0, .12), (.012, .06), (.016, 0)], chrome, 12, axis='z')], 'axleR', at=(0, .54, -.76), far=.35)

for ax, at, R, W in (('F', FW, .34, .24), ('R', RW, .54, .48)):
    r = R * (.60 if ax == 'F' else .52)
    k.wheel(ax, [(tyre(R, W, r, seg=26 if ax == 'F' else 32, round_=.30 if ax == 'R' else .26, white=None, bulge=.02 if ax == 'R' else .01), dict(name=f'tyre{ax}', far=.28, density=.85)),
                 (rim(r, W, 'five', M('paint', LEMON, tex=False), chrome, chrome, seg=18, face=.36 if ax == 'F' else .30, depth=.06), dict(name=f'rim{ax}', far=.22))], at, R, W)
# coil-overs beside the back axle
for s, n in ((1, 'RL'), (-1, 'RR')): k.bones[f'spring.{n}'] = ('root', (s * .47, .92, -.90), (0, 0, 0))
o = coil(.36, .055, .014, 4, M('plastic', LEMON, rough=.35)); move(o, (.47, .92, -.90)); k.add(o, 'coil', mirror=True, bone='spring.RL', far=0); k.info['spring'] = {'R': [.36, 1.0]}

# ---- the quilt over the seat back, hanging down the tail
k.add(cloth([(.80, -.46), (.955, -.60), (1.005, -.76), (.94, -.97), (.80, -1.05), (.655, -1.065)], .74, M('cloth', CREAM), waves=.016, n=(10, 8), thick=.03), 'quilt', far=.35, angle=60, density=1.35)

# ---- the knitting basket on a chrome rack
B = (0, .655, -1.27)
bk = lathe([(-.11, 0), (-.11, .19), (-.09, .215), (.02, .245), (.085, .258), (.085, .232), (.02, .22), (.02, 0)], M('wood', '#c98d4b'), 18, axis='y')
for v in bk.data.vertices: v.co.x *= 1.30; v.co.z *= .74
k.add(bk, 'basket', at=B, far=.4, density=1.0)
rim_ = superring(.258 * 1.3, .258 * .74, .258 * .74, 2, 2, 18)
k.add(tube([(x, .09 + .008 * (i % 2), z) for i, (x, z) in enumerate(rim_)], .024, M('wood', '#e0a861', tex=False), n=5, closed=True), 'basketRim', at=B, far=.5)
for i, (x, y, z, r, c) in enumerate(((-.165, .12, .0, .125, RED), (.045, .135, .035, .135, LEMON), (.20, .115, -.03, .105, TEAL))): k.add(yarn(r, c), f'yarn{i}', at=(B[0] + x, B[1] + y, B[2] + z), far=.45, density=.8)
k.add([tube([(-.06, .10, .03), (.24, .52, .10)], .013, M('wood', '#f0c98a', tex=False), n=6), tube([(.13, .10, .03), (-.22, .50, .08)], .013, M('wood', '#f0c98a', tex=False), n=6), ball(.028, M('enamel', RED, tex=False), (.24, .52, .10), 8, 6), ball(.028, M('enamel', TEAL, tex=False), (-.22, .50, .08), 8, 6)], 'needles', at=B, bone='needles', far=.4); k.bone('needles', B); k.info['live'] = {'needles': ['sway', 4.5, .06, .006, .008]}
k.add([tube([(-.40, .56, -1.02), (-.40, .565, -1.30), (-.32, .565, -1.44), (.32, .565, -1.44), (.40, .565, -1.30), (.40, .56, -1.02)], .022, chrome, n=6, seg=13)] + [tube([(x, .55, -1.02), (x, .55, -1.44)], .014, chrome, n=5) for x in (-.16, .16)], 'rack', far=.3)

# ---- lamps
k.add([lamp(.112, 'head', chrome, seg=18, lens=True), brow(.112, orange, (4, 176), .10, 12)], 'headlamp', at=(.40, .76, 1.22), rot=(-4, 0, 0), mirror=True, far=.3, density=.7)
k.add(tube([(.24, .60, 1.20), (.34, .62, 1.18), (.40, .66, 1.16)], .02, chrome, n=6, seg=5), 'lampArm', mirror=True, far=0)
k.add(lamp(.082, 'tail', chrome, seg=16, dome=.6, segments=chrome), 'taillamp', at=(.405, .66, -1.37), rot=(0, 180, 0), mirror=True, far=.45)
fpl, face = number_plate(.30, .15, chrome, '#ffe36e'); k.add(fpl, 'plateF', at=(0, .40, -1.44), rot=(8, 0, 0), far=.3); k.add(face, 'plate', at=(0, .40, -1.44), rot=(8, 0, 0), far=1, density=1.3)
k.add(tube([(-.10, .47, -1.43), (-.10, .56, -1.44)], .010, chrome, n=4), 'plateArm', mirror=True, far=0)

# ---- windscreen, chilli gear knob, cushioned seat
ws = [(-.36, .92, .30), (.36, .92, .30), (.33, 1.12, .22), (-.33, 1.12, .22)]
k.add(ob(ws, [(0, 1, 2, 3)], M('glass', '#ffe9b0')), 'screen', far=0); k.add(tube([(-.37, .90, .31), (-.335, 1.135, .215), (.335, 1.135, .215), (.37, .90, .31)], .016, chrome, n=5), 'screenFrame', far=.4)
k.add([tube([(-.20, .46, .05), (-.21, .68, .01), (-.215, .76, -.01)], .012, chrome, n=5, seg=4), horn([(-.215, .75, -.01), (-.20, .82, -.005), (-.21, .875, .02), (-.245, .90, .04)], .034, M('enamel', RED, tex=False), n=8, seg=6), ball(.022, M('leaf', '#4fa83d'), (-.215, .75, -.01), 6, 4)], 'chilliKnob', far=0)
k.add(bucket_seat(.60, .42, .44, -10, M('cloth', RED), M('leather', '#8a2a1c', tex=False), M('gold'), dark, bolster=.08), 'seat', at=(0, .66, -.56), far=.2, density=.7)
k.add(rbox((.66, .15, .06), orange, .02, 1, at=(0, .84, .14), rot=(14, 0, 0)), 'dash', far=0, density=.5)
k.add([lamp(.05, 'accent', chrome, depth=.02, seg=12, dome=.12, glow=M('accent', '#ffd98a')), move(lamp(.05, 'accent', chrome, depth=.02, seg=12, dome=.12, glow=M('accent', '#ffd98a')), (.13, 0, 0))], 'gauges', at=(.10, .85, .102), rot=(-14, 180, 0), far=0)
k.steer(steering_wheel(.21, M('wood', '#8a4a22', tex=False), chrome, chrome, seg=20, thick=.02), (0, 1.02, -.02), .21, 30)
k.seat((0, .70, -.50), -.17, (.13, .56, .22), .46)

disc = [(x, y) for x, y in superring(.15, .15, .15, 2, 2, 22)]
for s in (1, -1): k.add(sticker(shell, (s * .5, .70, -.02), (-s, 0, 0), (0, 1, 0), disc, M('enamel', CREAM), rings=2, lift=.005), f'number{"LR"[s < 0]}', far=.7, density=1.4)


def flame():
    """licks of flame that stream back from the front edge (z, y)"""
    P = [(.60, .30), (.60, .98), (.42, .955), (.30, .925), (.14, .905), (-.12, .925), (.16, .845), (.27, .80), (.12, .765), (-.34, .78), (.08, .70), (.24, .655), (.06, .61), (-.40, .605), (.04, .535), (.22, .50), (.08, .46), (-.24, .45), (.12, .40), (.34, .37)]
    return [tuple(q[:2]) for q in curve([(z, y, 0) for z, y in P], 90, closed=True)]


def paint(p):
    t = p.on('tub'); pn = p.kind('paint'); side = t & pn & (np.abs(p.x) > .20)
    d = p.outline(side, 'zy', flame())
    p.fill(side, '#ff9a1f', 1, d - .022); p.fill(side, LEMON, 1, d); p.fill(side, '#fff2ae', np.clip((p.z + .1) / .5, 0, 1) * .8, d + .018)
    p.line(t & pn & (np.abs(p.x) > .3) & (p.y > .42), p.z - .10); p.line(t & pn & (p.z < -.4), p.y - .56)
    p.rivets(t & pn, project(shell, [(3, .47, z) for z in np.arange(-.80, .38, .12)], (-1, 0, 0)), .011)
    r = p.on('radiator'); p.stripe(r, np.abs(p.x), .05, LEMON); p.stripe(r, np.abs(p.x) - .045, .008, CREAM); p.fill(r & (p.N[:, 2] > .8), '#1c1412')
    # patchwork: eleven kinds of cloth, white cross stitches between them
    q = p.on('quilt'); u, v = p.uv[:, 0] + .37, p.uv[:, 1]; s = .1057; i, j = np.floor(u / s).astype(int), np.floor(v / s).astype(int)
    pal = [RED, CREAM, LEMON, TEAL, '#ff8fa3', '#f7f0dd', '#3f6fd0', '#ff9a3c', '#8dbb4c', '#fff6df', '#b03a5b']
    h = ((i * 7 + j * 13 + i * j * 3) % len(pal)); pat = (i * 5 + j * 3) % 4; fu, fv = (u / s) % 1, (v / s) % 1
    for n, c in enumerate(pal): p.fill(q & (h == n), c)
    p.fill(q & (pat == 1), '#ffffff', .55, (np.hypot((fu * 3) % 1 - .5, (fv * 3) % 1 - .5) - .22) * s / 3); p.fill(q & (pat == 2), '#ffffff', .42, (np.abs((fu * 4) % 1 - .5) - .16) * s / 4)
    p.fill(q & (pat == 3), '#7a1f2b', .35, np.minimum(np.abs((fu * 3) % 1 - .5), np.abs((fv * 3) % 1 - .5)) * s / 3 - .003)
    p.h += q * .010 * (np.sin(np.pi * fu) * np.sin(np.pi * fv)) ** .5
    for d, along in (((fu + .5) % 1 - .5, v), ((fv + .5) % 1 - .5, u)): p.stitches(q, d * s, along, .017, .004, '#fffbe8')
    e = np.minimum(.37 - np.abs(p.uv[:, 0]), np.minimum(v, .98 - v)); p.fill(q, RED, 1, e - .020)
    # wicker
    b = p.on('basket'); a = np.arctan2(p.z + 1.27, p.x / 1.3 * .74) / (2 * np.pi) * 26; row = np.floor(p.y / .026); w = np.sin((a + row % 2) * np.pi) * np.sin((p.y / .026 % 1) * np.pi)
    p.h += b * w * .006; p.rgb *= (1 - .35 * b * np.clip(.35 - w, 0, 1))[:, None]
    for i, c in enumerate(((-.165, .775, -1.27), (.045, .79, -1.235), (.20, .77, -1.30))): p.yarn(f'yarn{i}', c)
    s = p.on('seat') & p.kind('cloth'); vv = np.where(p.N[:, 1] > .7, p.z, p.y); p.fill(s, CREAM, 1, np.minimum(np.abs((p.x / .10) % 1 - .5), np.abs((vv / .10) % 1 - .5)) * .1 - .008); p.quilt(s, p.x + .05, vv + .05, .10, .008, None, False)
    for n in ('numberL', 'numberR'):
        m = p.on(n); rr = np.hypot(p.uv[:, 0], p.uv[:, 1]); p.fill(m, RED, 1, np.abs(rr - .132) - .008); p.uvtext(n, '78', (0, 0), .155, '#1c1a26', 'race')
    p.number('plate', '78', RED, 'race')
    p.tyre('tyreF', ['DREAM DRIFT', 'HOT CHILI'], '#ffe9c9', 'road', font='race', size=.44)
    p.tyre('tyreR', ['HOT CHILI', 'DREAM DRIFT'], '#ffe9c9', 'slick', font='race', size=.36, ring=(ORANGE, .90, .014))


if __name__ == '__main__': k.build(paint)
