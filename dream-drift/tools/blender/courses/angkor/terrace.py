"""tools/blender/courses/angkor/terrace.py — the Terrace of the Elephants → terrace.glb
wall: 12 m of it with elephants walking in relief · stair: a projection with three elephant heads on each side whose trunks are pillars.
Front = +z, 3.5 m high, the wall's face at z = 0. wall_far, stair_far: cheap versions."""
from khmer import *
from gate import elephant
from sculpt import ball, cap, tube, box
H = 3.5


def walker(tris):
    """an elephant walking to +x, half sunk into the wall (z = 0 is the wall)"""
    s = ball((0, 1.62, 0), (.98, .74, .50)).u(ball((.98, 1.86, .10), (.46, .56, .44)), .16).u(ball((.80, 1.86, .44), (.36, .50, .10)), .08)
    s = s.u(tube([(1.30, 1.80, .14), (1.62, 1.35, .20), (1.66, .80, .22), (1.78, .42, .24), (2.02, .46, .24)], [.22, .17, .13, .10, .08]), .10).u(tube([(1.26, 1.60, .32), (1.55, 1.42, .40), (1.72, 1.52, .42)], [.08, .06, .03]), .04)
    for x, dx, z in ((.62, .16, .22), (.30, -.10, .02), (-.52, .14, .22), (-.80, -.12, .02)): s = s.u(cap((x, 1.30, z), (x + dx, .16, z), .25, .19), .12)
    return sculpted(s.u(tube([(-.95, 1.8, .1), (-1.12, 1.3, .14), (-1.08, .8, .16)], [.07, .05, .05]), .06), .06, tris, BLOCK, .58)


def wall(lod):
    m = M(); m.sweep([(.45, -.4), (.45, .18), (.30, .30), (.0, .42), (0, H - .75), (.14, H - .62), (.14, H - .45), (.34, H - .22), (.34, H), (-1.2, H)], [(-6, 0), (6, 0)], BLOCK, .46, caps=False)
    w = walker(620 if lod else 150)
    for i, x in enumerate((-4.2, -.2, 3.8)): m.put(w, (x, .38, .02), 0, (1.0, [1.0, .96, 1.03][i], .9), tone=.03 * (i - 1))
    if lod:
        for i in range(12): m.leaf((-5.5 + i, H - .22, .34), .55, .40, 0, CARVED, .52, t=.2)
    return m


def stair(lod):
    m = M(); m.box((0, -.4, 2.2), (11.0, H + .4, 4.4), BLOCK, .46); m.sweep([(.4, -.4), (.4, .2), (0, .42), (0, H - .6), (.32, H - .25), (.32, H), (0, H)], [(-5.5, 0), (-5.5, 4.4), (5.5, 4.4), (5.5, 0)], CARVED, .48, caps=False)
    stairs(m, 0, 4.4, -.1, H + .1, 3.4, 3.8, 0, 11, .8, lod=lod); e = elephant(420 if lod else 110, 2.75)
    for q in (-1, 1):
        for i, (dx, dz) in enumerate(((0, .25), (1.05, .0), (-1.05, .0))): m.put(e, (q * 4.0 + dx, 0, 4.35 + dz), 0, (.72, 1.0 if i == 0 else .96, .72), tone=.14)     # pale with lichen against the dark wall
        m.leaf((q * 4.0, H + .0, 4.6), 1.5, 1.3, 0, CARVED, .52, t=.3, back=True)
    return m


if __name__ == '__main__': finish('terrace', {'wall': wall(1), 'stair': stair(1), 'wall_far': wall(0), 'stair_far': stair(0)}, dist=2.5, samples=56, boost=.75)
