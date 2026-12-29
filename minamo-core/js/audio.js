// js/audio.js — 声・音楽・自然の 音・鈴（りん）・呼吸の 音。急な 音は 出さない（どの 音も ゆっくり 入り、ゆっくり 消える）
import { LINES } from './data/lines.js';
import { i18n } from './i18n.js';
const url = (p) => new URL('../audio/' + p, import.meta.url).href;
const LOOP = { waves: 36, birds: 57.7, stream: 39.7, 'summer-night': 47.521, wind: 11.54 };   // tools/prepare_audio.py の 輪の 長さ（前に 0.25 秒の 余分）
export const NATURE = { morning: { birds: 1, stream: .62, wind: .25 }, day: { birds: .55, stream: .7, wind: .35 }, dusk: { stream: .62, 'summer-night': .35, wind: .3 }, night: { 'summer-night': .8, stream: .5, wind: .28 },
  'peak-morning': { birds: .7, wind: .85, stream: .10 }, 'peak-day': { birds: .4, wind: .95, stream: .10 }, 'peak-dusk': { wind: .95, 'summer-night': .14 }, 'peak-night': { wind: .85, 'summer-night': .32 },
  'sea-morning': { waves: .40, birds: .22, wind: .30 }, 'sea-day': { waves: .42, birds: .12, wind: .40 }, 'sea-dusk': { waves: .40, wind: .35 }, 'grove-morning': { birds: .75, wind: .80, stream: .26 }, 'grove-day': { birds: .45, wind: .90, stream: .26 }, 'grove-dusk': { wind: .85, stream: .26, 'summer-night': .22 }, 'grove-night': { 'summer-night': .55, wind: .70, stream: .24 },
  'stars-night': { 'summer-night': .22, wind: .42, stream: .14 }, 'sea-night': { waves: .36, wind: .30, 'summer-night': .10 } };

export class Sound {
  constructor(vol) { this.vol = vol; this.buf = new Map(); this.index = {}; this.level = 0; this.nat = {}; this.speaking = null; this.ready = fetch(url('voice/index.json')).then((r) => (r.ok ? r.json() : {})).then((j) => { this.index = j; }).catch(() => {}); }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 4; this.out.connect(c.destination); this.master = g(1, this.out);
    this.bus = { voice: g(0, this.master), music: g(0, this.master), nature: g(0, this.master), fx: g(.8, this.master), breath: g(0, this.master) }; this.duck = g(1, this.bus.music); this.duckN = g(1, this.bus.nature);
    this.pan = c.createPanner(); Object.assign(this.pan, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 3, rolloffFactor: .25 }); this.ana = c.createAnalyser(); this.ana.fftSize = 512; this.wave = new Uint8Array(512); const near = g(.45, this.bus.voice); this.ana.connect(this.pan); this.ana.connect(near); this.pan.connect(g(.75, this.bus.voice));
    // 声に ほんの 少し 残響（湖の ひろがり）
    const L = c.sampleRate * 2.2, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < L; i++) { const e = Math.pow(1 - i / L, 3.2); y += ((Math.random() * 2 - 1) - y) * .35; d[i] = y * e; } } const cv = c.createConvolver(); cv.buffer = ir; const send = g(.10, cv); this.ana.connect(send); cv.connect(this.bus.voice); this.rev = cv; const send2 = g(.35, cv); this.bus.fx.connect(send2);
    // 呼吸の 音：やわらかい 風
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .96 + (Math.random() * 2 - 1) * .04; d[i] = b * 6; } const fd = c.sampleRate * .2; for (let i = 0; i < fd; i++) { const k = i / fd; d[i] = d[i] * k + d[d.length - fd + i] * (1 - k); } const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.loopEnd = 3.8; this.bf = c.createBiquadFilter(); this.bf.type = 'bandpass'; this.bf.Q.value = .7; this.bf.frequency.value = 400; this.bg = g(0, this.bus.breath); s.connect(this.bf).connect(this.bg); s.start();
    this.volume(this.vol, 2.5); if (this.want) this.music(...this.want); if (this.wantN) this.nature(this.wantN);
  }
  volume(v = this.vol, tc = .3) { this.vol = v; if (!this.ctx) return; const t = this.ctx.currentTime, s = (n, x) => n.gain.setTargetAtTime(x, t, tc); s(this.bus.voice, v.voice * 1.25); s(this.bus.music, v.music * .95); s(this.bus.nature, v.nature * 1.25); s(this.bus.breath, v.breath ? .55 : 0); }
  async load(path) { if (this.buf.has(path)) return this.buf.get(path); const p = fetch(url(path)).then((r) => { if (!r.ok) throw new Error(path); return r.arrayBuffer(); }).then((a) => this.ctx.decodeAudioData(a)).catch(() => null); this.buf.set(path, p); return p; }
  // ── 声
  meta(id, lang = i18n.lang) { return this.index[`${lang}/${id}`]; }
  duration(id) { const m = this.meta(id); if (m) return m.seconds; const s = LINES[id][i18n.i]; return i18n.i ? s.split(' ').length * .42 + .8 : s.length * .17 + .8; }
  preload(ids) { if (this.ctx) for (const id of ids) if (this.meta(id)) this.load(`voice/${this.meta(id).file}`); }
  /** 声を 出す。{ end: 終わりの Promise, sec } を 返す。止めるときは hush() */
  async say(id) {
    this.hush(); const m = this.meta(id), sec = this.duration(id), me = { id }; this.speaking = me; me.end = new Promise((ok) => { me.done = ok; });
    const b = m && this.ctx ? await this.load(`voice/${m.file}`) : null; if (this.speaking !== me) { me.done(); return me; }
    if (b) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); g.gain.value = m.gain ?? 1; s.buffer = b; s.connect(g).connect(this.ana); s.start(); s.onended = () => { if (this.speaking === me) this.speaking = null; me.done(); }; me.src = s; me.g = g; me.sec = b.duration; this.ducking(true); } else { me.sec = sec; me.left = sec; }
    return me;
  }
  hush() { const m = this.speaking; if (!m) return; this.speaking = null; if (m.src) { m.g.gain.setTargetAtTime(0, this.ctx.currentTime, .06); try { m.src.stop(this.ctx.currentTime + .35); } catch {} } m.done(); }
  pauseVoice(on) { const m = this.speaking; if (!this.ctx) return; const t = this.ctx.currentTime; this.bus.voice.gain.setTargetAtTime(on ? 0 : this.vol.voice * 1.25, t, .05); if (m?.src) { if (on) setTimeout(() => { try { m.src.playbackRate.value = 0; } catch {} }, 160); else setTimeout(() => { try { m.src.playbackRate.value = 1; } catch {} }, 20); } }
  ducking(on) { if (!this.ctx || this.dk === on) return; this.dk = on; const t = this.ctx.currentTime; this.duck.gain.setTargetAtTime(on ? .52 : 1, t, on ? .5 : 1.4); this.duckN.gain.setTargetAtTime(on ? .6 : 1, t, on ? .5 : 1.4); }
  // ── 音楽：2 つの <audio> を 重ねて つなぐ
  async music(name, fade = 6) {
    this.want = [name, fade]; if (!this.ctx) return; if (this.cur?.name === name) return; const old = this.cur; if (old) this.fadeOut(old, fade); if (!name) { this.cur = null; return; }
    const M = this.cur = { name, live: [] }; let src; try { const r = await fetch(url(`music/${name}.mp3`)); src = URL.createObjectURL(await r.blob()); } catch { return; } if (this.cur !== M) { URL.revokeObjectURL(src); return; } M.url = src; this.voiceOf(M, fade);
  }
  voiceOf(M, fade) { const a = new Audio(M.url); a.preload = 'auto'; const n = this.ctx.createMediaElementSource(a), g = this.ctx.createGain(); g.gain.value = 0; n.connect(g).connect(this.duck); const o = { a, g }; M.live.push(o); a.play().catch(() => {}); g.gain.setTargetAtTime(1, this.ctx.currentTime, fade / 3); a.ontimeupdate = () => { if (!o.next && a.duration && a.currentTime > a.duration - 9 && this.cur === M) { o.next = true; this.voiceOf(M, 5); } }; a.onended = () => { M.live = M.live.filter((x) => x !== o); }; }
  fadeOut(M, fade) { for (const o of M.live) { o.g.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3.5); setTimeout(() => { o.a.pause(); o.a.src = ''; if (M.url) URL.revokeObjectURL(M.url); }, fade * 1400); } }
  // ── 自然の 音
  async nature(name, tc = 3) {
    this.wantN = name; if (!this.ctx) return; const w = NATURE[name] || {}, P = { waves: [0, -.4, -9], birds: [-7, 4, -9], stream: [6, -.3, 5], 'summer-night': [5, .5, -7], wind: [0, 3, 0] };
    for (const k in LOOP) { let n = this.nat[k]; if (!n && w[k]) { n = this.nat[k] = { g: this.ctx.createGain() }; n.g.gain.value = 0; const b = k === 'waves' ? this.waves() : await this.load(`music/${k}.mp3`); if (b) { const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + LOOP[k]; if (k === 'wind') s.connect(n.g); else { const p = this.ctx.createPanner(); Object.assign(p, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 9, rolloffFactor: .4 }); p.positionX.value = P[k][0]; p.positionY.value = P[k][1]; p.positionZ.value = P[k][2]; const dry = this.ctx.createGain(); dry.gain.value = .5; s.connect(p).connect(n.g); s.connect(dry).connect(n.g); } n.g.connect(this.duckN); s.start(0, .25 + Math.random() * LOOP[k]); } } if (n && this.wantN === name) n.g.gain.setTargetAtTime(w[k] || 0, this.ctx.currentTime, tc); }
  }
  /** 波の 音：小さな 雑音を、よせて ひく 形に けずって 作る（36 秒の 輪） */
  waves() {
    const R = 24000, T = 36, N = R * 36.5, H = 100, B = this.ctx.createBuffer(2, N, R), W = [[1.5, 3.2, 5.0, 1], [8.8, 2.8, 5.4, .72], [16.4, 3.6, 5.2, .92], [24.6, 2.9, 5.0, .66], [31.0, 3.1, 5.6, .84]];
    for (let k = 0; k < 2; k++) {
      const E = new Float32Array(N / R * H + 2), Q = new Float32Array(E.length); for (let i = 0; i < E.length; i++) { const t = ((i / H - .25) % T + T) % T; let v = .05, h = 0; for (const [s, up, dn, g] of W) { let x = ((t - s - k * .28) % T + T) % T; if (x > T - 6) x -= T; const y = x < 0 ? 0 : x < up ? Math.pow(x / up, 2.2) : x < up + dn * 1.6 ? Math.pow(1 - (x - up) / (dn * 1.6), 2.4) : 0; v += y * g; h += y * g * (x < up ? x / up : 1); } E[i] = v; Q[i] = h; }
      const d = B.getChannelData(k), q = R / H; let a = 0, b = 0, e = 0; for (let i = 0; i < N; i++) { const u = i / q, m = u | 0, f = u - m, v = E[m] + (E[m + 1] - E[m]) * f, h = Q[m] + (Q[m + 1] - Q[m]) * f, n = Math.random() * 2 - 1; a += (n - a) * .045; b += (n - b) * .22; e += (n - e) * .006; d[i] = (a * 1.5 * v + (b - a) * .40 * h + e * 3.2 * (.35 + v * .5)) * .62; }
      const F = R * .25, S = T * R; for (let i = 0; i < F; i++) { const w = i / F; d[S + i] = d[S + i] * (1 - w) + d[i] * w; }   // つなぎ目
    }
    return B;
  }
  // ── 鈴：はじまりと 終わり
  bowl(v = .5, f = 172) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + .03; [[1, 1, 11], [1.004, .55, 10], [2.73, .42, 7], [2.742, .22, 6.5], [5.18, .14, 3.8], [8.22, .05, 2.2]].forEach(([r, a, d]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * .16, t + (r < 2 ? .09 : .03)); g.gain.exponentialRampToValueAtTime(.00004, t + d); o.connect(g).connect(this.bus.fx); o.start(t); o.stop(t + d + .1); }); }
  drop(v = .3, f = 620) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + .01; [[1, 1, 1.5], [2.01, .3, .9]].forEach(([r, a, d]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * r * .985, t); o.frequency.linearRampToValueAtTime(f * r, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * .12, t + .025); g.gain.exponentialRampToValueAtTime(.00005, t + d); o.connect(g).connect(this.bus.fx); o.start(t); o.stop(t + d + .1); }); }
  breath(phase, v, on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.bg.gain.setTargetAtTime(on ? (phase === 'in' ? .10 : .13) * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) : 0, t, .22); this.bf.frequency.setTargetAtTime(phase === 'in' ? 380 + v * 420 : 260 + v * 330, t, .2); }
  update(dt, head, fwd, up, mouth, paused) {
    if (!this.ctx) return; const m = this.speaking; if (m && m.left !== undefined && !paused) { m.left -= dt; if (m.left <= 0) { this.speaking = null; m.done(); } }
    if (!this.speaking) this.ducking(false); this.ana.getByteTimeDomainData(this.wave); let s = 0; for (let i = 0; i < 512; i += 2) { const x = (this.wave[i] - 128) / 128; s += x * x; } const L = this.speaking ? Math.min(1, Math.sqrt(s / 256) * 7) : 0; this.level += (L - this.level) * Math.min(1, dt * (L > this.level ? 22 : 11));
    const l = this.ctx.listener, t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .05); if (l.positionX) { set(l.positionX, head.x); set(l.positionY, head.y); set(l.positionZ, head.z); set(l.forwardX, fwd.x); set(l.forwardY, fwd.y); set(l.forwardZ, fwd.z); set(l.upX, up.x); set(l.upY, up.y); set(l.upZ, up.z); } else { l.setPosition(head.x, head.y, head.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
    set(this.pan.positionX, mouth.x); set(this.pan.positionY, mouth.y); set(this.pan.positionZ, mouth.z);
  }
}
