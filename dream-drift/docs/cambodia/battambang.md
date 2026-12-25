# Battambang course: reference spec

For the rebuild of `js/courses/battambang.js`. Photos: `battambang/NN-*.jpg` (sources and licences in `battambang/index.md`), quoted as [NN]. Numbers 03 04 05 06 08 10 11 12 17 18 20 21 28 30 31 32 35 39 42 43 44 45 48 50 52-56 60 62 64 65 67 69 70 72 73 are in `battambang/_more/`.
**Read `spec-life.md` first**: remorks, petrol racks, stools, spirit houses, krama, people, poles, wat gates, road signs, fonts are drawn there and not repeated. Where the two differ, this file wins for Battambang (one real difference: the side the town stands on, see 3).
Marks: **[M]** measured on a photo or on OpenStreetMap; **[S]** stated by a written source (list in 9); **[E]** my estimate; **[D]** design decision, not a fact. Hex: "seen" = sampled from a photo, "use" = cleaned value for the game. Dimensions are real metres; scale people, vehicles and stalls together by 1.2 to 1.3 if they look lost beside the 17 m road.

---

## 1. The ten-second test

In order. A person from Battambang names the town from item 1 alone, and from 2 + 3 together without it.

1. **Ta Dambong (Dambang Kranhoung)**: jet-black seated man, gold crown, red cloth, black stick lying level across the chest, both hands holding a gold bowl, on a pale lotus pedestal [01][02]. No other town has him.
2. **Phsar Nat**: yellow market like a stepped pyramid of long flat eaves, with a slim white clock tower [33][47].
3. **Street 1**: low yellow shophouses with arched green shutters on one side, the **Sangker river** with grass banks and trees on the other [07][46].
4. **The bamboo train (norry)**: a bare bamboo raft on two loose axles, bright woven mats, a small engine at the back [13][14][15].
5. **The white flat-roofed station whose clock stands at 8:02** [27][29].
6. **Sugar palms**: tall black trunks with a dense ball on top, in loose crowds over rice [58][34].
7. **Golden rice at harvest**, straw, rice drying on blue tarpaulins at the road edge [26][65][68]. The province is called the rice bowl of Cambodia [S: Wikipedia].
8. **Phnom Sampov**: one long wooded rock with a cliff end and two gold spires, alone on a flat plain [51][34].
9. **Houses on stilts with life under them**, red earth shoulder, white humped cows, water jars [24][61][71].
10. **Khmer letters** on every board, first of all `បាត់ដំបង` [22][27].

Must be visible **on the starting grid**: 2, 3, 5 and 10. The present first frame shows none of them.

---

## 2. Modelling sheets

### 2.1 Ta Dambong statue [01][02] (+03 04 05)
The heart of the course. The town is named after the lost stick of this legendary cowherd king ("bat dambang" = lost stick) [S].

- **Pose**: kneels, sitting back on his heels, knees spread very wide; no shins or feet visible in front, the soles visible from behind; faces straight ahead. Strict left-right symmetry except the stick.
- **Size**: written sources say 10 m and 11 m in all [S]; from the man standing by the pedestal in [02] I get about 8 m [M, rough]. A Khmer paper gives the statue 6.5 m; with pedestal and rock about 10 m. Build 11 m [D]: rock base 0.5, pedestal 3.2, figure 7.3.
- **Proportions** (figure height with crown = 1.00) [M on 02]:

| Part | Size | Part | Size |
|---|---|---|---|
| knee to knee | 1.05 | head with crown, to the chin | 0.29 |
| elbow to elbow | 0.70 | crown alone | 0.08 |
| stick length | 0.98 | stick thickness | 0.06, at chin-to-shoulder height (0.65 up) |
| bowl | 0.23 wide, 0.26 high | pedestal rim | 1.55 wide |
| pedestal drum | 1.12 wide | pedestal height | 0.45 to 0.50 |

- **Head**: long face, broad cheekbones; wide-open white eyes with black pupils and a thin white rim, looking forward; arched brows; thin moustache turned down at the ends, short chin beard; full red lips; long ear lobes to the jaw. Serious, not angry, not comic.
- **Crown**: open band low on the forehead, two rows of small gold flame leaves, highest in the middle.
- **Stick**: black, slightly tapered. The half on his right hand side (left in the picture) is smooth with two gold collars and a rounded tip; the other half is carved with a **spiral groove** of about 7 turns and is cut square.
- **Bowl**: gold footed bowl (deep cup with lotus-leaf relief, thin stem, wide foot) held in both hands **in front of** the stick. Fingers wrap the stem.
- **Gold**: armband above each elbow, one broad bracelet each side, belt with a round flower buckle, belt flaps hanging in a V, border along the cloth above the knees.
- **Cloth**: deep red, ends above the knees, pulled tight over the thighs with fine vertical pleats; a stiff red fan shape rises above the belt at the navel; gold-edged front panel between the legs. Chest, arms, knees, feet bare.
- **Pedestal, top to bottom**: rim ring of small four-petal flowers in a chain; wide bowl of 20 to 24 upright lotus petals, each with a curl inside, flaring 0.22 of the figure height beyond the drum; ring of beads; drum with a diamond lattice and a flower in each diamond; two thin mouldings; low mound of rough white rocks.
- **Colours**: skin seen `#18171B`, use `#1B1A20` with roughness 0.35 so the sun makes blue-white edges; cloth seen `#8D3334` under cloud, use `#B02A2A`; gold seen `#BEB473`, use `#D9A93A`, metalness 0.5; lips `#A83A34`; pedestal seen `#909189` in shade, use `#D9D8CC` with green-grey dirt in the grooves.
- **Around it**: ring pavement painted in broad radial bands of ochre `#C99A3A` and brick red `#A8403C`; long low offering table on red legs; hands of bananas, coconuts with pink lotus buds, stacks of red, blue and white plates, incense, vases; one big yellow umbrella (no brand); ring of clipped hedge `#4B6B2A`, trees cut to balls, cone cypresses; motorbikes and one family praying.
- **Reads at 60 m as**: black triangle + red band + gold dot + white dish. Check the silhouette in one flat colour first.
- **Usually wrong** (and wrong now): stick held upright; no crown; no bowl; dark brown instead of black; standing; a plain drum. Also wrong: a crossed-leg meditating Buddha pose, hands in the lap, eyes closed.

### 2.2 Phsar Nat, the market [33][47] (+30 31 32)
- **Plan**: two long halls end to end on one axis at right angles to the river, between Street 1 and Street 3. Outlines on the map: **107 x 43 m** and **82 x 41 m**, whole site about 220 x 77 m [M, OSM]. Art deco concrete, built in 1936 [S: Wikipedia].
- **For the game**: one hall at reduced length, **60 (long) x 24 (wide) x 14 m (top eave)** [D], gable end towards the road.
- **The end wall is a stepped pyramid of 5 tiers** [M on 33]. Each tier is the same sandwich:
  1. yellow wall band 0.5 m;
  2. strip of dark horizontal louvres in groups of 3, yellow posts between;
  3. **thin flat concrete slab, 12 cm thick, sticking out 1.2 to 1.5 m** and running round the corners.
  Tier widths, bottom to top, about 1.00 / 0.84 / 0.68 / 0.50 / 0.26 of the hall width [E]. The top box is taller and has one 4-part window.
- **Long side**: the top box runs the full length as a clerestory with 25 to 30 louvre groups; below it a wide, shallow roof (15 to 18 degrees) of grey-brown corrugated sheets, then one more yellow band, then a grey sheet-metal fascia over the stalls. The far end steps down as the near end does.
- **Tower**: free white square shaft on the axis at the east (river) end of the eastern hall. Foot about 5 x 5 m, stepping in at the ridge; from ridge to cap 2.8 times its width; flat cap slab sticking out 0.6 m, with a small stepped box on it; **clock: 12 short black strokes in a ring, no numerals**, no hands (confirmed); under it 3 tall black slots; lower down groups of 3 short slots; on the cap a tapering mast 1.8 times the shaft width with a small flag. Total 28 to 30 m [E].
- **Other end**: instead of a tower, a flat yellow pylon standing out from the middle of the gable with a square white clock panel [47].
- **Skirt of stalls**, 3 to 5 m deep all round, hides the ground floor completely: rusty and blue sheet roofs at mixed heights, patched tarpaulins, striped red/green/white fascia, bamboo mats.
- **Colours**: yellow seen in sun `#F2D691` to `#EDC789`, use `#E3BE5A`; slab edges `#C9B68C` with black streaks below; louvres `#4E3A2C`; long roof `#A89A84`; metal fascia `#8C959E`; tower `#F2ECE1` with grey streaks `#ABA096`.
- **In front**: large round baskets `#B98F52` heaped with **green-skinned oranges** `#6F8A2C` with leaves on [47] (the province is famous for them), dried fish and sausages on strings, flower stall, blue stools `#2A62B8`, 10 to 15 motorbikes parked nose in, carrying poles, hand carts.
- **Usually wrong**: modelled on Phnom Penh's domed central market; round arches; pagoda roof; tower with pointed top; clean stalls.

### 2.3 The railway station [27][29] (+28)
- **Plan**: about **56 x 19 m** [M, OSM], long front facing east to the town, tracks behind (west). It is 500 m west of the river in reality.
- **Centre block**: 22 m wide, 7.5 m high [M by door height, plus or minus 0.7], plain white box, flat parapet, no cornice. On its front, one row at two-thirds height: **6 louvre groups + round clock + 6 louvre groups**. Each group = 5 horizontal slots, 0.9 x 1.2 m.
- **Wings**: 17 m each, 4.5 m high, flat parapet, small square vent holes near the top, then window / door / window / window / door with thin shutters.
- **Canopy**: thin flat slab 24 m wide, 2.5 m deep, 4 m up, on **curved concrete brackets** that grow out of the wall like quarter arches. Its edge is a 0.35 m coloured band which continues along the wings.
- **Ground floor middle**: two wide openings with folding metal gates (3.8 x 3 m), each flanked by a tall **pierced screen of concrete rings** (about 4 rings wide, 10 high).
- **Dado**: 1.1 m of grey-brown stone blocks `#8F846C`.
- **Clock**: 1.4 m across, white face, black numerals 1 to 12, deep green rim `#509176`, black hands: **short hand on 8, long hand just past 12 = 8:02** [29][S].
- **Board**: blue `#2A4FB0`, 3.6 x 1.3 m, scalloped white border, white Khmer only: `បាត់ដំបង` [27].
- **Two paint states, choose one**:

| | 2010s (every photo people know) [27] | Since the reopening, seen December 2024 [viewed, 9] |
|---|---|---|
| canopy band | teal, seen `#3FA7AA`, use `#2FA39B` | royal/navy blue `#22357E` |
| below the canopy | white, stone dado | blue walls, thin yellow line, red dado `#A3222C` |
| board | blue, Khmer only | navy, Khmer + BATTAMBANG RAILWAY STATION |
| clock | there, 8:02 | **taken down, only a faint ring left** |

  **Recommendation [D]: the 2010s white and teal look with the clock.** It is the picture in local memory, it is prettier, and it is honest as a whole; putting the clock on the new paint would be a mixture that never existed. The present train may still stand at the platform. If the owner prefers "today", use column 2 without the clock.
- **Forecourt**: big, almost empty, worn asphalt and gravel `#A79A88`, flagpole 9 m on a small round step, red and white kerb, 4 remorks, 1 noodle cart, a sleeping dog. Behind: raised platform with a flat concrete roof on Y-posts, old goods sheds with rusty roofs, grass between spare tracks.
- **Usually wrong** (and wrong now): yellow walls, red tiled roofs, gables, a "colonial" tower, Latin serif lettering.

### 2.4 The bamboo train, norry `ណូរី` [13][14][15][16][19] (+17 18 20 21)
Six loose parts. It is taken to pieces in under a minute, and that must be visible in the model.
1. **Deck**: about **1.8 x 3.0 m** (6 x 10 feet [S]), 0.45 m above the rail. Frame of two long and three cross timbers 8 x 12 cm, old paint in blue `#29538C`, red, yellow, white, all worn. On it split bamboo slats 3 to 4 cm wide with 1 cm gaps, running **lengthwise**, grey-straw seen `#BAA68B`, use `#C4AE86`, slightly wavy.
2. **End rails**: a low wooden goal shape at front and back, 0.45 m high; some have a row of turned spindles in red and yellow.
3. **Two axles**: like barbells. Shaft 6 cm, two small flanged wheels 0.28 m across, rusty with bright treads; gauge 1.0 m, so the deck overhangs the rails by 0.4 m each side. **The deck only rests on them**: two notched blocks under the frame sit on each axle. No bogie, no springs, no couplings.
4. **Engine**: single cylinder, size of a rice-mill motor, 0.6 x 0.45 x 0.5 m, on the deck at the rear left: teal `#4FB0AC` [14][16] or orange-red `#C4431F` [19]; silver tank; pull rope; belt down through a slot to the rear axle.
5. **Driver** squats or sits at the back beside the engine; brake = wooden lever pressing on the wheels.
6. **Mats and cushions**: woven plastic mats in stripes of yellow/green/red/purple with fringe, flat pink or flowered cushions. Passengers sit cross-legged or with legs out, no seats, shoes off at the edge.
- **New line near Phnom Banan** (opened 2018, about 20 km south [S]) [19]: green steel frame `#3F7A4B`, two low black padded benches, black hoop bumper, small number plate red `28` on white, straight concrete-edged track, turntable, red umbrellas and cool boxes at the halt.
- **Old line** (closed 2017 [S]): wavy metre-gauge rails with visible gaps, sleepers half buried in pale sand seen `#D0AE89`, grass between, bushes brushing the deck.
- **Speed** 30 to 50 km/h [S]; it feels faster because you sit 45 cm above the rail. Sound: tac-tac, tac-tac.
- **The habit everyone tells**: single track; when two meet, the one with the lighter load is lifted off by its own people, piece by piece, and put back. **Build this as an animated scene** (see 3.3, 48 %).
- **Usually wrong**: a small locomotive with wagons; railings and roof; train-size wheels; bamboo poles lying crosswise; riders in conical hats.
- Present `makeNorry`: right idea. Fix: deck width 2.3 to 1.8, slats lengthwise, wheels smaller, engine colour, end rails, hats out, cushions in.

### 2.5 The trains [40][41] (+42 43)
- **Two-car railcar on the northern line** (no. 1035, seen at Battambang in December 2024 [viewed, 9]): each car about 17 m [E] x 2.7 m. Front: **bright orange** `#E2621B` with a middle gangway door, two black-edged windscreens, round twin lamps in a pod on the roof edge, air horns, red tail lamps, yellow and red cow-catcher frame. Sides deep blue `#1C2A66`; a red and a white stripe step down behind the cab. Roof silver-grey, slightly domed. Open windows with people leaning on the sill.
- **Older railcar AS-1001** [40] (simplest to model, very recognisable): tapered nose with slanting cab windows, silver roof with a raised spine, sides navy seen `#0F2147` above, thin yellow line, red `#A8303A` below, stencilled white number, chrome-yellow nose plate with red fan stripes.
- **Locomotive BB1056** [41]: flat square front, body yellow seen `#E7BC18`, black roof and frame, two windscreens, single big lamp in a black hood in the middle of the roof edge, **red and white chevrons** on the buffer beam, black slatted cow-catcher, side with 12 square grilles. Lettering `ROYAL RAILWAY`: paint number only, leave the company name off.
- **Coaches** [42]: cream above, navy below, silver roof.
- **Choose [D]**: AS-1001 colours or the orange-faced pair as the passing train; one yellow locomotive asleep in the yard behind the station.
- Track: single, metre gauge, grey ballast on the main line, concrete sleepers. No overhead wire anywhere in the country.
- **Usually wrong**: the present blue engine with yellow stripe and 3 coaches; European express shapes; electric masts.

### 2.6 Governor's residence (Sala Khaet) [49]
- Begun in 1905 for the last lord governor by Italian architects brought from Bangkok; he left in 1907 without having lived in it [S: walking map]. Provincial hall for decades, lately a museum [S].
- **Outline** 39 x 22 m [M, OSM]; two high storeys, eaves 11 m, ridge 15.5 m, top of pediment 17 m [E].
- **Front, 3 parts**: projecting centre 9 m wide with 3 round-arched windows and a balcony upstairs, 3 arches below; each side 3 tall rectangular windows per floor with grey-blue louvred shutters; white pilasters and string course.
- **Roof**: very large plain **hipped** roof, 35 to 38 degrees, orange tiles, white ridge caps with cresting and small finials. Over the centre a white triangular pediment filled with leaf scrolls and a pointed finial each side.
- **Fence**: yellow square posts with white bands and white ball tops, dark green ironwork, tall double gate with an arch of iron scrolls, one old cannon each side.
- **Colours**: wall `#F2E3B0`, posts `#D3C56F`, tiles seen `#CF8D67`, use `#D07A4C`, gate `#0E433F`, shutters `#849BAB`, trims `#FBF8EE`.
- Beside it: lawn, frangipani, two rain trees, topiary. No royal portraits (real ones hang there): leave the balcony centre empty or put the flag.
- It faces east, straight onto the Old Stone Bridge: keep this axis.

### 2.7 Old Stone Bridge, Spean Thmor Chas [46] (+12)
- Built in 1916, the town's first concrete bridge [S: walking map], now closed to cars. Length about 98 m [map]; shorter in the game, deck 6 m, slight rise in the middle.
- **Three open arches**, pale blue-white `#C9D3D6`, each a thin curved rib with vertical posts and slanting struts up to the deck, so you see through it; brown timber fenders round the piers.
- Rail: **square cream-yellow posts** with a cap, 1.1 m high, every 3 m, two thin steel pipes between. Deck edge ochre.
- On the west bank by its head: a kilometre-zero stone and a pair of traditional lions [S: walking map].
- Never a driving route in the game: a view.

### 2.8 Shophouses of Streets 1, 2, 3 [07][09] (+06 08)
- **Bay** 4 to 4.5 m; 2 storeys, eaves 7 m, ridge 9.5 m parallel to the street; depth 12 m+; runs of 5 to 12 equal bays, then a break. **Low.** Phnom Penh's 4-floor rows are wrong here except single newer concrete blocks (4 to 6 floors) in the gaps.
- **Upper floor**: per bay either one wide or two narrow **round-arched double shutters**, louvred, green seen `#226542` or maroon `#6B3A34`, white raised moulding round the arch; round flower-shaped vent under the eaves; thin balcony with fat white balusters on some.
- **Between bays**: party wall rises 0.6 m above the tiles, ends in a small pillar with a **white urn**.
- **Roof** 30 to 35 degrees, small red-orange tiles seen `#D05B41` and `#DE8255`, patched with rusty sheet; gable ends blackened by mould.
- **Ground floor**: open shop, folding lattice gate or roller shutter, sign board across the full bay with Khmer large, cream sheet awning 2.2 m deep at 3 m height, blue tarpaulin `#1E3375` over goods, motorbikes on the pavement.
- **Walls**: yellow seen `#B19D50`, use `#DDBB4F` as the main colour (6 of 10); cream, faded pink, pale green, white for the rest.
- **Pavement** 3 m, patterned tiles beige-pink seen `#B09C86`, clipped round trees in square pits.
- **Usually wrong**: rainbow colours, wrought-iron New Orleans balconies, red lanterns.

### 2.9 Phnom Sampov [51][34][36] (+35 48)
- Limestone block about 12 km south-west of town beside the Pailin road [S]. **Height**: sources give both "100 m" and "762 m"; the photos fit about 100 m above the plain [E]; the larger figure looks like a mistake for this hill.
- **Outline from the plain [M on 51]**: length about 5 times height. Left end: vertical cliff, highest point just behind it; back falls slowly in three low waves; right end a second, lower blunt cliff. Name means "boat": it should read as a hull. No cone, no symmetry.
- **Surface**: 70 % dark forest `#46603A`; cliff bands grey `#8E8C84` with rust `#A0714E` and cream streaks; palms and white villas at the foot.
- **On top, near the high end**: two slim gold spires, a grey-stone-coloured temple spire, one radio mast [34][51]. Spire = bell base, 12 to 14 shrinking rings, long needle; use `#D2A94A` [36].
- **For the game**: 300 x 60 m billboard-grade mesh at 580 m distance (see 3.4), haze over the lower third.
- **Bats**: every evening around 17:45 a black ribbon of bats leaves a cave on the hill for more than 20 minutes, people watch from chairs along the road [S]. Only for a dusk version.
- The killing caves are on this hill: a place of mourning. Nothing in the game may point at them.

### 2.10 Houses on stilts [24][26][57][61] (+45 52-55 73)
- **"Rong Doeung", the big Battambang type** [57][S]: long ridge, high gable, and at **both short ends** the roof runs down to a lower hipped skirt, so the gable triangle (with a sunburst carving) sits set back above a sloping apron. Size here 9 x 7 m, floor 2.2 to 2.5 m up, wall 2.6 m, ridge 8 m [E inside the source's range]. 4 x 5 posts on concrete feet. Straight stair on the long front, curled end on the rail posts. Dark wood `#6B4B35`, tiles `#A5553A`.
- **Common house** [26]: simple gable, 6 x 5 m, tin roof, boards painted **sky blue** `#7FA9D6` or red-brown, front balcony with cut-out board rail, scalloped eave board, steep stair under its own small tin roof.
- **Poor and field house** [24][59][61]: walls of palm-leaf panels held by a grid of split bamboo (silver-brown `#8F8172`), leaf or tin roof, posts on 0.4 m concrete feet, ladder with flat steps.
- **Always under the house**: slatted bamboo bed 2 x 2 m x 0.45 m, hammock, 2 round water jars 0.8 m wide [24][61], firewood, motorbike or bicycle, pink and blue washing, hens, one person sitting. In front: spirit house on one leg [73], pots of red flowers on the fence.
- **Fence**: thin uneven sticks 1.3 m high with two rails [26].
- **Usually wrong** (and wrong now): pyramid roof, ramp, empty space below, house alone on a lawn.

### 2.11 Sugar palm [58][34]
- Model height 14 to 22 m (books: up to 30 m [S]). **Trunk** 0.45 m, thickness 1/45 of the height, nearly black seen `#51514D`, use `#45413C`, fine rings, swollen foot, straight or one slow lean of 5 to 10 degrees.
- **Crown**: a ball 5 to 6 m wide = 1/4 of the total height, made of 30 to 40 stiff fan leaves 1.2 to 1.5 m wide, pleated, tips cut like fingers for a third of the blade; leaf stalks 1 m, so a little sky shows between fans. Under it a **darker skirt of dead leaves**, then, on many trees, a small second clump hanging lower [58].
- **Tapped trees**: a thick bamboo pole with side stubs tied to the trunk as a ladder; 2 to 4 bamboo tubes under the crown [22][S].
- **Colours**: fans `#48663A`, lit edges `#8CA356`, skirt `#7E6A46`.
- Groups of 3 to 9 with different heights and leans, then gaps, then single ones to the horizon. Young ones = a bush of the same fans on the ground [34].
- Three detail levels: 40 fans, 14 cards, 1 cross-billboard. From below against the sky it must look **round and spiky**, never a disc.
- **Usually wrong** (and wrong now): umbrella on a pole; coconut fronds; tufts like a desert date palm.

### 2.12 Not in the lap, only on signs
- **Wat Ek Phnom** `វត្តឯកភ្នំ` (11 km north): 11th-century sandstone ruin beside a modern temple and a large white Buddha [S].
- **Phnom Banan** `ភ្នំបាណន់` [38]: 358 steps up a wooded hill between naga rails, lions at the foot, five stone towers on top [S].
- **Independence Monument of Battambang** (opened August 2023, 22 m, dark red lotus tower, on the riverside) [S]: stands on the west bank about 440 m north of the residence, between the old bridge and the station street; may be shown small; no gameplay near it.

---

## 3. Layout

### 3.1 Wrong now, must go
1. Town on the right, no river beside it. In reality the old town is on the **west bank** and Street 1 runs along the water.
2. Yellow station with red roofs and Latin serif sign.
3. Capsule statue with an upright stick.
4. Two saddled elephants in the rice. There are none here.
5. Disc-topped palms; lime chequer fields; round green hills with one prang.
6. Phnom Sampov on the town side (+z). It must be beyond the railway (-z).
7. Pyramid-roof huts with a ramp; cows without hump.
8. Blue engine with three coaches; English/Japanese green board at the bamboo train.
9. Blue and white kerbs, brown plank fence, empty verges.

What is right: the railway lies behind the town, the station faces the town, the bamboo train is out in the fields, two level crossings, laterite shoulder.

### 3.2 True plan and how it maps
Reality (metres from the old centre, x east, y north) [M, OSM]: river runs south to north, 60 to 90 m wide; residence (-40,-710); old bridge on its axis; Phsar Nat (-160 to 60, 565 to 680); station (-480, 160); railway further west; NR5 enters from the south-east past the statue (1030,-650); Phnom Sampov 12 km WSW.
**Mapping [D]: +x of the game = north, +z = east.** Then the start straight is Street 1 driven northwards: river right, town left, railway behind the town, fields beyond it. The road `points` and the `RAIL` line stay **unchanged**. Order along the river in reality from south to north is statue road, residence and old bridge, station street, shophouses, market: the lap keeps exactly this order.

### 3.3 The lap (978 m; left/right seen by the driver)

| Lap | Left (inside) | Right (outside) | Road and air |
|---|---|---|---|
| **97-100 % grid** | Governor's residence, then open station forecourt: the clock is 20 to 30 degrees left of the centre of view | promenade, Old Stone Bridge, river | start gate `សូមស្វាគមន៍` + `បាត់ដំបង`; market tower rises straight ahead |
| **0-10 %** | 14 bays of shophouses, awnings, motorbikes, noodle breakfast on blue stools | promenade paving, clipped trees, benches, aerobics group, fishermen on the bank, remorks waiting | grey asphalt, no lane lines |
| **10-17 %** | **Phsar Nat** gable and tower, orange baskets, umbrellas, crowd | river bends away; ice truck, hand carts | road bends left round the market; widest crowd |
| **17-25 %** | workshops, travelling rice mill truck [25], petrol rack | school with blue-white gate, pupils on bicycles; wat gate at 22 % seen from outside | wires on both sides, first red shoulder |
| **27 %** | keeper's hut, man in orange vest with red flag | snack sellers waiting for stopped cars | **level crossing 1**, barriers down in time for the train |
| **29-38 %** | rice, 60 % gold; two reapers, sheaves | brick kiln with smoke, tamarind, stilt house, pot cart | asphalt with broken edge, shoulder `#C98A62` |
| **40-57 % back straight** | golden plain down to the railway; the train runs parallel | **bamboo-train line 25 to 40 m away**, halt at 44 % with roof of leaves, coconuts, mats airing; palms behind | Phnom Sampov on the horizon ahead |
| **48 %** | | **two norries meet**: one is lifted off, piece by piece (loop 25 s) | the "smile" of this course |
| **57-61 %** | village: common house, rice drying on a blue tarpaulin at the very edge [26] | stick fence, haystacks, hens | |
| **61-67 %** | canal, ducks, children fishing, net on poles | canal, water lilies, buffaloes with only heads out | **small concrete canal bridge** with pipe rails = jump. Not the Sangker |
| **67-74 %** | palms in crowds over gold rice | palm-sugar maker: ladder on a trunk, steaming pan, thatch | |
| **74 %** | white cows and a boy waiting | crossbuck, no barrier, umbrella | **level crossing 2**, earth-covered, bumpy |
| **76-83 %** | pond with pink water lilies [59], leaf huts, coconut palms | rice-paper village: racks of white discs, rolls of smoke; kralan stall [66] | first view of the statue |
| **84-93 %** | big Rong Doeung house in a fruit garden, pomelo and banana | **statue on its painted circle, dead ahead from 82 to 90 %** | green road sign `បាត់ដំបង` at 83 %; asphalt again |
| **93-97 %** | gate of the residence | offering stalls: lotus, bananas, incense; river appears | |

### 3.4 Positions checked against the present centre line
Clear distance = shortest from any part to the centre line (props start at 14.4 m).

| Thing | Centre (x, z) | Footprint x by z | Faces | Clear |
|---|---|---|---|---|
| Residence | (-27, -36) | 34 x 20 | +z | 27 m |
| its gate line | (-27, -16) | 34 x 1 | +z | 15 m or more |
| Station | (40, -81) | 56 x 19 | +z | 69 m |
| Forecourt | (22, -45) | 56 x 50 | open, nothing taller than a remork | |
| Shophouses, 14 bays | x 24 to 84, front at z = -17 | 60 x 12 | +z | 15 m |
| Second row, backs and roofs | x 74 to 96, z -36 to -62 | 22 x 26 | | 34 m |
| Phsar Nat hall | (118, -54) | 24 x 60 | tower and gable at the +z end | 16 m |
| Old Stone Bridge | x -30 to -24, z 30 to 98 | 6 x 68 | on the residence axis | 15 m |
| Statue circle | (-46, 59), radius 12 | | -x (towards the arriving driver) | 15 m or more |
| Sangker river | x -30 to 420, water z 40 to 88 | promenade then grass bank, beginning 14.4 m from the centre line | | |
| School | (252, -90) | 40 x 40 | -x | 25 m |
| Pond | (-95, -50), radius 26 | | | 29 m |
| Norry line | present line [25,-235] to [175,-228] | | | 22 m |
| Phnom Sampov | (-480, -330) | 300 long, 60 high | | horizon |

- Sight lines computed: station 19 to 34 degrees left between 97 and 99 %; market tower 1 degree off centre at the line; statue between 34 left and 23 right from 82 to 90 %; Phnom Sampov within 25 degrees of centre at 36 to 48 % and again at 60 %.
- **Keep the triangle grid - residence corner - station free**, or the clock is lost. Trees there: frangipani only.
- The river south of the bridge bends away to +z behind the statue circle (the real statue is 1 km from the river; here they are neighbours [D]).
- Present lake at (-60,-55) moves to the pond position; present `RIVER` becomes a canal 14 m wide.

---

## 4. Roadside life and small things

### 4.1 Traffic and work
| Thing | Description, size, colour | Where |
|---|---|---|
| Motorbikes | see spec-life 2.6; here also: two pupils and a bag, basket of oranges, bundle of rice straw wider than the road lane | everywhere; 60 % of all vehicles |
| Remork | spec-life 2.1; canopies plain dark blue, green, grey | station, promenade, bamboo train |
| Three-wheel rickshaw | white and yellow ones wait at the station [viewed, 9] | 4 to 6, plain, no brand |
| **Hand tractor + trailer** [23] | long handlebars, red engine box, trailer with blue rails `#2F5E9E`, striped sacks, 3 people on top; 5.5 m | 29-38, 67-74 % |
| **Home-made truck** [25] | flat front of green sheet with yellow flash, no cab, brick-red chassis with white hand-painted hearts and leaf scrolls, four jeep wheels, a rice mill (blue box, red drum, tin hopper) on the back; 4.2 x 1.6 m | 20 %. Paint it with love: it is folk art |
| Pot cart / ox cart | spec-life 2.5; pair of white zebu | 33 % |
| Combine harvester | tracked, red or green, 5 m; now common at harvest [E] | one, far off in the gold |
| Bicycles | black step-through, front basket, pupils side by side | 20-25 % |

### 4.2 Food and stalls (a province famous for eating; UNESCO city of gastronomy since 2023 [S])
- **Noodle breakfast** `នំបញ្ចុក`: woman on a low stool between two baskets, white noodle nests on banana leaf, pot of green sauce, heap of herbs and flowers, 6 blue or red stools, bowls 16 cm.
- **Rice paper** (Pheam Ek road, [S]): bamboo lattice frames 1.8 x 0.6 m leaning at 60 degrees along the road in rows of 10 to 20, each with 8 to 10 thin white discs 22 cm, half transparent `#F4EFE2`; under a thatch: clay stove fed with rice husk, steam, woman lifting a sheet with a stick. Very graphic from a kart.
- **Kralan** `ក្រឡាន` [66]: table 1.8 x 0.6 m of grey planks at 0.8 m height, row of hollow red bricks on top as grill, 25 to 30 **peeled bamboo tubes** 35 to 40 cm long, 4 cm thick, cream `#E6DFC0` with brown scorch, standing leaning in one row; behind it a 3-shelf rack of dark baskets full of tubes; black sun net; red cool box; smoke.
- **Orange stall** [47], **pomelo** hanging in nets, sugar cane, dried bananas in flat round sheets on racks, green mango.
- **Petrol rack**: spec-life 2.7. One at 19 %, one wooden village version at 70 %.
- **Village shop** [25]: open front 4 x 3 m, tin roof half rust half new, hanging sachets in rainbow strips, stacked buckets green/orange/white, sacks, orange cool box, hammock.
- **Bamboo-train halt**: roof 4 x 8 m of leaves on poles, red umbrellas, coconuts on ice, krama and scarves on a line, children with grass rings and grasshoppers woven from palm leaf.

### 4.3 People
- **Farmers**: long sleeves against the sun, krama over face and neck, **soft cloth hat with a brim** [25] or cap, loose trousers, flip-flops or bare feet. Colours faded: khaki, washed blue, plum.
- **Town women**: patterned blouse and trousers of one cloth; helmets in all colours on motorbikes; long gloves.
- **Pupils**: white shirt, navy `#1C2742` or bright-blue long skirt / trousers, big rucksack, flip-flops. Ankle-length skirts for the younger, name tag on the left for the older [S].
- **Riverside at this hour**: walkers, a group doing dance gymnastics to a loudspeaker, coffee drinkers, one monk pair with bowls passing calmly on the pavement (no contact with karts).
- **Artists**: the town is known for its circus and art school (Phare Ponleu Selpak [S]). Two teenagers juggling or walking on their hands on the promenade is true and cheerful.
- At most 1 conical hat per 20 people.

### 4.4 Animals and plants
- **Zebu** [71]: shoulder 1.3 m, **hump** as a rounded cone over the forelegs, dewlap, ears sideways, short horns, ribs faintly visible, black tail tuft. White `#E6E1D8`, bulls grey-brown at neck and hump; tan ones 1 in 3. Rope through the nose.
- **Buffalo** [63]: barrel body, dark `#4A4744`, pale lower legs, horns ribbed and swept back in a flat half-moon, pink inside the ears.
- Ducks (30 to 60, brown and white, moving as one) in stubble water; hens with chicks; dogs asleep on the asphalt edge; white egrets behind the reapers; swallows on wires; dragonflies.
- **Haystack** [68]: beehive with pointed top round a pole, 3 to 3.5 m high, 3 m wide, on stilts 0.4 m so cattle and damp stay out; new straw `#C9A56C`, last year's grey `#AFA5A0`; blue plastic bag tied on top.
- **Trees**: mango (dark round), tamarind, jackfruit with fruit on the trunk, banana clumps, coconut at houses, bamboo clump, neem, teak rows, kapok with bare side branches. In the village: orange trumpet vine over a fence [24], bougainvillea, marigolds.
- **Water lily pond** [59]: flat round pads 0.3 to 0.4 m, olive `#8D9382` with yellow ones; star-shaped magenta flowers `#E0559F` standing 0.25 m above the water. (Lotus proper: cupped pink flower, leaves held above the water. Both exist; do not mix the parts.)

### 4.5 Street furniture, road, edges
- **Wires** [24]: grey tapered concrete posts 8 m, 3 wires on a steel arm above, one thick black telephone bundle below sagging to 5 m, coil of spare cable hung on the post, one post every 35 to 40 m, on one side only in the country.
- **Promenade** [46]: square cement tiles 0.4 m with a pressed pattern of circles, wide bands of dark red-violet `#8A6670` and ochre `#C9A25E`; low concrete edge; then grass bank `#4C7A2E`, 5 to 7 m down to water; river **brown** seen `#534D28` in shade, use `#8A7A4A` with sky reflection. Never turquoise.
- **Town road**: seen `#949086`, patched, sand at the edges, tyre polish in the middle, no centre line in the old streets.
- **Country road** [23][24]: asphalt `#666667` 5 to 6 m wide in reality, edge **broken in bites**, no edge line; then 2 to 4 m of laterite seen `#C19273`, use `#C98A62`, gravel sprinkled on top, tufts of grass, then ditch.
- **Main road** [66]: white broken centre line.
- **Kerb**: grey concrete along the promenade; red and white blocks 0.5 m at station and crossings; yellow and black at the market corner (spec-life 4.3). In the country no kerb: use a low laterite lip and white marker posts with a black band as the edge of the track.
- **Level crossing**: asphalt humps up 0.3 m, boards or earth between rails, yellow diamond warning sign 40 m before, crossbuck; crossing 1 with red and white hand-worked barrier, crossing 2 without [viewed pages speak of many unmanned crossings and new barriers at some].
- **Field dykes**: earth banks 0.4 m high, 0.5 m wide, fields **irregular**, 15 to 40 m, bent sides, a tree or termite mound on corners. Not a chequerboard.
- **Rubbish**: round cane basket or cut-down blue drum, one per block, tidy.
- Spirit house: one per house and shop, spec-life 2.13. Red one before the blue house [73], small yellow one under a tree [72].

---

## 5. Light and air

- **Moment [D]: a clear morning about eight o'clock, last week of November.** Reasons a local will love it: rice is ripe and being cut, first cool dry wind of the year, everyone is out for noodles, and for once the station clock is right.
- **Sun** [computed, 13.1 N]: at 8:02 height 24 degrees, compass 120 (ESE). In game axes `sunDir = [-0.46, 0.40, 0.79]`. It strikes the river-facing fronts of residence, station, shophouses and market full on, comes from behind right at the start, and stands low ahead-left on the back straight so that the rice glows against the light.
- Sun colour `#FFE9C4`, intensity strong; sky fill `#A9C6E8`; bounce from the ground `#C79B73`. Shadows long (2.2 times the height), soft blue `#5C6B86`.
- **Sky**: top `#3F86CC`, middle `#8DBBE4`, horizon `#D9E3E0` slightly warm; few small flat white clouds in the lower third [51][27]. Seen: `#4D8DD1`, `#6B9BD8`.
- **Haze**: dry smoke-blue. Fog colour `#CFDAD9`, near 180, far 900, so that palms fade in 4 steps and Phnom Sampov stands as `#7F95A3` with a lighter foot. Ground mist 1 m thick over canal and pond.
- **Ground**: ripe rice seen `#CCA457` close, `#EAF23A` far against the light [59], use `#D6B34C` with top light `#EFD67A`; late green plots `#7FA23A` (30 %); stubble `#BFA873`; dyke grass `#8A9A4C`; dry earth `#C3A07C`; wet soil `#8A6A4E`.
- **Do not mix** ripe rice with flooded fields being planted [70 shows planting], nor with flame trees in flower (April to June).
- **Dusk version, optional [D]**: last lap at 17:45, sun just gone beyond the railway (last light from `[-0.37, 0.02, -0.93]`), sky `#F2A35E` to `#5B6FA8`, stalls lit by white tubes, and the bat ribbon from Phnom Sampov: 1500 to 3000 points along a slowly bending curve, ragged edges, 25 s loop. Then the 8:02 joke still works, because the clock never moves.
- **Rainy version, optional**: brilliant green `#6B8A28` [64], towers of white cloud over dark slate, puddles on laterite `#B86F4A`.
- **Sound**: norry clatter, two-tone train horn far away, cocks, hand tractor thud, market loudspeaker.

---

## 6. Written words

Rules for drawing (canvas after the font has loaded, no Blender text, line height 1.8, no letter-spacing) and fonts (**Moul** for titles, **Koulen** for short words, **Battambang** and **Kantumruy Pro** for road signs; one of them is even named after this town) are in spec-life 6.1 and 6.2. Copy strings from this table as Unicode. No other Khmer may be added without a source.

| # | Khmer | Meaning | Where found | Use large? |
|---|---|---|---|---|
| 1 | បាត់ដំបង | Battambang | photos [22][27]; Wikipedia | **yes**: start gate, station board, road sign |
| 2 | សូមស្វាគមន៍ | welcome | read on photos, spec-life no. 16 | **yes**: start gate |
| 3 | ខេត្តបាត់ដំបង | Battambang Province | Khmer Wikipedia article title | **yes**: entry board |
| 4 | ក្រុងបាត់ដំបង | Battambang city | Khmer Wikipedia article title | yes |
| 5 | ស្ថានីយរថភ្លើងបាត់ដំបង | Battambang railway station | the real board, December 2024; Wikipedia writes ស្ថានីយ៍ | yes, medium |
| 6 | ណូរី | norry, bamboo train | Wikipedia "Norry" and its Khmer version | **yes**: bamboo-train halt, instead of the English/Japanese board |
| 7 | ស្ទឹងសង្កែ | Sangker river | OpenStreetMap; Khmer Wikipedia | yes: plate at the bridge |
| 8 | ផ្សារ | market | spec-life no. 20 (photo, Wiktionary) | **yes**: over the market entrance |
| 9 | ភ្នំសំពៅ | Phnom Sampov | Wikipedia "Phnom Sampov" | yes: direction sign |
| 10 | ភ្នំបាណន់ | Phnom Banan | Wikipedia "Wat Banan" | yes: direction sign |
| 11 | វត្តឯកភ្នំ | Wat Ek Phnom | Commons caption of a temple photo; district name `ស្រុកឯកភ្នំ` on Wikipedia | yes: direction sign |
| 12 | ជ្រៃ | Chrey (place) | photo [22], below "CHREY" | small sign, as in the photo |
| 13 | នំបញ្ចុក | rice noodles | Wikipedia; spec-life no. 35 | yes: breakfast stall |
| 14 | កាហ្វេ | coffee | Khmer Wikipedia | yes |
| 15 | សណ្ឋាគារ | hotel | OSM names in town; Khmer Wikipedia | yes |
| 16 | ផ្ទះសំណាក់ | guesthouse | OSM names in town; spec-life no. 26 | yes |
| 17 | សាលារៀន | school | spec-life no. 28 (photo) | yes: school gate |
| 18 | សាំង | petrol | spec-life no. 38 | yes, hand-painted |
| 19 | មាន់ដុតទឹកឃ្មុំ | honey grilled chicken | spec-life no. 30, photographed at the Battambang market | yes, on one cart |
| 20 | ក្រូចថ្លុង | pomelo | Khmer Wikipedia | small price board |
| 21 | ស្ករត្នោត | palm sugar | spec-life no. 39 | small board at 70 % |
| 22 | តាដំបងក្រញូង | Ta Dambong Kranhoung | confirmed: kampucheathmey.com 868906 and 1195881; respectful form លោកតាដំបងក្រញូង | yes, small |
| 23 | ផ្សារណាត់ | Phsar Nat | confirmed: Sabay, CEN, Thmey Thmey, Troryorng | yes, large |
| 24 | ហ្វារពន្លឺសិល្បៈ | Phare Ponleu Selpak | Wikipedia; OSM writes it without the last sign | no (an organisation's name) |
| 25 | ក្រឡាន | kralan, rice cooked in bamboo | Wikipedia "Sticky rice in bamboo" (three times) | **yes**: kralan stall |

- Road sign pattern [22]: green board seen `#0A9C94` in glare, use `#0A6B4A` (spec-life) with white frame on two grey posts; Khmer above, Latin capitals below, white arrow.
- Suggested sign at 37 %: `ភ្នំសំពៅ / PHNOM SAMPOV` with arrow; at 83 %: `បាត់ដំបង / BATTAMBANG`. **No kilometre figures** unless checked.
- Start gate: `សូមស្វាគមន៍` small above, `បាត់ដំបង` large in Moul, white or gold on deep blue, Latin small below. Form: two slim posts and a flat board as on real town gates; not a temple roof.
- Photos [07], [25], [33], [47] and 02 show party, beer and phone boards: never copy them.

---

## 7. Do not

1. **Ta Dambong is prayed to every day.** Drive past, never into. No bumping, no items, no coins on him, no funny face, no speech. Karts cannot reach the offering tables.
2. No driving through a temple, a shrine, or up the stairs of Phnom Banan; the wat gate at 22 % is seen from the road only.
3. **Phnom Sampov**: no skulls, no caves, no "haunted hill". The hill is scenery with its gold spires.
4. No Khmer Rouge hints: no black clothes with red-check krama, no mine-warning signs (they are red with a skull and once stood in this province), no war wreckage.
5. No royal portraits or arms, no politicians, no party boards, although real streets and the residence show them. The Independence Monument is not a prop to jump over.
6. National flag only as in spec-life 2.17: correct drawing, on poles (station, residence, school), never on the road or on a mat.
7. No elephants here. No tigers, no monkeys on the station.
8. **Not a neighbour's look**: no bird-headed roof finials, no three-wheelers with chrome and neon, no conical-hat crowds, no lantern streets, no turquoise river with limestone towers standing in water, no signs in another script. Compare each letter with section 6.
9. Not Phnom Penh or Angkor: no towers, no domed market, no face gates, no cyclos.
10. Poor is not the theme. Leaf houses stand among painted, tiled and new ones; people are working, joking, eating. No begging, no rags, no rubbish heaps.
11. Children are never in the road, on the rails or near a moving train. The norry riders sit; nobody hangs off.
12. No brand names. Repaint umbrellas, cool boxes, cans.
13. No invented Khmer, no mirrored boards, no Khmer letters cut in pieces as decoration.
14. No hats, cushions or karts shaped like a sacred object.

---

## 8. Order of work

1. Move the town, river, market tower, station, hill to the positions in 3.4 with grey boxes; check the grid frame. 2. Statue. 3. Sugar palm (three levels) and rice tile with irregular dykes. 4. Market end + tower + stall skirt. 5. Shophouse bay (3 variants) with 12 boards from section 6. 6. Station with clock. 7. Norry kit in loose parts, then the lifting scene. 8. Two houses with their under-floor kit. 9. Zebu, motorbike loads, people. 10. Kralan, rice-paper, noodle, orange stalls. 11. Railcar. 12. Bridge, residence, haze and light.

**Test**: show three still frames (grid, 48 %, 86 %) without any text to someone from the province and ask "where is this?".

---

## 9. Sources and doubts

**Written sources**: Wikipedia: Battambang, Norry, Battambang railway station, Phnom Sampov, Wat Banan, Sangkae River, Sticky rice in bamboo, Rural Khmer house, Traditional Khmer housing, Borassus flabellifer, School uniforms by country. OpenStreetMap (positions, outlines). Atlas Obscura on Slate (bamboo train sizes). Khmer Architecture Tours walking map of Battambang, 2010 (buildings, dates). Lonely Planet (Ek Phnom, Phnom Sampov, map). Cambodianess (bats, new bamboo train, museum). construction-property.com (Independence Monument). thebettercambodia.com (rice paper). railtravelstation.com (rolling stock). nomadicnotes.com/battambang-phnom-penh-train, photos of December 2024 (station and train today; "viewed, 9"). Phnom Penh Post and penang-traveltips.com for the statue height: the Post was read as a search extract only.

**Not verified**
- Statue: true height (8 to 11 m) and which way it faces.
- Station: exact wording and spelling of today's board (low resolution); whether the clock has come back since December 2024; year of opening (1933 or 1953, sources differ).
- Phsar Nat: all heights.
- Residence: heights; whether the museum is open now.
- Phnom Sampov height; old bridge length.
- Railcar lengths; which train runs to Battambang at the moment (services changed often in 2024 to 2026).
- Level crossings: which ones in town have barriers.
- Rice calendar by week; combine harvesters; morning gymnastics on this particular promenade (common on Cambodian riversides, not seen on a Battambang photo).
- School hours: lessons start before eight, so pupils on the road at 8:02 is a small liberty.
- "Rong Doeung" as the Battambang house type rests on one source and one drawing.
- Pictures of rice-paper drying and of the noodle stall were not found under an open licence: those two are from text only.

One local reader should look at finished screenshots and all boards before release.
