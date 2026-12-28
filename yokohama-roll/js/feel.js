// feel.js — what a hit or a catch feels like, apart from the sound: the ball's squash, the thing you ran
// into wobbling, the tag that says from which size it can be rolled up, and vibration.
import * as THREE from 'three';

const FONT = '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif';
// rounded box (canvas roundRect is missing on older phones)
function box(g, x, y, w, h, r) {
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _r = new THREE.Matrix4();

// The ball gives way when it hits a wall and swells for a moment with a catch: two damped springs.
export class Squash {
  constructor() { this.n = new THREE.Vector3(1, 0, 0); this.x = 0; this.v = 0; this.s = 0; this.sv = 0; }
  /** n: away from the wall; k 0…1 */
  hit(n, k) { this.n.copy(n).normalize(); this.v -= 4.2 * k; }
  /** size of the catch ÷ diameter */
  pop(k) { this.sv = Math.min(1.6, this.sv + 0.25 + 2 * k); }
  update(dt) {
    this.v += (-this.x * 420 - this.v * 13) * dt; this.x = Math.max(-0.2, this.x + this.v * dt);
    this.sv += (-this.s * 520 - this.sv * 17) * dt; this.s += this.sv * dt;
  }
  /** out = translate(pos) · squash along n · rotate(q) */
  matrix(out, pos, q, r) {
    const side = (1 + this.s) * (1 - this.x * 0.4), k = (1 + this.s) * (1 + this.x) - side, n = this.n;
    _m.set(
      side + k * n.x * n.x, k * n.x * n.y, k * n.x * n.z, 0,
      k * n.x * n.y, side + k * n.y * n.y, k * n.y * n.z, 0,
      k * n.x * n.z, k * n.y * n.z, side + k * n.z * n.z, 0,
      0, 0, 0, 1);
    out.copy(_m).multiply(_r.makeRotationFromQuaternion(q));
    return out.setPosition(_p.copy(pos).addScaledVector(n, this.x * r)); // the squashed side stays on the wall
  }
}

// Something too big to roll up rocks on its base when you run into it.
export class Wobble {
  constructor() { this.list = []; }
  hit(o, objs, n, up, k) {
    if (o.mover || this.list.some((w) => w.o === o)) return;
    this.list.push({ o, objs, q: o.quat.clone(), axis: new THREE.Vector3().crossVectors(n, up).normalize(), k, t: 0 });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i];
      w.t += dt;
      const end = w.t > 0.7 || w.o.picked;
      if (end) this.list.splice(i, 1);
      if (w.o.picked) continue;
      const a = end ? 0 : w.k * Math.sin(w.t * 26) * Math.exp(-w.t * 5.5);
      w.objs.setTransform(w.o, w.o.pos, _q.setFromAxisAngle(w.axis, a).multiply(w.q));
    }
  }
}

// A tag that pops up over the ball: what you ran into, from which size it can be rolled up, and how far
// along you are. In the world, so it is right where you look, on screen and in the headset.
export class SizeTag {
  constructor(scene) {
    const c = this.cv = document.createElement('canvas');
    c.width = 512; c.height = 216;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    this.sprite.renderOrder = 11;
    this.sprite.visible = false;
    scene.add(this.sprite);
    this.key = ''; this.t = 0;
  }
  show(name, need, part) {
    const key = name + need + Math.round(part * 20);
    this.t = this.t > 0.4 ? 2 : 2.2;
    if (key === this.key) return;
    this.key = key;
    const g = this.cv.getContext('2d'), W = 512, H = 216;
    const pill = (x, y, w, h, col) => { g.beginPath(); box(g, x, y, w, h, h / 2); g.fillStyle = col; g.fill(); };
    const fit = (t, w, px) => { g.font = `800 ${px}px ${FONT}`; const m = g.measureText(t).width; if (m > w) g.font = `800 ${Math.floor((px * w) / m)}px ${FONT}`; };
    g.clearRect(0, 0, W, H);
    g.beginPath(); box(g, 6, 6, W - 12, H - 32, 40); g.moveTo(W / 2 - 26, H - 28); g.lineTo(W / 2, H - 2); g.lineTo(W / 2 + 26, H - 28);
    g.fillStyle = '#fffaf0'; g.fill();
    g.textAlign = 'center';
    g.fillStyle = '#1d2433'; fit(name, W - 70, 40); g.fillText(name, W / 2, 56);
    g.fillStyle = '#e2483d'; fit(`${need} から`, W - 70, 62); g.fillText(`${need} から`, W / 2, 122);
    pill(46, 144, W - 92, 22, 'rgba(29,36,51,.15)');
    pill(46, 144, Math.max(22, (W - 92) * Math.min(1, part)), 22, '#ff9f2e');
    this.tex.needsUpdate = true;
  }
  /** width in world units (it keeps its size in view); unit: world units per view unit (1 on screen) */
  update(dt, ball, width, unit) {
    if (this.t <= 0) { this.sprite.visible = false; return; }
    this.t -= dt;
    const inn = Math.min(1, (2.2 - this.t) / 0.16), out = Math.min(1, Math.max(0, this.t) / 0.2);
    const w = width * (0.6 + 0.4 * inn + 0.12 * Math.sin(inn * Math.PI));
    this.sprite.scale.set(w / unit, (w * 216) / 512 / unit, 1);
    this.sprite.material.opacity = out;
    this.sprite.position.copy(ball.pos).addScaledVector(ball.up, ball.r * 1.45 + w * 0.21);
    this.sprite.visible = true;
  }
}

// Vibration: the controllers in the headset, or the phone.
export class Buzz {
  constructor(pads) { this.pads = pads; this.next = 0; this.phone = matchMedia('(pointer: coarse)').matches && !!navigator.vibrate; }
  /** strength 0…1, pan −1 (left hand) … 1 (right); a weak buzz never cuts a strong one short */
  play(strength, ms, pan = 0) {
    const now = performance.now(), vr = this.pads();
    if (now < this.next && strength < this.last * 1.3) return;
    this.last = strength;
    if (vr) { this.next = now + ms * 0.7; vr.pulse(Math.min(1, strength), ms, pan); return; }
    if (!this.phone || strength < 0.2) return;
    this.next = now + 90;
    try { navigator.vibrate(Math.round(6 + strength * 34)); } catch (e) { /* not allowed yet */ }
  }
  cheer() {
    const vr = this.pads();
    this.last = 1; this.next = performance.now() + 420;
    if (vr) { vr.pulse(0.5, 60); setTimeout(() => vr.pulse(0.6, 60), 120); setTimeout(() => vr.pulse(0.9, 160), 240); return; }
    if (this.phone) try { navigator.vibrate([20, 60, 20, 60, 60]); } catch (e) { /* not allowed yet */ }
  }
}
