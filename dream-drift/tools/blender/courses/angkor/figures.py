"""tools/blender/courses/angkor/figures.py — the giants of the causeway, naga fans, lions, the naga rail → figures.glb
nodes: body, deva, asura (heads; neck at the origin), fan (seven-headed naga, 1 m wide neck, 5.6 m high), lion, rail (4 m of naga
balustrade), each with a _far version. A giant sits with its legs bent and holds the snake that lies across its knees along x.
Scaled 1.25 against the real ones: 3.1 m with the head, one every 2.3 m."""
from khmer import *
from face import face
from sculpt import ball, cap, tube, box, cyl


def body():
    s = box((0, .72, -.12), (.44, .40, .34), .18).u(box((0, 1.42, -.10), (.60, .42, .33), .20), .20)
    s = s.u(cap((0, 1.85, -.08), (0, 2.12, -.04), .20, .19), .08)
    for q in (-1, 1):
        s = s.u(ball((q * .27, 1.50, .14), (.30, .22, .16)), .10)                                              # breast
        s = s.u(cap((q * .60, 1.70, -.08), (q * .84, 1.24, .10), .245, .20), .10).u(cap((q * .84, 1.24, .10), (q * .50, 1.02, .66), .19, .15), .05).u(ball((q * .42, 1.10, .80), (.20, .13, .15)), .05)
        s = s.u(cap((q * .26, .58, -.02), (q * .66, .98, .52), .30, .25), .10).u(cap((q * .66, .98, .52), (q * .56, .26, .46), .235, .19), .05).u(box((q * .58, .12, .62), (.19, .13, .33), .08), .05)
        s = s.u(cyl((q * .76, 1.42, -.02), (q * .80, 1.32, .02), .25, .25, .03), .02)                          # armlet
    return s.u(box((0, .42, .30), (.24, .44, .16), .08), .06).u(box((0, .20, -.05), (.62, .22, .50), .10), .08)   # loincloth, block below


def snake(r=.255): return cyl((-1.16, 1.00, .66), (1.16, 1.00, .66), r, r, .0)


def head(kind, tris, near):
    m = M(); s = .325; bad = kind == 'asura'; f = face(s, tris, 1.0, crown=False, y0=-1.80, y1=1.12, back=-.35, tone=.52, angry=1.0 if bad else 0.0); m.put(f, (0, .60, .06))
    m.put(sculpted(ball((0, .62, -.10), (.36, .46, .34)).u(cap((0, -.1, -.06), (0, .4, -.04), .19, .22), .08), .05, 160 if near else 60), (0, 0, 0)); seg = 12 if near else 7
    if bad:                                      # crested helmet: a band, three rows of curls, a comb of leaves
        m.lathe([(.34, 0), (.42, .02), (.42, .12), (.38, .15), (.40, .20), (.36, .30), (.32, .33), (.33, .38), (.26, .48), (.16, .52)], seg, CARVED, .52, (0, .92, -.06))
        for i in range(5 if near else 3): a = (i / (4 if near else 2) - .5) * 1.9; m.leaf((math.sin(a) * .30, 1.12, math.cos(a) * .30 - .06), .26, .44, a, CARVED, .54, t=.2, back=True)
    else:                                        # jewel band and a tall cone of rings
        r = [(.34, 0), (.42, .02), (.42, .13), (.36, .15)]; n = 6 if near else 3
        for i in range(n): t0, t1 = i / n, (i + 1) / n; w = lambda t: .355 * (1 - t ** 1.7) + .05; y = lambda t: .16 + .66 * t; r += [(w(t0), y(t0) + .01), (w(t0) * 1.04, y((t0 * 2 + t1) / 3)), (w(t1) * 1.02, y(t1) - .01)] if near else [(w(t0), y(t0) + .01)]
        m.lathe(r + [(.06, .84), (0, .92)], seg, CARVED, .52, (0, .92, -.06))
    return m


def fan(tris, h=.075):
    """the naga that rears at the end: a hood like an open hand, seven heads round its edge, the middle one highest"""
    s = tube([(0, 0, -.55), (0, .9, -.42), (0, 1.9, -.10), (0, 2.8, .05), (0, 3.7, .02)], [.62, .60, .58, .74, .60], flat=.75, up=(0, 0, 1))
    s = s.u(ball((0, 3.80, -.02), (1.86, 1.60, .36)), .30)
    for i in range(7):
        a = (i - 3) * .47; r = 1.98 if i == 3 else 1.74 - .04 * abs(i - 3); x, y = math.sin(a) * r * .98, 3.45 + math.cos(a) * r * 1.02; mid = (math.sin(a) * .95, 3.25 + math.cos(a) * .95, .26)
        s = s.u(tube([(math.sin(a) * .25, 2.5, .22), mid, (x * .97, y - .05, .30), (x * 1.0, y + .02, .62)], [.20, .27, .25, .19]), .10).u(ball((x, y + .10, .52), (.24, .20, .36)), .06).u(ball((x, y - .10, .66), (.17, .08, .24)), .03).u(ball((x * 1.05, y + .30, .18), (.13, .32, .10)), .06)
    s = s.u(ball((0, 3.35, .30), (.46, .52, .12)), .06).u(box((0, .28, -.30), (.95, .30, .85), .12), .10)
    return sculpted(s, h, tris, BLOCK, .54, .05)


def lion(tris):
    s = ball((0, 1.02, .22), (.44, .58, .42)).u(ball((0, .62, -.38), (.50, .52, .55)), .25).u(ball((0, 1.72, .32), (.40, .42, .40)), .15).u(box((0, 1.62, .68), (.24, .19, .20), .10), .10).u(ball((0, 2.0, .20), (.33, .24, .30)), .08).u(ball((0, 1.55, .16), (.52, .56, .34)), .06).u(box((0, 1.70, .80), (.26, .10, .16), .06), .05).u(box((0, 1.45, .74), (.20, .06, .16), .04), .03)
    s = s.cut(box((0, 1.56, .90), (.17, .05, .16), .03), .03)
    for q in (-1, 1): s = s.u(cap((q * .27, 1.05, .42), (q * .28, .22, .58), .20, .16), .08).u(box((q * .28, .10, .70), (.17, .11, .26), .06), .05).u(cap((q * .42, .70, -.25), (q * .46, .42, .22), .30, .22), .10).u(box((q * .46, .12, .22), (.17, .12, .34), .06), .06).u(ball((q * .20, 1.80, .66), (.09, .08, .08)), .03).u(ball((q * .30, 2.02, .10), (.10, .14, .07)), .04)
    s = s.u(tube([(0, .5, -.85), (0, 1.0, -.98), (0, 1.5, -.80)], [.13, .11, .07]), .06).u(box((0, 0, 0), (.62, .10, .95), .04), .02)
    return sculpted(s, .055, tris, BLOCK, .54)


def rail(lod=1):
    """4 m of naga balustrade: the round body of the snake on low carved posts"""
    m = M(); a = np.arange(8 if lod else 6) * 2 * pi / (8 if lod else 6) + pi / 8; o = [(math.cos(t) * .26, .78 + math.sin(t) * .24) for t in a]
    m.put(M().plate(o, -2.0, 2.0, CARVED, .54), (0, 0, 0), pi / 2)
    for x in (-1.0, 1.0): m.box((x, 0, 0), (.50, .20, .62), CARVED, .52); m.box((x, .20, 0), (.34, .40, .42), CARVED, .52); m.box((x, .52, 0), (.52, .10, .60), CARVED, .54)
    return m


if __name__ == '__main__':
    b = body(); P = {}
    P['body'] = M().put(sculpted(b.u(snake(), .03), .055, 1500, BLOCK, .5)); P['body_far'] = M().put(sculpted(b.u(snake(), .03), .09, 330, BLOCK, .5))
    for k in ('deva', 'asura'): P[k] = head(k, 620, True); P[k + '_far'] = head(k, 130, False)
    P.update(fan=fan(2200), fan_far=fan(420, .12), lion=lion(1300), lion_far=lion(260), rail=rail(), rail_far=rail(0))
    finish('figures', P, dist=1.6, samples=64, boost=.8)
