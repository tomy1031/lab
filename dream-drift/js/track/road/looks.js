// track/road/looks.js — what a road can be made of, and how the roads of the present courses are dressed.
// A course says as much or as little as it likes in def.road; everything else comes from here:
//   def.road.<field>  →  COURSE_LOOKS[def.id].<field>  →  the defaults of the surface / edge / kerb / barrier it names
//
//   surface    a name from SURFACES (or 'paint': the course's own paintRoad() canvas with asphalt grain)
//   roadTint   average colour of the surface      wet 0…1      cracks, patches, polish, skids 0…1
//   edge       the shoulder: a name from EDGES    edgeTint, edgeTint2 (its bare / dirty patches)
//   markings   { side:{…}, centre:{…}, lanes:{…}, arrows, grid, start, zebra:[lap fractions] } or false
//   kerb       a name from KERBS or { type, colors, length, height, where:'all'|'corners' }
//   barrier    a name from barriers.js or { type, color, accent, height, glow, … }, or { left, right }
//   corners    what stands outside sharp bends: { barrier:'tyres'|…, boards:true|false|{color, arrow}, distance:true }
//   skirt      { style:'beam'|'slab'|'wafer'|'tech'|'timber', piers:true|{every, …} }     ground  y or (x, z) => y below the road
//   bankMax    steepest banking of a bend in radians (0.2)     bankLift  true: raise the outside instead of sinking the inside into level ground
//   sections   [{ from, to, …any of the above }]  (lap fractions; the later one wins where two overlap)

// tex: files assets/tex/road/<tex>_c.webp and _n.webp; tile in metres; tint = average colour; mix: break up the tiling with a
// second, turned sample (only for materials without a pattern); normal, rough: strength
export const SURFACES = {
  asphalt: { tex: 'asphalt', tile: 5, tint: '#6c6d71', mix: 1, normal: 1, rough: 1, cracks: 0.45, patches: 0.45, polish: 0.5, skids: 1, macro: 0.5 },
  asphalt_new: { tex: 'asphalt', tile: 5, tint: '#515359', mix: 1, normal: 0.9, rough: 0.92, cracks: 0, patches: 0, polish: 0.4, skids: 1, macro: 0.3 },
  asphalt_worn: { tex: 'asphalt', tile: 5, tint: '#827e76', mix: 1, normal: 1.15, rough: 1.05, cracks: 1, patches: 0.9, polish: 0.7, skids: 0.9, macro: 0.75 },
  concrete: { tex: 'concrete', tile: 6, tint: '#a9a69e', normal: 1, rough: 1, cracks: 0.6, patches: 0, polish: 0.45, skids: 1, macro: 0.45 },
  slabs: { tex: 'slabs', tile: 6, tint: '#a3978a', normal: 1, rough: 1, cracks: 0.25, patches: 0, polish: 0.35, skids: 0.55, macro: 0.5 },
  seastone: { tex: 'slabs', tile: 6, tint: '#d3c9a6', normal: 1, rough: 0.95, cracks: 0.1, patches: 0, polish: 0.15, skids: 0.12, macro: 0.4 },
  pavement: { tex: 'pavement', tile: 2.4, tint: '#b3a79a', normal: 0.9, rough: 1, cracks: 0.2, patches: 0, polish: 0.35, skids: 0.7, macro: 0.4 },
  cobbles: { tex: 'cobbles', tile: 4, tint: '#8f877b', normal: 1, rough: 1, cracks: 0, patches: 0, polish: 0.4, skids: 0.35, macro: 0.55 },
  laterite: { tex: 'laterite', tile: 4, tint: '#b8633a', mix: 1, normal: 1, rough: 1, cracks: 0, patches: 0, polish: 0.6, skids: 0.45, macro: 0.55 },
  dirt: { tex: 'laterite', tile: 4, tint: '#9a7a58', mix: 1, normal: 1, rough: 1, cracks: 0, patches: 0, polish: 0.6, skids: 0.45, macro: 0.55 },
  sand: { tex: 'sand', tile: 4, tint: '#dcc393', mix: 1, normal: 1, rough: 1, cracks: 0, patches: 0, polish: 0.3, skids: 0.3, macro: 0.4 },
  planks: { tex: 'planks', tile: 3, tint: '#8d6b4c', normal: 1, rough: 1, cracks: 0, patches: 0, polish: 0.35, skids: 0.7, macro: 0.45 },
  wafer: { tex: 'wafer', tile: 4, tint: '#e2a662', normal: 0.8, rough: 0.95, cracks: 0, patches: 0, polish: 0.25, skids: 0.18, macro: 0.3, warmMarks: 1 },
  icing: { tex: 'icing', tile: 4, tint: '#ffe9f2', normal: 1, rough: 1, cracks: 0, patches: 0, polish: 0, skids: 0.1, macro: 0.12, warmMarks: 1 },
  glass: { tex: 'glass', tile: 7.5, tint: '#232b66', normal: 1, rough: 1, cracks: 0, patches: 0, polish: 0, skids: 0.12, macro: 0.2, sparkle: 1.6, sheen: 1 },
  grass: { tex: 'grass', tile: 3, tint: '#5d8a34', mix: 1, normal: 0.9, rough: 1, cracks: 0, patches: 0, polish: 0.2, skids: 0, macro: 0.6 },
  paint: { tex: 'asphalt', tile: 5, tint: '#ffffff', mix: 0, normal: 0.7, rough: 1, cracks: 0, patches: 0, polish: 0.3, skids: 0.5, macro: 0.2 },
};

// the shoulder: a surface, a second tint for bare patches (tint2, with how much of it lies near the kerb / near the
// barrier / in blotches), and how it ends towards the open country (bank: slopes away over so many metres)
export const EDGES = {
  grass: { ...SURFACES.grass, tint2: '#a08a5c', bare: [0.55, 0.12, 0.35] },
  sand: { ...SURFACES.sand, tint2: '#c3a472', bare: [0.3, 0.2, 0.4] },
  dirt: { ...SURFACES.dirt, tint2: '#7d6a4c', bare: [0.3, 0.3, 0.5] },
  laterite: { ...SURFACES.laterite, tint2: '#c98a5c', bare: [0.35, 0.25, 0.45] },
  pavement: { ...SURFACES.pavement, tint2: '#8d8478', bare: [0.25, 0.5, 0.3] },
  concrete: { ...SURFACES.concrete, tint2: '#827b70', bare: [0.35, 0.5, 0.3] },
  stone: { ...SURFACES.slabs, tint2: '#7a705f', bare: [0.3, 0.5, 0.35] },
  cobbles: { ...SURFACES.cobbles, tint2: '#6f7a52', bare: [0.2, 0.5, 0.35] },
  planks: { ...SURFACES.planks, tint2: '#6b533c', bare: [0.2, 0.3, 0.3] },
  asphalt: { ...SURFACES.asphalt, tint2: '#8a7f6e', bare: [0.2, 0.6, 0.35] },
  icing: { ...SURFACES.icing, tint2: '#ffc9e0', bare: [0.0, 0.7, 0.3] },
  glass: { ...SURFACES.glass, tint2: '#2a1c66', bare: [0, 0.6, 0.4] },
};

// type: how the kerb is shaped and patterned (surface.js); colours come from def.road.curbColors unless given here
export const KERBS = {
  race: { type: 'race', length: 4, height: 0.075, wear: 0.6 },
  candy: { type: 'twist', length: 2.4, height: 0.16, wear: 0, gloss: 1 },
  stone: { type: 'stone', length: 2, height: 0.09, wear: 0.4, colors: ['#b9b2a6', '#a79f92'] },
  painted: { type: 'race', length: 2, height: 0.11, wear: 0.8 },
  neon: { type: 'neon', length: 3, height: 0.08, wear: 0 },
};

const WHITE = '#f2f0ea', YELLOW = '#f0b323';
const LINES = {
  street: { side: { color: WHITE, width: 0.2, inset: 0.55 }, centre: { color: YELLOW, width: 0.16, dash: 0, double: 0.17 }, lanes: { color: WHITE, width: 0.13, dash: 3, gap: 4.5, at: 0.5 }, wear: 0.7 },
  country: { side: { color: WHITE, width: 0.17, inset: 0.5 }, centre: { color: WHITE, width: 0.15, dash: 3, gap: 4.5 }, wear: 0.85 },
  race: { side: { color: WHITE, width: 0.24, inset: 0.4 }, centre: { color: WHITE, width: 0.14, dash: 3, gap: 4.5 }, wear: 0.5 },
  icing: { side: { color: '#ffffff', width: 0.3, inset: 0.55, puffy: 1 }, centre: { color: '#ff7fb4', width: 0.17, dash: 2.4, gap: 2.6, puffy: 1 }, wear: 0 },
};
export const MARKINGS = LINES;

// ---- the courses as they are now
export const COURSE_LOOKS = {
  candy: {
    surface: 'wafer', edge: 'icing', markings: { ...LINES.icing }, kerb: 'candy',
    barrier: { type: 'candy', color: '#ff9ccb', accent: '#ff3d6e' },
    corners: { boards: { color: '#ff5fa2', arrow: '#ffffff' } }, skirt: { style: 'wafer' },
    pad: { a: '#ff3f8e', b: '#ffd34a' },
    ramp: { frame: '#ffe9d2', colors: ['#ff5f86', '#ff7a98', '#ff94a8', '#ffadb6', '#ffc5c4', '#ffe0d2'], fin: '#fff2df' }, // a slab of strawberry jelly
  },
  forest: {
    surface: 'cobbles', roadTint: '#6d6f92', edge: 'grass', edgeTint: '#2f5a3c', edgeTint2: '#4a4a3c',
    markings: { side: { color: '#6ff6ff', width: 0.13, inset: 0.45, glow: 1.5 }, centre: { color: '#b89cff', width: 0.11, dash: 1.8, gap: 4.2, glow: 0.9 }, wear: 0 },
    kerb: { type: 'neon' }, barrier: { type: 'logs', color: '#8a6748', glow: '#ffb84d' },
    corners: { boards: { color: '#5a3d28', arrow: '#ffd27a', glow: 1.2 } }, wet: 0.35,
  },
  coral: {
    surface: 'seastone', edge: 'sand', edgeTint: '#d9cda4', edgeTint2: '#b9c4a4',
    markings: { side: { color: '#35e0d2', width: 0.2, inset: 0.5, glow: 0.35 }, centre: null, wear: 0.4 },
    kerb: 'painted', barrier: { type: 'balustrade', color: '#d9cfb2', accent: '#35c9c0' }, corners: { boards: { color: '#0f7f8e', arrow: '#c8fff6', glow: 0.5 } },
  },
  galaxy: {
    surface: 'glass', edge: 'glass', edgeTint: '#2b2070',
    markings: { side: { color: '#7ff0ff', width: 0.17, inset: 0.45, glow: 2.4 }, centre: { color: '#ffd36b', width: 0.13, dash: 3.4, gap: 4.1, glow: 1.8 }, wear: 0 },
    kerb: { type: 'neon' }, barrier: { type: 'glass', color: '#5ad8ff', glow: '#7ff0ff' }, corners: { boards: false }, skirt: { style: 'tech' },
    pad: { a: '#7a3cff', b: '#ffcf5a' },
  },
  angkor: {
    surface: 'slabs', roadTint: '#6c6172', edge: 'stone', edgeTint: '#5b5560', edgeTint2: '#4c5a44',
    markings: { side: { color: '#39f0ff', width: 0.16, inset: 0.45, glow: 1.9 }, centre: { color: '#ff3cc8', width: 0.13, dash: 3, gap: 3, glow: 1.6 }, wear: 0 },
    kerb: { type: 'neon' }, barrier: { type: 'naga', color: '#8d8294', glow: '#39f0ff' }, corners: { boards: { color: '#2a1838', arrow: '#ffc94a', glow: 1.6 } },
    skirt: { style: 'slab' }, wet: 0.3, ground: (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return m > 104 && m < 141 ? null : -0.4; },
  },
  phnompenh: {
    surface: 'asphalt', edge: 'pavement', markings: LINES.street, kerb: { type: 'race', length: 2.4 },
    barrier: { type: 'parapet', color: '#efe5d0', accent: '#d8b25a' }, corners: { barrier: 'tyres', boards: { color: '#c62a2a', arrow: '#ffffff' } }, skirt: { style: 'beam' },
    ground: (x) => (x > 74 && x < 196 ? null : -0.3),
  },
  bokor: {
    surface: 'asphalt_worn', roadTint: '#7b7b78', edge: 'grass', edgeTint: '#6d8248', edgeTint2: '#8d8468',
    markings: { side: { color: WHITE, width: 0.17, inset: 0.45 }, centre: { color: YELLOW, width: 0.12, dash: 0, double: 0.13 }, wear: 0.9 },
    kerb: { type: 'race', length: 3, where: 'corners' }, barrier: { type: 'guardstones', color: '#e9e6dc', accent: '#c93a30' },
    corners: { barrier: 'rail', boards: { color: '#f2c51c', arrow: '#1c1c1c' } }, skirt: { style: 'beam' }, ground: 'near', wet: 0.45,
  },
  battambang: {
    surface: 'asphalt_worn', edge: 'laterite', markings: LINES.country, kerb: { type: 'painted', length: 2, where: 'corners' },
    barrier: { type: 'bamboo', color: '#c9a35e' }, corners: { boards: { color: '#f2c51c', arrow: '#1c1c1c' } }, skirt: { style: 'beam' },
    ground: -0.4,
  },
};
