// ui/fx2d.js — flat effects between the 3D picture and the HUD: whipped cream on the "lens" and confetti.
// Cream lands thick round the edges and thin in the middle (you can still drive), slides down slowly, and a boost blows
// it off from the middle outwards. The canvas is hidden, and costs nothing, while neither is on.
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
    const N = 17;
    for (let i = 0; i < N; i++) {
      // on an oval round the middle; a few small ones further in
      const a = (i / N) * Math.PI * 2 + rnd(-0.15, 0.15), inner = i % 6 === 5, r = inner ? rnd(0.30, 0.38) : rnd(0.43, 0.56);
      this.blobs.push({ x: 0.5 + Math.cos(a) * r, y: 0.47 + Math.sin(a) * r * 0.98, s: inner ? rnd(0.13, 0.19) : rnd(0.30, 0.46), rot: rnd(0, 6.28), im: i % SPLATS, t: -rnd(0, 0.3), v: rnd(0.010, 0.03), ox: Math.cos(a), oy: Math.sin(a), out: 0, dead: 0 });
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
    for (const b of this.blobs) {
      b.t += dt; if (b.t < 0) continue;
      const land = Math.min(1, b.t / 0.16), pop = land < 1 ? 1.5 - 0.5 * land : 1 + 0.07 * Math.exp(-(b.t - 0.16) * 9) * Math.sin((b.t - 0.16) * 34);
      b.y += b.v * dt * (1 + b.t * 0.6);
      if (blow > 0.05) b.out += dt * 1.7 * blow;
      if (cream <= 0) b.dead += dt * 2.4; // what is left slips off the glass
      const a = Math.min(1, land * 1.6) * Math.max(0, 1 - b.out * 1.1) * Math.max(0, 1 - b.dead);
      if (a <= 0) { b.gone = true; continue; }
      const im = this.imgs[b.im], s = b.s * S * pop * (1 - 0.35 * Math.min(1, b.out)), stretch = 1 + Math.min(0.28, b.t * 0.06);
      c.globalAlpha = a;
      c.setTransform(1, 0, 0, stretch, (b.x + b.ox * b.out * 0.5) * W, (b.y + b.oy * b.out * 0.5 + b.dead * 0.25) * H); c.rotate(b.rot);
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
