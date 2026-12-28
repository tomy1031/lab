// js/vrui.js — what you see inside VR besides the world: the menu panel (B / Y), the wrist display on your
// left hand (height, speed, place), laser pointers, a toast line, and the comfort vignette.
import * as THREE from 'three';
import { MODES, SPEEDS } from './flight.js';
import { MODE_ORDER } from './modes.js';
import { drawStamp } from './sights.js';
import { clamp } from './geo.js';

export const FONT = '"Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", system-ui, sans-serif';
const C = { glass: 'rgba(10,24,38,0.88)', line: 'rgba(255,255,255,0.16)', ink: '#f3f6fb', muted: '#a9bbcd', accent: '#7fd3ff', btn: 'rgba(255,255,255,0.08)', sel: '#7fd3ff', selInk: '#06203a', warn: '#ffcf6b', gold: '#ffd166' };

export function roundRect(x, px, py, w, h, r) {
  x.beginPath();
  x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r);
  x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r);
  x.arcTo(px, py, px + w, py, r);
  x.closePath();
}

export class Panel {
  constructor(wPx, hPx, wM) {
    this.w = wPx; this.h = hPx; this.ppm = wPx / wM;
    this.canvas = document.createElement('canvas');
    this.canvas.width = wPx; this.canvas.height = hPx;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wM, hPx / this.ppm), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, depthTest: false, fog: false }));
    this.mesh.renderOrder = 20;
    this.mesh.frustumCulled = false;
    this.buttons = [];
    this.hover = null;
    this.visible = false;
    this.mesh.visible = false;
  }
  show(on) { this.visible = on; this.mesh.visible = on; if (on) this.redraw(); }
  redraw() {
    this.buttons = [];
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.draw(this.ctx);
    this.tex.needsUpdate = true;
  }
  draw() {}
  bg(x, r = 30) {
    x.fillStyle = C.glass;
    roundRect(x, 4, 4, this.w - 8, this.h - 8, r);
    x.fill();
    x.strokeStyle = C.line;
    x.lineWidth = 3;
    x.stroke();
  }
  text(x, s, px, py, size, color = C.ink, weight = 700, align = 'left', maxW) {
    x.font = `${weight} ${size}px ${FONT}`;
    x.fillStyle = color;
    x.textAlign = align;
    x.textBaseline = 'middle';
    x.fillText(s, px, py, maxW);
  }
  button(x, id, bx, by, bw, bh, label, { sel = false, sub = '', onClick, disabled = false } = {}) {
    if (!disabled) this.buttons.push({ id, x: bx, y: by, w: bw, h: bh, onClick });
    const hov = this.hover === id && !disabled;
    x.fillStyle = sel ? C.sel : hov ? 'rgba(255,255,255,0.2)' : C.btn;
    roundRect(x, bx, by, bw, bh, 16);
    x.fill();
    if (hov) { x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 4; x.stroke(); }
    const ink = disabled ? 'rgba(255,255,255,0.35)' : sel ? C.selInk : C.ink;
    if (sub) {
      this.text(x, label, bx + 20, by + bh * 0.36, 30, ink, 800, 'left', bw - 36);
      this.text(x, sub, bx + 20, by + bh * 0.72, 20, sel ? 'rgba(6,32,58,0.75)' : C.muted, 500, 'left', bw - 36);
    } else this.text(x, label, bx + bw / 2, by + bh / 2 + 2, 28, ink, 800, 'center', bw - 16);
  }
  // world ray → { distance, point, button }
  pick(o, d) {
    if (!this.visible) return null;
    const m = this.mesh;
    m.updateWorldMatrix(true, false);
    const inv = m.matrixWorld.clone().invert();
    const lo = o.clone().applyMatrix4(inv), ld = d.clone().transformDirection(inv);
    if (Math.abs(ld.z) < 1e-6) return null;
    const t = -lo.z / ld.z;
    if (t < 0) return null;
    const p = lo.addScaledVector(ld, t);
    const W = this.w / this.ppm, H = this.h / this.ppm;
    const px = (p.x + W / 2) * this.ppm, py = (H / 2 - p.y) * this.ppm;
    if (px < 0 || py < 0 || px > this.w || py > this.h) return null;
    const point = p.applyMatrix4(m.matrixWorld);
    const button = this.buttons.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
    return { distance: point.distanceTo(o), point, button };
  }
  // → true when a button has just come under the ray
  setHover(id) { if (id === this.hover) return false; this.hover = id; this.redraw(); return !!id; }
}

// app must provide: areaChoices() → [{ id, name, sub, offline, key }], currentId, flight, settings, actions.
// Four tabs: places, the spots here (stamps, guided flight), ways of flying, settings.
export class MenuPanel extends Panel {
  constructor(app) { super(1400, 940, 1.5); this.app = app; this.page = 0; this.tab = 'modes'; }
  draw(x) {
    const a = this.app, f = a.flight, s = a.settings;
    this.bg(x);
    this.text(x, 'SKY ATLAS', 44, 58, 46, C.ink, 900);
    this.text(x, a.area ? `いま：${a.area.name}` : '', 340, 62, 26, C.accent, 700, 'left', 560);
    this.text(x, 'トリガーで選ぶ・B / Y で閉じる', this.w - 44, 60, 21, C.muted, 500, 'right');
    const tabs = [['places', '場所'], ['stamps', '名所めぐり'], ['modes', '飛び方'], ['settings', '設定']];
    tabs.forEach(([id, l], i) => this.button(x, 'tab:' + id, 40 + i * 230, 100, 220, 62, l, { sel: this.tab === id, onClick: () => { this.tab = id; this.redraw(); } }));
    this.button(x, 'close', this.w - 260, 100, 220, 62, '閉じる', { onClick: () => a.toggleMenu(false) });
    const top = 190;
    if (this.tab === 'places') {
      if (!this.cat) this.cat = a.store.list.some((r) => r.done) ? 'saved' : 'all';
      const cats = [['saved', '★ 保存済み'], ['city', '都市'], ['sight', '名所・遺跡'], ['nature', '自然'], ['all', 'すべて']];
      cats.forEach(([id, l], i) => this.button(x, 'cat:' + id, 40 + i * 266, top - 6, 256, 58, l, { sel: this.cat === id, onClick: () => { this.cat = id; this.page = 0; this.redraw(); } }));
      const list = a.areaChoices(this.cat);
      const per = 9, pages = Math.max(1, Math.ceil(list.length / per));
      this.page = Math.min(this.page, pages - 1);
      list.slice(this.page * per, this.page * per + per).forEach((c, i) => {
        const bx = 40 + (i % 3) * 445, by = top + 70 + Math.floor(i / 3) * 104;
        this.button(x, 'area:' + c.id, bx, by, 430, 92, (c.offline ? '★ ' : '') + c.name, { sel: c.id === a.currentId, sub: c.sub, onClick: () => a.flyTo(c.key) });
      });
      if (!list.length) this.text(x, this.cat === 'saved' ? 'まだありません。画面のメニューでダウンロードしてください' : 'オフラインでは、ダウンロード済みの場所だけ飛べます', 44, top + 120, 26, C.warn, 600);
      if (pages > 1) {
        this.button(x, 'pg:prev', 40, 650, 200, 64, '◀ 前', { disabled: this.page === 0, onClick: () => { this.page--; this.redraw(); } });
        this.text(x, `${this.page + 1} / ${pages}`, 340, 682, 26, C.muted, 700, 'center');
        this.button(x, 'pg:next', 440, 650, 200, 64, '次 ▶', { disabled: this.page >= pages - 1, onClick: () => { this.page++; this.redraw(); } });
      }
      this.button(x, 'home', 700, 650, 320, 64, 'スタート地点へ', { onClick: () => a.respawn() });
    } else if (this.tab === 'stamps') {
      const book = a.stampBook();
      if (!book.here.length) this.text(x, 'この場所には、まだ名所の目じるしがありません', 44, top + 70, 28, C.muted, 700);
      else {
        const got = book.here.filter((q) => q.got).length;
        this.text(x, got === book.here.length ? 'スタンプ、ぜんぶそろいました！' : '近くまで行くと、スタンプがもらえます', 44, top + 24, 26, got === book.here.length ? C.gold : C.muted, 700);
        this.text(x, `${got} / ${book.here.length}`, this.w - 44, top + 24, 34, C.ink, 900, 'right');
        const n = book.here.length, cols = n <= 6 ? Math.max(4, n) : Math.ceil(n / 2), cw = (this.w - 80) / cols, big = n <= 6;
        book.here.forEach((q, i) => {
          const cx = 40 + cw * ((i % cols) + 0.5), cy = top + (big ? 150 : 100) + Math.floor(i / cols) * 178;
          drawStamp(x, q.mark, cx, cy, big ? 72 : 52, q.got);
          this.text(x, q.name, cx, cy + (big ? 106 : 80), 24, q.got ? C.ink : C.muted, 700, 'center', cw - 14);
        });
        this.button(x, 'guide', 40, 640, 620, 104, 'ゆっくり案内', { sub: 'じゅうたんで、名所をひとまわり。景色を見ているだけで大丈夫', onClick: () => a.startGuide() });
      }
      this.text(x, `世界のスタンプ　${book.got} / ${book.total}`, this.w - 44, 692, 26, C.accent, 800, 'right');
    } else if (this.tab === 'modes') {
      MODE_ORDER.forEach((k, i) => {
        const m = MODES[k];
        const bx = 40 + (i % 3) * 445, by = top + Math.floor(i / 3) * 104;
        this.button(x, 'mode:' + k, bx, by, 430, 92, m.name, { sel: f.mode === k, sub: m.sub, onClick: () => a.setSetting('mode', k) });
      });
      const m = f.M;
      this.text(x, `${m.name} の飛び方`, 44, 530, 26, C.accent, 800);
      wrapText(this, x, m.vr, 44, 572, this.w - 88, 26, 38);
    } else {
      const X = 40, W = 1320;
      const row = (label, y, opts) => {
        this.text(x, label, X + 4, y, 24, C.muted, 700);
        const n = opts.length, bw = Math.min(300, (W - (n - 1) * 10) / n);
        opts.forEach(([id, l, sel, fn], i) => this.button(x, id, X + i * (bw + 10), y + 22, bw, 64, l, { sel, onClick: fn }));
      };
      row('最高速度（スーパーマン・浮遊・ほうき・鳥・じゅうたん・ジェット・気球）', top, Object.entries(SPEEDS).map(([k, sp]) => ['speed:' + k, sp.name, f.speedSetting === k, () => a.setSetting('speed', k)]));
      row('酔いどめ（曲がる・速さが変わる時に視野のまわりを暗く）', top + 110, [['vig:on', 'あり', s.vignette, () => a.setSetting('vignette', true)], ['vig:off', 'なし', !s.vignette, () => a.setSetting('vignette', false)]]);
      row('右スティックの回転', top + 220, [['snap:30', '30° ずつ', s.snap, () => a.setSetting('snap', true)], ['snap:smooth', 'なめらか', !s.snap, () => a.setSetting('snap', false)]]);
      row('音', top + 330, [['snd:on', 'あり', s.sound, () => a.setSetting('sound', true)], ['snd:off', 'なし', !s.sound, () => a.setSetting('sound', false)]]);
      this.button(x, 'exit', X, 640, 420, 70, 'VR を終わる', { onClick: () => a.exitVR() });
      this.button(x, 'marks', X + 900, 640, 420, 70, `名所の目じるし：${s.marks ? 'あり' : 'なし'}`, { onClick: () => a.setSetting('marks', !s.marks) });
    }
    const cr = a.creditsShort();
    this.text(x, cr, 44, 890, 17, 'rgba(255,255,255,0.45)', 500, 'left', this.w - 88);
  }
}

// draw text wrapped to a width (Japanese: break anywhere, but no line starts with 。 or 、)
function wrapText(p, x, str, px, py, maxW, size, lh) {
  x.font = `600 ${size}px ${FONT}`;
  let line = '', y = py;
  for (const ch of String(str)) {
    if (x.measureText(line + ch).width > maxW && !'。、」）！'.includes(ch)) { p.text(x, line, px, y, size, C.ink, 600); line = ''; y += lh; }
    line += ch;
  }
  if (line) p.text(x, line, px, y, size, C.ink, 600);
}

// on the back of the left hand: height, speed, place, compass
export class WristHud extends Panel {
  constructor() {
    super(512, 300, 0.16);
    this.mesh.material.depthTest = true;
    this.data = {};
    this.visible = true;
    this.mesh.visible = true;
  }
  set(d) {
    const k = `${d.alt}|${d.agl}|${d.kmh}|${d.name}|${d.dir}|${d.msg}|${d.mode}|${d.info}|${d.next}`;
    if (k === this.key) return;
    this.key = k;
    this.data = d;
    this.redraw();
  }
  draw(x) {
    const d = this.data;
    this.bg(x, 26);
    this.text(x, d.name || '', 24, 38, 26, C.accent, 800, 'left', 380);
    this.text(x, d.dir || '', 488, 38, 26, C.ink, 800, 'right');
    this.text(x, `${d.kmh ?? 0}`, 24, 120, 74, C.ink, 900);
    this.text(x, 'km/h', 24 + (String(d.kmh ?? 0).length * 42) + 8, 132, 24, C.muted, 700);
    this.text(x, `標高 ${d.alt ?? 0} m`, 488, 102, 30, C.ink, 800, 'right');
    this.text(x, `地面から ${d.agl ?? 0} m`, 488, 146, 24, C.muted, 700, 'right');
    this.text(x, `${d.mode || ''}${d.info ? '・' + d.info : ''}`, 24, 202, 21, C.muted, 700, 'left', 464);
    if (d.msg) this.text(x, d.msg, 24, 254, 26, C.warn, 800, 'left', 464);
    else if (d.next) this.text(x, d.next, 24, 254, 26, C.gold, 800, 'left', 464);
  }
}

// something that hangs in front of you without being glued to your face: it stays where it is while you look a
// little to the side, and glides after you when you look away
class Follower {
  constructor(mesh, { dist, down, dead, rate, lag }) {
    Object.assign(this, { mesh, dist, down, dead, rate, lag });
    this.yaw = null; this.pitch = 0;
    this.e = new THREE.Euler();
  }
  reset() { this.yaw = null; }
  // head: your eyes in the play area (the mesh's parent)
  update(dt, head, quat) {
    const e = this.e.setFromQuaternion(quat, 'YXZ'), pitch = clamp(e.x, -0.9, 0.75);
    if (this.yaw == null) { this.yaw = e.y; this.pitch = pitch; }
    const dy = Math.atan2(Math.sin(e.y - this.yaw), Math.cos(e.y - this.yaw)), dp = pitch - this.pitch, d = Math.hypot(dy, dp);
    if (d > this.dead) this.moving = true;
    if (d < 0.02) this.moving = false;
    let k = this.moving ? 1 - Math.exp(-dt * this.rate) : 0;
    if (d > this.lag) k = Math.max(k, 1 - this.lag / d); // never left out of sight
    this.yaw += dy * k; this.pitch += dp * k;
    const p = this.pitch - this.down, c = Math.cos(p) * this.dist;
    this.mesh.position.set(head.x - Math.sin(this.yaw) * c, head.y + Math.sin(p) * this.dist, head.z - Math.cos(this.yaw) * c);
    this.mesh.rotation.set(p, this.yaw, 0, 'YXZ');
  }
}

// the data credit in VR ("Google Maps｜data providers" is required while Google's 3D tiles are drawn): one calm
// line at the lower edge of the view, always there
export class CreditBar extends Panel {
  constructor() {
    super(1024, 100, 0.6);
    this.textNow = '';
    this.labelNow = '';
    this.follow = new Follower(this.mesh, { dist: 1.2, down: 0.61, dead: 0.1, rate: 2.6, lag: 0.3 });
  }
  // label = which map is showing (and why not Google's), t = the data credit
  set(t, label = '') {
    if (t === this.textNow && label === this.labelNow) return;
    this.textNow = t;
    this.labelNow = label;
    this.redraw();
  }
  draw(x) {
    const line = (s, y, size, color, weight) => {
      if (!s) return;
      x.font = `${weight} ${size}px ${FONT}`;
      const w = Math.min(this.w - 40, x.measureText(s).width);
      x.fillStyle = 'rgba(10,24,38,0.42)';
      roundRect(x, this.w / 2 - w / 2 - 14, y - 20, w + 28, 40, 18);
      x.fill();
      this.text(x, s, this.w / 2, y + 1, size, color, weight, 'center', this.w - 40);
    };
    line(this.labelNow, 26, 22, this.labelNow.endsWith('Google 3D') ? '#9fe8a8' : '#ffd479', 700);
    line(this.textNow, 74, 24, 'rgba(255,255,255,0.92)', 700);
  }
}

// the few words you read when you reach a place: its stamp, its name, one line
export class CaptionPanel extends Panel {
  constructor() {
    super(1180, 300, 1.06);
    this.mesh.renderOrder = 19;
    this.follow = new Follower(this.mesh, { dist: 1.75, down: 0.43, dead: 0.42, rate: 1.8, lag: 0.75 });
    this.data = {};
    this.t = 0; this.len = 0;
  }
  say(d, sec) {
    this.data = d;
    this.t = 0; this.len = sec;
    this.follow.reset();
    this.show(true);
    this.mesh.material.opacity = 0;
  }
  // where it is from where you look, kept up to date: '↙ 左うしろ'
  setWay(w) { if (this.visible && this.data.it && w !== this.data.way) { this.data.way = w; this.redraw(); } }
  update(dt, head, quat) {
    if (!this.visible) return;
    this.t += dt;
    if (this.t > this.len) { this.show(false); return; }
    this.follow.update(dt, head, quat);
    const k = Math.min(1, this.t / 0.45, (this.len - this.t) / 0.7);
    this.mesh.material.opacity = k;
    this.mesh.scale.setScalar(0.94 + 0.06 * k);
  }
  draw(x) {
    const d = this.data, X = d.mark ? 214 : 50;
    x.fillStyle = 'rgba(10,24,38,0.74)';
    roundRect(x, 4, 4, this.w - 8, this.h - 8, 38);
    x.fill();
    if (d.mark) drawStamp(x, d.mark, 112, this.h / 2, 74, true);
    this.text(x, d.title, X, 66, 48, C.ink, 900, 'left', this.w - X - (d.count || d.way ? 290 : 50));
    if (d.sub) this.text(x, d.sub, X, 116, 24, C.accent, 700, 'left', this.w - X - 50);
    if (d.way) this.text(x, d.way, this.w - 46, 64, 30, C.gold, 800, 'right');
    else if (d.count) this.text(x, d.count, this.w - 46, 64, 30, C.muted, 800, 'right');
    wrapText(this, x, d.line || '', X, d.sub ? 176 : 142, this.w - X - 50, 35, 50);
  }
}

// a ring that darkens the edge of your view while you turn or speed up (reduces VR sickness)
export class Vignette {
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, fog: false,
      uniforms: { uK: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uK; varying vec2 vUv;
        void main(){ float r = length(vUv - 0.5) * 2.0; float inner = mix(1.2, 0.42, uK);
          float a = smoothstep(inner, inner + 0.28, r) * min(1.0, uK * 1.6); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), this.mat);
    this.mesh.position.set(0, 0, -0.3);
    this.mesh.renderOrder = 30;
    this.mesh.frustumCulled = false;
    this.k = 0;
  }
  update(dt, target, on) {
    const t = on ? Math.min(1, target) : 0;
    this.k += (t - this.k) * (1 - Math.exp(-dt * (t > this.k ? 8 : 3)));
    this.mat.uniforms.uK.value = this.k;
    this.mesh.visible = this.k > 0.01;
  }
}

export class Pointers {
  constructor(parent) {
    this.items = {};
    for (const s of ['L', 'R']) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.8, depthTest: false, fog: false }));
      line.renderOrder = 25;
      line.frustumCulled = false;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, fog: false }));
      dot.renderOrder = 26;
      parent.add(line, dot);
      line.visible = dot.visible = false;
      this.items[s] = { line, dot };
    }
  }
  // o, d: rig space ray; hit: { distance, pointLocal } | null
  set(side, on, o, d, len, hitLocal) {
    const P = this.items[side];
    P.line.visible = on;
    P.dot.visible = on && !!hitLocal;
    if (!on) return;
    P.line.position.copy(o);
    P.line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d);
    P.line.scale.set(1, 1, len);
    if (hitLocal) P.dot.position.copy(hitLocal);
  }
}

// simple hands: a glove-ish shape, with feathered wings that unfold in the 鳥 mode
export function makeHand(side) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.07, 4, 10), new THREE.MeshBasicMaterial({ color: side === 'L' ? 0x7fd3ff : 0xffb36b, fog: false }));
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const wingShape = new THREE.Shape();
  const sx = side === 'L' ? -1 : 1;
  wingShape.moveTo(0, 0.02);
  wingShape.lineTo(sx * 0.55, 0.06);
  wingShape.lineTo(sx * 0.62, -0.02);
  wingShape.lineTo(sx * 0.25, -0.12);
  wingShape.lineTo(0, -0.08);
  const wing = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  wing.rotation.x = -Math.PI / 2;
  wing.position.y = 0.01;
  g.add(wing);
  g.userData.wing = wing;
  return g;
}
