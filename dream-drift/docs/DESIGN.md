# DREAM DRIFT — design and technical contract

What the game should look and feel like, and the interfaces its parts agree on. Change this file together with the code.

## 0. The bar

A player who has just put down the newest big-budget kart racer should open DREAM DRIFT in a browser and not feel a drop:
rich, readable, glossy, alive in every direction, with driving that is fun with one button. Everything is **our own**:
characters, karts, items, courses, names, music and shapes. Other games are studied for *how* they reach their quality
(layers of depth, light, materials, timing), never copied: no look-alike of any existing character, item, logo, course or HUD.

Text on screen is Japanese for learners: short, words separated by spaces, kanji allowed.

## 1. How it should look

1. **Depth in layers.** Every camera view shows a foreground (road edge, grass, rail, signs), a middle ground (things you
   race past: trees, houses, crowds, rocks) and a background (hills, skyline, clouds) that fades into coloured haze. No empty planes,
   no visible end of the world, no bare horizon line.
2. **Light has a direction and a colour.** One strong key light, coloured sky fill, bounce from the ground, soft contact
   shadows under everything. The environment map comes from the course's own sky. Warm light / cool shadow or the reverse; never grey.
3. **Materials read at a glance.** Paint is glossy with a clear coat, rubber is matt with tread, metal reflects the sky, cloth and
   fur are soft with a rim, asphalt has grain, patches, tyre marks; leaves let light through; water has waves, foam and reflections.
4. **Shapes are rounded and generous**, silhouettes are recognisable as black cut-outs, details come in three sizes (big shape,
   medium parts, small accents); nothing is a bare box, ball or cylinder; edges are bevelled; nothing floats or intersects oddly.
5. **Colour is planned.** Each course has a 5-colour palette; the road is calmer than its surroundings; racers, items and hazards
   are the most saturated things on screen, so they pop.
6. **Motion everywhere, quietly.** Grass, leaves, flags, water, crowds, clouds, lights. Never flicker: no blinking on/off, no
   sub-pixel sparkle, no z-fighting (tests check for it).
7. **Effects are drawn, not sprayed.** A shape with a hot core and a coloured edge, stretched along its motion, few and large
   rather than many dots; each has anticipation, peak and fade.

## 2. Racers

Eight original racers with **strong personalities**, not eight recoloured bodies (owner, 2026-12-24: "they need not be the original
animals", "I want characters full of individuality"). Names, texts, colours, stats and quotes are in `race/racers/roster.js`.

The owner's measure (2026-12-24): "like in Mario Kart, it is enough if each one has their own personality", and "the characters are not tied to
Cambodia" (only the four Cambodian courses are). So: a cheerful, simple, iconic cast that a child can draw from memory: one big shape, one
unforgettable feature, two or three clear colours, one strong mood each. Clear beats detailed; funny beats cool. All of them our own.

Rules for the cast: each one is recognisable as a black cut-out from behind and from the front; body plan, size, main shape, material and way of
moving differ from everybody else's; the personality shows without words in the resting face, the way of sitting, holding the wheel, drifting,
being hit, winning and sulking. Style: high-end vinyl figure with real cloth, enamel, stone, fluff; expressive eyes; arms and hands on
the wheel, legs or whatever they have on the pedals. None may resemble a character of an existing game, film or brand.

| id | who, and what everybody remembers | shape, size, material | how they move | kart |
| --- | --- | --- | --- | --- |
| luna | moon pilot girl who ran away from home; fearless, reckless, gap-toothed grin | medium; huge lavender-silver hair swept back into a crescent-moon shape; aviator goggles on the forehead; bomber jacket (raspberry, cream fleece collar) too big for her, star buckle, chunky boots | leans far out of the kart in corners, punches the air, hair whips | "Moonhopper": rounded raspberry-pink and pearl roadster, crescent-moon tail fin, star hubcaps, twin comet tail pipes |
| bolt | battered robot whose head is an old TV set; boasts about calculations that are always wrong | square; cream-enamel cathode TV head with two bent aerials, one cracked corner taped; face = lit pixels/shapes on the screen (error patterns when hit); blue enamel chest with dials; left arm original, right arm a mismatched orange find | stiff, exact, then a spring pops; screen shows arrows in corners, confetti when winning | "Zero-One": low long cobalt streamliner with an exposed turbine, fins, cyan light lines |
| chili | 78-year-old racing legend; knits, cooks hot food, terrifying in corners | tiny and bent, head barely above the wheel; enormous chilli-red hair bun with knitting needles; thick round glasses that magnify her eyes; red leather jacket with old race patches, yellow silk scarf, driving gloves | minimal, supremely relaxed movements; one hand on the wheel; shakes her fist when hit; cackles | "Hot Chili": tangerine and lemon hot-rod, exposed V8 with intake trumpets, fat rear tyres, side pipes, chilli-pepper gear knob, quilt on the seat |
| garu | shaggy forest monster with a terrifying look and the softest heart; grows flowers, cries, apologises | very big and pear-shaped; mossy green shaggy coat in layered tufts, fringe over the eyes, underbite with two blunt tusks, one long and one broken horn with a pink flower tied to it, big paws | hunched to fit the kart, winces before a hit, wipes tears, wheel looks tiny in the paws | "Horn Truck": chunky green and gold off-roader, knobbly tyres, horned bumper, flower box on the load bed, roll bar |
| abuku | "Captain Abuku": a tiny goldfish who drives a big old diving suit from inside its water-filled helmet and explores the land; bossy, proud, lonely | round and stout; huge copper-and-glass globe helmet, half full of sloshing water with the coral goldfish (big eyes, moustache-like barbels, tiny captain's cap) swimming in it; puffy cream canvas suit, heavy boots, periscope | the suit moves like in water, half a beat late; the fish does all the acting: turns, points with its fins, gets shaken about when hit, bubbles rise when it is angry | "Bathtub Marine": turquoise and white enamel bathtub turned submarine: claw feet over the wheels, porthole, propeller, periscope, shower head |
| doron | magician who made himself vanish and forgot how to come back; a show-off who lives for applause | tall and thin, nobody inside: towering bent top hat with a gold band, floating white smiling mask (eyes and mouth change), high sweeping cape collar in midnight violet with a gold star lining, white gloves; darkness between them | big stage gestures, vanishes piece by piece when hit (hat, mask and gloves fall back into place), pulls items out of the hat, bows when winning | "Surprise Box": violet and gold magic-box car: trick cabinet with star doors at the back, curtain, playing-card fins of our own suits, wand gear stick, spring-loaded boxing glove as tow hook |
| popo | dandelion-fluff sprite; says only "po"; always sleepy | tiny pale body the size of the others' heads under a gigantic round head of translucent seed fluff with a green leaf collar, half-closed eyes, stubby arms | nods off and jerks awake; the fluff flattens in the wind, blows off when hit and grows back | "Acorn": hollowed wind-up acorn with a cap as spoiler, leaf wings, turning key, wooden wheels |
| goro | stone guardian who slept a thousand years in the forest and has fallen in love with speed | the biggest and widest; carved mossy blocks with round edges, glowing jade eyes and seams, ferns on one shoulder, a small bird living in a nest on his head | slow, heavy, deadpan; the bird does all the panicking; lifts the kart when he cheers | "Rock Roller": heavy red and brass steam loader, front roller-shaped fender, round boiler, smoke stack |

### Rig (what the race code relies on)
`buildKart(c, { noWheel }) → rig`: `root` (follows the road) › `visual` (drift yaw, roll, squash) › chassis, `driver` (hidden in 1st-person VR), wheels.
- `rig.wheels[4]` spin about local x (order FL, FR, RL, RR; +x is the kart's left), `rig.pivots[2]` the front steering pivots (rotation.y).
- `rig.wheelR[4]` tyre radii; `rig.rearWheels[2]`, `rig.frontWheels[2]` contact points, `rig.exhausts[]` pipe mouths (root space, resting).
- `rig.itemBack` where a held item hangs behind the kart, `rig.top` a point just above the head (stars, bubbles).
- `rig.setExpr(e)` with `EXPR`; `holdExpression(rig, e, secs)`; `animateDriver(rig, k, dt)` animates everything alive: hands on the wheel, head and
  body, hair, scarf, fluff, bird … , face, reactions (see k's state below: hit, trick, boost, using an item, place at the finish).
- `rig.look({ rainbow, ghost, flash })` 0…1 each: star-power colours, see-through, white flash (after a respawn).
- `rig.setLod(level)` 0 near, 1 far (cheaper mesh for CPU karts more than ~35 m from the camera).
- `rig.blob` contact shadow. Collision shape is the same for all: 1.9 m between centres; all karts fit in about 2.0 m wide × 2.9 m long.

## 3. Courses

Dream cup: candy, forest, coral, galaxy. Cambodia cup: angkor, phnompenh, bokor, battambang, angkorneon.
**angkorneon** is the lap, the ground and the monuments of `angkor` with `K.neon` set (decided by the owner, December 2026: Angkor both at dawn and as a
cyberpunk night, with beams from the eyes of the Bayon). `angkor/neon/`: `edges.js` lines of light found in the models, `gaze.js` the eyes, their beams and
the hazard (`gazes`, `place(g, t)`, `ahead(g, seconds)` for the CPUs, `hold` for tests), `city.js` skyline and things in the sky, `night.js` people and lamps.
**The Cambodia cup must convince people who live there**: real silhouettes, proportions, colours, order of places, writing and everyday life
(`docs/cambodia/*.md` hold the checked reference specs). It is cheerful, never a caricature, and respectful: temples are admired from the road and
the causeways, no driving over sacred images, no living royals, no invented Khmer text.

A course module: `{ id, seed, name, tagline, theme, road, points, itemRows, boosts, jumps, shards?, music, assets?, build(ctx) }`.
`ctx`: `{ THREE, scene, track, props, kit, course, quality, rng, add(obj), onUpdate(fn(dt, t, camera)), onQuality(fn(q)), addHazard(h) }`.

## 4. Driving and drift

- **Hop** on the button: 0.28 s, about 0.4 m; suspension stretches, then squashes on landing with a puff.
- **Drift** starts when you steer during the hop. The kart turns its side to the camera (body yaw ≈ 16° steering out, 27° neutral, 38° steering
  in), front wheels counter-steer, the body rolls outward, the driver leans in and looks into the corner; the camera trails round so the inside
  of the corner stays visible. Path radii as tuned in `tune.js` (tests hold them).
- **Three charges** (0.7 / 1.45 / 2.4): blue, amber, magenta-to-rainbow. Each step up: a flash ring at the rear wheels, a rising note, a longer spark.
  Release: a kick (0.55 / 0.95 / 1.4 s of boost) with a flame of that colour, body squat, camera pull and speed lines.
- **Charge jump**: hold the drift button without steering for 0.6 s+ and release: a high jump that clears traps and shells, with a small boost on landing.
- **Slipstream**: 1.2 s within 3–14 m behind another kart (±1.6 m): wind streaks build up, then a 0.9 s boost.
- **Tricks**: press the button as you leave a ramp: one of three poses / spins, and a boost on landing (1.0 s; 0.35 s without a trick).
- **Star shards**: rows of small stars on the road; each adds 0.6 % top speed, up to 10; a hit scatters 3.
- Walls: a glancing touch scrapes (sparks, little loss), a head-on hit bounces back. Off-road: slower, bumpy, throws up the ground's own dust.
- Never unfair: a hit gives 1.5 s of safety; 1st-person VR never spins, flips or blinks.

## 5. Items (all original)

Two slots; the second fills while you hold the first. Press = use. Hold = keep it behind you as a guard (pudding, bubble, bomb), release = let go.
Brake + item = throw backwards / drop. A warning shows on the HUD when something comes from behind.

| id | name | what it does |
| --- | --- | --- |
| boost | ロケット | 1.3 s boost |
| triple | トリプルロケット | three of them, floating round the kart |
| pudding | ぷるぷるプリン | trap, dropped behind or tossed ahead; jiggles; hit = spin, splat |
| bubble | バブルショット | rolls straight, bounces off walls up to 6 times; forward or backward; hit = tumble |
| triplebubble | トリプルバブル | three orbit you as a guard, fired one at a time |
| homing | ホーミングほたる | follows the road to the kart ahead; hit = tumble |
| firework | はなび ボム | thrown in an arc, 1.6 s fuse, a real firework bursts: everyone within 6 m is launched |
| cream | ホイップ スプラッシュ | whipped cream on the screen of everyone ahead for 4 s (thin in the middle, wipes off with boosts); CPUs wobble |
| shield | バリア | blocks one hit for 9 s |
| ghost | おばけ マント | 5 s see-through and untouchable, steals an item from someone |
| bell | ちびちび ベル | a big bell rings: everyone ahead shrinks for 3–6 s (slower, squashable, drops the item) |
| giant | もりもり ドーナツ | 7 s giant: faster, knocks everyone aside, flattens tiny ones |
| comet | スーパーコメット | 6.5 s invincible, rainbow, 20 % faster |
| meteor | ながれぼし | a shooting star circles above the leader and falls after 3 s, target ring on the road; launch in 7 m; can be dodged with a boost at the last moment |
| express | ほしぞら 特急 | for the last places: the kart becomes a little star train that drives itself at high speed for 5 s |

How you are hit — `k.hit(kind)`: `spin` (1.1 s, turns twice), `tumble` (1.4 s, one roll in the air), `launch` (1.7 s, blown up high), `squash` (flat for
2 s, slow but can steer). A held guard item or shield takes the hit instead.

## 6. Interfaces

**Kart** (`race/kart.js` physics, `race/kartvisual.js` look). State others may read: `pos vel heading speed maxSpeed air vy steer throttle offroad surface drift{active,dir,charge,level}
driftBlend boost boostKind slip spin hitKind invuln shield comet tiny giant express ghost cream shards item itemCount item2 item2Count roulette lap place finished trick charge squash jolt joltT`.
`hit(kind) giveBoost(secs, kind) respawn(track)`; `events[]` strings, sent on as race events `kart:<event>`: `hop land driftstart driftlevelN miniturboN boost trick chargejump slipboost wall scrape hit shieldpop respawn`.

**Race events** (`race.on(fn(type, data))`): `count go lap finish kartfinish done itemget itemready use shothit trap shard pad jump bump warn cream bell meteor explode steal` + `kart:*`. Data: `{ kart, by, item, kind, hurt, … }`.

**Items** (`race/items.js`): `ITEMS{id:{name,hint}} ITEM_IDS itemIconURL(id) rollItem(place, n, rnd)`; `ItemSystem`: `control(k, pressed, back) use(k, {back}) nextRow(prog, within) rows traps[{pos,prog,d,kind,owner}] shots[{pos,prog,kind,owner,target}] step(dt) frame(dt, fx)`.

**Effects** (`fx/fx.js`): `kart(k, dt)` continuous effects from the state above; `burst(kind, pos, { dir, color, scale, kart })`; `attach(kind, object3D|kart) → { stop() }`; `trail(kind) → { add(pos), end() }`; `decal(kind, pos, normal, size, secs)`; `update(dt, camera)`; `setView(px, fov)`; `setQuality(q)`.
Burst kinds: `box shard hop land drift1 drift2 drift3 mini1 mini2 mini3 boost trick wall bump hit shieldpop pudding bubble homing firework cream bell tiny grow ghost comet meteor express splash respawn confetti`. Unknown kinds fall back to a small neutral puff.

**Picture** (`engine/renderer.js`): `renderer.post = { speed, hit, dark, time }` 0…1, set by main.js every frame.

**Assets** (`engine/assets.js`): list files in the module's asset list (`racerAssets(c)`, `ITEM_ASSETS`, `FX_ASSETS`, `WORLD_ASSETS`, `course.assets`); they are loaded before anything is built; then `model() cloneModel() texture() image()` are synchronous.
Folders: `assets/racers items fx kit tex sky courses/<id> ui`. Models are made by scripts in `tools/blender/` (shared helpers: `bl.py`) and packed by `tools/pack-glb.mjs`. Third-party files (CC0 / CC BY only) are credited in `assets/CREDITS.md`.

## 7. Budgets

| | high | mid | low (old phones) | vr |
| --- | --- | --- | --- | --- |
| draw calls, whole frame, 8 karts | 450 | 330 | 220 | 200 per eye |
| triangles | 1.4 M | 0.9 M | 0.55 M | 0.5 M |
| post-processing | full | bloom + grade | none | none |
| shadow map | 2048 | 1024 | none (contact shadows only) | none |

One racer (driver + kart): near ≤ 26 k triangles, far ≤ 5 k, ≤ 10 draw calls. Textures: 1024 px for racers, 512–1024 px tiling materials.
Transparent overdraw is what phones die of: big soft particles are few. No allocations per frame in hot paths.
`assets/` as a whole ≤ 30 MB, one course ≤ 2.5 MB, one racer ≤ 700 KB. Building a course ≤ 2.5 s of script on a laptop.
Everything works on the plain WebGL 2 of Chrome, Safari, Firefox and the Quest browser: no WebGPU, no extensions without a fallback.
