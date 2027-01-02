// The back camera. While it runs it keeps the clearest picture of every half second, so an item gets a photo
// from the moment she talked about it, and not one where the phone was still moving.

const EVERY = 200, BUCKET = 500, KEEP_MS = 32000, SIDE = 1280;

/** How clear (edges) and how still (little change from the last look) a small grey picture is. */
export function clearness(gray, w, h, last) {
  let sum = 0, sq = 0, n = 0, move = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
    sum += v; sq += v * v; n++;
    if (last) move += Math.abs(gray[i] - last[i]);
  }
  return ((sq / n) - (sum / n) ** 2) / (1 + (move / n) * 0.35);
}

/** The best shot between two moments; later ones count a little more (the product is in the picture by then). */
export function bestShot(shots, from, to) {
  let best = null, top = -1;
  for (const s of shots) {
    if (s.t < from || s.t > to) continue;
    const late = to > from ? (s.t - from) / (to - from) : 1;
    const v = s.score * (0.55 + 0.45 * Math.min(1, late * 1.6));
    if (v > top) { top = v; best = s; }
  }
  if (best || !shots.length) return best;
  return shots.reduce((a, s) => (Math.abs(s.t - to) < Math.abs(a.t - to) ? s : a));
}

export class Camera {
  constructor(video) { this.video = video; this.shots = []; this.small = document.createElement('canvas'); this.big = document.createElement('canvas'); this.tiny = document.createElement('canvas'); }

  start(stream) {
    this.video.srcObject = stream;
    this.video.muted = true;
    this.video.play?.()?.catch?.(() => {});
    this.shots = []; this.last = null;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.#look(), EVERY);
  }
  stop() { clearInterval(this.timer); this.timer = null; this.video.srcObject = null; this.last = null; for (const c of [this.small, this.big, this.tiny]) c.width = c.height = 0; }

  /** The part of the camera picture that she sees on the screen. */
  #view() {
    const v = this.video, vw = v.videoWidth, vh = v.videoHeight;
    if (!vw || !vh) return null;
    const a = (v.clientWidth / v.clientHeight) || 1;
    const w = Math.min(vw, vh * a), h = w / a;
    return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
  }
  #draw(canvas, max, read) {
    const r = this.#view();
    if (!r) return null;
    const k = Math.min(1, max / Math.max(r.w, r.h)), w = Math.max(3, Math.round(r.w * k)), h = Math.max(3, Math.round(r.h * k));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const g = canvas.getContext('2d', read ? { willReadFrequently: true } : undefined);
    g.drawImage(this.video, r.x, r.y, r.w, r.h, 0, 0, w, h);
    return g;
  }

  #look() {
    if (this.busy || this.video.readyState < 2) return;
    const g = this.#draw(this.tiny, 112, true);
    if (!g) return;
    const { width: w, height: h } = this.tiny, d = g.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) gray[i] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;
    const score = clearness(gray, w, h, this.last?.length === gray.length ? this.last : null);
    this.last = gray;
    const t = Date.now(), bucket = Math.floor(t / BUCKET), old = this.shots[this.shots.length - 1];
    if (old?.bucket === bucket && old.score * 1.1 >= score) return;
    this.#take(t, score, bucket);
  }

  #take(t, score, bucket) {
    if (!this.#draw(this.big, SIDE)) return Promise.resolve(null);
    this.busy = true;
    const { width: w, height: h } = this.big;
    return new Promise((ok) => this.big.toBlob((blob) => {
      this.busy = false;
      if (!blob) { ok(null); return; }
      const shot = { t, score, bucket, blob, w, h };
      const old = this.shots[this.shots.length - 1];
      if (old?.bucket === bucket) this.shots.pop();
      this.shots.push(shot);
      while (this.shots.length && this.shots[0].t < t - KEEP_MS) this.shots.shift();
      ok(shot);
    }, 'image/jpeg', 0.86));
  }

  best(from, to) { return bestShot(this.shots, from, to); }
  /** A few other shots from the same time, to choose from. */
  others(from, to, not, n = 3) {
    const list = this.shots.filter((s) => s !== not && s.t >= from && s.t <= to);
    if (list.length <= n) return list;
    return Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]);
  }
  /** Right now: the clearest of the next moment (for the shutter button). */
  async now(ms = 450) { const t = Date.now(); await new Promise((r) => setTimeout(r, ms)); return this.best(t - 150, Date.now()); }

  /** A small picture for Gemini. */
  frame() {
    if (this.video.readyState < 2 || !this.#draw(this.small, 640)) return Promise.resolve(null);
    return new Promise((ok) => this.small.toBlob((b) => {
      if (!b) { ok(null); return; }
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(',')[1] || null);
      r.onerror = () => ok(null);
      r.readAsDataURL(b);
    }, 'image/jpeg', 0.62));
  }
}
