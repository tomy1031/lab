"""tools/blender/courses/angkor/taprohm.py — Ta Prohm → taprohm.glb. Front = +z.
gallery: 24 m of broken gallery with a doorway, fallen blocks · tree: the silk-cotton tree (Tetrameles) that stands ON its roof, roots running
down like candle wax round the doorway; kind PLAIN, own bark material · gate: the small west gate (the game puts the tower with four faces on it)"""
import random
from khmer import *
from sculpt import ball, tube, S, noise
import sculpt as sc


def gallery():
    m = M(); r = random.Random(5); terrace(m, 12.4, 3.0, -.2, .9, .5); y = .7
    for a, b in ((-12, -1.3), (1.3, 12)): m.box(((a + b) / 2, y, 0), (b - a, 3.2, 4.6), BLOCK, .38)
    m.box((0, y + 2.5, 0), (2.8, .9, 5.0), CARVED, .42); m.box((0, y, -.2), (2.7, 2.6, 4.0), PLAIN, .03)
    for q in (-1, 1): m.box((q * 1.45, y, 2.45), (.42, 2.5, .5), CARVED, .46)
    m.box((0, y + 2.5, 2.5), (3.9, .7, .5), CARVED, .46); pediment(m, 0, y + 3.2, 2.45, 2.1, 2.4, 0, .44)
    roof(m, [(-12, 0), (-4.6, 0)], 2.5, y + 3.2, 1.9, tone=.42); roof(m, [(-4.8, 0), (7.4, 0)], 2.5, y + 3.2, 1.9, tone=.4)
    for q, x in ((-1, -9.4), (-1, -6.6), (-1, -3.9), (1, 4.0), (1, 6.8), (1, 9.6)): opening(m, x, y + .9, 2.3, 1.1, 1.4, 0, 3, .18, .46)
    for i in range(34): x = r.uniform(7, 14.5); s = r.uniform(.45, .95); m.box((x, -.1 + (r.uniform(0, 1.3) if x > 9 and x < 13 else 0), r.uniform(1.2, 5.4)), (s * 1.5, s * .8, s), BLOCK, r.uniform(.36, .5), r.random() * 3)
    for i in range(12): m.box((r.uniform(7.6, 12), y + 3.2, r.uniform(-1.6, 1.8)), (r.uniform(.7, 1.3), r.uniform(.3, .8), .7), BLOCK, .4, r.random() * 3)
    return m


def tree(tris, h=.16):
    """trunk 30 m, the first branches at 19 m; the roots split over the edge of the roof, frame the door and creep away on the ground"""
    r = random.Random(8); top = 5.6; s = tube([(0, top - .8, -.3), (.1, top + 2, -.3), (-.1, top + 7, -.4), (.1, 19, -.2), (.3, 24, 0), (.2, 28, .2)], [1.75, 1.15, .92, .80, .55, .18])
    def edge(x, d): return [(x * .25, top + .9, -.1), (x * .62, top + .05, .9), (x * .92, top - .95, 2.35)] if d > 0 else [(x * .25, top + .9, -.4), (x * .62, top + .05, -1.4), (x * .92, top - .95, -2.55)]
    for d, xs in ((1, (-6.2, -4.6, -3.3, -2.3, 2.2, 3.0, 4.4, 6.0, 7.6)), (-1, (-3.5, 0, 3.2))):
        for x in xs:
            a = r.uniform(.24, .42) if abs(x) < 5 else .22; z = 2.62 * d; w = r.uniform(-.5, .5)
            p = edge(x, d) + [(x + w * .5, 3.2, z), (x + w, 1.6, z + .1 * d), (x + w * 1.3, .5, z + .5 * d), (x * 1.12 + w * 2.2, .02, z + 1.6 * d), (x * 1.22 + w * 3.4, -.2, z + 3.0 * d)]
            s = s.u(tube(p, [a * 1.9, a * 1.5, a * 1.15, a, a * 1.05, a * 1.15, a * .8, a * .4]), .22)
    s = s.u(tube([(-2.6, 3.6, 2.7), (-1.2, 4.15, 2.75), (.4, 4.35, 2.8), (1.7, 3.9, 2.75), (2.6, 3.1, 2.7)], [.2, .24, .22, .22, .18]), .15).u(tube([(3, 3.0, 2.7), (4.4, 2.2, 2.75), (6.2, 1.8, 2.7)], [.18, .15, .12]), .12)
    for y, a, L in ((18.5, .4, 8), (20, 2.6, 7.5), (21.5, 4.4, 7), (23, 1.4, 6), (24.5, 5.6, 5.5), (26, 3.3, 5)): c, z = math.cos(a), math.sin(a); s = s.u(tube([(0, y, -.1), (c * L * .4, y + 1.6, z * L * .4), (c * L * .75, y + 3.6, z * L * .75), (c * L, y + 4.6, z * L)], [.42, .32, .20, .07]), .25)
    return sculpted(s, h, tris, PLAIN, .6, .06)


def gate():
    m = M(); m.box((-3.4, -.3, 0), (3.6, 6.2, 5.4), BLOCK, .42); m.box((3.4, -.3, 0), (3.6, 6.2, 5.4), BLOCK, .42); m.box((0, 4.2, 0), (4, 1.7, 5.4), BLOCK, .42); m.box((0, -.2, 0), (3.4, 4.5, .4), PLAIN, .04)
    for sg in (1, -1): m.box((0, 3.9, sg * 2.75), (4.4, .7, .4), CARVED, .48); pediment(m, 0, 4.6, sg * 2.8, 2.5, 3.2, 0 if sg > 0 else pi, .46); [m.box((q * 1.95, -.2, sg * 2.8), (.5, 4.1, .5), CARVED, .48) for q in (-1, 1)]
    m.box((0, 5.9, 0), (9.6, .5, 5.2), CARVED, .45); return m


if __name__ == '__main__': finish('taprohm', {'gallery': gallery(), 'tree': tree(5200), 'tree_far': tree(900, .26), 'gate': gate()}, dist=3, samples=48, wear=.03, boost=.7)
