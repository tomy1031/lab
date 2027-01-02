// ui/fx2d.js — flat effects between the 3D picture and the HUD: whipped cream on the "lens" and confetti.
// Cream lands as a rim round the picture with a few splats further in, and slides off over the edges (a boost blows it off
// sooner): the road is covered for half a second only. The canvas is hidden, and costs nothing, while neither is on.
const SPLATS = 5;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const CONFETTI = ['#ffc62e', '#ff4d6d', '#35e0c8', '#6fb8ff', '#fff6e2', '#b08cff'];

export class Fx2D {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.blobs = []; this.bits = []; this.on = false; this.left = 0; this.wasCream = 0;
    this.imgs = Array.from({ length: SPLATS }, (_, i) => { const im = new Image(); im.src = `assets/ui/cream-${i + 1}.webp`; return im; });
  }
  clear() { this.blobs.length = this.bits.length = 0; this.wasCream = 0; this.left = 0; this.stop(); }
  stop() { if (this.on) { this.on = false; this.cv.style.display = 'none'; } }
  begin() {
    // (half of a high-resolution screen's pixels are plenty for something this soft)
    const k = Math.min(1, 1280 / innerWidth), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    if (!this.on) { this.on = true; this.cv.style.display = 'block'; }
  }

  splash() {
    this.blobs.length = 0;
    // a rim of thick cream along the edges of the picture, and a few splats further in that are blown off at once
    for (let i = 0; i < 18; i++) {
      const inner = i > 13, a = inner ? -0.5 + (i - 14) * 1.35 + rnd(-0.2, 0.2) : (i / 14) * Math.PI * 2 + rnd(-0.12, 0.12), r = inner ? rnd(0.24, 0.33) : rnd(0.52, 0.57), ox = Math.cos(a), oy = Math.sin(a);
      this.blobs.push({ x: 0.5 + ox * r, y: 0.48 + oy * r, ox, oy, s: inner ? rnd(0.16, 0.23) : rnd(0.27, 0.40), rot: rnd(0, 6.28), im: i % SPLATS, t: -rnd(0, 0.16), at: inner ? rnd(0.16, 0.4) : rnd(0.55, 1.05), secs: inner ? 0.5 : rnd(1.5, 2.0) });
    }
  }
  confetti(n = 130) { if (calm()) return; for (let i = 0; i < n; i++) this.bits.push({ x: rnd(0, 1), y: rnd(-0.9, -0.02), vx: rnd(-0.03, 0.03), vy: rnd(0.13, 0.27), w: rnd(0.006, 0.012), a: rnd(0, 6.28), va: rnd(-5, 5), p: rnd(0, 6.28), c: CONFETTI[i % CONFETTI.length], star: i % 7 === 0 }); }

  /** cream: seconds of cream left on your screen; blow: 0…1 how hard the wind of a boost wipes it */
  update(dt, cream = 0, blow = 0) {
    if (cream > 0 && this.wasCream <= 0) this.splash();
    this.wasCream = cream;
    if (!this.blobs.length && !this.bits.length) { this.stop(); return; }
    this.begin();
    const c = this.c, W = this.cv.width, H = this.cv.height, S = Math.min(W * 0.72, H * 1.25);
    c.clearRect(0, 0, W, H);
    // it lands with a slap, hangs on for a moment and slides off over the edges, faster and faster: the wind of driving does
    // that, a boost four times as fast; the road is free again after half a second
    for (const b of this.blobs) {
      b.t += dt * (cream <= 0 ? 5 : 1 + 3 * blow); if (b.t < 0) continue;
      const land = Math.min(1, b.t / 0.13), pop = land < 1 ? 1.6 - 0.6 * land : 1 + 0.08 * Math.exp(-(b.t - 0.13) * 9) * Math.sin((b.t - 0.13) * 34), u = Math.max(0, (b.t - b.at) / b.secs);
      if (u >= 1) { b.gone = true; continue; }
      const im = this.imgs[b.im], s = b.s * S * pop * (1 - 0.35 * u), out = 0.42 * u * u, long = 1 + 0.75 * u, dir = Math.atan2(b.oy * H, b.ox * W);
      c.globalAlpha = Math.min(1, land * 1.6);
      c.setTransform(1, 0, 0, 1, (b.x + b.ox * out) * W, (b.y + b.oy * out + 0.035 * b.t * b.s) * H); c.rotate(dir); c.scale(long, 1 / Math.sqrt(long)); c.rotate(b.rot - dir);
      if (im.complete && im.naturalWidth) c.drawImage(im, -s / 2, -s / 2, s, s);
      else { c.beginPath(); c.arc(0, 0, s * 0.4, 0, 7); c.fillStyle = '#fff6e2'; c.fill(); }
    }
    this.blobs = this.blobs.filter((b) => !b.gone);
    c.globalAlpha = 1;
    for (const p of this.bits) {
      p.a += p.va * dt; p.p += dt * 3; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.p) * 0.04) * dt;
      const w = p.w * W, fl = Math.cos(p.a * 1.7);
      c.setTransform(Math.cos(p.a), Math.sin(p.a), -Math.sin(p.a) * fl, Math.cos(p.a) * fl, p.x * W, p.y * H); c.fillStyle = p.c;
      if (p.star) { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? w * 0.4 : w * 0.95, a = (i * Math.PI) / 5; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); } else c.fillRect(-w / 2, -w * 0.3, w, w * 0.6);
    }
    this.bits = this.bits.filter((p) => p.y < 1.05);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
}
