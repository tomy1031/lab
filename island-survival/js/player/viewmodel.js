// player/viewmodel.js — the hands and the tool you hold, drawn in front of the camera (first person).
// Simple procedural models + small animations: idle sway, walk bob, swing (chop/hit), thrust (spear/knife),
// draw/release (bow), cast/reel (rod), throw (net/stone/spear), aim/recoil (gun), strike (flint), eat/drink.
import * as THREE from 'three';
import { HAND_MAT, MODELS, UP_TO_GRIP, handGeometry, knifeModel } from './handmodels.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o });
const MAT = {
  skin: M('#d9a07a', { roughness: 0.65 }), wood: M('#8a5a32'), darkWood: M('#5d3b20'), metal: M('#b9c0c7', { metalness: 0.8, roughness: 0.35 }),
  dark: M('#2b2d31', { metalness: 0.6, roughness: 0.4 }), stone: M('#6d6a64', { flatShading: true }), flint: M('#3b3f46', { flatShading: true, roughness: 0.3 }),
  rope: M('#c9ad7a'), net: M('#d7c79a', { wireframe: true }), leaf: M('#4f7a2b'), red: M('#b03a2e'), cloth: M('#6e8a9a'), line: new THREE.LineBasicMaterial({ color: '#f4f4f4' }),
  fire: new THREE.MeshBasicMaterial({ color: '#ffb347' }), glass: M('#9fd6e8', { transparent: true, opacity: 0.55, roughness: 0.1 }),
};

function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cyl(r1, r2, h, mat, seg = 8) { return new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); }

function hand(side = 1) {
  // a rounded, slightly tanned hand + forearm in a rolled-up sleeve (capsules instead of boxes)
  const g = new THREE.Group();
  const cap = (r, l, x, y, z, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 8), MAT.skin); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); return m; };
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), MAT.skin); palm.scale.set(1.0, 0.45, 1.15); g.add(palm);
  for (let i = 0; i < 4; i++) g.add(cap(0.0105, 0.045 - Math.abs(i - 1.5) * 0.006, -0.03 + i * 0.02, -0.008, -0.075, -1.25, 0));
  g.add(cap(0.012, 0.035, 0.048 * side, 0.002, -0.025, -1.0, -0.7 * side));
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.26, 4, 10), MAT.skin); arm.rotation.x = Math.PI / 2; arm.position.set(0, -0.004, 0.19); g.add(arm);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.13, 12), MAT.cloth); sleeve.rotation.x = Math.PI / 2; sleeve.position.set(0, -0.004, 0.37); g.add(sleeve);
  return g;
}

/** tool builders → Group whose origin is the grip; the tool points along −z (forward) or +y (up) */
const TOOLS = {
  none: () => new THREE.Group(),
  knife: () => knifeModel(1),
  machete: () => knifeModel(2.3),
  axe: MODELS.axe,
  stone_axe: MODELS.stone_axe,
  spear: () => { const g = new THREE.Group(); const s = cyl(0.014, 0.016, 1.7, MAT.wood); s.rotation.x = Math.PI / 2; s.position.z = -0.45; g.add(s); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.14, 6), MAT.flint); tip.rotation.x = -Math.PI / 2; tip.position.z = -1.36; g.add(tip); return g; },
  club: () => { const g = new THREE.Group(); const s = cyl(0.035, 0.018, 0.6, MAT.wood); s.position.y = 0.25; g.add(s); return g; },
  bow: () => {
    const g = new THREE.Group();
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(0, 0, -0.22), new THREE.Vector3(0, -0.55, 0));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.013, 6), MAT.wood));
    const str = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(0, 0, 0.02), new THREE.Vector3(0, -0.55, 0)]);
    const line = new THREE.Line(str, MAT.line); line.name = 'string'; g.add(line);
    const arrow = new THREE.Group(); arrow.name = 'arrow';
    const sh = cyl(0.005, 0.005, 0.7, MAT.wood, 5); sh.rotation.x = Math.PI / 2; sh.position.z = -0.32; arrow.add(sh);
    const ah = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 5), MAT.flint); ah.rotation.x = -Math.PI / 2; ah.position.z = -0.69; arrow.add(ah);
    g.add(arrow);
    return g;
  },
  rod: () => {
    const g = new THREE.Group();
    const r = cyl(0.006, 0.015, 1.9, MAT.wood, 6); r.position.set(0, 0.872, -0.2227); r.rotation.x = -0.25; g.add(r);
    const reel = cyl(0.03, 0.03, 0.03, MAT.dark, 10); reel.rotation.z = Math.PI / 2; reel.position.set(0.026, 0.13, -0.033); g.add(reel);
    const ln = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.82, -0.46), new THREE.Vector3(0, 0.5, -1.5)]);
    const line = new THREE.Line(ln, MAT.line); line.name = 'line'; g.add(line);
    return g;
  },
  net: () => { const g = new THREE.Group(); const n = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), MAT.net); n.position.set(0, 0.05, -0.15); n.rotation.x = Math.PI; g.add(n); const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.01, 6, 20), MAT.rope); r.rotation.x = Math.PI / 2; r.position.set(0, 0.05, -0.15); g.add(r); return g; },
  rifle: () => { const g = new THREE.Group(); g.add(box(0.045, 0.07, 0.42, MAT.darkWood, 0, -0.01, 0.05)); const b = cyl(0.012, 0.012, 0.6, MAT.dark); b.rotation.x = Math.PI / 2; b.position.set(0, 0.03, -0.4); g.add(b); g.add(box(0.04, 0.05, 0.22, MAT.dark, 0, 0.025, -0.1)); const s = box(0.004, 0.02, 0.01, MAT.dark, 0, 0.065, -0.66); g.add(s); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); f.name = 'flash'; f.position.set(0, 0.03, -0.72); g.add(f); return g; },
  pistol: () => { const g = new THREE.Group(); g.add(box(0.03, 0.04, 0.16, MAT.dark, 0, 0.04, -0.06)); const gr = box(0.028, 0.09, 0.04, MAT.darkWood, 0, -0.01, 0.01); gr.rotation.x = 0.25; g.add(gr); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); f.name = 'flash'; f.position.set(0, 0.045, -0.16); g.add(f); return g; },
  flint: () => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 0), MAT.flint); s.scale.set(1, 0.7, 1.3); g.add(s); return g; },
  steel: () => { const g = new THREE.Group(); g.add(box(0.07, 0.012, 0.03, MAT.metal)); return g; },
  stone: () => { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), MAT.stone); const g = new THREE.Group(); g.add(s); return g; },
  stick: () => { const g = new THREE.Group(); const s = cyl(0.012, 0.014, 0.6, MAT.wood, 6); s.position.y = 0.2; g.add(s); return g; },
  torch: () => { const g = new THREE.Group(); const s = cyl(0.016, 0.02, 0.5, MAT.wood, 6); s.position.y = 0.15; g.add(s); const c = cyl(0.03, 0.025, 0.08, MAT.rope, 6); c.position.y = 0.42; g.add(c); const f = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 7), MAT.fire); f.name = 'flame'; f.position.y = 0.52; g.add(f); const l = new THREE.PointLight('#ffa040', 3, 9, 1.6); l.name = 'light'; l.position.y = 0.55; g.add(l); return g; },
  bottle: () => { const g = new THREE.Group(); const b = cyl(0.035, 0.035, 0.18, MAT.glass, 10); b.position.y = 0.05; g.add(b); const c = cyl(0.015, 0.015, 0.03, MAT.dark, 8); c.position.y = 0.155; g.add(c); return g; },
  pot: () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.12, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#8b8f93', metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide })); p.position.set(0, 0.02, -0.12); g.add(p); return g; },
  coconut: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M('#5b4a24'))); return g; },
  food: () => { const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M('#c2552e')); f.scale.set(1.4, 0.8, 1); g.add(f); return g; },
  rope: () => { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 16), MAT.rope); t.rotation.y = Math.PI / 2; g.add(t); return g; },
  shovel: () => { const g = new THREE.Group(); const h = cyl(0.015, 0.015, 0.8, MAT.wood); h.position.y = 0.3; g.add(h); g.add(box(0.14, 0.18, 0.01, MAT.metal, 0, -0.15, 0)); return g; },
  hammer: () => { const g = new THREE.Group(); const h = cyl(0.014, 0.016, 0.32, MAT.wood); h.position.y = 0.1; g.add(h); g.add(box(0.04, 0.04, 0.11, MAT.stone, 0, 0.27, 0)); return g; },
  leaf: () => { const g = new THREE.Group(); const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.25), new THREE.MeshStandardMaterial({ color: '#4f7a2b', side: THREE.DoubleSide })); g.add(l); return g; },
};

// rest poses for the right hand per tool family (position relative to the camera, rotation)
const HOLD = {
  default: { p: [0.27, -0.3, -0.45], r: [0.15, 0, 0] },
  long: { p: [0.25, -0.3, -0.46], r: [0.32, 0.3, 0.08] },       // axe, club, torch, stick, shovel, hammer (blade up)
  spear: { p: [0.24, -0.23, -0.34], r: [0.03, 0.06, 0] },
  bow: { p: [-0.18, -0.12, -0.55], r: [0, 0, 0.12] },        // bow held in the LEFT hand
  rod: { p: [0.23, -0.27, -0.42], r: [0.1, 0.05, 0] },
  gun: { p: [0.2, -0.22, -0.42], r: [0, 0, 0] },
  rifle: { p: [0.18, -0.24, -0.3], r: [0, 0, 0] },
  small: { p: [0.25, -0.28, -0.42], r: [0.1, 0, 0] },
  knife: { p: [0.25, -0.24, -0.45], r: [0.18, 0.2, 0.1] },
};
const FAMILY = { axe: 'long', stone_axe: 'long', club: 'long', torch: 'long', stick: 'long', shovel: 'long', hammer: 'long', spear: 'spear', bow: 'bow', rod: 'rod', pistol: 'gun', rifle: 'rifle', knife: 'knife', machete: 'knife', flint: 'small', stone: 'small', bottle: 'small', coconut: 'small', food: 'small', rope: 'small', leaf: 'small', net: 'small', pot: 'small', steel: 'small' };

export const VIEW_TOOLS = Object.keys(TOOLS);
/** a new model of a tool (for the VR hand), and how it sits in the hand: 'up' (a handle in the fist, the tool on top),
 *  'fwd' (pointing forward), 'left' (a bow), 'palm' (lying in the open hand) */
export const buildTool = (name) => (TOOLS[name] || TOOLS.food)();
export const GRIP = { axe: 'up', stone_axe: 'up', club: 'up', torch: 'up', stick: 'up', shovel: 'up', hammer: 'up', rod: 'up', spear: 'fwd', knife: 'fwd', machete: 'fwd', pistol: 'fwd', rifle: 'fwd', bow: 'left' };
const TRUE_SIZE = new Set(['axe', 'stone_axe']); // modelled at the size they really have (the older long tools are too long)

export class ViewModel {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.name = 'viewmodel';
    camera.add(this.root);
    this.right = new THREE.Group();
    this.left = new THREE.Group();
    this.root.add(this.right, this.left);
    this.rHand = hand(1); this.rHand.rotation.set(0, 0, 0);
    this.lHand = hand(-1); this.lHand.scale.x = -1;
    this.rFist = new THREE.Mesh(handGeometry(1, 'fist'), HAND_MAT); this.lFist = new THREE.Mesh(handGeometry(-1, 'fist'), HAND_MAT);
    this.right.add(this.rHand, this.rFist); this.left.add(this.lHand, this.lFist);
    this.tool = null;
    this.toolName = 'none';
    this.anim = null;       // { kind, t, dur }
    this.draw = 0;          // bow draw 0…1 / rod tension
    this.t = 0;
    this.visible = true;
    this.setTool('none');
    // keep the view model always on top of the world (no clipping into trees)
    this.root.traverse((o) => { if (o.isMesh) { o.renderOrder = 10; } });
  }

  setTool(name) {
    if (!TOOLS[name]) name = 'food';
    if (this.tool) this.tool.parent?.remove(this.tool);
    this.toolName = name;
    this.tool = TOOLS[name]();
    this.family = FAMILY[name] || 'default';
    const hold = HOLD[this.family];
    const grip = GRIP[name];
    this.rHand.visible = !grip || grip === 'left'; this.rFist.visible = !this.rHand.visible;
    this.lFist.visible = grip === 'left'; this.lHand.visible = !this.lFist.visible;
    const up = grip === 'up' || grip === 'left';
    this.rFist.geometry = handGeometry(1, grip === 'fwd' ? 'fwd' : 'fist');
    for (const f of [this.rFist, this.lFist]) { f.quaternion.identity(); if (up) f.quaternion.copy(UP_TO_GRIP).invert(); }
    if (this.family === 'bow') { this.left.add(this.tool); this.tool.position.set(0, 0, 0); }
    else { this.right.add(this.tool); this.tool.position.set(0, grip ? 0 : 0.02, grip ? 0 : -0.04); if (this.family === 'long' && !TRUE_SIZE.has(name)) this.tool.scale.setScalar(0.72); }
    this.tool.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; } });
    this.hold = hold;
    this.leftVisible = ['bow', 'rifle', 'rod'].includes(this.family) || name === 'flint' || name === 'net';
    if (name === 'flint') { const st = TOOLS.steel(); st.position.set(0, 0.02, -0.04); this.left.add(st); this.steel = st; } else if (this.steel) { this.steel.parent?.remove(this.steel); this.steel = null; }
    this.anim = { kind: 'equip', t: 0, dur: 0.35 };
  }

  play(kind, dur) {
    const D = { swing: 0.42, chop: 0.56, thrust: 0.35, cast: 0.7, throw: 0.55, recoil: 0.25, strike: 0.3, eat: 0.9, drink: 1.0, pick: 0.4, release: 0.25, rub: 0.25, reel: 0.2, hammer: 0.35 };
    this.anim = { kind, t: 0, dur: dur || D[kind] || 0.4 };
  }

  update(dt, { moving = 0, running = false, swimming = false } = {}) {
    this.t += dt;
    this.root.visible = this.visible && !swimming;
    const h = this.hold;
    const bob = moving ? Math.sin(this.t * (running ? 13 : 8.5)) * (running ? 0.022 : 0.012) : Math.sin(this.t * 1.6) * 0.004;
    const sideBob = moving ? Math.cos(this.t * (running ? 6.5 : 4.25)) * (running ? 0.018 : 0.008) : 0;
    let px = h.p[0] + sideBob, py = h.p[1] + bob, pz = h.p[2];
    let rx = h.r[0], ry = h.r[1], rz = h.r[2];
    let lx = -0.27, ly = -0.34, lz = -0.42, lrx = 0.15, lry = 0, lrz = 0;
    if (this.family === 'bow') { lx = h.p[0]; ly = h.p[1] + bob; lz = h.p[2]; lrz = h.r[2]; px = 0.12 - this.draw * 0.05; py = -0.14 + bob; pz = -0.5 + this.draw * 0.32; rx = 0; }
    if (this.family === 'rifle') { lx = 0.02; ly = -0.22 + bob; lz = -0.62; lrx = 0.1; }
    if (this.family === 'rod') { lx = 0.12; ly = -0.42 + bob; lz = -0.32; }
    if (this.toolName === 'flint') { lx = -0.12; ly = -0.26 + bob; lz = -0.45; }

    const a = this.anim;
    if (a) {
      a.t += dt;
      const u = Math.min(1, a.t / a.dur);
      const e = Math.sin(u * Math.PI);
      switch (a.kind) {
        case 'equip': py -= (1 - u) * 0.3; break;
        case 'swing': case 'hammer': {
          const up = u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65;
          rx += up * -1.1 + (u > 0.35 ? (1 - up) * 0.4 : 0); py += up * 0.12; pz += up * 0.05; px -= up * 0.05; break;
        }
        case 'chop': { // back over the shoulder, down, stuck in the wood for a moment, out again (the edge arrives at half time)
          const up = u < 0.3 ? Math.sin((u / 0.3) * Math.PI / 2) : u < 0.5 ? 1 - ((u - 0.3) / 0.2) ** 2 * 1.75 : u < 0.68 ? -0.75 : -0.75 * (1 - (u - 0.68) / 0.32);
          rx += up > 0 ? up * 0.75 : up * 0.95; ry += up > 0 ? -up * 0.35 : -up * 0.5; rz += up > 0 ? -up * 0.25 : -up * 0.35;
          px += up > 0 ? up * 0.06 : up * 0.16; py += up > 0 ? up * 0.16 : -up * 0.07; pz += up > 0 ? up * 0.12 : up * 0.3;
          if (u > 0.5 && u < 0.62) py += Math.sin((u - 0.5) * 90) * 0.004; break;
        }
        case 'thrust': pz -= e * 0.35; py += e * 0.04; break;
        case 'cast': rx += (u < 0.4 ? -(u / 0.4) * 1.0 : -1.0 + ((u - 0.4) / 0.6) * 1.6); py += e * 0.1; break;
        case 'reel': rz += Math.sin(u * Math.PI * 2) * 0.08; break;
        case 'throw': pz -= (u < 0.3 ? -u / 0.3 * 0.15 : (u - 0.3) / 0.7 * 0.5); py += e * 0.15; rx -= e * 0.6; break;
        case 'recoil': rx += e * 0.25; pz += e * 0.06; break;
        case 'strike': px -= e * 0.12; py += e * 0.05; lx += e * 0.08; break;
        case 'rub': px += Math.sin(u * Math.PI * 2) * 0.06; lx -= Math.sin(u * Math.PI * 2) * 0.06; break;
        case 'eat': case 'drink': px -= e * 0.2; py += e * 0.18; pz += e * 0.18; rx -= e * 0.6; break;
        case 'pick': py -= e * 0.25; pz -= e * 0.15; rx += e * 0.6; break;
        case 'release': pz -= e * 0.03; break;
      }
      if (u >= 1) this.anim = null;
    }
    this.right.position.set(px, py, pz); this.right.rotation.set(rx, ry, rz);
    this.left.position.set(lx, ly, lz); this.left.rotation.set(lrx, lry, lrz);
    this.left.visible = this.leftVisible;
    // bow: string pulled back with the draw
    if (this.family === 'bow') {
      const s = this.tool.getObjectByName('string');
      if (s) { const p = s.geometry.attributes.position; p.setZ(1, 0.02 + this.draw * 0.32); p.needsUpdate = true; }
      const ar = this.tool.getObjectByName('arrow');
      if (ar) { ar.visible = this.hasArrow !== false; ar.position.z = this.draw * 0.32; }
    }
    const fl = this.tool.getObjectByName('flash');
    if (fl) fl.material.opacity = a && a.kind === 'recoil' && a.t < 0.06 ? 1 : 0;
    const flame = this.tool.getObjectByName('flame');
    if (flame) { flame.scale.y = 0.8 + Math.sin(this.t * 17) * 0.15 + Math.sin(this.t * 7) * 0.1; }
  }
}
