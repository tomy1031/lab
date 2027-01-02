// js/xr/storyPanel.js — The story in the headset: a picture-book bubble over the friend who is talking (or in front of
// you when they are far away) and small notes that pop up above where you look. Pointing at the bubble or at nothing in
// particular and pulling the trigger turns the page; building and picking go on as usual while someone talks.
import * as THREE from 'three';

const W = 1024;
const H = 512;
const BODY = 410;            // the bubble; the rest of the picture is its tail
const LINES = 3;
const FONT = '"Hiragino Maru Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';
const NO_START = /^[、。，．！？!?…ー〜～♪）」』】ゃゅょっぁぃぅぇぉャュョッァィゥェォ✨★]/;
const NO_END = /[「『（【]$/;

// Whole words stay together where the browser knows them.
const WORDS = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;

/** Words with the kana that hangs on to them: 見|た|よ is one piece. */
function phrases(text) {
  const out = [];
  for (const { segment: s } of WORDS.segment(text)) {
    const prev = out[out.length - 1];
    if (prev && /^[ぁ-んー]+$/.test(s) && !/[\s、。！？!?「」『』（）♪〜…★]$/.test(prev) && prev.length + s.length < 9) out[out.length - 1] += s;
    else out.push(s);
  }
  return out;
}

/** Break text into lines that fit, never starting a line with 、。」 and the like. */
export function wrapText(ctx, text, width) {
  const lines = [];
  let line = [];
  const parts = WORDS ? phrases(text) : text.match(/[A-Za-z0-9'’“”"(][^\s\u3000-\u9fff\uff00-\uffef]*\s*|\s+|[\s\S]/gu) || [];
  for (const p of parts) {
    if (line.length && !(p.length === 1 && /[、。]/.test(p)) && ctx.measureText((line.join('') + p).trimEnd()).width > width) {
      const next = [p];
      while (line.length > 1 && (NO_START.test(next[0]) || NO_END.test(line[line.length - 1]))) next.unshift(line.pop());
      lines.push(line.join('').trimEnd());
      while (next.length > 1 && !next[0].trim()) next.shift();
      line = next;
    } else if (line.length || p.trim()) line.push(p);
  }
  if (line.length) lines.push(line.join('').trimEnd());
  return lines;
}

/** Whole sentences per page, as many as fit. */
export function paginate(ctx, text, width, max = LINES) {
  const sentences = text.match(/[^。！？!?]*[。！？!?]+[」』）)✨♪★\s]*|[^。！？!?]+$/gu) || [text];
  const pages = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && wrapText(ctx, cur + s, width).length > max) { pages.push(cur); cur = s; } else cur += s;
  }
  if (cur.trim()) pages.push(cur);
  return pages.flatMap((p) => {
    const lines = wrapText(ctx, p.trim(), width), out = [];
    for (let i = 0; i < lines.length; i += max) out.push(lines.slice(i, i + max));
    return out;
  });
}

function drawFace(ctx, x, y, r, who) {
  const dot = (dx, dy, rad, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, rad * r, 0, 7); ctx.fill(); };
  const fur = who.species === 'hedgehog' ? who.accentColor : who.primaryColor;
  const tri = (sx) => { ctx.fillStyle = who.primaryColor; ctx.beginPath(); ctx.moveTo(x + sx * r * 0.95, y - r * 0.3); ctx.lineTo(x + sx * r * 0.85, y - r * 1.35); ctx.lineTo(x + sx * r * 0.2, y - r * 0.85); ctx.fill(); };
  const s = who.species;
  for (const d of [-1, 1]) {
    if (/cat|kitten|fox/.test(s)) tri(d);
    else if (s === 'bunny' || s === 'puppy') { ctx.fillStyle = s === 'puppy' ? '#B8845A' : who.primaryColor; ctx.beginPath(); ctx.ellipse(x + d * r * 1.02, y + r * 0.15, r * 0.3, r * 0.72, -d * 0.35, 0, 7); ctx.fill(); }
    else if (/chick|bird|penguin|owl/.test(s)) { if (s === 'owl') tri(d); } else dot(d * 0.72, -0.72, 0.34, who.primaryColor);
  }
  dot(0, 0, 1, fur);
  if (s === 'sheep' || s === 'alpaca') { for (const [a, b] of [[-0.55, -0.65], [0, -0.85], [0.55, -0.65]]) dot(a, b, 0.42, '#FFFFFF'); }
  if (s === 'hedgehog') { ctx.fillStyle = who.primaryColor; ctx.beginPath(); ctx.arc(x, y - r * 0.12, r * 1.04, Math.PI * 1.08, Math.PI * 1.92); ctx.fill(); }
  if (s === 'chick') dot(0, -1.05, 0.16, who.primaryColor);
  if (/bear|puppy|penguin|owl|capybara/.test(s)) dot(0, 0.34, 0.42, who.accentColor);
  for (const d of [-1, 1]) { dot(d * 0.38, 0.02, 0.13, '#382940'); dot(d * 0.38 + 0.045, -0.03, 0.045, '#FFFFFF'); dot(d * 0.62, 0.3, 0.15, 'rgba(255,150,190,0.75)'); }
  if (/chick|bird|penguin|owl/.test(s)) { ctx.fillStyle = '#FFA64D'; ctx.beginPath(); ctx.moveTo(x - r * 0.14, y + r * 0.2); ctx.lineTo(x + r * 0.14, y + r * 0.2); ctx.lineTo(x, y + r * 0.42); ctx.fill(); } else dot(0, 0.24, 0.09, '#382940');
}

function card(w, h, order) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, h / w), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  mesh.renderOrder = order;
  mesh.visible = false;
  return { canvas, ctx: canvas.getContext('2d'), tex, mesh };
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class StoryPanel {
  constructor(scene, { onTurn = null, labels }) {
    this.labels = labels; // () => { next, close, goal, visit }
    this.onTurn = onTurn; // a page was turned or the bubble closed
    this.bubble = card(W, H, 30);
    this.note = card(1024, 176, 31);
    scene.add(this.bubble.mesh, this.note.mesh);
    this.queue = [];
    this.cur = null;
    this.hover = null;
    this._pos = new THREE.Vector3(); this._to = new THREE.Vector3(); this._v = new THREE.Vector3();
    this._ray = new THREE.Raycaster();
    this._pop = 0;
    this._notes = [];
    this._noteT = 0;
  }

  get open() { return !!this.cur; }
  /** The friend the bubble hangs over right now, if any. */
  get speaker() { return this.cur && this._near ? this.cur.who.id : null; }

  /** Is this spot behind the bubble, seen from the eye? */
  covers(p, eye) {
    if (!this.cur || !this._placed) return false;
    const a = this._to.copy(p).sub(eye).normalize(), b = this._v.copy(this._pos).sub(eye).normalize();
    return Math.hypot(a.x - b.x, a.z - b.z) < 0.42 && Math.abs(a.y - b.y) < 0.24;
  }

  /** item: { who (resident data), name, role, chapter, text, at: () => Vector3 | null, bridge: { text, visit } | null, goal } */
  show(item, { replace = false } = {}) {
    if (replace) { this.queue.length = 0; this.cur = null; }
    this.queue.push(item);
    if (!this.cur) this._next();
  }

  clear() { this.queue.length = 0; this.cur = null; this.bubble.mesh.visible = false; this._notes.length = 0; this._noteT = 0; this.note.mesh.visible = false; }

  _next() {
    this.cur = this.queue.shift() || null;
    this.hover = null;
    if (!this.cur) return;
    const c = this.cur, ctx = this.bubble.ctx;
    ctx.font = `bold 46px ${FONT}`;
    c.pages = paginate(ctx, c.text, W - 130).map((lines) => ({ lines }));
    if (c.bridge) c.pages.push({ bridge: c.bridge, lines: [] });
    if (c.goal) c.pages.push({ goal: true, lines: paginate(ctx, c.goal, W - 130)[0] });
    c.page = 0;
    this._placed = false;
    this._near = this._yaw = this._glide = undefined;
    this._pop = 0;
    this._draw();
  }

  /** Turn the page. Returns false when there was nothing to turn. */
  advance() {
    if (!this.cur) return false;
    if (++this.cur.page >= this.cur.pages.length) this._next(); else { this._pop = 0.6; this._draw(); }
    this.onTurn?.();
    return true;
  }

  _draw() {
    const { ctx, tex } = this.bubble, c = this.cur, p = c.pages[c.page], L = this.labels();
    const last = c.page === c.pages.length - 1 && !this.queue.length;
    ctx.clearRect(0, 0, W, H);
    this.tail = !!this._near;
    // The bubble: cream felt with a stitched pink rim.
    const edge = p.goal ? '#F9C859' : '#FFAFCB';
    const body = () => {
      ctx.beginPath();
      ctx.roundRect(14, 46, W - 28, BODY - 46, 52);
      if (this.tail) { ctx.moveTo(W / 2 - 46, BODY - 6); ctx.quadraticCurveTo(W / 2 - 14, BODY + 34, W / 2 + 6, H - 14); ctx.quadraticCurveTo(W / 2 + 26, BODY + 30, W / 2 + 46, BODY - 6); }
    };
    ctx.lineJoin = 'round';
    body(); ctx.lineWidth = 16; ctx.strokeStyle = edge; ctx.stroke();
    body(); ctx.fillStyle = '#FFFCF6'; ctx.fill();
    ctx.setLineDash([16, 12]); ctx.lineWidth = 4; ctx.strokeStyle = p.goal ? '#FBE3A8' : '#FFD9E6';
    ctx.beginPath(); ctx.roundRect(32, 64, W - 64, BODY - 82, 38); ctx.stroke();
    ctx.setLineDash([]);

    // Who is talking
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const label = p.goal ? `★ ${L.goal}` : c.name, small = p.goal ? '' : c.role;
    ctx.font = `bold 34px ${FONT}`;
    const lw = ctx.measureText(label).width;
    ctx.font = `bold 23px ${FONT}`;
    const sw = small ? ctx.measureText(small).width + 16 : 0, x0 = p.goal ? 64 : 150;
    ctx.fillStyle = edge;
    ctx.beginPath(); ctx.roundRect(p.goal ? 44 : 60, 12, x0 - (p.goal ? 44 : 60) + lw + sw + 34, 66, 33); ctx.fill();
    ctx.fillStyle = '#5A3148';
    ctx.font = `bold 34px ${FONT}`; ctx.fillText(label, x0, 47);
    if (small) { ctx.font = `bold 23px ${FONT}`; ctx.fillText(small, x0 + lw + 16, 49); }
    if (!p.goal) {
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(92, 52, 48, 0, 7); ctx.fill();
      ctx.fillStyle = '#FFDCE8'; ctx.beginPath(); ctx.arc(92, 52, 43, 0, 7); ctx.fill();
      drawFace(ctx, 92, 56, 31, c.who);
    }
    if (c.chapter && !p.goal && !p.bridge) {
      ctx.font = `bold 25px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = '#B98AA2';
      ctx.fillText(c.chapter, W - 62, 98, 480);
    }

    ctx.textAlign = 'left'; ctx.fillStyle = '#4B3E59'; ctx.font = `bold 46px ${FONT}`;
    const n = p.lines.length, top = 204 - (n - 1) * 32 + (c.chapter && !p.goal && n > 2 ? 14 : 0);
    p.lines.forEach((s, i) => ctx.fillText(s, 60, top + i * 64));

    if (p.bridge) {
      // A little picture: the rainbow between two cloud islands.
      ctx.lineWidth = 13; ctx.lineCap = 'butt';
      ['#FF9DBE', '#FFC98A', '#FFE58C', '#A8ECC4', '#9CD8FF', '#CDBBFF'].forEach((k, i) => { ctx.strokeStyle = k; ctx.beginPath(); ctx.ellipse(W / 2, 218, 214 - i * 12, 124 - i * 12, 0, Math.PI, 0); ctx.stroke(); });
      for (const d of [-1, 1]) for (const [dx, dy, r] of [[-46, 6, 26], [-12, -8, 36], [30, 0, 30], [58, 10, 20]]) { ctx.fillStyle = '#DCEEFF'; ctx.beginPath(); ctx.arc(W / 2 + d * 186 + dx, 214 + dy, r, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#4B3E59'; ctx.font = `bold 38px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(p.bridge.text, W / 2, 284, W - 130);
    }

    // Buttons
    this.zones = [];
    const button = (id, text, right, w, col, hot) => {
      const x = right - w, y = BODY - 82;
      const on = this.hover === id;
      ctx.fillStyle = on ? hot : col;
      ctx.beginPath(); ctx.roundRect(x, y, w, 56, 28); ctx.fill();
      ctx.fillStyle = on ? '#FFFFFF' : '#6B4159'; ctx.font = `bold 28px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(text, x + w / 2, y + 30, w - 24);
      this.zones.push({ id, x, y, w, h: 56 });
      return x - 18;
    };
    const bx = button('next', last ? L.close : L.next, W - 46, 300, '#FFE1EC', '#FF86B2');
    if (p.bridge?.visit) button('visit', L.visit, bx, 300, '#DDF1FF', '#5CB6F2');
    if (c.pages.length > 1) for (let i = 0; i < c.pages.length; i++) { ctx.fillStyle = i === c.page ? edge : '#EFE3E4'; ctx.beginPath(); ctx.arc(66 + i * 26, BODY - 54, 7.5, 0, 7); ctx.fill(); }
    tex.needsUpdate = true;
    // Long enough to read twice, then the page turns by itself: nobody has to stop building to listen.
    const chars = p.lines.join('').length;
    c.stay = 4.5 + chars * (/[\u3040-\u9fff]/.test(p.lines.join('')) ? 0.17 : 0.085) + (p.bridge ? 3 : 0);
  }

  /** What the pointing ray touches: null, 'panel', 'next' or 'visit'. */
  raycast(origin, dir) {
    if (!this.cur || !this.bubble.mesh.visible) return null;
    this._ray.set(origin, dir);
    const hit = this._ray.intersectObject(this.bubble.mesh, false)[0];
    let id = null;
    if (hit) {
      const x = hit.uv.x * W, y = (1 - hit.uv.y) * H;
      if (y > 10 && y < BODY + 10) { id = 'panel'; for (const z of this.zones) if (x > z.x - 14 && x < z.x + z.w + 14 && y > z.y - 14 && y < z.y + z.h + 14) id = z.id; }
    }
    const hover = id === 'panel' ? 'next' : id;
    if (hover !== this.hover) { this.hover = hover; this._draw2(); }
    return id;
  }

  _draw2() { const stay = this.cur.stay; this._draw(); this.cur.stay = stay; }

  /** Trigger on the bubble. Returns the button that was meant. */
  press(id) {
    const visit = id === 'visit' ? this.cur?.pages[this.cur.page].bridge?.visit : null;
    this.advance();
    visit?.();
  }

  /** A short note, for what the screen version shows as a toast. */
  say(text, seconds = 3.4, gold = false) {
    if (this._notes.length && this._notes[this._notes.length - 1].text === text) return;
    // News replaces news: what is up makes room, what still waits is dropped.
    if (this._notes.length) { this._notes.length = 1; const n = this._notes[0]; n.seconds = Math.min(n.seconds, Math.max(1.1, this._noteT + 0.25)); }
    this._notes.push({ text, seconds: Math.max(2.2, seconds), gold });
  }

  _drawNote({ text, gold }) {
    const { ctx, tex, canvas } = this.note, w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.font = `bold 42px ${FONT}`;
    let lines = [text];
    if (ctx.measureText(text).width > w - 120) { ctx.font = `bold 38px ${FONT}`; lines = wrapText(ctx, text, w - 130).slice(0, 2); }
    const tw = Math.min(w - 110, Math.max(...lines.map((s) => ctx.measureText(s).width))), bw = tw + 84, bh = lines.length > 1 ? 136 : 96;
    ctx.beginPath(); ctx.roundRect((w - bw) / 2, (h - bh) / 2, bw, bh, 48);
    ctx.fillStyle = gold ? '#FFF1C4' : '#FFFCF6'; ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = gold ? '#F9C859' : '#9AD4FA'; ctx.stroke();
    ctx.fillStyle = '#4B3E59'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((s, i) => ctx.fillText(s, w / 2, h / 2 + 2 + (i - (lines.length - 1) / 2) * 50, w - 110));
    tex.needsUpdate = true;
  }

  update(dt, eye, look) {
    const yaw = Math.atan2(-look.x, -look.z), pitch = Math.asin(Math.max(-1, Math.min(1, look.y)));
    this._updateBubble(dt, eye, yaw);
    this._updateNote(dt, eye, yaw, pitch);
  }

  _updateBubble(dt, eye, yaw) {
    const m = this.bubble.mesh, c = this.cur;
    if (!c) { if (m.visible) { this._pop -= dt * 6; if (this._pop <= 0) m.visible = false; else m.scale.setScalar(this._size * this._pop); } return; }
    c.stay -= dt;
    if (c.stay <= 0) { this.advance(); if (!this.cur) return; }

    // Over the speaker while they are near and in view; otherwise in front of you, a little above the horizon.
    const at = c.at?.();
    let near = false, byaw = this._yaw ?? yaw, d = 1.95, y = eye.y + 0.2;
    if (at) {
      const dx = at.x - eye.x, dz = at.z - eye.z, dist = Math.hypot(dx, dz), ayaw = Math.atan2(-dx, -dz);
      near = dist < 9 && dist > 0.6 && Math.abs(wrapAngle(ayaw - yaw)) < (this._near ? 1.0 : 0.75);
      if (near) { byaw = ayaw; d = Math.min(2.1, Math.max(1.3, dist - 0.2)); y = eye.y + Math.min(0.75, ((at.y - eye.y) / dist) * d) + 0.3 * (d / 1.95); }
    }
    if (near !== this._near) { this._near = near; this._away = 1; this._draw2(); }
    if (!near) {
      this._away = Math.abs(wrapAngle(byaw - yaw)) > 0.7 || !this._placed ? (this._away || 0) + dt : 0;
      if (this._away > 0.6 || !this._placed) { this._glide = yaw; this._away = 0; }
      if (this._glide !== undefined) byaw = this._glide;
    }
    this._yaw = byaw;
    this._to.set(eye.x - Math.sin(byaw) * d, y, eye.z - Math.cos(byaw) * d);
    if (!this._placed) { this._placed = true; this._pos.copy(this._to); m.visible = true; } else this._pos.lerp(this._to, 1 - Math.exp(-dt * 4));
    m.position.copy(this._pos);
    m.lookAt(eye);
    this._size = 1.22 * Math.max(0.6, this._pos.distanceTo(eye) / 2.0);
    this._pop = Math.min(1, this._pop + dt * 4);
    const k = this._pop, ease = 1 + 1.7 * Math.pow(k - 1, 3) + 0.7 * Math.pow(k - 1, 2);
    m.scale.setScalar(this._size * (0.35 + 0.65 * ease));
  }

  _updateNote(dt, eye, yaw, pitch) {
    const m = this.note.mesh, n = this._notes[0];
    if (!n) return;
    if (!n.on) { n.on = true; this._noteT = 0; this._drawNote(n); this._nYaw = yaw; this._nPitch = pitch; m.visible = true; }
    this._noteT += dt;
    if (this._noteT > n.seconds) { this._notes.shift(); m.visible = false; return; }
    // Follows the head lazily: it drifts after you once you have looked well away from it.
    const dy = wrapAngle(yaw - this._nYaw), dp = pitch - this._nPitch, k = 1 - Math.exp(-dt * 5);
    if (Math.abs(dy) > 0.22) this._nYaw += (dy - Math.sign(dy) * 0.22) * k;
    if (Math.abs(dp) > 0.12) this._nPitch += (dp - Math.sign(dp) * 0.12) * k;
    const p = Math.max(-0.75, Math.min(0.7, this._nPitch + (this.cur && this.bubble.mesh.visible ? -0.3 : 0.24))), d = 1.5;
    m.position.set(eye.x - Math.sin(this._nYaw) * Math.cos(p) * d, eye.y + Math.sin(p) * d, eye.z - Math.cos(this._nYaw) * Math.cos(p) * d);
    m.lookAt(eye);
    const t = this._noteT, out = n.seconds - t;
    m.material.opacity = Math.min(1, t * 6, out * 4);
    m.scale.setScalar(0.92 * (0.9 + 0.1 * Math.min(1, t * 6)));
  }
}
