"""garu — "Horn Truck": a chunky green off-roader with one good horn, one broken one, and a bed of flowers on the load bed.
    python tools/blender/karts/garu.py"""
from lib import *
from lib_parts import *
from lib_paint import dist_poly, noise3

GREEN, GOLD, WOOD, IVORY, ROSE = '#23a552', '#ffc93a', '#b0703a', '#fff0d2', '#ff7fae'
k = Kart('garu')
green, gold = M('paint', GREEN), M('paint', GOLD, tex=False); chrome, steel, dark = M('chrome'), M('steel'), M('dark'); iron = M('steel', '#5d6470', rough=.45)
FW, RW = (.775, .47, .88), (.765, .50, -.80)

# ---- cab and bonnet: a loaf with square shoulders, open on top
ST = [(-.52, .80, .50, .16, .26, 5, 5), (-.20, .80, .52, .17, .26, 5, 5), (.30, .80, .52, .19, .26, 5, 5), (.70, .79, .49, .20, .25, 4.5, 5), (1.14, .75, .45, .175, .21, 4.2, 5)]
cab = loft(ST, green, n=32, rows=8, cap=(.03, .10), cap_rings=3); shell = bvh(cab)
hole = [(x, z - .10) for x, z in superring(.455, .52, .38, 4.5, 4.5, 28)]
c = plate(hole, 1.0, M('dark', '#1f2b22'), 0); move(c, rot=(90, 0, 0)); move(c, (0, 1.10, 0)); cut(cab, c); drop_faces(cab, lambda c, n: c.y < .555 and n.y < -.8)
k.add(cab, 'cab', sym=True, far=.32, angle=42, density=1.1)
k.add(tube(project(shell, [(x, 1.8, z - .10) for x, z in superring(.47, .535, .395, 4.5, 4.5, 20)], (0, -1, 0), .004), .032, M('rubber', '#26302a', tex=False), n=6, closed=True), 'coaming', far=.35)
k.add(rbox((.90, .05, .94), M('dark', '#2c3a30'), 0, at=(0, .60, -.02)), 'floor', far=1)
k.add(loft([(.52, .985, .20, .05, .06, 3.5, 3.5), (.98, .945, .17, .05, .06, 3.5, 3.5)], gold, n=16, rows=4, cap=(.03, .05), cap_rings=2), 'hump', sym=True, far=.5)
# frame, skid plate
k.add(rbox((.56, .10, 2.35), iron, .02, 1, at=(0, .47, -.10)), 'frame', far=.7)
k.add(rbox((.50, .02, .42), steel, .006, 1, at=(0, .41, 1.10), rot=(-28, 0, 0)), 'skid', far=0)

# ---- load bed: planks inside, a tailgate with his name, a crate of flowers
bed = rbox((1.02, .32, .84), green, .045, 2, at=(0, .80, -.98)); inn = rbox((.90, .40, .72), M('wood', '#8a5630', tex=False), 0, at=(0, .92, -.98)); cut(bed, inn)
k.add(bed, 'bed', sym=True, far=.5, density=1.0)
k.add([rbox((1.04, .045, .055), gold, .015, 1, at=(0, .965, -1.385)), rbox((.055, .045, .80), gold, .015, 1, at=(.505, .965, -.98)), rbox((.055, .045, .80), gold, .015, 1, at=(-.505, .965, -.98))], 'bedRail', far=.4)
gate = plate(smooth_outline([(-.36, -.105), (.36, -.105), (.36, .105), (-.36, .105)], .035), .035, green, .012, 1); k.add(gate, 'gate', at=(0, .80, -1.405), rot=(0, 0, 0), far=.4, density=1.35)
crate = rbox((.90, .20, .40), M('wood', WOOD), .018, 1, at=(0, 1.03, -1.12)); ci = rbox((.82, .2, .32), M('dark', '#4a2f1d'), 0, at=(0, 1.095, -1.12)); cut(crate, ci); k.add(crate, 'crate', sym=True, far=.5, density=.9)
k.add(bolts([(x, y, -1.322) for x in (-.41, .41) for y in (.985, 1.075)], (0, 0, -1), .014, M('gold'), n=5), 'crateNails', far=0)
fl = [], [], []; k.info['live'] = {}; L1, L2 = M('leaf', '#4fb648'), M('leaf', '#7ccf52')
for i, (x, z, r, h, pc, hc, tx, tz) in enumerate(((-.33, -1.10, .105, .17, ROSE, GOLD, -26, 10), (-.135, -1.14, .125, .20, '#fff7ec', '#ffb81f', -34, 4), (.075, -1.09, .105, .24, '#ffd23f', '#e8702a', -22, -4), (.27, -1.13, .12, .17, ROSE, '#fff2b0', -34, -10), (.40, -1.06, .075, .22, '#b48bff', GOLD, -10, -20), (-.43, -1.00, .07, .23, '#b48bff', GOLD, -4, 22))):
    fl[i % 3].append(move(flower(r, M('cloth', pc, tex=False), M('cloth', hc, tex=False), 5, h, L1, (tx, tz)), (x, 1.09, z)))
for i in range(16):
    x = -.42 + i * .056; q = lens((.11, .05, .17), L1 if i % 2 else L2, 6); move(q, (x, 1.13 + .02 * (i % 3), -1.24 + .20 * ((i * 5) % 3) / 2), (-38 - 20 * (i % 2), i * 70, 0)); fl[0].append(q)
for i, q in enumerate(fl): k.bone(f'flowers{i}', (0, 1.06, -1.12)); k.add(q, f'flowers{i}', bone=f'flowers{i}', far=.33, angle=60); k.info['live'][f'flowers{i}'] = ['sway', (4.2, 2.1, 1.7)[i], .10, (.002, .011, .013)[i], (.002, .012, .014)[i]]   # they nod in the corners, each in its own time

# ---- mudguards, steps
def guard(at, R, W, a0, a1): return move(arch(R + .075, W, .035, a0, a1, green, 10, .0, .035), at)
gF, gR = guard((.775, .47, .88), .47, .40, 18, 162), guard((.765, .50, -.80), .50, .42, 14, 143)
k.add(gF, 'guardF', mirror=True, far=.4, density=.9); k.add(gR, 'guardR', mirror=True, far=.4, density=.9)
for nm, g, at, R, a0, a1, w in (('edgeF', gF, FW, .47, 18, 162, .40), ('edgeR', gR, RW, .50, 14, 143, .42)):
    k.add(tube([(at[0] + w / 2 - .005, at[1] + (R + .085) * math.sin(a), at[2] + (R + .085) * math.cos(a)) for a in np.radians(np.linspace(a0, a1, 13))], 0.026, gold, n=4), nm, mirror=True, far=.4)
k.add([rbox((.20, .045, .62), iron, .012, 1, at=(.66, .43, .03))] + [rbox((.16, .012, .05), gold, 0, at=(.66, .458, z)) for z in (-.16, -.03, .10, .23)], 'step', mirror=True, far=.3)

# ---- wheels: knobbly balloons on gold steelies
for ax, at, R, W in (('F', FW, .47, .40), ('R', RW, .50, .43)):
    r = R * .50
    k.wheel(ax, [(tyre(R - .025, W, r, seg=20, round_=.30, bulge=.02, color='#2e2c2d', knobs=dict(n=10, h=.03, rows=2)), dict(name=f'tyre{ax}', far=.22, density=.8)), (rim(r, W, 'steelie', gold, chrome, chrome, seg=16, face=.30), dict(name=f'rim{ax}', far=.25))], at, R, W)
red = M('plastic', '#ff3b30', rough=.32)
k.suspension('F', (.30, .47, .88), spring=((.42, .84, .88), .45), spring_mat=red, r=.032, coil=(.075, .021, 3))
k.suspension('R', (.24, .50, -.80), arm_mat=iron, r=.034, spring=None)
for s, n in ((1, 'RL'), (-1, 'RR')): k.bones[f'spring.{n}'] = ('root', (s * .44, .86, -1.16), (0, 0, 0))
k.add(move(coil(.42, .082, .023, 3, red), (.44, .86, -1.16)), 'coilR', mirror=True, bone='spring.RL', far=.35); k.info['spring']['R'] = [.42, 1.0]
k.add([lathe([(-.42, .06), (-.17, .065), (-.13, .13), (0, .155), (.13, .13), (.17, .065), (.42, .06)], iron, 12), lathe([(-.06, .10), (-.075, .06), (-.08, 0)][::-1], gold, 12, axis='z')], 'axleR', at=(0, .48, -.86), far=.4)

# ---- the face: teeth, a bull bar, and the horns
gr = [(x, y) for x, y in superring(.36, .125, .115, 5, 5, 20)]
k.add(plate(gr, .05, M('dark', '#15201a'), .01, 1), 'mouth', at=(0, .73, 1.235), far=.5)
k.add([rbox((.082, .15 - .02 * abs(i), .05), M('enamel', IVORY, tex=False), .014, 1, at=(i * .115, .795 - (.075 - .01 * abs(i)) + .03, 1.255), taper=(1.15, 1)) for i in (-2, -1, 0, 1, 2)], 'teeth', far=.3)
k.add(tube([(x, y, 1.262) for x, y in superring(.375, .138, .128, 5, 5, 16)], .024, gold, n=6, closed=True), 'mouthRim', at=(0, .73, 0), far=.35)
k.add([tube([(-.60, .42, 1.12), (-.46, .42, 1.36), (0, .42, 1.42), (.46, .42, 1.36), (.60, .42, 1.12)], .058, steel, n=8, seg=11), tube([(-.30, .42, 1.40), (-.31, .62, 1.41), (-.22, .70, 1.38)], .036, steel, n=7, seg=6), tube([(.30, .42, 1.40), (.31, .62, 1.41), (.22, .70, 1.38)], .036, steel, n=7, seg=6), tube([(-.31, .60, 1.41), (.31, .60, 1.41)], .034, steel, n=7)], 'bullbar', far=.35)
hm, tp = M('enamel', IVORY, tex=False), M('enamel', '#9a6a45', tex=False)
k.add([horn([(.50, .44, 1.32), (.74, .47, 1.40), (.90, .62, 1.42), (.93, .84, 1.36)], .088, hm, tp, 9, 9), tube([(.40, .425, 1.37), (.53, .445, 1.33)], .098, gold, n=10)], 'hornL', far=.4)
k.add([horn([(-.50, .44, 1.32), (-.66, .45, 1.38), (-.78, .52, 1.41)], .088, hm, tp, 9, 6, broken=True), tube([(-.40, .425, 1.37), (-.53, .445, 1.33)], .098, gold, n=10)], 'hornR', far=.4)
k.add(move(flower(.085, M('cloth', ROSE, tex=False), M('cloth', GOLD, tex=False), 5, .03, L1, (62, 0)), (-.62, .51, 1.42)), 'hornFlower', far=.4)

# ---- roll bar with four spot lamps
k.add([tube([(.50, .72, -.46), (.515, 1.10, -.50), (.50, 1.31, -.52), (.40, 1.385, -.525), (-.40, 1.385, -.525), (-.50, 1.31, -.52), (-.515, 1.10, -.50), (-.50, .72, -.46)], .042, steel, n=8, seg=19), tube([(.505, 1.22, -.51), (.48, .97, -1.0)], .030, steel, n=6), tube([(-.505, 1.22, -.51), (-.48, .97, -1.0)], .030, steel, n=6)], 'rollbar', far=.35)
k.add([lamp(.076, 'head', gold, depth=.10, seg=11, ring=.14), lathe([(-.125, 0), (-.10, .068)], gold, 11, axis='z'), tube([(0, -.06, -.04), (0, -.12, -.04)], .016, steel, n=4, caps=False)], 'spots', copies=[(Matrix.Translation((x, 1.515, -.50)), 'root') for x in (-.33, -.11, .11, .33)], far=.3)

# ---- exhaust stacks beside the bed, bent back at the top
pp, m, d = exhaust([(.545, .62, -.50), (.56, .95, -.56), (.565, 1.20, -.66), (.57, 1.34, -.90)], .062, chrome, None, flare=1.4, n=10, seg=7, tip_len=.12, bore=.2)
k.add([pp, tube([(.553, .82, -.535), (.563, 1.10, -.60)], .082, M('steel', '#8d95a5'), n=8)], 'stack', mirror=True, far=.35); k.empty('exhaust.L', m, r=.09); k.empty('exhaust.R', (-m[0], m[1], m[2]), r=.09)

# ---- lamps
k.add([lamp(.115, 'head', gold, seg=18, lens=True), brow(.115, green, (-16, 164), .11, 0, .03)], 'headlamp', at=(.47, .845, 1.20), mirror=True, far=.3, density=.6)
k.add([rbox((.135, .23, .05), dark, .02, 1), move(lamp(.047, 'tail', chrome, seg=14, dome=.5), (0, .052, .028)), move(lamp(.047, 'tail', chrome, seg=14, dome=.5), (0, -.058, .028))], 'taillamp', at=(.445, .80, -1.395), rot=(0, 180, 0), mirror=True, far=.35)
k.add([tube([(-.50, .53, -1.36), (-.40, .52, -1.44), (.40, .52, -1.44), (.50, .53, -1.36)], .05, steel, n=8, seg=9)], 'bumperR', far=.4)
k.add(tow_hook(M('plastic', '#ff3b30', rough=.35), .055), 'hook', at=(.20, .50, -1.44), far=.4)
fpl, face = number_plate(.26, .115, chrome, IVORY); k.add(fpl, 'plateF', at=(-.10, .60, -1.43), far=0); k.add(face, 'plate', at=(-.10, .60, -1.43), far=0, density=1.2)
k.add([rbox((.20, .30, .10), M('paint', '#d8322e', tex=False), .03, 1), rbox((.13, .03, .035), M('paint', '#d8322e', tex=False), .01, 1, at=(0, .175, 0)), lathe([(.15, .025), (.19, .022), (.19, 0)], dark, 8, axis='y')], 'jerrycan', at=(-.59, .68, -.18), rot=(0, 90, 0), far=.35)

# ---- inside: a bench wide enough for him
k.add(bucket_seat(.92, .40, .46, -10, M('leather', '#e8b56b'), M('leather', '#9a5a2e', tex=False), None, iron, bolster=.095), 'seat', at=(0, .74, -.36), far=.25, density=.7)
k.add(rbox((.86, .15, .08), M('plastic', '#33463a'), .03, 1, at=(0, .955, .30), rot=(16, 0, 0)), 'dash', far=0)
k.add([lamp(.052, 'accent', chrome, depth=.02, seg=12, dome=.12, glow=M('accent', '#ffd98a')), move(lamp(.036, 'accent', chrome, depth=.02, seg=10, dome=.12, glow=M('accent', '#ff9ac0')), (.13, 0, 0)), move(lamp(.036, 'accent', chrome, depth=.02, seg=10, dome=.12, glow=M('accent', '#ff9ac0')), (-.13, 0, 0))], 'gauges', at=(0, .96, .25), rot=(-16, 180, 0), far=0)
ws = [(-.44, .985, .46), (.44, .985, .46), (.40, 1.20, .36), (-.40, 1.20, .36)]
k.add(ob(ws, [(0, 1, 2, 3)], M('glass', '#d8ffe0')), 'screen', far=0); k.add(tube([(-.455, .95, .475), (-.41, 1.22, .355), (.41, 1.22, .355), (.455, .95, .475)], .020, steel, n=6), 'screenFrame', far=.4)
k.steer(steering_wheel(.22, M('rubber', '#26262c', tex=False), steel, gold, seg=20, thick=.026), (0, 1.12, .16), .22, 34)
k.seat((0, .78, -.30), -.17, (.20, .66, .40), .74)
LET = 'GARU'


def paint(p):
    c, b, g = p.on('cab'), p.on('bed'), p.on('gate'); pn = p.kind('paint')
    for m in (c, b): p.fill(m & pn & (np.abs(p.x) > .3), GOLD, 1, np.abs(p.y - .80 + .0 * p.z) - .034); p.fill(m & pn & (np.abs(p.x) > .3), IVORY, 1, np.abs(p.y - .752) - .008)
    p.fill(c & pn & (p.y < .66), '#1a7f3f')
    p.line(c & pn & (np.abs(p.x) > .3), p.z + .30); p.line(c & pn & (np.abs(p.x) > .3), p.z - .44)
    p.line(c & pn & (p.y > .84), p.outline(c, 'xz', [(x, z + .84) for x, z in superring(.40, .33, .30, 4, 4, 36)]))
    for x in (.29, .34, .39): p.fill(c & pn & (p.y > .9), '#123a20', .9, np.maximum(np.abs(np.abs(p.x) - x + .06) - .010, np.abs(p.z - .86) - .13))   # louvres
    p.rivets(c & pn, project(shell, [(3, .905, z) for z in np.arange(-.44, 1.1, .11)], (-1, 0, 0)), .012)
    p.rivets(b & pn, [(.51, .915, z) for z in np.arange(-1.30, -.60, .11)], .012)
    # the tailgate: a sunk panel and raised letters
    x, y = -p.x, p.y - .80; d = np.maximum(np.abs(x) - .325, np.abs(y) - .075); p.raise_(g & (p.N[:, 2] < -.5), d, -.006, .010); p.fill(g & (p.N[:, 2] < -.5), '#1a7f3f', .85, d)
    p.text(g, LET, (0, .80, -1.42), (-1, 0, 0), (0, 1, 0), .115, GOLD, 'bungee', height=.010, width=.50, outline=('#0f4d27', .010))
    for nm in ('guardF', 'guardR'): m = p.on(nm); p.fill(m, '#1a7f3f', .7, np.abs(np.abs(p.x) - .775) - .045)
    # the crate: three planks a side with grain, and painted hearts
    w = p.kind('wood'); q = w & p.on('crate'); n = noise3(p.P * np.array([.25, 2.2, 1.0]), .035, 4); p.rgb *= (1 - .38 * q * np.clip((n - .45) * 2.2, 0, 1))[:, None]; p.line(q & (np.abs(p.N[:, 1]) < .5), p.y - 1.03, .008); p.h += q * n * .003
    s = p.on('seat') & p.kind('leather'); v = np.where(p.N[:, 1] > .7, p.z, p.y); p.stitches(s, (p.x / .15 + .5) % 1 * .15 - .075, v, .024, .005, '#fff0cf'); p.h += s * .010 * np.abs(np.sin((p.x / .15 + .5) * np.pi)) ** .6
    p.number('plate', 'HORN-1', '#1a7f3f')
    # mud up the sides
    n = noise3(p.P, .11, 9); mud = (p.on('guardF', 'guardR', 'bed', 'cab')) & (p.y < .9); p.fill(mud, '#7a5a3c', np.clip((.62 - p.y + (n - .5) * .55) / .16, 0, 1) * .75)
    for a in 'FR':
        p.tyre(f'tyre{a}', ['HORN TRUCK', 'DREAM DRIFT'], '#ffd76a', 'mud', font='stencil', size=.40)
        t = p.on(f'tyre{a}'); n = noise3(np.c_[p.uv * 1.0, p.uv[:, 0]], .05, 12); p.fill(t & (p.uv[:, 0] > 25), '#6b4d34', np.clip((n - .45) * 3, 0, .6))


if __name__ == '__main__': k.build(paint)
