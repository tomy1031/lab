# The kart kit

One Python script per kart makes `assets/racers/karts/<id>.glb`; `js/race/racers/chassis.js` turns it into the kart of the race
and `js/race/racers/paint.js` is its one material. Nothing is modelled by hand, so every kart can be built again at any time.

```
. …/blend/bin/activate                                   # Python with bpy 5.x, numpy, scipy, Pillow
python tools/blender/karts/luna.py                       # about a minute: model, AO bake, paint, GLB, packing
DRY=1 python tools/blender/karts/luna.py                 # five seconds: only the triangle table
KEEP=/tmp/x- python tools/blender/karts/luna.py          # also saves the two textures as PNG
node tools/blender/karts/sheet.cjs luna,bolt /tmp/k turn,close,far,light,chase    # pictures with the game's own material
```

| File | What is in it |
| --- | --- |
| `lib.py` | finishes `M(…)`, shapes (`loft`, `lathe`, `tube`, `rbox`, `plate`, `pillow`, `ball` …), tools (`cut`, `project`, `wrap`, `sticker`, `trim` …), the class `Kart` |
| `lib_parts.py` | ready parts: tyres, rims, pipes, lamps, seats, steering wheels, coils, wishbones, V8, turbine, mudguards, grilles, plates, mirrors; props: wool, cloth, flowers, horns, planks, cart wheels, roller, boiler, chimney, propeller, wind-up key, curtain, acorn scales |
| `lib_paint.py` | `Painter`: painting by position on the kart, lettering, stitches, tyres, AO, dirt |
| `lib_glb.py` | hidden faces out, UV packing, far version, GLB writer. Nothing to call from a kart script |
| `fonts/` | Bungee, Lilita One, Racing Sans One, Black Ops One (SIL Open Font License 1.1, texts beside them) |

## Space

+x = the kart's left, +y = up, +z = forward, metres, the road is y = 0, **also inside the scripts** (Blender's own z-up does not matter).
Keep inside x ±1.0, z −1.5 … +1.5. Collision does not come from the model.

## The smallest kart

```python
from lib import *
from lib_parts import *

k = Kart('popo')
nut = M('enamel', '#b9782f')
body = loft([(-1.1, .55, .30, .2, .2), (0, .6, .55, .35, .3), (1.0, .5, .3, .2, .2)], nut, n=32, rows=10, cap=(.1, .2))   # (z, y, half width, top, bottom[, exponents 2 = round … 5 = boxy])
shell = bvh(body)                                                             # something to drop other parts on
k.add(body, 'body', sym=True)                                                 # sym: both halves share the texture; no letters on it
k.wheel('F', [cart_wheel(.36, .2)], (.80, .36, .85), R=.36, W=.2)              # left wheel; the right one follows
k.wheel('R', [cart_wheel(.42, .24)], (.80, .42, -.80), R=.42, W=.24)
k.suspension('F', (.40, .36, .85)); k.suspension('R', (.40, .42, -.80), spring=None)
k.add(lamp(.1, 'tail'), 'taillamp', at=(.4, .7, -1.2), rot=(0, 180, 0), mirror=True)
p, mouth, d = exhaust([(.2, .5, -.6), (.2, .5, -1.4)], .07); k.add(p, 'pipe', mirror=True)
k.empty('exhaust.L', mouth, r=.09); k.empty('exhaust.R', (-mouth[0], *mouth[1:]), r=.09)
k.add(bucket_seat(.5, .3, .4), 'seat', at=(0, .62, -.45))
k.steer(steering_wheel(.18), (0, .95, .05), .18, 35)                           # centre, radius, tilt in degrees
k.seat(hips=(0, .64, -.40), back=-.2, pedals=(.13, .5, .35), width=.42)

def paint(p):
    b = p.on('body')
    p.fill(b & (p.y < .5), '#8a5a34'); p.line(b, p.z - .3)
k.build(paint)
```

## What the game needs from every kart

* `k.wheel('F' …)` and `k.wheel('R' …)`: always four wheels, whatever they look like. A roller is two half drums side by side.
* `k.steer(…)`, `k.seat(…)`. The racer sits with the bottom of the pelvis at `hips`. Seen from behind, head and shoulders must stand clear of
  the seat back: keep its top at about hips + 0.42 m, for tiny racers lower. Width between the bolsters: `width`.
* one `exhaust.*` empty per pipe mouth, `r` = its radius (the boost flames start there). A kart without pipes needs them too (a steam whistle, a magic wand …).
* lamps with the finishes `head` and `tail`.
* moving extras: `k.bone('key', at)`, then `k.add(…, at=at, bone='key')`; `k.info['spin'] = {'key': ['z', .1]}` turns it with the back wheels (axis, ratio),
  `k.info['live'] = {'duck': ['sway', 2.3, .1, .016, .02]}` lets it react to the ride (the kinds are listed above `LIVE` in chassis.js: sway, flap, steer, punch),
  and the game can move `car.part('key')` itself.
* `k.empty('smoke', at)`: a chimney; the race lets it puff (js/fx/kartfx.js).

## Finishes

`M(kind, colour, tex=, rough=, metal=, coat=, alpha=)`. Kinds: paint (car paint: clear coat, flakes), enamel, plastic, dark, rubber, leather, cloth, wood, chrome, steel, cast, gold,
copper, leaf, glow (shines a little in the dark), glass, and the lamps head, tail, accent, pipe, blink. Kinds that want paint on them (paint, enamel, rubber, leather, cloth, wood, glow) get room in the 1024 px texture;
`tex=False` leaves a part plain coloured, which costs nothing: use it for everything small.

## Painting

`p.on('name', …)` and `p.kind('paint')` are masks of texels, `p.x p.y p.z p.N` say where each lies, `p.uv` are metres on stickers and cloth. `fill(mask, colour, strength, distance)` paints where the
distance is below 0 with a crisp edge, `stripe`, `line` (a shut line: dark and pressed in), `text`, `uvtext`, `number`, `rivets`, `stitches`, `quilt`, `raise_`, `yarn`, `tyre(name, words, colour, 'road' | 'slick' | 'moon' | 'tech' | 'mud')`.
Mirrored parts share their paint, so writing goes on a `sticker()` (one per side) or on a part that is not mirrored.

## Budgets

14 000 triangles near, 2 500 far (made by itself; `far=` is a wish per part, 0 = leave out), 6 draw calls, 400 KB. The table that `DRY=1` prints shows where they went. Round things may have few sides: they are shaded smooth anyway.
Faces nobody can see are removed by themselves. A part that is missing in the picture was probably built inside out: look for it in the table.
Look at the kart from behind first, small: that is how the player sees it all day.
