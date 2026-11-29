// js/ui/scroll.js — the 掛け軸 (hanging scroll) that is the menu, the guide and the results board, and the
// 木札 (wooden plaques) beside it that you choose by striking them (no laser pointers: play and menu are one motion).
import * as THREE from 'three';
import { COLORS, MENU } from '../config.js';
import { washiCanvas } from '../gfx/textures.js';
import { toon, outlineMaterial } from '../gfx/materials.js';

const FONT = '"Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "Noto Serif JP", "Noto Serif CJK JP", serif';
const INK = '#1a1612';

export class Scroll {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.canvas = document.createElement('canvas'); this.canvas.width = 512; this.canvas.height = 1024;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const W = 0.7, H = 1.4;
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.tex, color: 0xd9ceb4 }));
    this.group.add(this.paper);
    const mount = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.12, H + 0.16), toon(0x3b2f26)); mount.position.z = -0.005; this.group.add(mount);
    for (const y of [H / 2 + 0.09, -H / 2 - 0.09]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, W + 0.22, 10), toon(0x15110e)); rod.rotation.z = Math.PI / 2; rod.position.y = y; this.group.add(rod);
    }
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 2.2, 4), toon(0x2a221b)); cord.position.y = H / 2 + 0.09 + 1.1; this.group.add(cord);
    this.W = W; this.H = H;
    this.spec = null;
    this.home = new THREE.Vector3(0, 1.55, -1.6);
    this.away = new THREE.Vector3(0, 1.85, -3.92);
    this.side = new THREE.Vector3(-1.65, 1.6, -1.9);
    this.target = this.home.clone();
    this.group.position.copy(this.home);
  }

  // spec: { title, big, lines[], foot }
  show(spec) {
    this.spec = spec;
    const g = this.canvas.getContext('2d');
    g.drawImage(washiCanvas(), 0, 0, 512, 1024);
    g.fillStyle = 'rgba(240,226,196,0.35)'; g.fillRect(0, 0, 512, 1024);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
    let y = 90;
    if (spec.title) { g.font = `700 46px ${FONT}`; g.fillText(spec.title, 256, y); y += 60; }
    if (spec.sub) { g.font = `500 26px ${FONT}`; g.fillStyle = '#4a3f33'; g.fillText(spec.sub, 256, y); g.fillStyle = INK; y += 40; }
    if (spec.big) {
      // a big brush character, dry-brushed: drawn several times slightly offset
      g.font = `900 300px ${FONT}`;
      for (let i = 0; i < 6; i++) { g.globalAlpha = 0.18; g.fillText(spec.big, 256 + (Math.random() - 0.5) * 6, y + 190 + (Math.random() - 0.5) * 6); }
      g.globalAlpha = 1; g.fillText(spec.big, 256, y + 190);
      if (spec.bigColor) { g.fillStyle = spec.bigColor; g.globalAlpha = 0.85; g.fillText(spec.big, 256, y + 190); g.globalAlpha = 1; g.fillStyle = INK; }
      y += 400;
    }
    g.font = `500 28px ${FONT}`;
    for (const line of spec.lines || []) {
      if (line === '') { y += 18; continue; }
      const words = wrap(g, line, 440);
      for (const w of words) { g.fillText(w, 256, y); y += 40; }
    }
    if (spec.foot) { g.font = `500 22px ${FONT}`; g.fillStyle = '#5b4e40'; g.fillText(spec.foot, 256, 980); }
    // a red seal
    g.fillStyle = 'rgba(216,68,42,0.85)'; g.fillRect(420, 900, 48, 48);
    g.fillStyle = '#f3e6c8'; g.font = `700 30px ${FONT}`; g.fillText('禅', 444, 925);
    this.tex.needsUpdate = true;
  }

  // hang in front (menu) or up on the far wall (during a fight)
  place(where) {
    this.where = where;
    this.target.copy(where === 'away' ? this.away : where === 'side' ? this.side : this.home);
    this.targetRot = where === 'side' ? 0.7 : 0;
  }
  update(dt) {
    const k = 1 - Math.exp(-dt * 4);
    this.group.position.lerp(this.target, k);
    this.group.rotation.y += ((this.targetRot || 0) - this.group.rotation.y) * k;
  }
}

function wrap(g, text, width) {
  const out = []; let cur = '';
  for (const ch of text) {
    if (g.measureText(cur + ch).width > width && cur) { out.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- plaques ----------
export class Plaques {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.items = [];
    this.cool = 0;
  }
  // list: [{ id, label, sub? }] laid out in columns left and right of the scroll
  set(list, anchor) {
    for (const p of this.items) this.group.remove(p.mesh);
    this.items = [];
    const n = list.length, left = Math.ceil(n / 2);
    list.forEach((it, i) => {
      const mesh = makePlaque(it.label, it.sub, it.on);
      const col = i < left ? -1 : 1, row = i < left ? i : i - left;
      const rows = i < left ? left : n - left;
      mesh.position.set(anchor.x + col * 0.52, anchor.y + ((rows - 1) / 2 - row) * 0.36, anchor.z + 0.08);
      mesh.rotation.y = -col * 0.25;
      this.group.add(mesh);
      this.items.push({ ...it, mesh, hit: 0, base: mesh.position.clone() });
    });
  }
  clear() { this.set([], new THREE.Vector3()); }

  // strike test: a hand moving ≥ 0.8 m/s through a plaque
  test(hands) {
    if (this.cool > 0) return null;
    for (const p of this.items) {
      const local = new THREE.Vector3();
      for (const h of hands) {
        if (!h.tracked || h.speed < MENU.hitV) continue;
        p.mesh.worldToLocal(local.copy(h.pos));
        if (Math.abs(local.x) < 0.12 && Math.abs(local.y) < 0.2 && Math.abs(local.z) < 0.09) { this.cool = 0.5; p.hit = 1; return { id: p.id, hand: h }; }
      }
    }
    return null;
  }
  // gaze/ray pick (PC)
  pick(raycaster) {
    const hits = raycaster.intersectObjects(this.items.map((p) => p.mesh), true);
    if (!hits.length) return null;
    let o = hits[0].object; while (o && !this.items.find((p) => p.mesh === o)) o = o.parent;
    const p = this.items.find((x) => x.mesh === o);
    if (p) { p.hit = 1; return { id: p.id }; }
    return null;
  }
  hover(raycaster) {
    let id = null;
    const hits = raycaster.intersectObjects(this.items.map((p) => p.mesh), true);
    if (hits.length) { let o = hits[0].object; while (o && !this.items.find((p) => p.mesh === o)) o = o.parent; id = this.items.find((x) => x.mesh === o)?.id; }
    for (const p of this.items) p.hover = p.id === id;
    return id;
  }
  update(dt) {
    this.cool = Math.max(0, this.cool - dt);
    for (const p of this.items) {
      p.hit = Math.max(0, p.hit - dt * 3);
      p.mesh.position.copy(p.base).add(new THREE.Vector3(0, 0, -0.06 * p.hit));
      p.mesh.rotation.x = -p.hit * 0.3;
      const s = p.hover ? 1.06 : 1; p.mesh.scale.setScalar(s);
    }
  }
}

function makePlaque(label, sub, on) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 224;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 128, 0); grad.addColorStop(0, '#8a6a46'); grad.addColorStop(0.5, '#a88459'); grad.addColorStop(1, '#7c5e3e');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 224);
  g.strokeStyle = 'rgba(60,40,20,0.35)';
  for (let i = 0; i < 18; i++) { g.lineWidth = 0.5 + Math.random(); g.beginPath(); const x = Math.random() * 128; g.moveTo(x, 0); g.bezierCurveTo(x + 6, 70, x - 6, 150, x + 3, 224); g.stroke(); }
  g.fillStyle = on ? '#d8442a' : INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  // vertical writing
  const chars = [...label];
  const size = chars.length <= 2 ? 54 : chars.length <= 3 ? 44 : chars.length <= 4 ? 36 : 28;
  g.font = `700 ${size}px ${FONT}`;
  const total = chars.length * size * 1.02, y0 = 112 - total / 2 + size / 2 - (sub ? 12 : 0);
  chars.forEach((ch, i) => g.fillText(ch, sub ? 74 : 64, y0 + i * size * 1.02));
  if (sub) { g.font = `500 17px ${FONT}`; g.fillStyle = '#2a2018'; [...sub].slice(0, 9).forEach((ch, i) => g.fillText(ch, 26, 30 + i * 19)); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const front = new THREE.MeshBasicMaterial({ map: tex, color: 0xcfc2a8 });
  const side = toon(0x5c4128);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.02), [side, side, side, side, front, side]);
  m.add(new THREE.Mesh(m.geometry, outlineMaterial(COLORS.washi, 0.004)));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.008, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); hole.position.set(0, 0.13, 0.011); m.add(hole);
  return m;
}
