# Making a racer

A racer is one Python script (`<id>.py`) that describes shapes, colours, bones and *data*; it writes
`assets/racers/<id>.glb`. The game brings it to life (`js/race/racers/`): nothing about a single racer is coded there.

```
python tools/blender/racers/luna.py --draft     # quick look (512 px, no shade): 5–20 s
python tools/blender/racers/luna.py             # the real one (1024 px, baked shade, normal map): 1–2 min
python tools/blender/racers/luna.py --data      # only the numbers in m.extras (face, chains, motion …): at once
node tools/blender/racers/shot.cjs spec.json    # pictures in the game's own materials, no race needed (see below)
```

Python 3.13 with `bpy==5.3.1 numpy scipy scikit-image pillow xatlas fast-simplification` (a venv; packing uses the
repository's `tools/pack-glb.mjs`). Set `RACER_TMP` to a scratch folder: finished meshes are cached there, so changing a
colour does not mesh anything again.

| file | what |
| --- | --- |
| `../sculpt.py` | the workshop: shapes (SDF), ready meshes, colours, weights, atlas, baking, GLB |
| `common.py` | the shared seat and skeleton (`Body`), hands, boots, shaggy fur, stitches, `finish()` |
| `<id>.py` | one racer. `luna.py` (skin, hair, cloth) and `bolt.py` (hard surfaces, screen) are the worked examples |
| `view.html`, `shot.cjs` | the little photo studio |
| `js/race/racers/driver.js` | GLB → body in the kart · `mats.js` surfaces · `face.js` faces · `anim.js` movement · `clips.js` what they do and who does what |

## Space
The game's axes: **+x the racer's left, +y up, +z forward**, metres. **The origin is the hip point on the seat.** The wheel and pedals of
the nominal seat are `WHEEL` and `PEDAL` in `common.py`; in the game hands and feet are moved to each kart's own by IK (arms may stretch to 1.35×).
Whatever is below y ≈ 0 disappears in the kart. From behind you mostly see what is above y ≈ 0.35: that is where a racer needs their shape.

## A racer in five steps
```python
from common import *
m = Model('mimi')                                              # tex=1024, normal=1024, ss=2 (ss=1, normal=512: faster, smaller)
m.mat('skin', rough=0.55, sss=0.85); m.mat('wool', rough=0.95, cloth=1.0)     # surface kinds, up to 14
b = Body(m, chest=0.21, neck=0.42, head=0.49, shoulder=(0.165, 0.335, 0))     # bones; joints as b.S b.E b.W b.H b.K b.A b.head
head = ball((0, 0.8, 0.04), (0.27, 0.26, 0.26)).u(ball((0.1, 0.68, 0.17), 0.08).sym(), 0.05)
m.part('head', head, col='#ffd0b0', mat='skin', role='face', w=rigid('head'), tris=1500, h=0.007)
hands(m, b, 'wool', '#ffffff')                                 # fists on the wheel and the open pair for waving
m.extras.update(style='mimi', top=[0, 1.3, 0], face=dict(kind='eyes', eye=dict(x=.1, y=.27, rx=.06, ry=.08), mouth=dict(y=.1, w=.07)), chains=[])
if __name__ == '__main__': finish(m)
```
1. **Block out**: 10–20 parts, final proportions and colours. Look at it from behind and as a black cut-out (`V.lineup()`), next to the others.
2. **Pose**: `Body(...)`, then `base` in the motion style (how they always sit).
3. **Detail**: `disp()` for folds and locks (real shape), `bump=` for weave, pits, strands (only the normal map), `col=` for seams, badges, wear.
4. **Life**: chains, face data, motion style.
5. **Budget**: the build prints triangles; near ≤ 12 000 with hands, far ≤ 2 500, file ≤ 400 KB.

## Shapes
- Round and organic: SDFs. `ball cap tube box cyl ring lathe plate half`, joined with `.u(other, k)` (melt over k metres), cut with `.cut(other, k)`,
  kept in common with `.both`, plus `.sym()` (left and right), `.at(pos, rot, scale)`, `.disp(fn)` (push the surface out), `.shell(t)`, `.bend(fn)`.
  `h` is the sampling step: 0.005–0.009 for hands and faces, 0.012–0.016 for bodies. `tris` is the target after thinning.
- Hard and clean: ready meshes. `revolve(profile, c, axis)` (anything turned), `sweep(pts, radii)` (rods, springs, straps), `loft(outlines, zs)` and
  `rbox(c, half, r)` (cases), `join moved flipped`; use `m.part(name, None, mesh=…)`. **Use these for glasses, screens, knobs, needles**:
  thinned-out marching cubes look dented on hard things.
- Colours: `f(P, N) → linear rgb` of the 3-D point: `mixc(a, b, mask)`, `lin('#hex')`, `noise fbm cells`, `poly2(star(…))` for signs. Nothing is painted on a UV layout.
- **Locks of hair, tufts of fur, petals, fins** (`common.py`): `Strand(points, radii, flat=, up=, lobes=, per=, n=)` is one pointed, grooved lock; `Locks(a, b, …)`
  puts many into one part: `m.part('hair', None, **HR.part, col=…)`. Its colour and weight functions get a third argument A, one row per point:
  `A[:,0]` root 0 … tip 1, `A[:,1]` groove 0 … ridge 1, `A[:,2]` the lock's `id`, `A[:,3]` round it 0 … 1; the flow of the hair is set by itself.
  `tuft(p, n, d, L, w)` grows one out of a surface, `surface(sdf, o, dir)` finds the point and the normal for it. Rows of tufts, lowest row first, make a coat.
  (Any ready mesh can carry such numbers: `attr=` in `Model.part`.) A lock costs `2 · lobes · per · n` triangles: that is the budget of Luna and Garu.
- **Fluff** (`role='fluff'`): see-through cards that keep their own uv (the first two numbers of `attr`) and are not baked; the picture on them, the wind and the
  flying off are in `mats.js` (`ribs`, `VERT_FLUFF`). `flow` must point out of the ball. An opaque soft heart belongs underneath.
- `cells` gives a mosaic, `seams` the lines between its stones (cracks, scales).
- **Separate parts for separate materials**: borders stay sharp and every part has its own surface kind.
- `keep=lambda C: …` drops faces nobody sees (under a hat, inside a collar). `far=0` leaves a part out of the distant model.
- `ao_tint`: what colour the shade in corners takes. Deep and warm beats grey.

## Weights and chains
`rigid('head')`, `soft([(bone, sdf), …], s)` (each point follows the bone whose shape is near; s = width of the blend), `strand(bones, curve, root='head')`.
A chain is a row of bones and `dict(bones=[…], k=60, c=5, inertia=.4, wind=.1, flutter=.05, sway=.04, max=.7, gain=1)`: k stiffness, c damping,
inertia how much the kart's acceleration throws it, wind the pull backwards at speed, flutter the shiver at speed, sway the idle breath.
A `…L` part with `mirror=True` gets its right twin and the bones `…R`. Only-right parts: `right(shape, weights)`.

## The face
`role='face'` marks the one part the game draws on. **Sizes are metres from the head bone, y up.**
`kind='eyes'`: `eye` x y (middle of the left eye), rx ry (half sizes), turn (tilt), size (iris / eye), lash (0–1), iris iris2 ring pupil white line (colours), glow, shine;
`brow` y (above the eye) len w color taper; `mouth` y w line inside tongue teeth, gap (tooth gap), tooth (length); `eye.pup` size of the pupil; `skin`, `lid`;
`moods={'normal': {…}, 'all': {…}}` bends the shared moods (their parameters are explained at the top of `face.js`).
Sculpt a flat enough, smooth area for eyes and mouth: no holes, only shallow sockets. `kind='screen'`: `screen` x y w h (half sizes) dark, `led`; drawn in `ScreenFace.draw`.
Where the head bone sits is up to you: in Captain Abuku it is the goldfish inside the helmet, so every look and jolt moves the fish.

## Motion
`style` names an entry of `STYLES` in `js/race/racers/clips.js`; `m.extras['motion'] = {…}` overrides it from the model script (also own `clips`).
The numbers are explained above the table: springs of body and head, how far they lean, how a boost throws them, which hand holds the wheel,
which clip each event plays. A clip is a few keys per channel plus hand targets **in arm lengths from the shoulder** (out, up, forward)
or at the face (`hL`, `hR`: metres from the point between the eyes); `lift` lets a hat, a bird or a fish leave its place.

## Pictures
`spec.json`: `[{ "size": [1280, 720], "eval": "…", "out": "a.png" }]`. In the page `V` is the studio:
```js
await V.cast(['luna']); V.pose({ speed: 20, steer: 1 }, { secs: 1, expr: 'happy' }); V.look([1.5, 2, 4], [0, 1.4, 0], 26); V.render();
return V.sheet([{ pose: [{}, { expr: 'sad' }], look: [[0, 1.8, 3], [0, 1.6, 0], 20], label: 'sad' }], 4, 480, 360);
return V.moves('luna');   // every event as a strip of moments · V.moods('luna') every face · V.lineup() the whole cast
```

The small faces of the menus and the HUD are framed in `ICON` at the top of `renderPortraits` (`js/race/characters.js`): turn, height of the picture, mood, backing colours.

## What makes it look expensive (and what makes it look cheap)
- One clear big shape, then medium shapes on it, then small ones: not many small ones on a ball.
- Nothing ends in mid-air: collar, cuffs, hems and soles where materials meet, each with thickness and a dark gap below.
- Hands reach round the rim; feet stand on something; the head does not sit on a pole.
- A lovable face: big head, eyes low, wide apart and simple (one soft iris, one large highlight), tiny nose, one clear line for the mouth, blush. Every further line makes it older.
- Eyes large, close to the middle of the head, looking at something. Teeth without lines between them.
- Judge it at the size it has on screen: from 6 m behind, 150 px high. Then from the select screen.
