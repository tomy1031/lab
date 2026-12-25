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


LIMBS = ((17.5, .45, 8.5), (19, 2.7, 8.5), (20.5, 4.5, 8), (22, 1.5, 7), (23.5, 5.7, 6.5), (25, 3.4, 6))     # height, direction, reach: planting.js hangs the crown on their ends


def tree(tris, h=.16):
    """trunk 30 m, the first branches at 17 m. It stands on the ridge of the roof like a hand: a flaring skirt of roots of every size, grown
    together at the top, that slides over the eaves, forks, frames the door, runs along the wall and creeps away over the ground"""
    r = random.Random(11); top = 5.6
    s = tube([(0, top - 1.2, 0), (.05, top + 1.0, -.05), (.1, top + 3.4, -.1), (-.1, top + 8, -.2), (.1, 19, -.1), (.3, 24, 0), (.2, 28, .2)], [2.5, 1.95, 1.32, 1.05, .86, .55, .18])
    for a, w in ((.3, .62), (1.25, .5), (2.2, .6), (3.3, .5), (4.2, .66), (5.4, .52)): c, z = math.cos(a), math.sin(a); s = s.u(tube([(c * 2.3, top - .6, z * 1.9), (c * 1.45, top + 1.3, z * 1.3), (c * .85, top + 3.8, z * .8), (c * .45, top + 7.5, z * .45)], [w, w * .85, w * .6, w * .2]), .45)   # fins that run up the trunk
    # x where it crosses the eaves, thickness, how far it leans on the way down, does it fork
    front = ((-8.6, .30, -1.1, 0), (-6.4, .52, -.7, 1), (-4.9, .24, .5, 0), (-3.7, .78, -.5, 1), (-2.35, .34, .25, 0), (2.2, .46, -.15, 0), (3.2, .86, .6, 1), (4.6, .28, -.5, 0), (5.7, .56, .9, 1), (7.9, .34, 1.2, 0))
    for d, rows in ((1, front), (-1, ((-4.2, .5, -.6, 0), (-.6, .6, .3, 0), (3.6, .52, .6, 0)))):
        for x, a, w, fork in rows:
            z = (2.42 + a * .42) * d; q = r.uniform(-.25, .25)
            p = [(x * .20, top + .5, .5 * d), (x * .56, top + .12, 1.35 * d), (x * .88, top - .75, 2.25 * d), (x + q, 3.7, z), (x + w * .45 - q, 2.3, z + .05 * d), (x + w, 1.0, z + .28 * d), (x + w * 1.6, .18, z + 1.2 * d), (x + w * 2.5, -.12, z + 2.8 * d)]
            s = s.u(tube(p, [a * 1.5, a * 1.45, a * 1.2, a * 1.0, a * .92, a * 1.02, a * .78, a * .34]), .34)
            if fork: s = s.u(tube([(x + q, 3.6, z), (x - w * .7, 2.0, z + .05 * d), (x - w * 1.5, .7, z + .4 * d), (x - w * 2.4, -.05, z + 1.9 * d)], [a * .75, a * .55, a * .5, a * .22]), .22)
    # two great roots that run along the wall on the edge of the roof before they come down, one over the door, one round the corner
    s = s.u(tube([(-1.6, top - .1, 2.0), (-4.4, 4.7, 2.75), (-7.4, 4.05, 2.8), (-9.9, 3.1, 2.75), (-11.2, 1.3, 2.85), (-11.9, .1, 3.7)], [.62, .5, .42, .36, .33, .16]), .3).u(tube([(1.4, top - .2, 2.0), (4.0, 4.75, 2.8), (6.6, 3.9, 2.85), (9.0, 2.2, 2.8), (10.4, .3, 3.3)], [.6, .46, .38, .33, .16]), .3)
    s = s.u(tube([(-3.4, 3.4, 2.75), (-1.5, 4.0, 2.72), (.3, 4.2, 2.72), (1.6, 3.75, 2.72), (2.9, 2.7, 2.75)], [.26, .28, .25, .25, .2]), .2)
    for y, a, L in LIMBS: c, z = math.cos(a), math.sin(a); s = s.u(tube([(0, y, -.1), (c * L * .4, y + 1.6, z * L * .4), (c * L * .75, y + 3.6, z * L * .75), (c * L, y + 4.6, z * L)], [.46, .36, .24, .10]), .3)
    return sculpted(s, h, tris, PLAIN, .6, .06)


def gate():
    m = M(); m.box((-3.4, -.3, 0), (3.6, 6.2, 5.4), BLOCK, .42); m.box((3.4, -.3, 0), (3.6, 6.2, 5.4), BLOCK, .42); m.box((0, 4.2, 0), (4, 1.7, 5.4), BLOCK, .42); m.box((0, -.2, 0), (3.4, 4.5, .4), PLAIN, .04)
    for sg in (1, -1): m.box((0, 3.9, sg * 2.75), (4.4, .7, .4), CARVED, .48); pediment(m, 0, 4.6, sg * 2.8, 2.5, 3.2, 0 if sg > 0 else pi, .46); [m.box((q * 1.95, -.2, sg * 2.8), (.5, 4.1, .5), CARVED, .48) for q in (-1, 1)]
    m.box((0, 5.9, 0), (9.6, .5, 5.2), CARVED, .45); return m


if __name__ == '__main__': finish('taprohm', {'gallery': gallery(), 'tree': tree(7600, .15), 'tree_far': tree(1100, .26), 'gate': gate()}, dist=3, samples=48, wear=.03, boost=.7)
