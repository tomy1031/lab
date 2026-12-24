"""bolt — "Zero-One": a long, low cobalt streamliner built round a jet turbine; swept fins, cyan light lines, one panel from the scrapyard.
    python tools/blender/karts/bolt.py"""
from lib import *
from lib_parts import *
from lib_paint import noise3

BLUE, ICE, CYAN, SCRAP, GUN = '#1f55f5', '#e4edff', '#30e8ff', '#ff8a2b', '#4a5266'
k = Kart('bolt')
blue, ice = M('paint', BLUE), M('paint', ICE); cyan = M('accent', CYAN); chrome, steel, dark = M('chrome'), M('steel'), M('dark'); gun = M('steel', '#7b859c')
FW, RW = (.80, .37, .92), (.79, .42, -.82)

# ---- hull: a flat teardrop with a long nose
ST = [(-1.16, .56, .46, .16, .22, 2.6, 3), (-.80, .55, .54, .21, .24, 3.0, 3.4), (-.25, .53, .56, .25, .24, 3.0, 3.6), (.30, .50, .52, .25, .22, 2.8, 3.4), (.85, .43, .44, .19, .17, 2.4, 3), (1.30, .36, .33, .10, .11, 2.2, 2.6)]
hull = loft(ST, blue, n=32, rows=12, cap=(.10, .13)); shell = bvh(hull)
hole = [(x, z - .18) for x, z in superring(.40, .52, .46, 3.0, 3.4, 32)]
c = plate(hole, 1.0, M('dark', '#1b2233'), 0); move(c, rot=(90, 0, 0)); move(c, (0, .86, 0))
for v in c.data.vertices:
    if v.co.y < .5: v.co.x *= .88
jet = lambda: move(lathe([(-.5, 0), (-.5, .285), (.29, .285), (.29, 0)], M('dark'), 20, axis='z'), (0, .80, -1.25))
cut(hull, c, jet()); drop_faces(hull, lambda c, n: c.y < .33 and n.y < -.8)
k.add(hull, 'hull', sym=True, far=.36, angle=40, density=1.2)
rimz = [(x, 1.5, z - .18) for x, z in superring(.412, .535, .475, 3.0, 3.4, 26)]
k.add(tube(project(shell, rimz, (0, -1, 0), .002), .026, M('rubber', '#20242f', tex=False), n=6, closed=True), 'coaming', far=.35)
k.add(rbox((.72, .05, .90), M('dark', '#2a3247'), .01, 1, at=(0, .36, -.16)), 'floor', far=.6)

# ---- spine: from the nose over the screen, with an air scoop
sp = loft([(.26, .735, .10, .03, .05), (.50, .71, .10, .045, .05), (.78, .655, .07, .03, .05)], ice, n=12, rows=5, cap=(.03, .05), cap_rings=2); k.add(sp, 'spine', sym=True, far=.4)

# ---- wheel fairings: long blades in front, fins at the back
def pod(st, wheel, R, low):
    f = loft(st, blue, n=18, rows=8, cap=(.10, .12), cap_rings=3); move(f, (wheel[0], 0, 0))
    cy = lathe([(-.6, 0), (-.6, R + .05), (.6, R + .05), (.6, 0)], M('dark', '#141a28'), 26, axis='x'); move(cy, wheel)
    cut(f, cy, rbox((1.2, .8, 4), M('dark', '#141a28'), 0, at=(wheel[0], low - .40, 0))); return f
pf = pod([(.34, .54, .10, .14, .14), (.66, .60, .165, .21, .14, 2.8, 2.6), (.98, .60, .175, .205, .14, 2.8, 2.6), (1.30, .50, .11, .10, .10)], FW, .37, .47)
pr = pod([(-1.36, .74, .10, .12, .16), (-1.05, .72, .175, .22, .16, 2.8, 2.6), (-.72, .68, .195, .245, .16, 2.8, 2.6), (-.36, .58, .12, .13, .13)], RW, .42, .52)
k.add(pf, 'podF', mirror=True, far=.35, angle=40); k.add(pr, 'podR', mirror=True, far=.35, angle=40)

fin = smooth_outline([(-.62, .86), (-1.02, .88), (-1.30, .84), (-1.50, 1.36), (-1.30, 1.38), (-.98, 1.06)], .07, 2)   # (z, y)
f = plate([(-z, y) for z, y in fin], .06, blue, .018, 1); move(f, rot=(0, 90, 0))
k.add(f, 'fin', at=(.80, 0, 0), mirror=True, far=.6, density=1.1)
for v in f.data.vertices: v.co.x += (v.co.y - .85) * .30
edge = [(.80 + (y - .85) * .30, y, z) for z, y in curve([(z, y, 0) for z, y in ((-.70, .885), (-1.00, 1.075), (-1.30, 1.395), (-1.42, 1.41))], 12)[:, :2]]
k.add(tube(edge, .014, cyan, n=5), 'finLight', mirror=True, far=.35)

# ---- the turbine behind the driver
case, fan = turbine(.31, .74, M('steel', '#aeb8cc'), chrome, 9, M('steel', '#6d7890'), M('pipe', '#4ff0ff'), ribs=3, n=26)
T = (0, .80, -1.43)
k.add(case, 'turbine', at=T, far=.4); k.bone('fan', T); k.add(fan, 'fan', at=T, bone='fan', far=.3); k.info['spin'] = {'fan': ['z', .55]}
k.add(lathe([(-.002, .255), (.012, .275), (.026, .255), (.012, .235)], cyan, 26, axis='z', closed=True), 'glowRing', at=(0, .80, -1.40), far=.4)
k.empty('exhaust.C', (0, .80, -1.46), r=.26)
saddle = loft([(-1.22, .60, .30, .12, .10, 3, 3), (-.72, .62, .34, .14, .10, 3, 3)], blue, n=16, rows=3, cap=(.05, .04), cap_rings=2); cut(saddle, jet()); k.add(saddle, 'saddle', sym=True, far=.4)
# copper pipes and straps round the casing
for z, s in ((-1.12, 1), (-.92, -1)): k.add([tube([(s * .20, .62, z), (s * .34, .74, z), (s * .335, .90, z + .02), (s * .22, 1.04, z + .05), (s * .10, 1.09, z + .12)], .020, M('copper'), n=6, seg=11)], f'pipe{s}', far=0)
# intakes beside the seat
sc = loft([(-.86, .74, .05, .07, .08), (-.52, .80, .085, .10, .11, 3, 3)], ice, n=14, rows=3, cap=(.05, 0), cap_rings=2); k.add(sc, 'scoop', at=(.36, 0, 0), mirror=True, far=.35, density=.7)
k.add(plate([(x, y) for x, y in superring(.066, .08, .09, 3, 3, 12)], .01, M('dark', '#10131b'), 0), 'scoopIn', at=(.36, .80, -.505), mirror=True, far=0)

# ---- lamps: a light bar like a visor in front, bars and round jet lamps behind
bar = lambda w, y0, bow, n=9: [(x, y0, 3) for x in np.linspace(-w, w, n)]
k.add(light_strip(shell, bar(.26, .385, 0), (0, 0, -1), M('head', '#d9fbff'), .024, M('dark'), .004), 'visor', far=.4)
k.add(light_strip(shell, [(3, .60 - .10 * max(0, z - .2) ** 1.4, z) for z in np.linspace(-1.05, 1.18, 9)], (-1, 0, 0), cyan, .011, M('dark')), 'sideLight', mirror=True, far=.3)
k.add(lamp(.10, 'tail', chrome, seg=18, dome=.35, segments=M('dark')), 'tail', at=(.79, .74, -1.455), rot=(0, 180, 0), mirror=True, far=.4)
k.add(rbox((.56, .034, .03), M('tail'), .012, 1, at=(0, .445, -1.27)), 'tailBar', far=.6)

# ---- wheels: smooth covers with a glowing ring
for ax, at, R, W in (('F', FW, .37, .27), ('R', RW, .42, .36)):
    r = R * .66; x = W * .36
    ring = lathe([(x + .018, r * .74), (x + .026, r * .70), (x + .018, r * .64)], cyan, 18)
    cover = rim(r, W, 'disc', M('steel', '#c9d3e6', rough=.28), None, chrome, seg=18)
    vents = [move(move(rbox((.012, r * .30, r * .09), M('dark'), 0), (x + .012, r * .46, 0)), rot=(a, 0, 0)) for a in range(0, 360, 60)]
    k.wheel(ax, [(tyre(R, W, r, seg=30, round_=.22), dict(name=f'tyre{ax}', far=.28, density=.9)), (join([cover, ring] + vents), dict(name=f'rim{ax}', far=.25))], at, R, W)
k.suspension('F', (.40, .37, .92), spring_mat=M('plastic', CYAN, rough=.3), r=.02); k.suspension('R', (.42, .41, -.82), spring=((.50, .70, -.82), .5), spring_mat=M('plastic', '#ffcf3a', rough=.3))

# ---- the panel from the scrapyard (his right arm is that orange, too), diffuser, screen, aerial
k.add(sticker(bvh(pr), (.79, 1.2, -.86), (0, -1, 0), (0, 0, 1), smooth_outline([(-.13, -.17), (.12, -.15), (.13, .17), (-.11, .15)], .03), M('paint', SCRAP), lift=.010), 'scrap', far=.6, density=1.0)
k.add(bolts(project(bvh(pr), [(.79 + x, 1.3, -.86 + z) for x, z in ((-.10, -.14), (.09, -.12), (.10, .14), (-.085, .12))], (0, -1, 0), .012), (0, 1, 0), .017, M('steel')), 'scrapBolts', far=0)
k.add([rbox((.60, .03, .26), M('plastic', '#2a3040'), .008, 1, at=(0, .31, -1.20), rot=(-14, 0, 0))] + [rbox((.014, .11, .30), M('plastic', '#2a3040'), .004, 1, at=(x, .30, -1.24), rot=(-10, 0, 0)) for x in (-.27, -.135, 0, .135, .27)], 'diffuser', far=.3)
ws = [(x, .765 + .015 * math.cos(x * 3), .33 - .8 * x * x) for x in np.linspace(-.34, .34, 9)]; top = [(x * .80, y + .15 * (1 - (x / .38) ** 4 * .8), z - .16) for x, y, z in ws]
k.add(ob(ws + top, [(i, i + 1, i + 10, i + 9) for i in range(8)], M('glass', '#8fe8ff')), 'screen', far=0)
k.add(tube(ws, .013, M('rubber', '#20242f', tex=False), n=5), 'screenSeal', far=0)
k.add([rbox((.52, .13, .10), M('plastic', '#39435c', rough=.4), .03, 2, at=(0, .70, .20), rot=(20, 0, 0))], 'dash', far=0)
k.add([lamp(.042, 'accent', chrome, depth=.02, seg=12, dome=.15), move(lamp(.028, 'accent', steel, depth=.02, seg=10, dome=.3, glow=M('accent', '#ffb03a')), (.12, 0, 0)), move(lamp(.028, 'accent', steel, depth=.02, seg=10, dome=.3, glow=M('accent', '#7dff8a')), (-.12, 0, 0))], 'gauges', at=(0, .715, .145), rot=(-20, 180, 0), far=0)

# ---- seat: a flat metal shell with pads (he is a robot)
k.add(bucket_seat(.62, .46, .46, -16, M('leather', '#39435c', tex=True, coat=0), M('plastic', '#dfe8fb', rough=.35), None, gun, bolster=.07), 'seat', at=(0, .53, -.50), far=.22, density=.7)
k.steer(steering_wheel(.18, M('plastic', '#232838'), steel, M('paint', SCRAP, tex=False), spokes=(0, 180, 270), flat=True), (0, .93, .06), .18, 42)
k.seat((0, .56, -.42), -.28, (.16, .46, .42), .50)

# ---- numbers
k.add(sticker(shell, (0, .8, 1.03), (0, -1, 0), (0, 0, 1), [(x, y) for x, y in superring(.13, .13, .13, 2, 2, 20)], M('enamel', ICE)), 'badge', far=.6, density=1.4)


def paint(p):
    h = p.on('hull'); pf, pr, fin = p.on('podF'), p.on('podR'), p.on('fin'); pn = p.kind('paint')
    ln = .60 - .10 * np.maximum(0, p.z - .2) ** 1.4
    p.fill(h & pn, ICE, 1, p.y - ln + .055)                                   # pale belly below the light line
    p.fill(h & pn, '#123bbf', 1, np.maximum(p.y - ln + .030, -(p.y - ln + .055)))
    # speed stripes down the nose
    for x, w in ((.17, .016), (.205, .010)): p.stripe(h & pn & (p.z > .30) & (p.y > ln), np.abs(p.x) - x * (1.2 - p.z * .35), w, ICE)
    for z in (.62, .22, -.62, -.95): p.line(h & pn, p.z - z)
    p.line(h & pn & (p.y > .62), np.abs(p.x) - .40)
    p.rivets(h & pn, project(shell, [(3, .63 - .10 * max(0, z - .2) ** 1.4, z) for z in np.arange(-1.08, 1.12, .10)], (-1, 0, 0)), .010)
    for m, z0, y0 in ((pf, .98, .66), (pr, -.86, .76)):
        p.stripe(m & pn, p.y - y0, .016, ICE); p.line(m & pn, p.z - z0 - .16); p.line(m & pn, p.z - z0 + .16)
    a = (p.z + 1.02) * .84 + (p.y - .95) * .54
    p.fill(fin, ICE, 1, np.abs(a - .02) - .035); p.fill(fin, SCRAP, 1, np.abs(a - .085) - .012)
    s = p.on('scrap'); n = noise3(p.P, .05, 8); p.fill(s, '#b9571a', .8, .60 - n); p.line(s, np.maximum(np.abs(p.uv[:, 0]) - .115, np.abs(p.uv[:, 1]) - .135), .006, .002)
    q = p.on('seat') & p.kind('leather'); v = np.where(p.N[:, 1] > .7, p.z, p.y); p.quilt(q, p.x, v, .11, .007, CYAN, diamond=False)
    b = p.on('badge'); x, y = p.uv[:, 0], p.uv[:, 1]; p.fill(b, BLUE, 1, np.hypot(x, y) - .112)
    p.uvtext('badge', '01', (0, 0), .115, '#ffffff', 'race')
    for a in 'FR': p.tyre(f'tyre{a}', ['ZERO-ONE', 'DREAM DRIFT'], '#7fdcff', 'tech', font='stencil', size=.44)


if __name__ == '__main__': k.build(paint)
