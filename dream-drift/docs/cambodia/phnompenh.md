# Phnom Penh course: reference spec

For the builders of `js/courses/phnompenh.js` and its Blender models. Goal: a person from Phnom Penh sees one frame and says "this is it".

- Photos: `/tmp/claude-0/s/008863198220/scratchpad/ref/kh/phnompenh/`, called [01] to [45] ([36] to [45] were added by the checker). Study only, never in the game folder. Index: `phnompenh/index.md`.
- Shared street objects (remork, three-wheeler, cyclo, carts, flag drawing, roof kit, plates) are drawn in `/tmp/claude-0/s/008863198220/scratchpad/ref/kh/spec-life.md`. This file only adds what is special to the capital.
- Where each number comes from: **[S]** published source (section 8) · **[M]** measured by me on a photo, about 10 % error · **[D]** design proposal for the game.
- Colours are sampled from daylight photos, then given as a base colour (albedo) to paint with. "Seen" = raw pixel values.
- Axes: −z = north, +x = east. 1 unit = 1 m. River to the east. Traffic drives on the RIGHT; roundabouts turn counter-clockwise, so the island is on the driver's LEFT.

---

## 1. The ten-second test

If a frame from the start line or the first straight holds the first four, a local knows the city at once.

1. **Chan Chhaya, the open yellow pavilion on the palace wall**, with its thin tiered gold spire and orange roof panels framed in dark green, seen across a lawn with pigeons. [01][02][03]
2. **The palace wall**: cream wall with a row of fat white leaf-shaped merlons. Nothing else in the city looks like it. [06]
3. **The riverside promenade on the other side**: royal palms with smooth grey trunks, a row of national flags on steel poles, low terracotta parapet, wide brown river. [08][10]
4. **Traffic**: motorbikes everywhere, remorks, three-wheelers in white and red with a black hood, big SUVs, one cyclo. [11][33][42]
5. **The red roofs of the National Museum across the lawn, then the gate of Wat Ounalom between balcony shophouses**, 4 to 6 floors, plants, air conditioners, Khmer signs over English, black **cable bundles** at the corners. [36][38][11][31][32]
6. **Independence Monument** in the middle of its roundabout: dark chocolate-red lotus tower with nagas on five terraces. [27]
7. **Wat Phnom**: white ringed stupa above a wood, the big clock on the slope, the pair of cream seven-headed nagas at the stair, and the pale stone shrine of **Yeay Penh** at its south foot. [18][19][21][37]
8. **Central Market**: the huge cream stepped dome with blue Khmer letters over the door. [25][26]
9. **Today's skyline**: Vattanac, blue glass, one straight side, one curved, with the platform sticking out near the top, **plus the tall Koh Pich group** (twin towers joined by a bridge, a gold-glass block beside them) behind the memorial park. A skyline with Vattanac alone is the city of 2015. [25][35][39][40][41]
10. **The two long, low, nearly flat bridges to Chroy Changvar**, side by side. No arch. [15][16]

---

## 2. Landmarks: modelling sheets

### 2.1 Chan Chhaya pavilion (hero model, seen at 30 to 40 m) [01][02][03][04]

An open dance and audience pavilion sitting ON the east wall of the palace, facing the river. Built 1913 to 1914, replacing a wooden one [S]. The king greets the crowd from its balcony.

**Size** [M, scaled by people in 02, error about 4 m]: 43 m wide between eave tips, 40 m wide at the base, spire tip 34 m above the street. No published size found.

| Height above street | Part |
|---|---|
| 0 to 1.6 m | projecting terrace in front: yellow moulded base, balustrade of teal-white balusters |
| 0 to 5 m | closed lower storey: cream-yellow wall, 5 barred windows each side of the centre in pointed teal frames, a teal leaf-shaped panel between each two windows, teal ornament band at the top |
| 5 m | main floor; white-teal baluster rail 0.9 m high |
| 5 to 10 m | open colonnade: square yellow columns 0.55 m, white foot, grey-white leaf capital |
| 10 m | lowest eave edge: fine gold fringe, 0.3 m |
| 10 to 14 m | two low skirt roofs, about 25 degrees |
| 14 to 19 m | main steep roof, about 60 degrees |
| 19.5 m | tip of the centre gable |
| 20 to 34 m | spire |

- **Plan**: long hall (north-south) crossed in the middle by a short gabled wing pointing at the street. Front columns: 6 each side of the centre bay, bays 2.9 m, the outermost 1.7 m, centre bay 5.4 m [M].
- **Centre bay**: a frame of teal ornament (two pillars and a double lintel) stands in front of the colonnade; two small grey lions sit on top of it; under it a rostrum balcony 13.7 m wide juts out over the entrance.
- **Roof stepping is the signature**: from the centre outwards the roof drops in **three** telescoped steps on each side, and the two skirts below drop at the same three points. So the eave line is a stair, not one line. Hips turn the outer corners.
- Every roof plane is a **panel**: orange field, thin dark-blue line, wide dark-green border. Do not alternate whole tiers in green.
- **Ridge ends**: slim curved horn, 1.6 to 2 m, bending inwards. **4 each side**: one at the end of each of the three roof steps and a fourth, innermost pair on a short top ridge close to the foot of the spire [01][02]; + 1 smaller on the front gable. Smaller flame finials at eave corners.
- **Spire**: square, redented, 7 shrinking tiers with tiny antefixes, then a ringed needle; total 14 m, base 4.5 m wide. Slender: height to width 3 to 1.
- **Colours**: wall `#f6d79b` (seen sun `#fddba1`); yellow base and columns `#f0c871`; teal `#4fa396` with light carving `#9fd0c4` (seen `#417b74` to `#84bebb`); roof field `#d9932f` (seen `#c7891c` to `#e6ac42`; photo 03 is edited and too saturated, use it for shape only); border `#3f5a35`; blue line `#26345e`; gold `#d9a441`, bright edge `#ffe9a4`.
- **At the kerb**: maroon posts with gold rings and caps, 0.9 m, every 2.5 m, one thin chain; white-painted kerb. [01]
- **Bulbs**: every ridge, gable edge, column, merlon and spire edge is strung with warm bulbs, a green light on the tip [04]. On merlons the bulbs are visible even by day [06]. This is the evening look to copy.
- **Usually wrong**: closed walls instead of an open hall; a fat stupa instead of a thin spire; one flat roof; red walls; placing it inside the compound behind the wall. It IS the wall at that point.

### 2.2 Palace wall, gates, lawn [02][05][06]

- **Wall** [M, scaled by a 1.05 m barrier]: cream plaster 2.5 m + two white mouldings + white **leaf merlons** 1.1 m high, 0.66 m wide, 0.18 m thick, one every 0.85 m, waist pinched, small point at the top. Real wall 1,772 m long; grounds 421 x 435 m [S km.wikipedia] (402 x 435 m [S en.wikipedia]).
- Another stretch has teal blind windows and leaf panels with a teal frieze [05].
- Colours: wall `#ecd3a6` (seen `#e8cfa6`), merlons `#f2ece0`, moulding `#ffffff`.
- **East gate** [05] (use it for the Victory Gate on the axis of the Throne Hall; the photo page only says "gate on the eastern side of the wall"): cream piers with white capitals, white tiered pediment with an oval crest, white **stacked-ring pinnacles** (one tall in the centre, two on each shoulder), double leaf of open teal ironwork `#83c9c7` with two gold discs. Piers 8 m, centre pinnacle 14 m, door 2.5 x 6.5 m [M, rough].
- **Lawn** between wall and road: flat grass `#7d8a3c`, yellow brick paths with white kerbs, round clipped trees like green balls (4 to 5 m), topiary of 5 to 7 stacked discs (1.8 m), low hedge rings, white bollards at the road.
- **Lamp posts**: white fluted, 7 to 8 m, bulb-shaped foot, white or gold crown lantern [02][03].
- **Paving next to the wall**: small glossy **yellow glazed pavers** `#ccaf6a` with a real reflection [06]. Roughness about 0.35.
- **Pigeons**: 60 to 100 on the lawn and on the road edge, grey with some white and brown. They must burst up when a kart comes near. This is a memory every local child has.
- **Usually wrong**: square battlements; white wall; pointed iron spears.

### 2.3 Throne Hall (Preah Tineang Tevea Vinichhay) [07]

- Cross plan 30 x 60 m, centre spire 59 m, two lower side spires, built 1917 to 1919 [S]. Faces east. Seen above the wall from the quay, 60 to 80 m away: mid-detail is enough below the eaves.
- **Spire**: gold, 6 square tiers, then a **white four-faced head**, then a gold ringed needle. The white faces are small (about 2.5 m) but locals look for them.
- **Body**: white walls, tall slim white columns, 8 across the front, each with a grey-white winged figure as a bracket under the eave; cream platform 3 m high; brown-red stair the full width of the front; grey-blue nagas.
- Roof: steep main gable about 60 degrees with a gold carved field; orange field `#d08f4a`, border dark green and blue; two skirts at 25 degrees; horns at every gable end.
- Colours: white `#efe8d8`, platform `#feebb3`, stair `#96735a`, gold `#e2b45c`.
- Garden inside: clipped cones, travellers' palms (flat fans), dark-green lamp posts with a gold crown.

### 2.4 Silver Pagoda compound

- South of the Throne Hall. From the road: one more orange roof with gold gable and **white-grey bell stupas** 20 to 25 m high with ringed spires standing round it [M, rough]. Khmer name ព្រះវិហារ ព្រះកែវមរកត [S].
- For the game: roof (24 x 14 m block), 2 large and 2 small stupas `#d9d8d0`, one small gold open pavilion. Nothing drivable, nothing breakable.

### 2.5 The promenade (Sisowath Quay, river side) [08][09][10]

Order from the road towards the water: road → white or grey kerb 0.15 m → planting strip 4 to 6 m (lawn, palms, hedge rings) → walk 8 to 12 m → benches and flag poles → parapet → sloping bank → water.

| Thing | Shape and size | Colour |
|---|---|---|
| **Royal palm** (NOT coconut) | straight trunk 6 to 9 m, 0.4 m thick, slight bulge, fine rings; smooth green shaft 1.3 m under the crown; 12 to 16 dark feather leaves 3.5 m, arching; every 9 to 10 m | trunk `#a9a79f`, shaft `#5f7a35`, leaves `#2f5a34` |
| **Flag poles** | polished steel 9 m, gold ball, black and gold foot 0.5 m; at the parapet every 8 to 9 m [M]; flags about 1.8 x 2.7 m | see 7 for the flag rule |
| **Parapet** | low wall 0.45 m high, 0.5 m deep, carved band; people sit on it. NO railing | terracotta `#8a4f42` |
| **Paving A** (centre part) | granite slabs 0.6 x 0.3 m, slight shine | `#a39f96` |
| **Paving B** (near the palace) | red-brown interlocking brick with big diamonds in dark and yellow brick | `#9a5f3f`, `#5c4038`, `#c79a55` |
| **Benches** | red steel arms, red or white backrest with a printed sponsor (leave the print out) | `#c9301c` |
| **Bins** | red wheeled bin 1.1 m; small green lidded bin | `#c01810`, `#2f8a4c` |
| **Lamps** | dark-green post 4.5 m, two scroll arms, two cup-shaped glasses | `#1d3a30` |
| **Hedge rings** | clipped rings round each palm: lime outside, dark red inside, white crinum lilies in between | `#8fa030`, `#5a2a2c` |

- Bank: concrete and stone slope about 30 degrees, stained brown, weeds in the joints, drains; people fishing at the foot [13]. Bank `#8b7a66`, far bank in sun `#d8c09a`.
- **Preah Ang Dorngkeu shrine** [12]: the small yellow shrine at the river edge opposite the palace. Square room about 6 x 6 m [M, rough] with orange tile roof, gold gable on dark red, front and back doors; yellow balustrade round it with grey balusters and **gold lotus buds** on the corners; two poles with the Buddhist flag. Always busy with incense and lotus sellers. Keep it calm: no items or bumps near it.

### 2.6 The quay fronts opposite (west side) [09][11]

- One closed row. Bay (house) width 4 to 5 m, 3 to 6 floors, floor height 3.4 m; ground floor 4 m, open, dark, with awning. No gaps, no gardens.
- Each house a little different in height and colour, but the same grammar: **balcony on every floor**, white concrete balusters or thin iron rail, set back 1.2 m behind arches or square posts.
- Colours, mixed at random: cream `#e6dcc0`, warm yellow `#e8c56c`, white-grey `#d9d8cc`, brown-red posts `#7a4a35`, one green-timber bar, one orange hotel `#c9764c`. Grey weather streaks below every ledge.
- **What makes it lived-in** (one from this list per balcony): potted palms, bougainvillea, 1 or 2 air conditioners, laundry on a line, a plastic chair, a rolled blue shade, a satellite dish. Roof terraces with green or blue metal roofs and plants.
- Street trees: small, round, glossy, 5 m, one every 8 m, trunks with **white-painted feet** 1 m.
- Signs: horizontal boards 3 x 0.9 m above the awning, **Khmer large on top, English small below**, yellow, teal, red, blue. Vertical lit boxes at the balconies. Use strings from section 6 only and no real brands.
- **1960s-style corner block** [31]: rounded corner, long horizontal balconies, breeze-block grids, turquoise and orange louvred shutters. One at the end of the row and one near the market. Locals know this "New Khmer" look as their own.

### 2.7 The Chroy Changvar bridges (THE correction) [15][16][17]

**Neither bridge is an arch bridge. There is nothing above the deck but lamps and railings.** Checked in the JICA drawings and on photos from both sides.

| | South: Cambodia–Japan Friendship Bridge | North: second Chroy Changvar Bridge |
|---|---|---|
| Opened | 1963; blown up 1972; rebuilt 1992 to 95; renovated until 2019 [S] | November 2014 [S] |
| Type | **steel box girder**, constant-looking depth, on wide concrete wall piers | **concrete box girder, haunched** (deep at the piers, thin at mid-span) |
| Length | 709.6 m; main steel part 540.4 m; middle spans 65 + 135 + 65 m [S] | 711 to 719 m; main spans about 135 m [S] |
| Width | 13.8 m: two 3.5 m lanes, two 1.9 m motorbike lanes, two 1.1 m pavements [S, given for the approach part] | about 14 m, two lanes [S, one source]; the map says more lanes, see below |
| Traffic | **one-way EAST, out of the city** (map: 3 lanes) | **one-way WEST, into the city** (map: 4 lanes) |
| Deck level | 14.6 m at the bank, 25.4 m in the middle, above survey zero; low water at 1.2 m [S] | similar [M] |
| Colour | girder off-white paint `#cfc6b4` with rust runs `#8a6a4c`; a thick pale-green water pipe hangs along the side | light grey concrete `#a9adb0`, **white railing** with ring and diamond ornaments |
| Feature | big round concrete pier at the bank with an outside **spiral stair** | white stair tower with curved landing |

- The two stand about 25 m apart centre to centre [M, from the air]. They read as ONE broad crossing. Our lap uses them exactly as the city does: out on the south one, back on the north one. All background traffic on each deck runs the same way as the karts.
- Silhouette: a very long shallow hump, average grade about 3 %, wide clear spans. That calm line is what locals recognise. The game may use up to 8 % for fun, but keep the curve smooth and long.
- Deck furniture: single-arm lamps 8 m every 30 m with a small vertical banner; grey-white railing 1.1 m; dusty edge.
- Girder depth for the game (17 m road): south 3 m constant; north 2.5 m at mid-span to 6.5 m at piers, curved underside. Piers: south = wide flat walls with rounded ends; north = two flat blades per pier.
- Big arch or cable bridges exist elsewhere in the city, not here. Do not borrow them.

### 2.8 Peninsula and river mouth [13][14]

- The peninsula is a **tongue that ends in a round point** straight across from the palace. Behind it on the peninsula there are now many towers of 30 to 50 floors, two of them 216 and 244 m high (2.14). On the point stands one very large white hotel: a blunt V in plan, about 16 rows of windows, a green glass band under the green-grey roof [M, counted], trees round it, a stone bank with a road. South of the point there is only water: here the Tonle Sap meets the Mekong (Chaktomuk, "four faces").
- So from the start line the view right must be: near river → tip with the white hotel → **wide open water to the horizon**.
- East bridgehead: a roundabout garden with lawn, clipped shrubs and sugar palms; low houses, fruit stalls under umbrellas, tall flats and cranes further off.
- Water: brown-grey and silky, never blue. Base `#8d7f6f`, roughness 0.25, metalness 0; the sky does the rest (seen `#757478` under cloud, `#979db1` under blue sky). Floating clumps of **water hyacinth** 1 to 3 m, moving with the stream.
- **Stream direction**: about June to October the Tonle Sap runs north (up to the lake); from November to May it runs **south** [S]. The present shader moves north. For a cool-season scene turn the sign.
- Boats (sizes by eye): two-deck cruise boat 22 m, red hull, blue band, orange rail on the roof deck, white tyres as fenders, small national flag at both ends [13]; long low wooden ferry; narrow fishing boats 6 m with an arched mat roof; a sand barge deep in the water.

### 2.9 Wat Phnom [18][19][20][21]

- Hill 27 m high, wooded; stupa top about 46 m above the street [S]. Round park, old trees 15 to 20 m, a ring road round it. Founded by tradition in 1372 by Lady Penh, who gave the city its name [S].
- **Stupa** (the thing visible from far) [18]: off-white with grey rain stains `#d9dbd2`. From the top: needle 18 % of the visible height, ringed cone with 8 to 9 rings 23 %, smooth flaring bell with a lotus collar 30 %, stepped square terraces 30 %. Bell width to total height about 1 to 4. Slim, concave shoulder, not a fat bell.
- **East stair** [19][20]: brick steps `#7d5a45`, 3.7 m between the plinths at the foot; the pair of nagas: seven heads in one **round fan hood with a scalloped edge**, body running up as the handrail and rising in a curled tail at the first landing. Naga figure 2.4 m on a 1 m plinth, hood 1.6 m wide [M, from step height]. In the game make them 1.4 times larger.
  - Naga paint `#e2bfa6` (cream-pink; seen `#e3dfdb` in sun, `#c59d86` in shade), plinths and side walls **dark maroon** `#6e2f2c`.
  - Behind them on stepped plinths: standing guardians, then lions, then more lions, the same cream. Top: temple gable in cream with a white relief on dark red, dark tile roof, two tall poles with narrow multicoloured banners.
  - Foot: small gold spirit house on a white stand, grey name stone with blue letters, black twin lanterns, big maroon pots, flower and lotus sellers with parasols.
- **Clock** [21]: on the lower SOUTH slope, a tilted grass disc about 20 m wide [S], clipped hedge ring outside and inside, white bars, white 12, 3, 6, 9, white hands; a row of about **18** national flags behind (counted on [21]). The brown stone niche above it is the memorial of **King Sisowath**, with a seated king: keep it as a calm soft shape without a face, or leave the figure out. The clock can show the player's real local time. That is a fine small surprise.
- **Usually wrong**: green or gold nagas (the present course has green); a bare green cone; an elephant with a seat. The elephant Sambo really worked here until 2012 and died in 2023 [S]; people loved her. Do not use her as a moving obstacle.

### 2.10 Norodom Boulevard and the yellow buildings [22][23][24]

- Straight, wide (four lanes or more), no shophouses along the northern part: ministries, villas and banks behind white fences and walls, under **very large old trees that nearly meet over the road**. Trunk feet whitewashed.
- Kerbs at corners and islands: **yellow and black** blocks, 1 m each, 0.2 m high, chipped. Pavement: grey slabs.
- White fence: concrete posts with small gold-brown lotus caps, vertical bars.
- **Yellow villa** [24]: 2 floors, 10 to 11 m, yellow `#e0b45c`, white mouldings and balustrades, dark-green louvred shutters `#2c4438`, deep curved eaves, garden wall in the same yellow with iron panels, frangipani trees.
- **Main post office** [23] (just east of Wat Phnom, 2 floors + clock gable, 60 m front): apricot-cream `#e3bd85`, white bands, arched ground-floor windows, red-orange tile `#cf6f55`, blue sign band.
- Lamps: tall green cast posts with curved arm and a green banner box.
- Direction sign on two grey posts: see section 6, the best Khmer text source of all [22].

### 2.11 Independence Monument [27][28][29]

- Architect Vann Molyvann; begun 1958, opened 1962; 37 m; on the crossing of Norodom and Sihanouk boulevards [S].
- **Plan**: square, corners redented three times; one tall **open doorway on each side**, so you see sky through it. Doorway 3 m wide, 7.9 m high [M].

| Height above street [M] | Part | Width |
|---|---|---|
| 0 to 4.4 m | stepped plinth, maroon walls with moulded edges, grey steps in the middle of each side | spreads to 30 m |
| 4.4 to 15 m | shaft with doorways | 11.1 m |
| 18.9 m | terrace 1, the widest, big nagas | 14.6 m |
| 24.2 m | terrace 2 | 12.8 m |
| 28.3 m | terrace 3 | 10.8 m |
| 31.4 m | terrace 4 | 8.7 m |
| 33.2 m | terrace 5 | 6.4 m |
| 33.2 to 37 m | ribbed lotus-bud finial, two bulbs, one smaller | 3.7 m |

- Each terrace: heavy cornice that flares out, dentil line, then **seven-headed naga hoods** 1.6 m high at every corner step (5 to 7 visible per side). Travel guides say 100 nagas in all; not verified.
- **Colour: dark chocolate red**, `#80544b` base; seen in sun `#875b52` to `#ac7b71`, in shade `#6c4b48` and `#5e3931`. The present `#d08a5e` orange is wrong. Material: matt washed-stone render, panel joints every 0.6 m, roughness 0.9.
- Island about 75 m across in reality [M, from the air]: pale paving, curved planting beds, topiary cones of stacked discs in pots, red and white plastic barriers on the ring. Outside on the west lawn a **seated lion** of the same material, 2.2 m on a 0.9 m plinth; brick walk with yellow diamonds, white kerb.
- Night: floodlit warm from below.
- **Usually wrong**: copying an Angkor tower (this one is narrower, has real doorways and clear steps), sandy colour, standing beside the road instead of in the roundabout.

### 2.12 Memorial of King Norodom Sihanouk and the park [29][30]

- In the park strip east of the monument, on the same axis, 27 m high, bronze statue 4.5 m, opened October 2013 [S].
- Four square brown pillars `#6b4a40` with gold feet and capitals, 8 m; eaves 11.4 m wide; roof of 6 to 7 narrow stepped tiers, terracotta `#c06a4c` edged in gold `#e0a83c`; ringed gold needle 5 m. Platform with maroon steps [M].
- Park: lawn, beds in lime yellow and dark red, wide grey slab walks `#a2958b`, dark-green double-scroll lamps 5 m in long rows.
- Respect: the statue is the late king. Keep it as a calm silhouette facing the park. No face close-up, no items, no jokes, no track through the platform.

### 2.13 Central Market (Phsar Thmei) [25][26]

- 1935 to 1937, renovated 2009 to 2011; dome 26 m high, 45 m wide [S].
- **Plan**: octagonal dome + **four arms at 45 degrees to the street grid** (an X, not a +), each arm in three stepped roofs with a rounded end; arm tip about 70 m from the centre [M]. Between the arms low sheds with grey roofs, green mesh and blue edges, awnings along the street.
- **Dome**: eight ribs, each a **stack of 5 to 6 shrinking boxes** with lattice windows, smooth pale shell between them, flat round cap with a mast. It reads as a stepped ziggurat, not a smooth ball.
- Entrance [26]: tall pilasters, white zigzag lattice in 3 x 3 panels, thin canopy, and **ផ្សារធំថ្មី in blue sheet-metal letters** `#2077a2` with three blue bars each side.
- Colours: `#efe4c6` body (seen `#ebe7e4` in sun, `#c3c8c4` in shade), dome shell `#e6e7ea`, awnings yellow stripe `#e0b755` and green `#325b5c`.
- Around it: remorks and cyclos waiting, flower stalls (lily, lotus buds folded into cones), market umbrellas.
- Game scale 0.6 (dome 27 m wide, 16 m high) is fine; keep the X plan.

### 2.14 Skyline group [25][35]

| Tower | Real height [S] | Shape | Colour |
|---|---|---|---|
| **Vattanac Capital** | 187 m, 39 floors | slab; one long side straight, the other swells and curls over the top like a sail; below the crown a **pointed platform sticks out** to the west; width to height about 1 to 3 | blue-grey glass `#5c7287`, light edge `#a9c1d7`, lit lines at dusk |
| **Canadia Tower** | 118 m, 32 floors | plain box, white grid of small windows, dark flat top; width to height about 1 to 1.7 | `#c7cacd` / `#484f57`; outlined in yellow light at dusk |
| **Phnom Penh Tower** | not checked | dark glass box with a round white crown | `#435464`, crown `#e6e8e0` |

- From the return bridge heading west they stand further away and to the left of Wat Phnom. Add 20 to 30 plain mid-rise blocks (40 to 120 m), 3 in green building net with a crane: true for the city since 2010.
- Scale 0.5 at 250 to 400 m distance gives the right apparent size [D].
- The present "dragon tower" (box with a curl) must go.

---

**The city has grown since these photos:** [35] is from 2015 and [25] from 2022. Add these, plain, without names or logos [39][40][41][45]:

| Group | Real height [S] | Shape and colour | Seen from |
|---|---|---|---|
| **Koh Pich group**, about 1.2 km east-south-east of the monument | 236 m + twin 205 m; next to them 210 m and 178 m | **twin slabs, tops cut at a slant towards each other, joined by a small glass bridge near the top**, pale grid with brown wedge-shaped fields; a taller mirror-glass tower with a slightly sloping top; a wide block in **gold glass**; blue-grey plain slabs beside | dead ahead at 90 %, right front at 93 to 95 %, over the roof of the memorial. This is the real view [39] |
| **Peninsula towers** | 216 and 244 m, others 100 to 166 m | plain blue-grey and white slabs, two with cranes, wide gaps between, low green bank in front | from the start over the river, right front; left front on the way out over the bridge |
| **Gold-coloured tower west of the monument** | 211 m | plain slab, dull gold | right at 82 to 86 % |

Game height 70 to 90 m for the first group at 240 to 280 m distance, 60 m for the peninsula at 450 m [D]. They stay pale and hazy, never darker than the monument or the palace.

### 2.15 National Museum [36] (missing before)

- Straight north of the palace, across the lawn. Built 1917 to 1920 by George Groslier in Khmer temple style [S]. After the palace the first thing a local expects here.
- Front to the EAST, towards the river. All one **terracotta red**: walls and columns about `#a5503c` (photo [36] is strongly edited, the real one is duller; seen `#8e3d2c`), roof tiles a little paler `#b77f64`.
- Shape, heights as part of the gable tip = 1.00 [M on 36]: red moulded plinth 0.16 with a grey stair in the middle; four tall square columns carry the centre porch up to 0.62; long side roofs with ridge at 0.69; **steep carved centre gable** to 1.00; thin needle spire to 1.17. Centre porch about half as wide as the gable is high. Lower wings with 3 columns each side, long low roofs behind with many dark slender **horns**.
- In front: gravel and yellow-brown paving, big clay pots, travellers' palms, frangipani, two seated red lions.
- Game size: front 34 m, gable tip 14 m [D]. Real size not checked.
- **Usually wrong**: gold and orange palace roofs on it; grey stone; white columns.

### 2.16 Wat Ounalom [38] and spec-life photo 24 (missing before)

- The head monastery of the country, on the quay 300 to 350 m north of the palace [map]. From the road: terracotta and gold leaf-shaped gate (spec-life 2.15), low wall, behind it an orange roof with **grey-green bargeboards and long horns**, cream-yellow walls with pointed gold window frames, strings of small national and Buddhist flags. A dark grey tower-shaped stupa further back.
- Game: gate + one roof (18 x 10 m) + one stupa 10 m. Quiet place: no items, no bumps, monks behind the wall.

### 2.17 Shrine of Yeay Penh (Daun Penh) [37] (missing before)

- The woman the city is named after. South foot of the hill, west side of the north end of Norodom Boulevard [map]; opened 16 May 2008 [S, one source].
- Open square shrine of pale sand-grey carved stone `#b9aa92`: broad moulded base in two steps with a stair of about 12 steps; four redented corner pillars; leaf-shaped gables; tiered top; ringed needle. About 10 m high in all, body 2.7 m wide, base 6 m wide [M from the steps, rough].
- Inside stands a **slim black female figure**, about life size, with an orange-gold sash over the shoulder, seen through the open sides. Round it a paved square, short stone posts with a chain, dark-red planters.
- Respect: people pray here. Calm silhouette, no face close-up, no items, no jokes, no track through the square. There is a small Buddha image in the gable of the real one: put a plain leaf ornament there.

---

## 3. Layout

### 3.1 What is wrong now and must go

1. **Red tied arches** and the invented blue board on the return bridge.
2. The two bridge decks are 72 to 76 m apart: they should be a pair.
3. **Independence Monument** beside the boulevard, orange, half-way down. It must close the boulevard at its south end, inside a roundabout.
4. Coconut palms and striped fantasy flags on the quay.
5. **No shophouses on the quay** (`placeRow` skips them near the river), although this row is the picture of the riverside.
6. Palace block with Chan Chhaya inside the grounds; it belongs on the east wall, facing the road and river.
7. Solid land east of the river along the whole map: hides the river mouth.
8. Red and white race kerbs; use yellow/black at corners, white at the palace and the monument.
9. Green nagas, walking elephant, box "tuk-tuk", "dragon tower".
10. Blue water, burnt orange and purple sky.
11. Missing: Central Market, National Museum, Wat Ounalom, shrine of Yeay Penh, the new towers, cables, motorbikes, people, pigeons, large trees on the boulevard.

### 3.2 The good news

The present order is a real drive: north along Sisowath Quay with the river on the right, right over the bridge, back on the twin, Wat Phnom, south down Norodom to the monument, east along the park, back to the river. Keep it.

One honest change of place: in reality Wat Phnom lies about 1 km south of the bridgehead (approximate); in the game it is just north-west. The order on the lap is right, so nobody will mind.

### 3.3 Proposed centre line [D]

Small edit of the present points. Outbound bridge moves north beside the return bridge (34 m apart), so the quay gets longer; the south bend moves 30 m south to give the monument a real roundabout.

```
[45,0,78],[46,0,20],[47,0,-45],[52,0,-104],[76,2,-146],[112,5,-160],[150,7,-160],[190,5,-160],
[222,2,-150],[254,0,-140],[284,0,-158],[290,0,-190],[266,0,-216],[232,1,-214],[198,4,-198],
[150,7,-194],[112,5,-194],[72,2,-196],[32,0,-210],[5,0,-252],[-40,0,-278],[-82,0,-258],[-90,0,-210],
[-86,0,-130],[-83,0,-55],[-82,0,20],[-86,0,80],[-66,0,124],[-22,0,138],[22,0,122]
```

Checked with the same Catmull-Rom curve: length 1450 m (now 1280), smallest radius 24 m (now 15), steepest grade 9.7 % (now 11.5 %). Not driven yet.

Give the river room: left bank x 75, right bank x 195 as now, but **end the east land at a round tip near z = −10** and open the water to the south-east.

| Landmark | Centre (x, z) | Seen from |
|---|---|---|
| Chan Chhaya (front faces +x) | (0, −16) | left, 3 to 8 % |
| Victory Gate / Throne Hall | (12, 16) / (−28, 16) | left, 1 to 6 % |
| Silver Pagoda group | (−26, 50) | left, 0 to 3 % |
| Dorngkeu shrine | (67, −30) | right, 7 % |
| **National Museum** (front faces +x), 34 m wide | (−34, −58) | left across the lawn, best at 7 to 10 % |
| Lawn in front of it, kept open | x −14 to 34, z −40 to −64 | left, 7 to 9.5 % |
| **Wat Ounalom**, gate at x 28 | (12, −98) | left, 11 to 12.5 % |
| White hotel on the tip | (236, −30) | right, over the water, 0 to 12 % |
| **Gold-coloured tower** | (−260, 110) | right, 80 to 86 % |
| **Peninsula towers**, 5 to 7 | around (330, −300) | right front from the grid; left front at 17 to 24 % |
| Wat Phnom hill, radius 30 | (−40, −228) | ahead 48 %, left 52 to 67 % |
| Clock, turned to the south-west | (−60, −204) | left, 65 to 68 % |
| **Shrine of Yeay Penh** | (−114, −190) | right, 66 to 69 % |
| Central Market, scale 0.6 | (−150, −66) | right, 74 to 79 % |
| Skyline group | (−260 to −330, −240 to −120) | ahead, 41 to 52 % |
| Independence Monument, island radius 20 | (−46, 88) | ahead from 72 %, left 85 to 91 % |
| Sihanouk memorial | (−6, 102) | left, 93 to 96 % |
| **Koh Pich tower group** (a bulge of the west bank, south-east; keep open water between it and the hotel) | around (150, 300) | dead ahead 90 %, right front 93 to 96 % |

### 3.4 The lap, 0 to 100 %

| Lap | Left | Right | Feeling |
|---|---|---|---|
| Grid, 97 to 0 % | palace corner, wall, round trees | flags, palms, parapet, open water, hotel on the tip | the postcard: test this frame first |
| 0 to 8 % | lawn with pigeons, white lamps, Victory Gate, Throne Hall spire with white faces above the wall, **Chan Chhaya** | promenade, shrine at 7 %, people sitting on the parapet, cruise boats | royal, open, slow colours |
| 7 to 10 % | the lawn opens: **red roofs of the National Museum** behind it, pigeons, families sitting on mats (general knowledge, no photo) | promenade goes on: palms, balloon seller, exercise group | one last open view |
| 10 to 15 % | **balcony shophouse row in two blocks**: 5 houses (z −66 to −86), then **the gate and roof of Wat Ounalom** (z −90 to −106), then 7 to 14 houses (z −110 north as far as the ramps allow), awnings, remork rank, 1960s corner with cables at the end | palms, noodle carts, cruise boats | loud and close, with one quiet gate in the middle |
| 14 to 17 % | night market: strings of bulbs, red and blue tents, cane press, skewer grills; dirt under the ramp | round pier with the spiral stair | |
| 17 to 26 % | the twin bridge 34 m away with its curved underside | south: whole city front, palace spires, river mouth | the big view |
| 26 to 41 % | roundabout garden with sugar palms, umbrellas with fruit | low houses, stalls, then the river again and the city | green, quiet |
| 41 to 50 % | city skyline ahead with Vattanac; the south bridge on the left with its pipe and rust | upstream river, fishing boats | sunset ahead: sun low on the left front |
| 50 to 56 % | **east stair of Wat Phnom with the nagas**, sellers, name stone | post office front, trees | arrive under big trees |
| 56 to 66 % | round the wooded hill, stupa above | yellow villas, white fence | dappled shade |
| 65 to 69 % | **the clock and the flag row** | **shrine of Yeay Penh** on its paved square, blue street plate, green direction sign | wide |
| 68 to 85 % | Norodom: white fences, trees, yellow villas; palace roofs far behind | gap at 74 to 79 % with **Central Market**, cyclos, umbrellas; offices | dead straight, **monument grows at the end of the street** |
| 85 to 92 % | round the **Independence Monument**, lion on the lawn | red-tile roofs, cafes, brick walk with diamonds | counter-clockwise sweep |
| 92 to 97 % | park, memorial pavilion, double lamps | low houses with purple and red roofs, trees; **the tall Koh Pich towers behind them** | wide and calm |
| 97 to 100 % | palace wall again | the river opens | home |

If the road plan may not be changed: keep the points, but still pull the outbound deck north if possible, put the monument at (−31, 58) with a radius-18 island, and move the palace to z −50 to 28.

Start gate [D]: copy the seasonal street arch at Wat Phnom [18]: two gold lattice pillars, a green beam, painted flowers, ភ្នំពេញ in the middle. City people see such arches at every New Year. Replaces the race gantry.

---

## 4. Roadside life and small things

Vehicles and people never block the racing line; they stand on the shoulder, or move in the background lane behind the kerb.

| Thing | Size | Colours | Where, how many |
|---|---|---|---|
| **Motorbikes** (110 to 125 cc) | 1.9 x 0.7 x 1.1 m | red, black, blue, silver | parked in tight rows of 6 to 12 at 60 degrees on every pavement; 20 moving. Half of all traffic must be these |
| **Helmets** | | white, black, pink, open-face | every rider AND passenger: law for passengers since 2016 [S] |
| **Remork** | see spec-life 2.1 | red or orange body with yellow line, grey, black or green flat roof with a long front visor | ranks of 5 to 8: palace, quay, market [11] |
| **App three-wheeler** [33] | about 2.7 x 1.3 x 1.7 m; only the height is published | **white** body, black or dark-brown soft hood, black windscreen rubber, a small front wheel in a white mudguard; also red-and-white, dark red, green, blue, yellow [42] | on the one street photo of 2026 there are more of them than remorks [42]; one every 40 m. No app logos or their stripes: leave the panels plain |
| **Cyclo** [24] | 2.4 m | dark blue or green, white hood | 3 resting at the market, 1 near the palace |
| Cars | | silver and white saloons, black and gold big SUVs, white vans | parked on Norodom and the quay |
| Delivery trike [31] | 2.6 m | white sheet-metal tray | 2 |
| Delivery motorbike | | sky-blue or green box | 3 |
| **Cable bundle** [31][32] | 20 to 60 black lines in a 0.3 to 0.6 m thick rope, sagging 1 m between poles 30 m apart, coils and loose ends, grey meter boxes 0.4 m | black `#15151a` | side streets, the end of the quay row, market edge. **Not** on the quay front, not at the palace. Their shadow net on the asphalt is as typical as the cables |
| Poles | square concrete 9 m, or green steel lattice | `#b5b0a4` | carry stickers with phone numbers (invented) |
| Market umbrella | 2.5 m | green, faded red, blue-yellow panels | all stalls |
| Plastic stools and tables | 0.3 m | red, blue | noodle stalls, 6 to 10 |
| **Cane press** [34] | steel cart 1.2 m with a big flywheel, bundle of peeled cane, bowl of limes, ice box | steel, orange box | quay 11 %, night market |
| Skewer and noodle carts | glass box, light tube | white, stainless | night market, quay |
| Lotus sellers | buds with folded petals, tied in tens, buckets | green, pink, white | shrine, Wat Phnom |
| Caged small birds for release | | | leave out: animal welfare |
| Balloon seller | 2.5 m bunch | bright | palace lawn, evening |
| Exercise group | 12 to 20 people in rows, loudspeaker | bright shirts | promenade, morning and evening [S for morning] |
| Monks with umbrellas | in pairs | orange `#e07a1c` | Wat Phnom, promenade. Walk on the pavement only |
| Spirit house | 0.6 m on a post | gold, red, white | one in front of every third shop, inside at floor level a small red one with incense |
| Pigeons | | | palace lawn 60 to 100, shrine roof, monument |
| Building with green net | 30 to 80 m | `#2f8a63` | skyline, 3 |

**Small things a local will smile at** (1, 4, 5, 7, 8 and 9 rest on the photos; 2, 3 and 6 are general knowledge):
1. The clock on the hill shows the real time.
2. The driver asleep in his own remork (hammock across the seats).
3. A family of four on one motorbike, all with helmets.
4. Trunks painted white at the foot.
5. A white dove among the grey pigeons on the palace road [01].
6. Table fan and television in the coffee shop, everyone in chairs facing the street.
7. Meter boxes on a pole half swallowed by leaves [32].
8. Water hyacinth drifting the right way for the month.
9. The bare flagpole and scaffolding: something is always being repaired.
10. The road sign `សូមពាក់មួកសុវត្ថិភាព` from spec-life 6.3 no. 46 next to the start.

**Road**: asphalt `#6a6e72` dry (seen `#555557` to `#777f81`), smooth on the quay and Norodom, patched near the market; white lane dashes 2.5 m; **double yellow centre line** (a third yellow or white line on the palace road); zebra crossings; white-painted kerb at palace and monument; yellow/black at corners. Dust line `#b9a88c` along the kerb. No red earth in the city centre, except under the bridge.

---

## 5. Light and air

### 5.1 Recommended: cool season, early December, about 16:50, lamps already on

| Setting | Value |
|---|---|
| Sun for the sky dome | azimuth 244 degrees (WSW), 9 degrees high: `[-0.89, 0.16, 0.43]` (calculated for 11.56 N, 104.92 E; sunset about 17:33) |
| Key light for shadows | same compass direction, lifted to 25 degrees: `[-0.81, 0.42, 0.40]`, colour `#ffd9a6` |
| Sky top / middle / horizon | `#5f93c9` / `#b9cdd6` / `#f6cfa0`, thin peach band only near the sun; seen at dusk `#90aaa8`, `#d9d6c3`, `#f2b697` [35] |
| Clouds | few, broken, grey-blue below, cream above [08][13] (both taken 24 and 25 November, 15:40 to 16:15) |
| Fog | `#dcd3c2`, far 900 |
| Fill | strong cool sky from the east and above, warm bounce from the paving; hemisphere sky `#cfe0f2`, ground `#c9ab86` |
| Lamps | palace bulbs `#ffd890`, shop tubes `#f4f7ff`, night-market bulbs `#ffcf7a` |

**Why**: days about 31 degrees, dry wind, rain over; the whole city comes to the riverside at this hour to walk, eat and sit on the parapet. The breeze season is the best time of the year.

**The trap**: the palace front and the quay fronts face EAST. At sunset they are in shade. Without help the hero buildings go dark brown, which is exactly the fault of the present screenshot. Three true remedies together: strong sky fill, the bulbs and floodlights on the palace, lit shop fronts. The sky stays blue overhead. Not purple, not burnt orange.

### 5.2 Alternative: the same day at 07:00

Sun `[0.88, 0.20, 0.42]`, light `#ffe3b0`, sky `#6fa3da` to `#e9e2cf`. Palace and shophouses shine in full gold [09], the river glitters on the right, exercise groups and noodle breakfasts. It gives the truest colours for the least work. If the evening version still looks dull after one round, switch to this one.

Avoid noon, heavy smog, and stars.

### 5.3 The Water Festival

The festival (full moon of the month Kadeuk, November) is the capital's greatest event: painted boats with dozens of paddlers racing in front of the palace, lit floats at night. **But the celebrations in Phnom Penh were cancelled in 2025 and again for 23 to 25 November 2026** because of the border situation and displaced families [S]. So: do not make it the premise of the course. An ordinary evening is always true. If wanted, one long boat with a training crew on the river is enough, or an option switch.

---

## 6. Written words

Rule: only these strings, copied from here, set in a real Khmer font with shaping (list in spec-life 6.2). Never let a generator draw Khmer. One Khmer reader should look at the screenshots before release.

| Khmer | Meaning | Seen or written where | Large? |
|---|---|---|---|
| ភ្នំពេញ | Phnom Penh | number plates; en and km.wikipedia | **yes**, start arch |
| រាជធានីភ្នំពេញ | Phnom Penh Capital | en.wikipedia | yes |
| ផ្សារធំថ្មី | Central Market (New Grand Market) | the blue letters on the building [26]; wikipedia | **yes**, blue metal letters |
| វិមានឯករាជ្យ | Independence Monument | road sign [22]; wikipedia | yes |
| ម.វិថី ព្រះនរោត្តម | Preah Norodom Blvd. (short form on the sign) | road sign [22] | yes |
| មហាវិថីព្រះនរោត្តម | Preah Norodom Boulevard, in full | wikipedia | yes |
| តីរវិថីព្រះស៊ីសុវត្ថិ | Preah Sisowath Quay | wikipedia | yes |
| ប្រៃសណីយ៍ក្រុង | Municipal Post Office | road sign [22] | yes |
| ប្រៃសណីយ៍ កម្ពុជា | Cambodia Post | board on the building [23] | on the post office only |
| ធនាគារជាតិ | National Bank | road sign [22] | small |
| វត្តភ្នំ | Wat Phnom | wikipedia; name stone [19] | yes |
| រមណីយដ្ឋាន ប្រវត្តិសាស្ត្រវត្តភ្នំ | Wat Phnom Historical Site | name stone at the stair [19], my reading with the English line below it | on the stone |
| ស្ពានជ្រោយចង្វារ | Chroy Changvar Bridge | title of the km.wikipedia article | yes, green sign |
| ស្ពានមិត្តភាពកម្ពុជា-ជប៉ុន | Cambodia–Japan Friendship Bridge | road gantry [44], where a hyphen stands before the last word; km.wikipedia writes it without | gantry sign before the south bridge, with an arrow |
| ជ្រោយចង្វារ | Chroy Changvar (district) | en.wikipedia | yes |
| ដូនពេញ | Doun Penh (district) | km.wikipedia | small |
| រុក្ខវិថី ដូនពេញ | Daun Penh Ave (92) | blue street plate at Wat Phnom [43] | **yes**, street plate: white on blue `#2f62c8`, English line under it, grey post |
| បន្ថយល្បឿន | SLOW DOWN | round blue sign [43] | yes, before a bend |
| សារមន្ទីរជាតិ | National Museum | OpenStreetMap | brown sign |
| វត្តឧណ្ណាលោម | Wat Ounalom | OpenStreetMap | on the gate, small |
| រូបសំណាកដូនពេញ | Statue of Daun Penh | OpenStreetMap | small sign |
| មហាវិថី ព្រះសីហនុ | Preah Sihanouk Boulevard | OpenStreetMap | street plate at the monument |
| ផ្សាររាត្រី | Night Market | OpenStreetMap | **yes**, board at 14 % |
| ព្រះបរមរាជវាំង | Royal Palace | km.wikipedia | on a brown sign, not on the wall |
| សៀមរាប · កំពង់ចាម · បាត់ដំបង | Siem Reap, Kampong Cham, Battambang | green roundabout sign [18]; spelling from wikipedia "Provinces of Cambodia" | yes, direction sign |

**Two ready-made signs**
- *Norodom sign* [22]: white panel, black text `ម.វិថី ព្រះនរោត្តម` / `Preah Norodom Blvd.`; two green panels: arrow left `ប្រៃសណីយ៍ក្រុង` / `Municipal Post Office`, arrow up `ធនាគារជាតិ` / `National Bank`; one grey panel: arrow up `វិមានឯករាជ្យ` / `Independence Monument`. Green `#2f7a58`, grey `#7a7a80`. It stands at the south foot of Wat Phnom, so at 67 % it is true to the letter.
- *Roundabout sign* [18]: dark green `#1a6e58`, white rim, white ring with arrows; Siem Reap with road number 6, Kampong Cham with 7, Battambang with 5.

Shop boards: use spec-life 6.3 (pharmacy, coffee, noodle soup, haircut, sugar-cane juice and others).

Not safe: the long names of the Throne Hall and Chan Chhaya have two spellings in circulation (ព្រះទីន័ង / ព្រះទីនាំង). Leave them out. Leave out advertising text and shop names from the photos. Drop the Japanese and English board on the bridge.

---

## 7. Do not

1. **No arch, tower or cable on the Chroy Changvar bridges.**
2. No joke, crash effect or packed crowd on a bridge: in November 2010 about 350 people died in a crush on a footbridge at the Water Festival.
3. No items, ramps, boosts or advertising on the palace, the shrine, Wat Phnom, the royal memorial or the monument plinth. Karts pass by, never through.
4. No royal portraits, no caricature of kings, monks or Buddha images. No Buddha head as decoration. Leave out the shrines' inner images.
5. No walking elephant, no caged birds, no begging children, no rubbish as humour.
6. No genocide sites, no weapons, no gun monument at the peninsula roundabout, no police scenes.
7. **Flags**: draw the national flag exactly (spec-life 2.17). On the quay the real row shows many countries; in the game make every second flag Cambodian and pick friendly, distant countries for the rest (for example Japan, France, Australia). No flags of neighbours now, and none that is half-drawn or upside down.
8. No neighbour's forms: no long-tailed three-wheelers with chrome, no bird-headed roof ends, no fully gilded bell stupas, no conical hats as a rule, no red lantern street, no other script.
9. No Angkor face towers in the city. The only faces are the small white ones on the Throne Hall spire. No political monuments, although some stand near this lap: leave out the friendship monument in the southern park, the memorial stupas and the parks and statues of politicians.
10. No real brands, app logos, phone numbers or hotel names.
11. No left-hand traffic, no clockwise roundabout.
12. No blue river, no beach, no palm-hut style.

---

## 8. Sources

- Bridges: JICA preparatory survey 2016, side view on report page 75: https://openjicareport.jica.go.jp/pdf/12270922_01.pdf · JICA evaluation 2023: https://www2.jica.go.jp/en/evaluation/pdf/2023_1560900_4_f.pdf · https://en.wikipedia.org/wiki/Chroy_Changvar_Bridge · https://en.wikipedia.org/wiki/List_of_bridges_in_Cambodia · https://km.wikipedia.org/wiki/ស្ពានជ្រោយចង្វារ
- Palace: https://en.wikipedia.org/wiki/Royal_Palace_of_Cambodia · https://km.wikipedia.org/wiki/ព្រះបរមរាជវាំងកម្ពុជា · dates of Chan Chhaya also from a search extract of canbypublications.com (page itself blocked)
- Monument and memorial: https://en.wikipedia.org/wiki/Independence_Monument_(Cambodia) · https://en.wikipedia.org/wiki/Norodom_Sihanouk_Memorial · https://www.phnompenhpost.com/national/sihanouk-statue-inaugurated (search extract)
- Wat Phnom: https://en.wikipedia.org/wiki/Wat_Phnom · https://atlasobscura.com/places/wat-phnom · clock: https://www.waymarking.com/waymarks/wmE9E3_Ginormous_Floral_Clock_Phnom_Penh_Cambodia
- Elephant Sambo: https://www.thestar.com.my/aseanplus/aseanplus-news/2023/10/20/famous-cambodian-elephant-sambo-dies-after-9-years-of-retirement (search extract)
- Market: https://en.wikipedia.org/wiki/Central_Market_(Phnom_Penh) · https://structurae.net/structures/phnom-penh-central-market
- Streets, tower, festival: https://en.wikipedia.org/wiki/Norodom_Boulevard · https://en.wikipedia.org/wiki/Sisowath_Quay · https://en.wikipedia.org/wiki/Vattanac_Capital · https://en.wikipedia.org/wiki/Bon_Om_Touk · provinces: https://en.wikipedia.org/wiki/Provinces_of_Cambodia
- Festival cancelled in 2026: news item of 2 July 2026, read on a regional newspaper's site (address left out here because of the project's naming rule); the headline at https://www.cambodianess.com/index.php/article/water-festival-in-phnom-penh-canceled-provinces-to-celebrate-as-usual agrees (page itself blocked)
- Traffic rules: https://movetocambodia.com/expat-life/road-rules-in-cambodia/ · three-wheeler height: Bajaj brochure for Cambodia, https://www.bajajauto.com/en-kh/-/media/globalbajajauto/common-media/brochure/3wheelers/bajaj-re-4s-lpg-with-door-brochure.pdf
- Riverside mornings: search extracts of theculturetrip.com and worldtravelguide.net

### Not verified

1. Paint colour of the Japanese bridge since the 2019 renovation. My photos are from 2009 to 2016.
2. Exact width and number of lanes of the northern bridge (the sources disagree: 2 or 4) and the exact gap between the two. The direction of traffic is settled, see 2.7.
3. Published size of Chan Chhaya, the Victory Gate and the Silver Pagoda stupas: mine are measured on photos.
4. Length of the market arms, size of the monument island, size of the nagas at Wat Phnom: also from photos.
5. Number of nagas on the monument (100 appears only in travel listings).
6. The share of each three-wheeler colour today.
7. Which flags hang on the quay this year, and the present state of benches and bins.
8. How the palace is lit in 2026: the bulb photo is from 2007, bulbs on the wall also from 2016 and in the daylight photo [06].
9. The proposed centre line was only checked by calculation, not driven.
10. True size of the National Museum front and of the Yeay Penh shrine; material of the statue (it looks like dark bronze or black stone); its opening year (one blog report says 2008, a text about Lady Penh mentions a statue of the 1990s, perhaps another one).
11. The list of tallest towers changes every year; a tower of about 265 m is listed as new tallest in 2026 (one web list), place and shape not checked, so it is not modelled.

### Where this differs from spec-life

Settled by the checker: spec-life now follows this file (royal palms on the quay, ordinary evening instead of the festival, monument at 85 to 92 %, every second flag Cambodian).

---

## Checked

Second reader's pass, December 2026: photos opened again, places and one-way streets compared with OpenStreetMap, facts with several web pages, Khmer strings: the ones on photos [19], [22], [23], [26], [43] and [44] compared letter by letter with enlarged photos, the place names with the map; all of them tested for hidden or wrongly ordered characters and drawn in Chromium with Moul, Battambang and Siemreap (Open Font License). Strings that rest on Wikipedia alone (Sisowath Quay, the districts, the provinces) passed that test only. Photos [36] to [45] are new; `phnompenh/index.md` lists them.

**Changed**

| Where | Old | New | Evidence |
|---|---|---|---|
| 1, 2.15, 3.3, 3.4 | National Museum missing | added, left at 7 to 10 % | map 11.56545 N 104.92926 E, just north of the palace; en.wikipedia; photo [36] |
| 1, 2.16, 3.3, 3.4 | Wat Ounalom missing, quay row "unbroken" | gate and roof added; row now in two blocks | map 11.56795 N 104.92988 E; photos [38], spec-life 24 |
| 1, 2.17, 3.3, 3.4 | shrine of Yeay Penh missing | added, right at 66 to 69 % | map 11.57470 N 104.92257 E; photo [37] of 4 March 2018; opening date from ki-media.blogspot.com May 2008 |
| 1, 2.8, 2.14 | skyline of 2015 to 2022: Vattanac, Canadia, Phnom Penh Tower | + Koh Pich group, peninsula towers, gold tower | en.wikipedia "List of tallest buildings in Cambodia"; photos [39] Nov 2022, [40][41] March 2026, [45] May 2024 |
| 2.1 | horns: 3 each side + 1 | 4 each side + 1 | counted on [01] and [02] |
| 2.7 | direction of traffic unknown | south bridge out of the city, north bridge into the city | one-way tags in OpenStreetMap; matches the lap |
| 2.9 | about 12 flags; "small stone relief" | about 18 flags; memorial of King Sisowath | counted on [21]; en.wikipedia "Wat Phnom" |
| 4 | red diamond on three-wheelers; white most common | plain panels; more colours | [42] (11 March 2026); a coloured emblem would copy a ride firm |
| 6 | bridge name without hyphen, no street plate | name as on the gantry; 7 more strings | photos [43] (Nov 2013) and [44] (June 2015); OpenStreetMap name:km |
| 7 | political monuments not mentioned | named as left out | map: they stand beside the park strip |

**Checked and right:** order Silver Pagoda, Throne Hall and Victory Gate, Chan Chhaya from south to north with the river to the east; pavilion proportions, 6 columns and 5 windows each side, three roof steps; 8 front columns and white faces of the Throne Hall; monument with five naga terraces, dark chocolate red, sky through the doorway, counter-clockwise roundabout; memorial east of it on the axis, 27 m, October 2013; seven-headed cream nagas on maroon at Wat Phnom; market plan as an X, blue letters with three bars each side; Vattanac with the platform to the west; both bridges without anything above the deck; Water Festival in the capital cancelled in 2025 and 2026; no broken Khmer string.

**Still open:** see "Not verified".

**Final ten-second list**
1. Chan Chhaya: open yellow pavilion ON the palace wall, thin gold spire, orange roof panels framed in dark green, lawn with pigeons.
2. Cream palace wall with fat white leaf merlons.
3. Promenade: royal palms, flag poles, low terracotta parapet, wide brown river, white hotel on the point.
4. Traffic: motorbikes everywhere, white and red three-wheelers, remorks, SUVs.
5. Red roofs of the National Museum over the lawn, then the gate of Wat Ounalom between balcony shophouses with Khmer signs and cables.
6. Independence Monument, dark chocolate red, in the middle of its roundabout.
7. Wat Phnom: ringed white stupa over a wood, naga stair, clock, shrine of Yeay Penh.
8. Central Market: stepped cream dome, blue letters ផ្សារធំថ្មី.
9. Today's skyline: Vattanac's curve and the tall Koh Pich group with its bridged twin towers.
10. Two long flat bridges side by side, nothing above the deck.
