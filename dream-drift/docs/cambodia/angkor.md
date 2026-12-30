# Angkor course: reference spec

Purpose: rebuild the Angkor course so that a person from Siem Reap says "yes, this is it".
Photos: `/tmp/claude-0/s/008863198220/scratchpad/ref/kh/angkor/NN-*.jpg` (study only; licences in `index.md`). `[12]` means photo 12.

How sure each number is:
- **(G)** Glaize guide, **(O)** measured on OpenStreetMap, **(A)** AIJ gate survey paper, **(W)** Wikipedia, **(N)** news. Full list at the end.
- **(P)** measured by me on a photo. Good for proportion, plus or minus 10 % in metres.
- **(D)** my design choice for the game. Change it freely.

Directions: x = east, z = south, so north is -z (same as `angkor.js`). Left and right are always as the driver sees them.

## 0. The verdict on neon

> December 2026: the owner of the game asked for both, the dawn course and a separate cyberpunk night course (`js/courses/angkorneon.js`).
> What follows stays true for the dawn course: no glow on its stone. The night course keeps the monuments unharmed and nobody drives over anything holy,
> but the risk described here remains, so show it to a Cambodian reader.

Take it all off. Angkor Wat is a working sacred place and the building on the national flag.
In 2009, lamps fixed at Angkor Wat became a national row, and a critic of the lights was prosecuted (N).
A Cambodian player who sees magenta wire on those towers would most likely feel that strangers turned the temple into a nightclub.

What people there are proud of is **sunrise**, and above all the **equinox sunrise**, when the sun comes up on the tip of the central tower seen from the west axis.
Tens of thousands go to see it: about 85,000 over three days in March 2025, about 36,300 on 21-23 September 2025 of whom only about 2,600 were foreigners (N). It is the locals' own event.
The present start straight already points east along that same axis, so the course can stage it exactly.

There is also a real race here. The Angkor Wat International Half Marathon starts and finishes in front of Angkor Wat each December (about 16,000 runners in 2025, about 17,600 on 6 December 2026) (N). Race calendars say its course passes about 14 temples and has a timing point near Angkor Thom; the exact route is not confirmed, so do not claim it is this lap.
So "a race around the small circuit, starting in front of the temple at dawn" is believable.

**Recommendation (D):** equinox morning, 22 September, the wettest month of the year. The moat is full, everything is green, the road is still damp from the night, big broken clouds, the air is hazy gold.
Excitement comes from the changing light, tree shadows strobing across the road, the squeeze through a stone gate, the tree-top deck, crowds and drums. No glow on stone.

---

## 1. The ten-second test

What must be in view early, most important first.

1. **Angkor Wat's towers dead ahead over the moat at the start line, sun on the tip of the middle one.** Three towers from the axis, five from the corners. Bud-shaped, never spiky. [01][04]
2. **The same towers upside down in still water**, with lily pads and pink buds at the edge. [02][04]
3. **Sugar palms**: thin bare trunk, round ball of stiff fans. One or two tall ones beside the towers, bushy young ones at their feet. [01][02]
4. **The South Gate of Angkor Thom**: a huge calm face above a tall, narrow, pointed opening, with the road going straight through. [12][13]
5. **Two rows of stone giants pulling the naga** along the causeway outside that gate. Driving out: calm devas on the right, scowling asuras on the left. [14][15][16]
6. **The Bayon**: a crowded heap of smiling towers round one tall middle mass. [19][20]
7. **The forest road**: straight, pale, very tall trunks, grey asphalt with orange-red dirt edges, mist and light shafts. [25][26]
8. **Red remorks and people on bicycles**, the driver in a helmet and beige vest. [12][27]
9. **A pale root skirt pouring over a mossy gallery**: Ta Prohm. [22]
10. **Seven-headed naga fans and sitting lions** at every stair end, and brown and blue Khmer signs, one reading វង់តូច, "small circuit", which is this very lap. [08][24][33][34]

If only five can be finished well, finish 1 to 5.

---

## 2. Landmarks

### 2.0 Shared stone rules

- **Sandstone** for everything carved. Daylight it is grey-brown with black rain streaks from every ledge, pale lichen spots and green low down. It is not beige, not gold, not violet.
- **Laterite** for outer walls, plinths and moat steps: red-brown, pitted like a sponge, big plain blocks. [32]
- Blocks are laid dry, with visible joints. Courses about 0.35-0.5 m (P). Edges are worn, no corner is sharp. Some blocks are missing, some lie on the grass.
- Roofs are corbelled stone vaults cut to look like rounded tiles running down the slope, with a crest line. They are the same stone colour as the walls. There are no coloured tile roofs on any of these monuments.
- Openings are narrow. Windows have turned stone balusters, usually 5 or 7 (P).

Sampled colours (24 px averages and 5-colour reductions, so already lit; for albedo go about 10 % lighter and less saturated):

| Material | Light | Middle | Shadow or streak | Photo |
|---|---|---|---|---|
| Sandstone, overcast | `#857769` | `#605B55` | `#2C2A28` | 01, 17 |
| Sandstone, warm low sun | `#CFBFB6` | `#A88975` | `#5F4C44` | 19 |
| Sandstone, full gold sun | `#E1A250` | `#D38F36` | `#A26322` | 03 |
| Gate stone, dry season | `#D4D6C7` | `#A3A495` | `#5B584B` | 12 |
| Gate stone, ochre-stained parts | `#BAB39E` | `#928871` | `#47453A` | 12 |
| Lichen (spots and patches) | `#C6C9C1` | `#BAB9A9` | `#8C9195` | 18, 21 |
| Laterite | `#CDB19A` | `#8F7262` | `#4E3D35` | 32 |
| Paving slabs | `#C7B8A2` | `#B4A186` | `#887768` | 01, 06 |
| Sand in paving joints, orange | `#C29972` | `#A17047` | - | 06 |
| Giants, old bodies | `#AB8D6F` | `#5C4C3C` | `#292017` | 14 |
| Giants, replacement heads | `#BFB4A3` | `#968976` | `#676053` | 14 |
| Mossy gallery roof | `#A1998A` | `#665E51` | `#433D2E` plus moss `#5E6B34` (D) | 22 |

### 2.1 Angkor Wat, the temple [01][02][11]

**True size**
- Moat outer edge 1500 x 1300 m, moat 190 m wide (G). Enclosure wall 1025 x 800 m, laterite, 4.5 m high (G).
- First gallery 187 m (north-south, the side you see) x 215 m. Second gallery 100 x 115 m. Third gallery 60 m square (G).
- Central tower 42 m tall by itself, its tip 65 m above the ground (G, W).
- Terrace of Honour in front, cross-shaped, two levels, about 37 x 21 m (O).

**Plan:** three galleries one inside the other, each higher than the last. Five big towers on the top one: four corners and the middle, like the 5 on a dice. The second gallery has four corner towers whose tops have fallen: draw them as short stumps.

**Why three towers show:** on the west axis the two front corner towers hide the two back ones. Step to either side and the back pair slides out, so from the pond or the moat corner there are five. Model all five truly; the effect comes free. Do not fake it.

**Proportions from [01] (P)**, spacing from middle tower to corner tower = 1.00:
- middle tip above the top gallery roof: 1.05
- corner tips above the same roof: 0.65
- middle tower width at its drum: 0.45, so the tower is about 2.4 times as tall as wide
- below: three clear horizontal bands of gallery, each with a row of square pillars or baluster windows, broken in the middle by a very steep stair and stepped porches.

**Tower shape:** a lotus bud. The widest point is low, the sides swell slightly, then close to a round tip. About 9 rings are visible (P): 4 shrinking storeys, then 3 rows of lotus petals, then a bud finial (G). Each ring carries upright leaf-shaped antefixes, which make the outline look serrated. The plan is a square with many stepped corners, so from a distance it reads as round with ribs. No spire, no gold.

**In front, west side:**
- Raised inner causeway 350 m long, 9.4 m wide, 1.5 m high, six stairs each side with naga ends (G). [07][09]
- Two libraries halfway, about 38 x 27 m (O): a plinth as tall as the building on it, porches on all four sides, baluster windows, black streaks. [10]
- Two ponds beyond them, about 72 x 47 m (O). The north one keeps its stone steps and always has water (G). This is the famous reflection.
- Lawn with scattered sugar palms, mango trees.

**Game build (D):** scale 1:2 in height and in north-south width, depth squeezed to about 1:3.
- Middle tip 32.5 m above ground. Corner tips about 25.5 m. First gallery front 94 m wide, 72 m deep. Middle tower at (14, 0).
- Water outer edge a square of half-size 82 (corners sharp, never rounded). Island half-size 64. That leaves an 18 m moat.
- West lawn about 36 m deep. From west to east: libraries 13 x 13 m at (-49, ±14), then ponds 14 x 24 m at (-33, ±20). If space is short drop the south pond, never the north one.
- Nothing on this course may stand taller than the middle tower except trees far from it.

**Colours at sunrise:** the west front faces away from the sun. It is a cool brown-black silhouette `#2E302C` to `#494B47` with haze over it, never golden. Gold belongs to the east and south sides in the morning. Photos [02][03][07] show the west side in afternoon light: use them for shape, not for the start-line colours.

**Builders usually get wrong:** needle spires; towers of equal height; towers too far apart; smooth cones without rings; a clean sand-coloured building; forgetting the long low galleries, which are what make the towers look high; putting a gold roof on it.

### 2.2 Moat, west causeway, west gopura [06][08]

**True size**
- Stone causeway over the moat 200 m long, 12 m wide, big irregular sandstone slabs (G); the 2023 restoration report gives 192 x 11.6 x 4 m (N). The repair was finished and the causeway reopened on 4 November 2023: show it whole, no scaffolding, no barrier. Leave out the temporary floating bridge that lay on its south side.
- Moat banks are steps with moulded sandstone edge (G). Water is brown-green, not blue: `#282418` to `#5F492E` in shade, sky colour when flat.
- West gopura: one straight colonnade 235 m long, three towers in the middle and an "elephant gate" pavilion at each end (G). Towers at 32 m spacing, end pavilions at 107 m from the axis (O).
- Its three towers have **lost their tops**. Middle about 22 m high, gallery roofs about 10 m (P, derived).
- Lions about 2.5-3 m on haunches, faces worn away. Naga fan about 3.5-4 m with pedestal (P). [08]

**Naga balustrade:** a fat stone snake body, round on top, about 0.5 m thick (P), carried on short carved blocks about every 2 m. At the ends it rears into a fan of **seven** heads, leaf-shaped, with a flame edge and round discs on the chest. It is a hood with heads, not a dragon and not a cobra.

**Game build (D):** gopura 118 m long at x = -60, middle tower 11 m, side towers 9 m, gallery roof 5 m, with the real towers rising behind it. Causeway 6-7 m wide from (-82, 0) to (-64, 0). It is scenery only: no kart may drive on it. Terrace with 2 lions and 2 naga fans on the west bank at (-90, 0). It is the first thing left of the first corner.

**Beside it:** pedestrians and bicycles only. Cars, tricycles and motorbikes have been barred from the front of Angkor Wat since 25 September 2025 (N, one regional newspaper; a similar ban of 2016 was not enforced for long). So karts on this stretch need a reason a local accepts: it is race day and the road is closed, as for the December run. Show it with marshals, rope and a water table, and no parked remorks here.

**Usually wrong:** gopura towers drawn complete, so the entrance competes with the temple; a wall instead of an open colonnade; bright blue water; a naga with one head.

### 2.3 South Gate of Angkor Thom [12][13][17] (the drive-through star)

Local name: ខ្លោងទ្វារទន្លេអុំ, Tonle Om gate.

**True size**
- Total height 23 m (G). Opening 3.5 m wide, 7 m high to the old door frame (G); the pointed corbel gap above goes on to about 10.5 m (P).
- Main body about 12.8 m wide (P). With guard rooms about 33 m. Passage about 17.5 m long (A).
- City wall either side: laterite, about 8 m high, plain parapet with no battlements, earth bank inside. Moat about 100 m (G).

**Shape**
- Three towers in one line across the road: tall middle, two side towers at 80 % of its height (P).
- The middle one has two faces, one looking out and one looking in. Each side tower has one face looking sideways. So four faces, one per direction.
- The front face sits **directly on top of the arch**. It is about 4 m from chin to crown and nearly as wide (P). Above it are 4-5 shrinking tiers and a knob.
- The opening is stepped like upside-down stairs (corbels), narrowing to a slit. It is not a round arch and not a pointed Gothic arch. A rust-brown frame of beams stands inside it up to about 4.2 m.
- At the four inner corners a **three-headed elephant** stands in profile, its trunks straight down like pillars, pulling lotuses.
- **Both** low side wings keep a broken bit of tiled stone roof, left and right of the towers [13]. Small pale bollards stand at the jambs.

**Game build (D):** scale 1.25. Height 29 m, body 16 m, opening **9 m wide**, corbel tip 15 m. Keep the slit tall so it still reads narrow. Narrow the road with the fourth value of the track points (about 0.55) from 25 m before to 15 m after. Collision on smooth jambs, no snagging on elephants.

**Colour:** grey-green with ochre patches and black streaks; pale lichen on top. See the table.

**Usually wrong:** a wide city gate; faces like cartoons drawn on a box; four faces on every tower; elephants on top; the wall missing.

The **Victory Gate** (ខ្លោងទ្វារជ័យ) is the same design in a quieter, greener place. Use the same model again, darker and mossier. [17] is that gate. We ride **into** the city here, so on its causeway the **devas are on the left and the asuras on the right**, the reverse of the South Gate exit. Only a few, broken and overgrown.

### 2.4 The causeway of giants [14][15][16]

**True size:** 54 figures each side pulling a naga (G). They sit or squat, 2.4-2.6 m high, shoulders 1.3 m, one every 1.6-1.9 m, on a stone kerb 0.4-0.5 m high (P). At the outer end the naga rears its fan to about twice their height. [16]

**Which side:** coming **into** the city, calm gods (devas) on the left, scowling asuras on the right (G). We race **out** of the South Gate, so **devas on the right, asuras on the left**. They stand only on the outer side, over the moat.

| | Devas (right) | Asuras (left) |
|---|---|---|
| Eyes | narrow almond, lowered | round, bulging |
| Mouth | closed, gentle | turned down, thick |
| Hair | tall cone of rings, jewel band | crested helmet |
| Mood | patient | angry, straining |

**Pose:** each leans back a little, arms round the snake, which lies across their knees like a thick rope. The snake body is continuous from gate to fan.

**Wear:** about one in five heads missing (D, from the look of the photos), about one in four heads a pale new copy on a dark old body. This patchwork is a true sign of the place. Make 3 bodies x 4 heads each side, then mix.

**Game build (D):** scale 1.25, height 3.1 m, spacing 2.3 m, 20-22 per side from the gate at (-229, -136) to the fans at (-236, -84). Road here: grey asphalt with 3 m of orange dust each side, water beyond.

**Usually wrong:** standing soldiers; glowing eyes; both sides the same; statues inside the city; a snake with gaps between the figures.

### 2.5 Bayon [18][19][20]

**True size:** outer gallery 140 x 160 m, second 70 x 80 m, central mass round, over 25 m across, 43 m high (G). About 37 face towers stand today of roughly 50 (sources say 49 or 54); about 200 faces (G, W).

**Outline:** a bunch of blunt cones of different heights, tight together, stepping up to one fat middle tower. From far off it looks like a rocky hill; the faces appear as you come near. No outer wall, no moat. Pools to the east. The outer gallery has lost its roof, so the lowest band is **rows of bare square pillars** against dark. [19]

**The face, the most important sculpture on the course.** From [17] and [18] (P):
- Nearly square: width about equal to height from chin to diadem.
- Eyes at mid-height, lids lowered, almost closed, slightly slanting up. Brows one long shallow curve.
- Nose broad and flat, width about a quarter of the face.
- Mouth very wide, 50-55 % of the face, full lips, **corners turned up just a little**. That is the smile.
- Diadem band across the forehead, long ears merging into the side, lotus collar underneath.
- Carved across 7-9 courses of blocks. Joints run straight through eyes and lips, a little out of line.

Sculpt one high-poly face, bake to normal map, use on Bayon and gates, with 3 weathering variants. Never paint a face as lines on a flat texture.

**Game build (D):** 60 x 70 m at (-138, -152), middle 24 m high, 22-26 towers, 2-4 faces each, turned to the compass points. 68 m from the road, always on the driver's left. Leave a gap in the trees and a pool in front so the view opens once, on purpose.

**Usually wrong:** separate face towers standing by the road like totems; grins; round heads; towers in a neat ring; faces turned to follow the road.

### 2.6 Terrace of the Elephants and royal square [21]

**True size:** over 300 m long, wall about 3-4 m high (P), five stairs that jut out (G). Square in front about 550 x 200 m of open grass (G). Across it stand the twelve Prasat Suor Prat, square laterite towers in a row, two upper tiers, windows on three sides (G).

**What reads:** at the stairs, **three elephant heads in a row whose trunks are the pillars**, dropping straight to the ground and curling round lotuses, pale with lichen against purple-brown wall. Along the wall, near life-size elephants walking in profile. Elsewhere garudas and lions with raised arms holding up the edge. Naga rail and lions on top.

**Game build (D):** 90 m long, 3.5 m high, on the right from about (-40, -246) to (-122, -248), three stair projections, one repeating 12 m elephant relief as a normal map. Opposite on the left: 4 Suor Prat towers 11-12 m high (D; true height not verified), orange-brown laterite. The land between is open mown grass with a few huge round-headed rain trees. This is the only wide-open part after the forest. Keep it open.

**Usually wrong:** elephants as free statues; a terrace with a roof; crowding the lawn.

### 2.7 Ta Prohm [22]

**True size:** outer wall 1000 x 600 m of laterite; west gate is a face tower (G). Inner galleries about 4-5 m high (P).

**What reads:** a silver-beige trunk, smooth, over 1 m thick, standing **on top of** a gallery roof. Roots pour down like candle wax, thick as a person, split round a doorway, and grip the ground. Trunk `#9D9597` to `#676061`. Stone nearly black-green under it.
The tree is *Tetrameles nudiflora*, called spung (sources give up to 45 m) (N). Strangler figs also grow there: brown, net-like roots. Make the big one Tetrameles.

**Game build (D):** right side: laterite wall 3 m high for 60 m, one gate with faces at (134, -28), then a broken gallery 24 x 5 m with the root tree at (134, -62), trunk 1.6 m, crown at 28-32 m, blocks fallen in front, one wooden visitor platform. One hero tree and two plain ones is enough.

**Usually wrong:** brown twisted fairy-tale roots; a banyan with hanging aerial roots; the whole ruin wrapped. Do not add film-set props.

### 2.8 Smaller landmarks

| Landmark | True facts | Side and place (D) | Notes |
|---|---|---|---|
| **Srah Srang** [24] | Basin 700 x 300 m, laterite steps with sandstone edge; stone landing with lions and naga-garuda ends (G) | Right, terrace at (134, 28), water going off to the east | Morning light on water. One sugar palm beside it with a skirt of dead leaves |
| **Ta Keo** [23] | Five-level pyramid, 22 m high, plain, never finished, five stubby towers (G) | Left, (36, -138), 40 x 36 m, 15 m high | The top looks like broken teeth. Base laterite, upper parts grey sandstone. Almost no carving |
| **Spean Thma** | Old stone bridge, 14 narrow arches 1.1 m wide between piers 1.6 m, now dry above the river (G) | Right, beside the river crossing at (62, -192) | Scenery only. The kart deck goes past it |
| **Baksei Chamkrong** | Laterite pyramid 27 m wide, four tiers, brick tower, 13 m total (G) | Right, (-272, -72), about 14 m wide, 8 m high | Warm red. Trees around it. Good small first model |
| **Phnom Bakheng** | Hill 60 m high with temple on top (G) | Right, far, (-320, -60) | Just a wooded hill with a low jagged top |
| **Balloon** [35] | Yellow gas balloon on a cable, about 1 km west of the temple (O) | **Optional, off by default.** Far right and behind, (-330, 50), 60-70 m up | Flights stopped in late 2024 while waiting for a new balloon; the restart was announced for October 2025 and nobody I could find confirms that it flies. A local would notice a balloon that is not there. Leave the company name off |
| **Thommanon and Chau Say Tevoda** | Twin small temples facing each other across the road, 500 m before the Victory Gate; one grey, bud-shaped tower each with a small hall in front (O, G) | Thommanon right, Chau Say Tevoda left, at 60-61 % | Reuse one 8 m tower model twice. They are true markers of this lap |
| **Banteay Kdei** | Its east gate, a face tower, stands across the road from the Srah Srang landing (O, G) | Really on the driver's **left** at 34-37 % | In the game the moat is on that side, so the temple is left out on purpose. Put the brown sign ប្រាសាទបន្ទាយក្តី, arrow left, at 37 %; if there is room where the moat ends, one mossy face gate half hidden by trees |

### 2.9 Trees

- **Sugar palm**, thnot (the national tree, up to 30 m) (W). Game 14-20 m: trunk thin, dark grey, faint rings, slightly thicker at the foot, never curved like a coconut. Crown a ball about 5-6 m across of 25-35 stiff fan leaves, pleated, with cut tips, and a few dry brown ones hanging. Young ones are a bush of fans with no trunk. Leaf `#2F5319`, sunlit `#689241`, dry `#A68A5B`.
- **Forest giants** (*Dipterocarpus*, 30-60 m) (W). Straight pale column with no branch until two thirds of the way up, then a small cauliflower crown. Game 26-34 m, trunk 0.9-1.5 m. `#C8B597` lit, `#867A63` shade, blue-grey in mist. [25][26]
- **Rain tree** on lawns: dark short trunk, umbrella crown 25 m wide, 14 m high.
- Undergrowth: broad dark-green saplings right up to the dirt edge. Bamboo clump at stalls. No pines, no cactus, no beach coconuts on this course.

---

## 3. Layout

### 3.1 What is wrong now and must go

1. The road **crosses the holy causeway and laps the temple inside its wall**. No one would accept that, even as a joke. Go round the outside of the moat, as the real road does.
2. The gate, statues and Bayon are in the wrong order: the giants stand on the city side, and the Bayon comes after the gate. Riding this way the truth is Elephant Terrace, Bayon, forest, South Gate, then giants.
3. The gate is about 50 m wide. The whole point is that it is narrow.
4. Neon, holograms, dancing light apsaras, searchlights, fire jets, drones, "2099" signs, glowing moat, circuit-board road, night sky, rainbow skyway 25 m up over the forest: all out.
5. Cartoon line faces and face towers standing alone by the road.
6. Elephants with red riding saddles. Rides at Angkor stopped around the start of 2020 and the animals went to a forest (N).

### 3.2 The real loop fits the present plan

The present track runs counter-clockwise from above, starting east. So does this real ride: along the front of Angkor Wat, south bank, east bank, Srah Srang, Ta Prohm, Ta Keo, the river, Victory Gate, royal square, Bayon, South Gate, back to Angkor Wat. That is វង់តូច, the Small Circuit (Glaize lists it in the other direction). Two real stops are missing on purpose: Prasat Kravan (small brick towers, right, before Srah Srang) and Banteay Kdei (see 2.8). Turn directions and sides below were checked against the OSM map.

### 3.3 Proposed centre line (D)

Checked with a centripetal Catmull-Rom script: length 1154 m (now 1035), tightest radius 21 m (now 19), steepest slope 10 %, nearest two parts of the road 71 m apart.

```
[-182,0,0], [-140,0,0], [-117,0,8], [-107,0,30], [-106,0,64], [-94,0,94], [-64,0,106], [0,0,107],
[64,0,106], [94,0,94], [106,0,64], [107,0,0], [106,0,-60], [98,3,-108], [76,7,-154], [40,5,-192],
[-12,0,-218], [-78,0,-229], [-140,0,-222], [-190,0,-202], [-219,0,-168], [-230,0,-128],
[-236,0,-84], [-236,0,-44], [-227,0,-18], [-206,0,-3]
```

Add width values of about 0.55 at the two gates, and 1.15 on the start straight. Extra control points may be needed close to each gate so the narrowing stays short. The moat corner passes 14-16 m from the centre line, so with a 17 m road keep the outer water edge at 82, not more.

### 3.4 Lap sequence

| Lap | Left of the driver | Road | Right of the driver |
|---|---|---|---|
| **0-5 %** Start | Lawn, Trapeang Seh pond with palms at (-180, -48) | Dead straight east. **Towers ahead, sun on the tip.** Start arch like a running event | Grass, rope fence, crowd, stalls, parked bicycles |
| **5-9 %** First corner, right | Lion and naga terrace, mouth of the causeway, west gopura across the water | Tight right, 21 m radius | Big rain trees, sunrise crowd with phones |
| **9-17 %** West bank | Moat, towers mirrored | Short straight, then left round the SW corner. **Five towers from the corner at 14 %** | Low trees, food stalls set back, hammocks |
| **17-31 %** South bank | Moat steps, water, south gate small in the forest wall | Long fast straight, tree shadow stripes. Low sun straight ahead: let trees break the glare | Tall forest, a few vendors, macaques |
| **31-37 %** SE corner | East side of the temple **now golden**, over the water | Fast left | **Srah Srang**: landing, lions, palm, wide water |
| **37-47 %** East side | Moat, then forest closes in | Gentle left | **Ta Prohm**: laterite wall, face gate, root tree |
| **47-56 %** Tree-top deck | **Ta Keo** below through trees; far left all five towers over the forest | Timber deck climbs to 7 m, **jump over the river at about 55 %** | Pale giant trunks close by; ruined stone bridge below |
| **56-63 %** Down to the Victory Gate | **Chau Say Tevoda** at 60-61 %, then a few broken **devas**, laterite city wall, moat | Ground again by 60 %. **First squeeze, 62-63 %**, dark and mossy | **Thommanon** at 60-61 %, then a few broken **asuras** |
| **63-72 %** Royal square | Laterite Suor Prat towers in a row | Wide, open, bright. Place for overtaking | **Terrace of the Elephants** |
| **72-79 %** Bayon | **Bayon** over its pool, seen for about 5 s through a gap | Long left | Baphuon as a grey-green pyramid behind trees |
| **79-84 %** Forest road | Pale trunks, mist, light shafts | Left, narrowing, sound goes quiet | Same |
| **85 %** South Gate | Wall and moat | **Hero squeeze.** Dark tunnel, then bright water | Wall and moat |
| **85-90 %** Causeway | **Asuras**, moat | Straight, orange dust edges | **Devas**, moat with a wooden boat |
| **90-94 %** | Trees, then the moat and towers far across it | Slight right | Baksei Chamkrong, Bakheng hill |
| **94-100 %** Back to the axis | Trapeang Seh pond, towers mirrored again | Left onto the straight | Welcome sign, hammock restaurants, parked remorks (balloon only if switched on) |

**The one invention** is the tree-top deck at 47-56 %. It replaces the skyway, keeps the height and the jump, and touches no monument. Something like it exists: a zip-line course with platforms and sky bridges works in this same forest (N). Build it of timber posts, planks and steel cable, brown, with rope sides. Keep it at 7 m, well under the crowns and far below the towers.

**Compression to accept:** real distances are 10 times longer. The order and the sides are true, and that is what a local will check. The top part is turned: the terrace really faces east and here it faces south.

**Item rows (D):** 0.22, 0.44, 0.67, 0.93. **Boosts:** 0.04 (into the sun), 0.50 (deck climb), 0.88 (between the giants). **Jump:** 0.55. Keep items out of both gates.

---

## 4. Roadside life and small things

Rule: everyday, neat, a bit dusty, friendly. The front of Angkor Wat is tidy and quiet. Stalls are set back, in groups. Since 2022 many stalls and shacks have been moved out of the park (N), so do not line the whole lap with them.

### 4.1 Vehicles

- **Remork** (tuk-tuk pulled by a motorbike) [12][27]. A 100-125 cc motorbike with a separate two-wheel carriage hitched behind the saddle. It is not a three-wheel cabin. Carriage about 2.2 m long, 1.4 m wide, roof 2.0 m high (P). Two benches face each other. Flat, slightly arched vinyl roof in grey `#5E6560` or faded teal on four thin posts, scalloped edge, sometimes rolled-up rain sheets. Body red to maroon `#8A3528`, `#9A2008`, with ochre or varnished wood panels, chrome rail, spoked wheels, green or yellow lining on mudguards. Roof lining sometimes printed roses.
  Driver: helmet, long-sleeved check shirt, **beige vest with a number**, long trousers, sandals.
  Parked in rows at the forest stops and west of the pond. None along the moat front.
- **Bicycles**: upright, black or pastel, basket in front. Best moving traffic for the west bank. Schoolchildren in white shirts, dark-blue bottoms. [12]
- **Electric bikes**: small green or white, at a stand with a green board.
- **Small motorbikes**: two or three people, on forest sections only.
- **Pot and basket truck** [28]: old pickup buried in clay pots, woven trays, brooms and one red plastic chair on the back, green-blue tarp on top. A wonderful one-off. Park it on the shoulder at 80 %.
- **Long wooden boat** on the Angkor Thom moat (a boat tour is mapped there (O)).

### 4.2 Stalls and furniture

- **Kralan** (sticky rice in bamboo) [30]: blue steel table 1.2 x 0.7 x 0.8 m, two baskets with bamboo tubes 30-40 cm long standing up, peeled pale `#E3CE9F`; charcoal trench beside with tubes leaning on a bar, thin smoke. Best on the road out near 38 %.
- **Fuel in bottles** [31]: wooden rack, 20-30 glass bottles in rows, red, green, amber, funnel, faded umbrella. Forest edge only.
- **Coconuts**: green pile in an orange cool box, machete block, straws. Sugar-palm juice in bamboo tubes on a bicycle.
- **Hammock restaurants** by the moat road (O): open shed, blue or red tin roof, rows of net hammocks, low tables, red and blue plastic chairs. At 94 % right.
- Red plastic stools and chairs `#C8281E`, blue ones `#1F5FA8`. Large umbrellas, sun-faded, plain (no brands).
- Bins: round concrete pots painted teal, green wheeled bins. Always emptied.
- Fence: **short dark-brown posts 0.8 m high, one every 1.5 m, with a rope or chain** along lawns. Use this as the main soft barrier. Pale concrete posts near car parks.
- Notice boards: dark-red or brown wood with a small stepped roof, by the moat.
- Hardly any wires or lamp posts near the temples. Keep the sky clean. That emptiness is part of the place.

### 4.3 People

- **Sunrise crowd** [05]: 60-120 people in one dense line at the water, phones up, some on low steps, backs to the driver. Mixed Cambodian families and visitors. This is the grandstand.
- **Runners and marshals** to explain the race: plain bibs, water table, marshals with small flags.
- Sweepers in the morning, long brooms, hats and scarves, green or khaki uniform. Moat cleaners in a boat with nets.
- Vendors: long sleeves, wide hat or a **krama** (checked cotton scarf, red-white or blue-white) on the head or neck, patterned sarong `#7A1F1F` with cream print.
- Monks: two or three in saffron `#D9741A` on the far bank or on the lawn, walking, calm. Never on the road, never hit, never comic, no women beside them.
- Children: on bicycles, on a grass bank waving, on plastic chairs. **Not begging, not selling.**
- Dress is modest: shoulders and knees covered near temples.

### 4.4 Animals

- **Long-tailed macaques** [29]: grey-brown `#8C7A60`, pale belly, pink-brown face, small crest, tail as long as the body. Sit in groups of 3-7 on the kerb, moat wall and rail at 20-30 % and near the gate. They hop aside. Never run over.
- White or cream humped cows, thin, on the grass, sometimes with a boy. Two or three on the course.
- Sleeping brown dogs, chickens near stalls. Egrets on the moat. Swifts round the towers.
- Real elephants: leave them out, or one very far off in the trees with no saddle and no chain.

### 4.5 Ground and road

- **Asphalt**: smooth mid-grey, sun-bleached `#959187`, in shade `#6F6E72`. Dark and shiny after rain `#838AA0`. Fine cracks, patches, leaves. **No kerbs.** The edge crumbles into dirt.
- **Dirt edge**: orange to salmon, the strongest colour on the ground: `#CB8E6B`, `#DBB187`, damp `#A87A61`. Feathers 0.5-1 m onto the asphalt. Tyre tracks.
- Markings: mostly none. On some stretches thin yellow centre dashes [28]. No race chequers painted on real ground except at the start line.
- **Game (D):** in a 17 m road, 10.5-11 m of asphalt and 3 m of dirt each side. It then looks right and still drives wide.
- Forest floor: swept red-brown soil with roots and leaves near temples, `#7A614C`; grass `#6F9A3C` on lawns in September.
- Puddles, two or three, along the dirt edge: they give the season away at once.

---

## 5. Light and air

### 5.1 Recommended: 22 September, 06:00-07:00

Computed for 13.41 N, 103.87 E: the sun clears the horizon about 05:55; 06:25 altitude 7 degrees, azimuth 91; 06:45 altitude 12; 07:00 altitude 15, azimuth 93.
From the start line the middle tower's tip is 8.7 degrees above the driver's eye and the front corner tips 7.2. So **a sun at 9 degrees, azimuth 91-92, sits on the tip**.

| | Lap 1, first light | Lap 2, sun on the tower | Lap 3, morning |
|---|---|---|---|
| Sun direction [x, y, z] | [0.999, 0.035, 0.009] | [0.987, 0.156, 0.034] | [0.959, 0.276, 0.067] |
| Sun colour | `#FF9A5C`, weak | `#FFC47A` | `#FFE0B0` |
| Sky top | `#6F7FA6` | `#8FA9C4` | `#7AA0CF` |
| Sky middle | `#B06F73` with `#E4978F` cloud edges | `#E3CFC3` | `#ADC2E2` |
| Horizon at the sun | `#F4B08A` | `#F5DEAC` | `#EFE0C4` |
| Haze | `#A79AA6`, dense | `#CCC3AE`, golden | `#C9CEC7`, thin |
| Shadow tint | violet-grey `#4A4658` | olive-brown `#3E3A33` | blue-grey `#4C5560` |

If only one state is possible, use lap 2 for the whole race.

### 5.2 How it should look

- **Haze is the main tool.** Mist lies on the moat and between trunks: near trunks dark, next row blue-grey, then nearly sky. Fog from about 60 m to 500 m, warm toward the sun, cool away from it.
- **Contrast story of the lap:** black silhouette at the start, golden stone on the east bank, dappled green tunnel, open bright square, cool dark gate, sudden light on the water among the giants.
- Light shafts in the forest at 79-84 % and on the deck. Cheap cones or cards, soft.
- Water: nearly still, planar mirror or a mirrored copy of the temple, with a faint ripple band. Lily pads at the banks `#6E7F4A`, buds pink `#C8506A`. Leave the middle clear for the reflection.
- Sky: broken high cloud, pink then cream, some tall rain cloud far off. Not a clean blue gradient.
- Bloom only on the sun and its glitter. Nothing else glows.
- Dust: orange puffs on the dirt, water mist on the wet part, leaves on the forest road.

### 5.3 Why a local would love it

Height of the rains (September is the wettest month, about 250 mm on about 18 days): full moat, washed air, bright grass, puddles, tall clouds with a gap at the horizon, and the equinox crowd out before six. The cool season only starts in November: no jackets, no dry grass.
Later alternatives if the team wants a change: early December (race season, drier, browner grass, sun well right of the tower); April New Year (very hot, dusty, festival games on the grass).
Afternoon light would turn the west front gold [03][07], but the start would lose the sun behind the tower.

### 5.4 Sound (short)

Cicadas in waves, mynas and doves, a distant temple loudspeaker chant is **not** to be used as decoration. Music: roneat (wooden xylophone), skor drums, small cymbals under a fast modern beat. No generic "oriental" harmonic-minor synth.

---

## 6. Written words

Only strings I saw in a photo, on OpenStreetMap or on the APSARA site. Copy the characters exactly; do not retype by eye. Render with a real Khmer font that stacks sub-letters correctly (Noto Sans Khmer, Khmer OS, Battambang) and check the result against the photo: broken stacking is the first thing a Cambodian will see.

| Khmer | Meaning | Seen at | Use |
|---|---|---|---|
| អង្គរ | Angkor | Round blue sign [33] | **Safe large** |
| សូមស្វាគមន៍ | Welcome | Blue sign [33], balloon [35] | **Safe large**, best for the start arch |
| វង់តូច | Small circuit ("Mini Tour") | Brown sign [34], road name (O) | **Safe large**, ideal as the course's own name |
| វង់ធំ | Grand circuit ("Grand Tour") | Brown sign [34], (O) | Safe, sign |
| អង្គរវត្ត | Angkor Wat | (O), APSARA site | Safe large on signs, never on stone |
| ប្រាសាទអង្គរវត្ត | Angkor Wat temple | City road sign, Flickr 12336475193 | Safe, sign |
| អង្គរធំ | Angkor Thom | (O) | Safe, sign |
| ប្រាសាទបាយ័ន | Bayon temple | (O), APSARA site | Safe, sign |
| តាកែវ | Ta Keo | Brown sign [34] | Safe, sign |
| ប្រាសាទតាព្រហ្ម | Ta Prohm temple | (O), APSARA site | Safe, sign |
| ស្រះស្រង់ | Srah Srang | (O) | Safe, sign |
| ព្រះខ័ន | Preah Khan | Brown sign [34] | Safe, sign |
| ប្រាសាទបក្សីចាំក្រុង | Baksei Chamkrong temple | (O) | Safe, sign |
| ប្រាសាទភ្នំបាខែង | Phnom Bakheng temple | (O) | Safe, sign |
| ខ្លោងទ្វារទន្លេអុំ | Tonle Om gate (South Gate) | APSARA article title | Safe, sign |
| ខ្លោងទ្វារជ័យ | Victory Gate | (O), APSARA site | Safe, sign |
| ព្រះលានជល់ដំរី | Terrace of the Elephants | APSARA site | Safe, sign |
| ប្រាសាទសួព្រ័ត | Prasat Suor Prat | (O), same spelling on Wikipedia | Safe, small sign |
| ប្រាសាទបន្ទាយក្តី | Banteay Kdei temple | (O) | Safe, sign |
| ប្រាសាទធម្មនន្ទ | Thommanon temple | (O) | Safe, small sign |
| ប្រាសាទចៅសាយទេវតា | Chau Say Tevoda temple | (O) | Safe, small sign |
| លានស្តេចគំលង់ | Terrace of the Leper King | (O) | Safe, small sign |
| ផ្លូវលេខ ១១ | Street No. 11 | Blue street plate in Siem Reap town, spec-life photo 32 | Safe, small plate by the stalls |
| ស្ពានថ្ម | Stone bridge (Spean Thma) | (O) | Safe, small sign |
| ត្រពាំងសេះ | Trapeang Seh pond | (O) | Safe, small sign |
| អង្គរបាឡូន | Angkor Balloon | (O) | A business name: small, or leave out |
| ប្រយ័ត្នប៉ះក្បាល | Mind your head | Yellow-white sign, Flickr 375299175 | Small. A good joke before the gate |
| ហាមជាន់ស្មៅ | Keep off the grass (English line there says "No Passing") | Green sign, Flickr 6609497901 | Small, on lawns |
| ហាមឡូឡា | Quiet please | Maroon rules board, Flickr 14420478843 | Small |

**Sign styles**
- Brown visitor sign [34]: panels `#64322B`, white border and letters, Khmer above, English capitals below, arrow at the side, two brown posts, about 3 m high.
- Round blue sign [33]: concrete ring about 2 m across, blue `#356892` worn to `#477299`, white painted letters.
- City direction sign: green panels, dark-brown panel for heritage sites.
- Rules board: maroon with white line icons, wooden frame.

**Start arch (D):** សូមស្វាគមន៍ large, "ANGKOR" under it, វង់តូច on the side panels. White, red and blue cloth. Do not copy the real marathon's logo or name.

I found **no** verified Khmer for "start", "finish", "lap" or "race". Use English, a chequered line, or ask a Khmer speaker. Do not translate by machine.

---

## 7. Do not

**Sacred things**
- Do not drive on or in a temple, on its causeway, through galleries, or over statues. The two city gates are fine: the public road really passes through them.
- Do not put light, text, banners, screens, fire or item boxes on temple stone or on the giants.
- No Buddha images, no altars, no offerings as props. Leave out the statue in the west gopura and those at the Bayon. If a shrine must exist, show only a yellow parasol far away.
- Statues never break, fall, talk, blink or get hit. Faces do not follow the player.
- Apsaras are carvings, not holograms or dancers for decoration. If used at all, low relief on a wall in shadow.
- Monks as in 4.3. No chanting as background music.

**Nation and state**
- No royal portraits, royal emblems, or the Royal Residence line on road signs.
- The flag is allowed, small, correct and high up. Never on the road, a kart floor, a tyre wall or a balloon that can be hit. Not stretched, not recoloured.
- No army, police checks, mine signs, party signs, or anything from the war years.

**People**
- No begging children, no poverty as scenery, no pushy vendors as a joke, no conical-hat stereotype. Hats here are wide-brimmed cloth or straw, and the krama.
- No elephants for riding, no snakes from baskets, no tiger, no "jungle tribe".

**Other countries' look**
- No gold spires, no coloured glass mosaic, no curled red-green temple roofs, no guardian giants with fangs standing at doors, no paper lanterns, no dragons, no pagodas with many roofs, no three-wheel cabin taxis.
- Modern Cambodian pagodas do have gold roofs, but they are not on this route: keep them for other courses.
- No beach palms, no terraced rice hills, no Aztec or "lost temple" traps, no film references at Ta Prohm.

**Craft**
- No perfectly clean stone. No symmetrical ruins. No green scaffolding cloth (it is real, but no one loves it).
- Do not label anything with invented Khmer or with Khmer-looking shapes.

---

## 8. Order of work (D)

1. Track line, water, haze, sun on the tower with grey block models. Check the start view against [04] and [01].
2. Angkor Wat towers and galleries, sugar palms, reflection.
3. The face sculpture, then both gates, then the giants.
4. Dirt edges, forest giants, light shafts.
5. Bayon, Elephant Terrace, root tree.
6. Remorks, bicycles, crowd, signs, stalls, macaques.
7. Ta Keo, Srah Srang, small pyramids, balloon.

Check by putting game shots next to the photos from the same angle: start with [01], corner with [02], gate with [12], causeway with [14] and [15], Bayon with [19], forest with [25]. Then show it to a Cambodian without saying the name and time how long until they say it.

---

## 9. Sources and doubts

- **(G)** M. Glaize, *The Monuments of the Angkor Group*, English edition: https://cdn.angkordatabase.asia/libs/docs/Angkor-guide-glaize.pdf
- **(A)** Paper on the gates of Angkor Thom (Hattori and others, Architectural Institute of Japan). Plan read from its scale bar; opening measured 3.4 m against 3.5 m in Glaize.
- **(O)** OpenStreetMap data, © OpenStreetMap contributors, ODbL, read through Overpass.
- **(W)** https://en.wikipedia.org/wiki/Angkor_Wat , /Angkor_Thom , /Bayon , /Borassus_flabellifer , /Dipterocarpus_alatus
- **(N)** Equinox March 2025: https://apsaraauthority.gov.kh/2025/03/24/over-80000-tourists-watch-the-equinox-event-at-angkor-wat ; September 2025: https://www.cambodianess.com/index.php/article/a-celestial-spectacle-over-36000-gather-to-watch-the-autumn-equinox-at-angkor-wat (read as a search extract only)
- **(N)** Half marathon: https://cambodianess.com/index.php/article/the-angkor-half-marathon-marks-30-years-with-record-16000-runners ; https://www.thestar.com.my/aseanplus/aseanplus-news/2026/12/07/over-17000-runners-take-part-in-cambodia039s-angkor-wat-international-half-marathon
- **(N)** Lights row 2009: https://phnompenhpost.com/national/angkor-lights-stir-controversy
- **(N)** Vehicles barred: report of September 2025 on a regional newspaper's site (address left out because of the project's naming rule); earlier ban of 2016: https://www.foxnews.com/world/cambodia-bars-cars-near-angkor-wat-temple ; stalls moved: https://phnompenhpost.com/national/angkor-park-families-move-new-eco-village
- **(N)** Elephant rides: https://www.thejakartapost.com/travel/2019/11/16/cambodia-to-ban-elephant-rides-at-angkor-temples.html ; root trees: https://cambodianess.com/article/ta-prohm-maintaining-the-trees-to-protect-the-temple ; zip line: https://www.klook.com/activity/3649-angkor-zipline-siem-reap ; balloon pause: https://www.exotravel.com/blog/?p=43218
- South Gate article with its Khmer name: https://apsaraauthority.gov.kh/?p=30190 ; visitor rules: https://www.angkorenterprise.gov.kh/en/visitor-code-of-conduct

**Not verified**
- Whether the yellow balloon is flying now (therefore off by default).
- The exact route of the December half marathon.
- Heights of the west gopura, elephant terrace wall, Suor Prat towers and face size: photo estimates only.
- Share of missing and new heads among the giants: by eye.
- How the 2025 vehicle ban is applied today to remorks near the front of Angkor Wat.
- Stalls: photos are from about 2005-2024, and many stalls have moved since.
- School uniform colours below the shirt, sweepers' uniform, palm-juice bicycle, egrets, swifts and the music advice are from general knowledge, not from these photos.
- The feeling about neon is my reading of the 2009 row and the site rules. No Cambodian was asked. Please ask one.

---

## Checked

Second reader's pass, December 2026: photos opened and measured again, sides compared with the OpenStreetMap plan, numbers compared with other web pages, Khmer strings: the ones on photos [33] and [34] compared letter by letter with enlarged photos, the ones marked (O) with the map names; all of them tested for hidden or wrongly ordered characters and drawn in Chromium with Moul, Battambang and Siemreap (Open Font License). The strings from the APSARA site and from the Flickr photos named in section 6 passed that test, but their sources were not opened a second time.

**Changed**

| Where | Old | New | Evidence |
|---|---|---|---|
| 0 | half marathon "runs past the same monuments", "over 17,000" | about 17,600 on 6 Dec 2026; start and finish in front of Angkor Wat confirmed; route not confirmed, "about 14 temples", timing point near Angkor Thom | The Star 7 Dec 2026; runnersworld.de race calendar; marathon-index.com |
| 0, 5.3 | "end of the rains", "first cool mornings coming" | height of the rains, wet road, broken cloud, cool season from November | weather2travel.com (September 250 mm, 18 days with rain); weatherspark.com (September wettest) |
| 2.2 | causeway 200 x 12 m only | also 192 x 11.6 x 4 m, restored and reopened 4 Nov 2023, no scaffolding | The Star / Xinhua 5 Nov 2023; sophia.ac.jp |
| 2.2 | vehicle ban stated as plain fact | one source; ban of 2016 lapsed; the game needs the "race day, road closed" picture | regional newspaper Sept 2025; Fox News / AP May 2016 |
| 2.3 | only the right wing keeps tiled roof | both wings do | photo [13], left and right of the towers |
| 2.3, 3.4 | side of the giants at the Victory Gate not given | devas left, asuras right, because we enter there | Glaize rule in 2.4 plus direction of the lap on the map |
| 2.8, 3.4 | "Thommanon-like small temple" on the right only | Thommanon right, Chau Say Tevoda left | OSM positions north and south of the road |
| 2.8, 3.2 | Banteay Kdei and Prasat Kravan not mentioned | named as left out on purpose, sign added | OSM: both lie on the Small Circuit |
| 2.8, 3.4 | balloon part of the scene | off by default | exotravel.com/blog; no page found that confirms a restart |
| 6 | - | five more strings from the map and one street plate | OSM name:km; photo 32 of spec-life |
| 9 | address containing a neighbour's name | wording only | project naming rule |

**Checked and right:** three towers from the axis and five from the corner; tower ratios on [01]; three cut-off towers on the west entrance [06]; gate ratios on [12] and [13]; devas right and asuras left when leaving the South Gate [15][16]; seven naga heads; three-headed elephants at the gate; counter-clockwise lap; Srah Srang and Ta Prohm right, Ta Keo left, Elephant Terrace right, Suor Prat left, Bayon left, Baphuon right, Baksei Chamkrong and Bakheng right, Trapeang Seh left; equinox crowd numbers; sunrise angles; no broken Khmer string.

**Still open:** see "Not verified" above. The strings for start, finish, lap and race are still missing: ask a Khmer reader.

**Final ten-second list**
1. Angkor Wat's bud-shaped towers dead ahead over the moat, sun on the middle tip: three from the axis, five from the corner.
2. The same towers upside down in brown-green water with lily pads.
3. Sugar palms beside them: thin bare trunk, round ball of stiff fans.
4. South Gate: one huge calm face over a tall narrow stepped slit, and the road goes through it.
5. Two rows of giants pulling the naga: driving out, devas right, asuras left.
6. The Bayon as one crowded heap of smiling faces above its pool.
7. The forest road: pale straight trunks, grey asphalt, orange dirt edges, mist.
8. Remorks (motorbike plus two-wheel carriage) and people on bicycles.
9. Ta Prohm's pale roots poured over a mossy gallery.
10. Seven-headed nagas and sitting lions, and the brown sign វង់តូច.
