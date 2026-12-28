// js/table.js — the duel mat in 3D and every card on it. sync(D) makes the table match the duel state:
// each card is one object found by its id (hand / team / back / field / plots by uid, V stages by slot, bugs by
// bid), so a card that moves from the hand to the team glides there. New cards come from the deck, cards that
// leave go to the discard pile.
//
// The V is drawn on the mat: the design stages go down the left arm, Coding sits at the bottom, the tests go up
// the right arm at the same heights as the stages they check (dotted lines join the pairs), Release is at the top
// right. Every stage lies on a little stand that tips it toward you; stages not placed yet are see-through "plans"
// on their stands, so the whole project is always in view; the next one glows. A short V gets bigger cards. On a
// phone held upright everything moves closer to the middle (PLACES.tall). The bugs live in js/swarm.js.
import * as THREE from 'three';
import { CardMesh, CARD_W, CARD_H, faceTexture, clearFaceCache } from './cardmesh.js';
import { canvasTex } from './board.js';
import { TABLE_H } from './room.js';
import { FONT, fit, layout, drawLines } from './text.js';
import { C } from './engine.js';
import { cardFace } from './faces.js';
import { Swarm } from './swarm.js';

const Y = TABLE_H + 0.002;
const UP = new THREE.Vector3(0, 1, 0);
const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); // face up on the table
const FLAT_DOWN = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, Math.PI)); // face down
const ENEMY_FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI)); // face up, readable from the enemy side (we keep ours readable instead)

export const Z = { enemy: -0.5, enemyHand: -0.7, team: 0.37, back: 0.37 };
const TILT = 0.44, TILT_ENEMY = 0.72, TILT_MINE = 0.26; // how far the cards are tipped toward you (radians)
const tipped = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + a, 0, 0));
const ON_STAND = tipped(TILT), ENEMY_UP = tipped(TILT_ENEMY), MINE_UP = tipped(TILT_MINE);
const SURFACE = new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, 0, 0)); // the surface of a card on its stand: y = its normal
const TMP = new THREE.Vector3(), EYE = new THREE.Vector3();
const lift = (a, scale) => Y + 0.002 + Math.sin(a) * CARD_H * scale / 2;

// where things lie: first x and step of each row (metres). tall: a phone held upright
const PLACES = {
  wide: { team: [-0.53, 0.112], back: [0.235, 0.116], field: [-0.2, 0.2], plots: [-0.64, 0.12], ehand: 0.44, mineZ: 0.262, piles: { deck: [0.68, 0.06], discard: [0.68, 0.24], edeck: [0.6, -0.5], ediscard: [0.73, -0.5] },
    zones: [[-0.29, -0.6, 0.29, -0.4], [-0.74, -0.6, -0.38, -0.4], [-0.595, 0.165, -0.245, 0.355], [0.165, 0.165, 0.535, 0.355]] },
  tall: { team: [-0.345, 0.098], back: [0.15, 0.098], field: [-0.12, 0.15], plots: [-0.38, 0.1], ehand: 0.3, mineZ: 0.232, piles: { deck: [0.4, 0.07], discard: [0.4, -0.06], edeck: [0.42, -0.62], ediscard: [0.42, -0.48] },
    zones: [[-0.2, -0.6, 0.27, -0.4], [-0.44, -0.6, -0.22, -0.4], [-0.405, 0.135, -0.09, 0.325], [0.09, 0.135, 0.405, 0.325]] },
};

// positions of the V slots for a track (index → {x, z, level, side}); .scale = the size of its cards
export function vLayout(track, tall = false, bare = false) {
  const groups = track.map((id) => C(id).group);
  const mk = groups.indexOf('make');
  const nDesign = groups.filter((g) => g === 'design').length;
  // a short V has room for big cards
  const [scale, dx, dz, zBottom, xRel] = bare ? (tall ? [1.5, 0.175, 0.23, 0.12, 0.165] : [2.05, 0.3, 0.235, 0.12, 0.27]) : tall
    ? (nDesign >= 3 ? [0.9, 0.1, 0.122, 0.11, 0] : nDesign === 2 ? [1.02, 0.118, 0.15, 0.1, 0.125] : [1.3, 0.155, 0.2, 0.07, 0.15])
    : (nDesign >= 3 ? [1.08, 0.137, 0.14, 0.165, 0.135] : nDesign === 2 ? [1.32, 0.172, 0.172, 0.145, 0.16] : [1.72, 0.225, 0.23, 0.1, 0.225]);
  const out = [];
  let testLevel = 0, topZ = zBottom;
  track.forEach((id, i) => {
    const g = groups[i];
    let level, side;
    if (g === 'design') { level = mk - i; side = -1; }
    else if (g === 'make') { level = 0; side = 0; }
    else if (g === 'test') { testLevel++; level = testLevel; side = 1; }
    else { level = Math.max(1, testLevel); side = 2; }
    let x = side === 0 ? 0 : side === -1 ? -level * dx : level * dx;
    let z = zBottom - level * dz;
    if (side === 2) { x = testLevel * dx + xRel; z = zBottom - (testLevel + (xRel ? 0 : 1)) * dz; }
    topZ = Math.min(topZ, z);
    out.push({ x, z, level, side, id });
  });
  // the whole V in the middle of the table (Release hangs over on the right)
  const shift = (out[0].x + out[out.length - 1].x) / 2 * (tall ? 1 : nDesign === 1 ? 0.8 : 0.6);
  for (const p of out) p.x -= shift;
  const rel = out[out.length - 1];
  out.opsPos = xRel ? { x: rel.x + 0.052 * scale + 0.06, z: rel.z } : { x: rel.x - 0.052 * scale - 0.06, z: rel.z };
  out.topZ = topZ;
  out.scale = scale;
  return out;
}

// a canvas texture with a big number / text (for the little signs on bugs and troubles)
function labelSprite(w = 128, h = 64) {
  const { canvas, ctx, tex } = canvasTex(w, h);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.renderOrder = 40;
  s.raycast = () => {};
  s.userData.paint = (text, bg = '#d22', fg = '#fff') => {
    if (s.userData.last === text + bg) return;
    s.userData.last = text + bg;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(4, 4, w - 8, h - 8, h / 2 - 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = fg; ctx.font = `900 ${h * 0.62}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
    tex.needsUpdate = true;
  };
  return s;
}

// the stands under the V: a wedge as deep as a tipped card of scale 1 (one instance per stage)
function standGeometry() {
  const w = CARD_W * 0.46, zf = Math.cos(TILT) * CARD_H / 2, h = Math.sin(TILT) * CARD_H;
  const A = [[-w, 0, zf], [w, 0, zf], [w, 0, -zf], [-w, 0, -zf], [w, h, -zf], [-w, h, -zf]];
  const tri = [[0, 1, 4], [0, 4, 5], [2, 3, 5], [2, 5, 4], [1, 2, 4], [3, 0, 5]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((t) => t.flatMap((i) => A[i])), 3));
  g.computeVertexNormals();
  return g;
}

// a hologram that rises from a card (a stage's or trouble's picture on a glowing plane)
export function hologram(card, size = 0.16) {
  const { ctx, tex } = canvasTex(256, 256);
  const g = new THREE.Group();
  ctx.clearRect(0, 0, 256, 256);
  const face = faceTexture(card);
  // draw the art region of the card face (it is a canvas texture)
  const src = face.image;
  ctx.save();
  ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(src, 30, 172, 452, 250, -60, 26, 376, 208);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,230,255,0.9)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.stroke();
  tex.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.renderOrder = 35;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.35, size * 0.45, 0.25, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.position.y = 0.125;
  g.add(beam, m);
  g.userData.plane = m; g.userData.beam = beam;
  return g;
}

export class Table {
  constructor(app) {
    this.app = app;
    this.group = new THREE.Group();
    app.scene.add(this.group);
    this.cards = new Map(); // key → CardMesh
    this.extras = new THREE.Group(); // V lines, slot frames
    this.group.add(this.extras);
    this.mat = this.makeMat();
    this.group.add(this.mat);
    this.swarm = new Swarm(this.group, labelSprite);
    this.bugs = this.swarm.bugs; // bid → bug object
    this.handGroup = new THREE.Group(); // PC: on the camera. VR: in the world
    this.over = new Map(); // key → {pos, quat, scale} overrides for effects
    this.hoverKey = null;
    this.highlight = new Map(); // key → colour
    this.dim = false;
    this.t = 0;
    this.stamps = new Map();
    this.layout = null;
    this.vr = false;
    this.places = PLACES.wide;
    // the deck / discard piles: a block as high as the pile and a card on top
    this.piles = {};
    const block = new THREE.BoxGeometry(CARD_W * 0.98, 1, CARD_H * 0.98).translate(0, 0.5, 0), paper = new THREE.MeshStandardMaterial({ color: '#d9dde8', roughness: 0.7 });
    for (const name of ['deck', 'discard', 'edeck', 'ediscard']) {
      const g = new THREE.Group();
      const stack = new THREE.Mesh(block, paper);
      const top = new CardMesh({ id: 'pile', type: 'unit', name: '' });
      top.quaternion.copy(name.includes('discard') ? FLAT : FLAT_DOWN);
      g.add(stack, top);
      g.scale.setScalar(0.85);
      g.userData = { hit: { kind: 'pile', pile: name }, count: 0, stack, top };
      const lab = labelSprite(160, 64);
      lab.scale.set(0.07, 0.028, 1);
      g.add(lab);
      g.userData.label = lab;
      g.visible = false;
      this.group.add(g);
      this.piles[name] = g;
    }
    this.placePiles();
  }
  placePiles() { for (const [name, g] of Object.entries(this.piles)) { const [x, z] = this.places.piles[name]; g.position.set(x, Y, z); } }

  makeMat() {
    const { ctx: c, tex } = canvasTex(2048, 1600);
    const W = 2048, H = 1600;
    tex.anisotropy = 8;
    this.matCanvas = { c, tex, W, H };
    this.paintMat();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 1.44), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.25 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = TABLE_H + 0.0005;
    return m;
  }

  paintMat() {
    const { c, W, H } = this.matCanvas;
    const g = c.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, '#16285a'); g.addColorStop(1, '#0a1230');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(127,227,255,0.12)'; c.lineWidth = 2;
    for (let x = 0; x < W; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.strokeStyle = 'rgba(255,207,63,0.6)'; c.lineWidth = 8;
    c.beginPath(); c.roundRect(20, 20, W - 40, H - 40, 60); c.stroke();
    // the centre line between the two sides
    if (this.bare) return;
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 4; c.setLineDash([24, 18]);
    c.beginPath(); c.moveTo(60, H * 0.33); c.lineTo(W - 60, H * 0.33); c.stroke(); c.setLineDash([]);
  }

  // zone labels painted on the mat (metres → mat pixels)
  paintZones(D) {
    this.paintMat();
    const { c, tex, W, H } = this.matCanvas;
    const px = (x) => (x / 1.84 + 0.5) * W, pz = (z) => (z / 1.44 + 0.5) * H;
    const zone = (x0, z0, x1, z1, label, col) => {
      c.fillStyle = col.replace('1)', '0.08)'); c.strokeStyle = col.replace('1)', '0.45)'); c.lineWidth = 4;
      c.beginPath(); c.roundRect(px(x0), pz(z0), px(x1) - px(x0), pz(z1) - pz(z0), 24); c.fill(); c.stroke();
      c.fillStyle = col.replace('1)', '0.75)'); c.font = `800 30px ${FONT}`; c.textAlign = 'left';
      c.fillText(label, px(x0) + 16, pz(z0) + 38);
    };
    const [f, p, t, b] = this.places.zones;
    if (!this.bare) {
      zone(...f, 'トラブル  Trouble', 'rgba(190,140,255,1)');
      zone(...p, 'たくらみ  Plot', 'rgba(150,160,220,1)');
      zone(...t, 'チーム  Team', 'rgba(110,170,255,1)');
      zone(...b, 'そなえ  Guard', 'rgba(255,140,190,1)');
    } else { // chapter 1: what the V is, in four words
      const L = this.layout, down = Math.cos(TILT) * CARD_H * L.scale / 2 + 0.014, big = this.tall ? 38 : 50;
      L.forEach((p, i) => {
        const [w, col] = { design: ['{決|き}める', '#7fe3ff'], make: ['{作|つく}る', '#7fe3ff'], test: ['{確|たし}かめる', '#5fe0b0'], release: ['{出|だ}す', '#ffcf3f'] }[C(D.track[i]).group];
        const T = layout(c, w, 600, big, { ruby: this.app.settings.ruby, weight: 900 });
        drawLines(c, T, px(p.x) - 300, pz(p.z + down), { color: col, rubyColor: col, align: 'center', w: 600 });
      });
    }
    tex.needsUpdate = true;
  }

  // set up the V for this duel: slots, pair lines, plan cards
  setTrack(D) {
    for (const o of this.extras.children) { if (o.isInstancedMesh) o.dispose(); else { o.geometry.dispose(); o.material.dispose(); } }
    this.extras.clear();
    for (const [k, m] of this.cards) if (k.startsWith('v:') || k.startsWith('plan:')) { this.group.remove(m); this.cards.delete(k); }
    this.tall = !this.vr && innerWidth < innerHeight;
    this.places = this.tall ? PLACES.tall : PLACES.wide;
    this.bare = !!D.ch.tutorial; // chapter 1: only the V, no troubles, members or guards yet
    this.placePiles();
    this.layout = vLayout(D.track, this.tall, this.bare);
    this.swarm.k = this.layout.scale;
    this.paintZones(D);
    const L = this.layout, sc = L.scale;
    // the V line
    const pts = L.filter((p) => p.side !== 2).map((p) => new THREE.Vector3(p.x, Y + 0.001, p.z));
    const vline = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffcf3f', transparent: true, opacity: 0.55 }));
    this.extras.add(vline);
    // the stands, with a line of light in front (gold for Release)
    const stands = new THREE.InstancedMesh(this.standGeo ||= standGeometry(), this.standMat ||= new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.35 }), L.length);
    const strips = new THREE.InstancedMesh(this.stripGeo ||= new THREE.BoxGeometry(CARD_W * 1.04, 0.004, 0.006), this.stripMat ||= new THREE.MeshBasicMaterial({ toneMapped: false }), L.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    L.forEach((p, i) => {
      m4.makeScale(sc, sc, sc).setPosition(p.x, Y, p.z);
      stands.setMatrixAt(i, m4); stands.setColorAt(i, col.set(p.side === 2 ? '#6b521a' : '#22377a'));
      strips.setMatrixAt(i, m4.makeScale(sc, 1, 1).setPosition(p.x, Y + 0.002, p.z + Math.cos(TILT) * CARD_H * sc / 2 + 0.006));
      strips.setColorAt(i, col.set(p.side === 2 ? '#ffcf3f' : p.side === 1 ? '#2fd08f' : '#4fb9ff'));
    });
    stands.frustumCulled = strips.frustumCulled = false;
    this.extras.add(stands, strips);
    // pair lines (dotted): test ↔ the stages it checks
    this.pairLines = [];
    for (const [tid, pids] of Object.entries(D.pair)) {
      const ti = D.track.indexOf(tid);
      for (const pid of pids) {
        const pi = D.track.indexOf(pid);
        const a = L[ti], b = L[pi];
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(b.x + 0.055 * sc, Y + 0.004, b.z), new THREE.Vector3(a.x - 0.055 * sc, Y + 0.004, a.z)]);
        const line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: '#7fe3ff', dashSize: 0.012, gapSize: 0.01, transparent: true, opacity: 0.6 }));
        line.computeLineDistances();
        line.userData = { test: ti, stage: pi };
        this.extras.add(line);
        this.pairLines.push(line);
      }
    }
    // ops marker
    const ops = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.036, 32), new THREE.MeshBasicMaterial({ color: '#ffcf3f', transparent: true, opacity: 0.5 }));
    ops.rotation.x = -Math.PI / 2; ops.position.set(L.opsPos.x, Y + 0.001, L.opsPos.z);
    this.extras.add(ops);
    this.opsRing = ops;
    // the name plate of who sits across
    this.plate ||= this.makePlate();
    this.plate.visible = !this.tall;
    const pc = this.plate.userData.ctx, pw = 640, ph = 150;
    const g = pc.createLinearGradient(0, 0, 0, ph); g.addColorStop(0, '#3b2a6b'); g.addColorStop(1, '#1c1238');
    pc.fillStyle = g; pc.fillRect(0, 0, pw, ph);
    pc.strokeStyle = '#ffcf3f'; pc.lineWidth = 6; pc.strokeRect(8, 8, pw - 16, ph - 16);
    const NL = fit(pc, D.ch.enemy.name, pw - 60, ph - 30, 58, { ruby: this.app.settings.ruby, weight: 900 });
    drawLines(pc, NL, 30, (ph - NL.length * NL.lineH) / 2 - 2, { color: '#ffffff', rubyColor: '#d7c2ff', align: 'center', w: pw - 60 });
    this.plate.userData.tex.needsUpdate = true;
    const z0 = this.places.zones[0];
    this.plate.position.set(z0[0] - 0.2, Y + 0.034, -0.665);
  }
  makePlate() {
    const { ctx, tex } = canvasTex(640, 150);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.075), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.rotation.x = -0.35;
    m.userData = { ctx, tex };
    this.group.add(m);
    return m;
  }

  pilePos(name) { return this.piles[name].position.clone().add(new THREE.Vector3(0, 0.02, 0)); }

  // get (or make) the card object for a key
  ensure(key, card, from) {
    let m = this.cards.get(key);
    if (!m) {
      m = new CardMesh(card, { ruby: this.app.settings.ruby });
      if (from) { m.position.copy(from.pos); if (from.quat) m.quaternion.copy(from.quat); m.scale.setScalar(from.scale || 1); }
      this.group.add(m);
      this.cards.set(key, m);
      m.userData.key = key;
      m.userData.born = this.t;
    } else if (m.card.id !== card.id || m.card.faceKey !== card.faceKey) m.setCard(card, { ruby: this.app.settings.ruby });
    if (m.userData.leaving) { m.userData.leaving = 0; if (m.parent !== this.group && m.parent !== this.handGroup) this.group.add(m); }
    m.userData.seen = this.syncN;
    return m;
  }

  // ---- sync with the duel ----
  sync(D) {
    if (!this.layout || (!this.vr && innerWidth < innerHeight) !== this.tall) this.setTrack(D);
    this.syncN = (this.syncN || 0) + 1;
    const L = this.layout, sc = L.scale, P = this.places, yStand = lift(TILT, sc);
    const deckFrom = { pos: this.pilePos('deck'), quat: FLAT_DOWN, scale: 0.85 };
    const edeckFrom = { pos: this.pilePos('edeck'), quat: FLAT_DOWN, scale: 0.85 };
    // V slots: placed stages (solid) and plans (see-through)
    D.track.forEach((id, i) => {
      const p = L[i];
      const st = D.placed[i];
      const key = 'v:' + i;
      if (st && !st.skipped) {
        const m = this.ensure(key, cardFace(id, { stage: st }), { pos: new THREE.Vector3(p.x, Y + 0.3, p.z + 0.2), quat: ON_STAND, scale: sc * 1.3 });
        m.target.pos.set(p.x, yStand, p.z);
        m.target.quat.copy(ON_STAND);
        m.target.scale = sc;
        m.userData.hit = { kind: 'slot', idx: i, placed: true };
        m.setOpacity?.(1);
        this.stamp(i, m, st.approved);
        this.syncBugs(D, st, p);
      } else {
        const holeKey = 'hole:' + i;
        if (st && st.skipped) {
          // a hole: a cracked dark slot with its bugs
          const m = this.ensure(holeKey, cardFace(id, { hole: true }));
          m.target.pos.set(p.x, yStand, p.z); m.target.quat.copy(ON_STAND); m.target.scale = sc;
          m.userData.hit = { kind: 'slot', idx: i, hole: true };
          this.syncBugs(D, st, p);
        }
        if (!st && i >= D.ptr && !D.released) {
          const m = this.ensure('plan:' + i, cardFace(id, { plan: true }), { pos: new THREE.Vector3(p.x, yStand, p.z), quat: ON_STAND, scale: sc * 0.6 });
          m.target.pos.set(p.x, yStand, p.z); m.target.quat.copy(ON_STAND); m.target.scale = sc;
          m.userData.hit = { kind: 'plan', idx: i };
        }
      }
    });
    // hand (player)
    const hand = D.p.hand;
    hand.forEach((h, i) => {
      const m = this.ensure('c:' + h.uid, cardFace(h.id), deckFrom);
      m.userData.hit = { kind: 'hand', uid: h.uid, id: h.id };
      this.handPose(m, i, hand.length);
    });
    // team
    D.p.team.forEach((u, i) => {
      const m = this.ensure('c:' + u.uid, cardFace(u.id, { unit: u, D }), deckFrom);
      m.target.pos.set(P.team[0] + i * P.team[1], lift(TILT_MINE, 1), P.mineZ);
      m.target.quat.copy(MINE_UP);
      if (u.tired || u.acted) m.target.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), u.tired ? 0.5 : 0.18));
      m.target.scale = 1;
      m.userData.hit = { kind: 'team', uid: u.uid, id: u.id };
      this.unitSign(m, u, D);
    });
    // back row (guards face down, documents face up)
    D.p.back.forEach((b, i) => {
      const m = this.ensure('c:' + b.uid, cardFace(b.id), deckFrom);
      m.target.pos.set(P.back[0] + i * P.back[1], b.down ? Y + 0.002 : lift(TILT_MINE, 1), P.mineZ);
      m.target.quat.copy(b.down ? FLAT_DOWN : MINE_UP);
      m.target.scale = 1;
      m.userData.hit = { kind: 'back', uid: b.uid, id: b.id, down: b.down };
    });
    // enemy field
    D.e.field.forEach((t, i) => {
      const m = this.ensure('c:' + t.uid, cardFace(t.id, { trouble: t, D }), edeckFrom);
      // troubles stand up and look at you; the stronger, the bigger
      const big = (1.05 + Math.min(5, Math.max(0, t.pressure - 1)) * 0.05) * (this.bare && !this.tall ? 1.45 : 1);
      m.target.pos.set((P.field[0] + i * P.field[1]) * (this.bare && !this.tall ? 1.35 : 1), lift(TILT_ENEMY, big), Z.enemy);
      m.target.quat.copy(ENEMY_UP);
      m.target.scale = big;
      m.userData.hit = { kind: 'field', uid: t.uid, id: t.id };
      this.troubleSign(m, t);
    });
    D.e.plots.forEach((pl, i) => {
      const m = this.ensure('c:' + pl.uid, { id: 'back', type: 'enemy', name: '' }, edeckFrom);
      m.target.pos.set(P.plots[0] + i * P.plots[1], Y + 0.002, Z.enemy);
      m.target.quat.copy(FLAT_DOWN);
      m.target.scale = 1;
      m.userData.hit = { kind: 'plot', uid: pl.uid };
    });
    // enemy hand: face-down cards standing at the far edge
    D.e.hand.forEach((h, i) => {
      const n = D.e.hand.length;
      const m = this.ensure('c:' + h.uid, { id: 'back', type: 'enemy', name: '' }, edeckFrom);
      const x = P.ehand + (i - (n - 1) / 2) * 0.05;
      m.target.pos.set(x, TABLE_H + 0.09, Z.enemyHand);
      m.target.quat.setFromEuler(new THREE.Euler(0.35, Math.PI, (i - (n - 1) / 2) * 0.06));
      m.target.scale = 0.8;
      m.userData.hit = { kind: 'ehand', uid: h.uid };
    });
    // piles
    this.setPile('deck', D.p.deck.length);
    this.setPile('discard', D.p.discard.length, D.p.discard[D.p.discard.length - 1]);
    this.setPile('edeck', D.e.deck.length);
    this.setPile('ediscard', D.e.discard.length, D.e.discard[D.e.discard.length - 1]);
    // cards that left: fly to a discard pile, then go
    for (const [key, m] of this.cards) {
      if (m.userData.seen === this.syncN || this.over.has(key)) continue;
      if (m.userData.leaving) continue;
      m.userData.leaving = this.t;
      m.userData.hit = null;
      const enemy = key.startsWith('c:') && (m.card.type === 'enemy' || m.card.type === 'event' || m.card.kind === 'trouble' || m.card.kind === 'event' || m.card.kind === 'plot');
      const toPile = key.startsWith('plan:') || key.startsWith('v:') || key.startsWith('hole:') ? null : enemy ? 'ediscard' : 'discard';
      if (toPile) { m.target.pos.copy(this.pilePos(toPile)); m.target.quat.copy(FLAT); m.target.scale = 0.85; }
      else { m.target.pos.y += 0.06; m.target.scale *= 0.6; }
    }
    // bugs that are gone
    for (const [bid, b] of this.bugs) if (b.userData.seen !== this.syncN && !b.userData.gone && this.hold !== 'all') this.swarm.remove(bid);
    if (this.opsRing) this.opsRing.material.opacity = D.released ? 0.95 : 0.35;
    this.D = D;
  }

  setPile(name, n, topId) {
    const g = this.piles[name], { stack, top, label } = g.userData;
    g.userData.count = n;
    const h = Math.max(0.001, 0.0016 * Math.min(24, n)); // as high as a real pile
    stack.scale.y = h; top.position.y = h + 0.003;
    label.position.set(0, h + 0.03, 0.07);
    g.visible = !this.bare && (n > 0 || name.includes('discard'));
    stack.visible = top.visible = n > 0;
    if (name.includes('discard') && topId && top.card.id !== topId) top.setCard(cardFace(topId), { ruby: this.app.settings.ruby });
    label.userData.paint(String(n), name.startsWith('e') ? '#6a3fb0' : '#2f6fe0');
  }

  stamp(i, m, on) {
    let s = this.stamps.get(i);
    if (!s && on) {
      const { ctx, tex } = canvasTex(128, 128);
      ctx.strokeStyle = '#e8262f'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e8262f'; ctx.font = `900 40px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('承認', 64, 66);
      tex.needsUpdate = true;
      s = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      s.position.set(CARD_W * 0.3, -CARD_H * 0.32, 0.002);
      s.rotation.z = -0.3;
      s.renderOrder = 12;
      this.stamps.set(i, s);
      s.userData.born = this.t;
    }
    if (s) {
      if (s.parent !== m) m.add(s);
      s.visible = on;
    }
  }

  troubleSign(m, t) {
    if (!m.userData.sign) {
      const s = labelSprite(192, 80);
      s.scale.set(0.075, 0.031, 1);
      s.position.set(0, CARD_H * 0.55, 0.03);
      m.add(s);
      m.userData.sign = s;
      const nw = labelSprite(160, 64);
      nw.scale.set(0.05, 0.02, 1);
      nw.position.set(-CARD_W * 0.3, CARD_H * 0.55 + 0.026, 0.04);
      m.add(nw);
      m.userData.newSign = nw;
    }
    m.userData.sign.userData.paint(`強さ ${Math.max(0, t.pressure)}`, '#7a3fd0');
    m.userData.newSign.visible = !!t.isNew;
    if (t.isNew) m.userData.newSign.userData.paint('NEW!', '#ffcf3f', '#3a2500');
  }

  unitSign(m, u, D) {
    if (!m.userData.sign) {
      const s = labelSprite(192, 80);
      s.scale.set(0.075, 0.031, 1);
      s.position.set(0, CARD_H * 0.55, 0.03);
      m.add(s);
      m.userData.sign = s;
    }
    const p = D.unitPower(u);
    m.userData.sign.userData.paint(u.tired ? 'つかれ' : u.acted ? '対応ずみ' : `力 ${p}`, u.tired ? '#8a5a00' : u.acted ? '#55607a' : '#2f6fe0');
  }

  // The rules are ahead of the show: when a stage is placed its bugs are already there, doubled and found. hold keeps
  // them as they were until their own event is shown ('all': nothing changes; 'found': sizes yes, domes not yet).
  syncBugs(D, st, p) {
    const sc = this.layout.scale, list = this.hold === 'all' ? st.bugs.filter((b) => this.bugs.has(b.bid)) : st.bugs, n = list.length;
    if (!n) return;
    const wide = CARD_W * sc * 1.95;
    // in rows across the card, each bug as much room as its size needs
    let w = 0; const rows = [[]];
    for (const b of list) {
      const r = this.swarm.room(b.size, b.found) * (b.found ? 2.5 : 1.9);
      if (w + r > wide && rows[rows.length - 1].length) { rows.push([]); w = 0; }
      rows[rows.length - 1].push([b, r]); w += r;
    }
    const deep = rows.map((row) => Math.max(...row.map((x) => x[1]))), all = deep.reduce((a, x) => a + x, 0), squeeze = Math.min(1, CARD_H * sc * 1.15 / all);
    let z = -all * squeeze / 2 + CARD_H * sc * 0.04;
    rows.forEach((row, k) => {
      const cz = z + deep[k] * squeeze / 2;
      z += deep[k] * squeeze;
      let x = -row.reduce((a, q) => a + q[1], 0) / 2;
      for (const [b, r] of row) {
        const old = this.bugs.get(b.bid)?.userData;
        const v = TMP.set(x + r / 2, 0.003, cz).applyQuaternion(SURFACE);
        v.x += p.x; v.y += lift(TILT, sc); v.z += p.z;
        const o = this.swarm.set(b.bid, {
          size: this.hold && old ? old.size : b.size, found: this.hold && old ? old.found : b.found, pos: v, quat: SURFACE,
          from: { x: (x + r / 2) * 0.3, z: -CARD_H * sc * 0.62 - cz },
          hit: { kind: b.found ? 'bug' : 'bugq', idx: st.idx, bid: b.bid },
        });
        o.userData.seen = this.syncN;
        x += r;
      }
    });
    if (this.hold === 'all') for (const b of st.bugs) { const o = this.bugs.get(b.bid); if (o) o.userData.seen = this.syncN; }
  }

  // the hand: PC — a fan on the camera at the bottom of the view; VR — a fan floating over the near edge
  handPose(m, i, n) {
    const t = m.target;
    const spread = n <= 1 ? 0 : (i / (n - 1) - 0.5);
    const hov = this.hoverKey === m.userData.key;
    const sel = this.app.sel && this.app.sel.kind === 'hand' && this.app.sel.uid === m.userData.hit?.uid;
    if (!this.vr) {
      // in camera space (the hand group is a child of the camera)
      const portrait = innerWidth < innerHeight;
      const width = Math.min(portrait ? 0.3 : 0.46, (portrait ? 0.05 : 0.068) * n);
      const x = spread * width - (portrait ? 0 : 0.02);
      const y = (portrait ? -0.21 : -0.268) + (hov || sel ? 0.075 : 0) - Math.abs(spread) * 0.025;
      t.pos.set(x, y, -0.6 + i * 0.0015);
      t.quat.setFromEuler(new THREE.Euler(0, 0, -spread * 0.3));
      t.scale = (hov || sel ? 1.25 : 0.86) * (portrait ? 0.75 : 1);
    } else {
      const width = Math.min(0.62, 0.09 * n);
      const x = spread * width;
      const a = spread * 0.9;
      const y = TABLE_H + 0.12 + (hov || sel ? 0.06 : 0) - Math.abs(spread) * 0.035;
      const z = 0.66 + Math.abs(spread) * 0.07 - (hov || sel ? 0.03 : 0);
      t.pos.set(x, y, z);
      t.quat.setFromEuler(new THREE.Euler(-0.85, -a * 0.6, 0, 'YXZ'));
      t.scale = hov || sel ? 1.2 : 1.05;
    }
    m.userData.inHand = true;
  }

  // world-space position of a thing on the table (for effects)
  posOf(key) {
    const m = this.cards.get(key);
    if (m) return m.getWorldPosition(new THREE.Vector3());
    return null;
  }
  slotPos(i) { const p = this.layout[i]; return new THREE.Vector3(p.x, lift(TILT, this.layout.scale), p.z); }
  troublePos(uid) { const m = this.cards.get('c:' + uid); return m ? m.target.pos.clone() : new THREE.Vector3(0, Y, Z.enemy); }

  // targets for the pointer
  targets() {
    const out = [];
    for (const m of this.cards.values()) if (m.userData.hit && m.visible) out.push(m);
    for (const b of this.bugs.values()) if (b.userData.hit) out.push(b);
    for (const p of Object.values(this.piles)) out.push(p);
    return out;
  }

  setHighlights(map) { this.highlight = map; }

  tick(dt) {
    this.t += dt;
    const camHand = !this.vr, eye = this.app.camera.getWorldPosition(EYE);
    for (const n in this.piles) this.piles[n].userData.top.facing(eye);
    for (const [key, m] of this.cards) {
      // the hand lives on the camera in PC mode
      const wantParent = m.userData.inHand && camHand && this.cards.get(key)?.userData.hit?.kind === 'hand' ? this.handGroup : this.group;
      if (m.parent !== wantParent) {
        // keep the world pose when switching parents
        const wp = m.getWorldPosition(new THREE.Vector3()), wq = m.getWorldQuaternion(new THREE.Quaternion());
        wantParent.add(m);
        wantParent.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(wantParent.matrixWorld).invert();
        m.position.copy(wp.applyMatrix4(inv));
        const pq = wantParent.getWorldQuaternion(new THREE.Quaternion()).invert();
        m.quaternion.copy(pq.multiply(wq));
      }
      if (m.userData.hit?.kind !== 'hand') m.userData.inHand = false;
      const o = this.over.get(key);
      if (o) {
        const a = 1 - Math.exp(-(o.k || 9) * dt);
        m.position.lerp(o.pos, a); if (o.quat) m.quaternion.slerp(o.quat, a);
        const s = m.scale.x + ((o.scale ?? m.scale.x) - m.scale.x) * a; m.scale.setScalar(s);
      } else m.tick(dt, m.userData.leaving ? 6 : 10);
      // glow
      const hl = this.highlight.get(key);
      const isHover = this.hoverKey === key;
      if (hl) m.setGlow(hl);
      else if (isHover) m.setGlow('#ffffff', 0.6);
      else m.setGlow(null);
      // see-through plans
      if (key.startsWith('plan:')) {
        const op = hl ? 0.95 : isHover ? 0.85 : 0.42;
        for (const part of [m.front, m.edge]) { part.material.transparent = true; part.material.opacity = op; part.material.depthWrite = false; }
      }
      m.facing(eye);
      if (m.userData.leaving && this.t - m.userData.leaving > 0.9) { m.parent?.remove(m); this.cards.delete(key); disposeTree(m); }
    }
    this.swarm.tick(dt, this.hoverKey, this.highlight, this.app.onBugPop);
    for (const s of this.stamps.values()) {
      if (s.userData.born != null) {
        const k = Math.min(1, (this.t - s.userData.born) / 0.35);
        s.scale.setScalar(1 + (1 - k) * 1.5);
      }
    }
  }

  // clear everything (new duel)
  reset() {
    for (const m of this.cards.values()) { m.parent?.remove(m); disposeTree(m); }
    this.cards.clear();
    this.swarm.clear();
    this.hold = null;
    this.stamps.clear();
    this.over.clear();
    this.layout = null;
    this.highlight = new Map();
    clearFaceCache(); // card faces are drawn again on demand (keeps memory flat over many duels)
  }
}

// free what a removed object owns (not the shared card geometry / back / textures in the face cache)
const SHARED = new Set();
function disposeTree(o) {
  o.traverse((x) => {
    if (x.isSprite) { x.material.map?.dispose(); x.material.dispose(); return; }
    if (x.userData?.ownGeo) x.geometry?.dispose();
    if (x.userData?.ownMat) x.material?.dispose();
  });
}
void SHARED;
