// engine/audio.js — all sound of the game. Nothing is recorded: audio/ holds the instruments, the scores, the effects and the voices as recipes;
// a worker turns them into samples (audio/bank.js) and this class mixes them. The game talks to it like this:
//   play(name, arg) · has(name) · event(type, data, me) every race event · frame(dt, race, me, { vr }) every frame of a race
//   playMusic(course id | 'menu' | the course's music entry) · stopMusic · voice(racer, 'happy' | 'hurt' | 'win') · pause(on) · unlock() from a gesture
// Without a gesture, without Web Audio, or with ?nosound nothing is created at all, and every call does nothing.
import { clamp } from './audio/dsp.js';
import { AIRS, World } from './audio/world.js';
import { Bank } from './audio/bank.js';
import { EFFECTS } from './audio/effects.js';
import { Tune, samples, score } from './audio/player.js';
import { SONGS } from './audio/songs.js';

const MUSIC = 0.6, SFX = 0.95;                       // full scale of the two sliders at their usual places (0.6 and 0.85)
const knob = (v, usual) => (v <= 0 ? 0 : (v / usual) ** 1.25);
// the old music entries of the course files, for callers that hand over the entry instead of the id: bpm : root : seed
const ENTRY = { '150:64:3': 'candy', '120:62:17': 'forest', '112:65:9': 'coral', '160:57:9': 'galaxy', '132:57:77': 'angkor', '144:57:99': 'angkorneon', '138:62:31': 'phnompenh', '132:60:57': 'bokor', '152:65:13': 'battambang' };
const songOf = (d) => (typeof d === 'string' ? (SONGS[d] ? d : 'menu') : d?.id && SONGS[d.id] ? d.id : ENTRY[`${d?.bpm}:${d?.root}:${d?.seed}`] || 'menu');
const TAKES = { miniturbo: (n) => 'mini' + clamp(n | 0, 1, 3), driftlevel: (n) => 'drift' + clamp(n | 0, 1, 3), use_boost: () => 'boost', use_meteor: () => 'meteor', guard: () => 'shieldpop' };
const THROWN = new Set(['pudding', 'bubble', 'triplebubble', 'homing', 'firework']);
const JINGLE = { finish: 1, finallap: 1 };
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 19], REEL = [0, 4, 7, 11, 12, 11, 7, 4];
// the steady sounds (motor, wheels, air) lie 5 dB under the music, what happens stands out of both
const BUS = { ui: 0.9, sfx: 1, voice: 0.7, motor: 0.26, tyres: 0.27, fx: 0.4, rivals: 0.42, air: 0.36, amb: 0.75 };
const FIRST = ['select', 'confirm', 'back', 'tick', 'count', 'go', 'hop', 'driftstart', 'drift1', 'drift2', 'drift3', 'mini1', 'mini2', 'mini3', 'boost', 'pad', 'bump', 'wall', 'land', 'itemget', 'itemready', 'hit', 'jump', 'trick', 'shard'];

export class GameAudio {
  // ctx: another context to play into (tests render into an OfflineAudioContext)
  constructor({ ctx = null, worker = true } = {}) {
    this.ctx = null; this.test = !!ctx; this.muted = false; this.musicVol = 0.6; this.sfxVol = 0.85; this.workers = worker;
    this.tune = null; this.star = null; this.last = {}; this.voices = []; this.stats = { ms: 0, frames: 0, dropped: 0 };
    if (ctx) this.build(ctx);
    if (typeof document !== 'undefined' && !ctx) document.addEventListener('visibilitychange', () => { const c = this.ctx; if (!c) return; if (document.hidden && !this.vr) c.suspend(); else c.resume(); });
  }

  // ---- the desk
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || this.muted) return;
    let ctx; try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    this.build(ctx); ctx.resume?.();
    this.timer = setInterval(() => this.tick(), 40);
    if (this.want) this.playMusic(this.want); else this.bank.need(this.basics());
  }
  build(ctx) {
    this.ctx = ctx; this.bank = new Bank(ctx, { worker: this.workers });
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // everything → a soft glue → a limiter that only wakes up when much happens at once
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; const trim = G(0.88, ctx.destination); lim.connect(trim);
    const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -16; glue.knee.value = 12; glue.ratio.value = 2; glue.attack.value = 0.012; glue.release.value = 0.22; glue.connect(lim);
    this.master = G(this.muted ? 0 : 1, glue);
    this.musicVolume = G(MUSIC * knob(this.musicVol, 0.6), this.master); this.duck = G(1, this.musicVolume);
    const air = ctx.createBiquadFilter(), mud = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 3600; air.gain.value = 4; mud.type = 'peaking'; mud.frequency.value = 240; mud.Q.value = 0.8; mud.gain.value = -2.5; mud.connect(air); air.connect(this.duck); this.musicBus = G(1, mud); // a little more light, a little less mud
    this.sfxBus = G(SFX * knob(this.sfxVol, 0.85), this.master); this.worldTone = ctx.createBiquadFilter(); this.worldTone.type = 'lowpass'; this.worldTone.frequency.value = this.open = Math.min(18000, ctx.sampleRate * 0.45); this.worldTone.Q.value = 0.5; this.worldTone.connect(this.sfxBus);
    const low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 95; low.Q.value = 0.6; low.connect(this.worldTone); // leaves the bottom to the bass and the drums
    this.bus = {}; for (const [k, v] of Object.entries(BUS)) this.bus[k] = G(v, k === 'ui' || k === 'voice' || k === 'sfx' ? this.sfxBus : k === 'motor' || k === 'tyres' || k === 'rivals' ? low : this.worldTone);
    this.world = new World(this);
  }
  basics() { return FIRST.map((n) => `x:${n}:0`); }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05); }
  setVolumes(music, sfx) {
    this.musicVol = music; this.sfxVol = sfx; if (!this.ctx) return; const t = this.ctx.currentTime;
    this.musicVolume.gain.setTargetAtTime(MUSIC * knob(music, 0.6), t, 0.03); this.sfxBus.gain.setTargetAtTime(SFX * knob(sfx, 0.85), t, 0.03);
  }
  deep(k) { this.worldTone.frequency.setTargetAtTime(k ? 2600 : this.open, this.ctx.currentTime, 0.1); } // under water the world is dull
  dip(to = 0.5, hold = 0.35) { const p = this.duck.gain, t = this.ctx.currentTime; if (t < (this.dipT || 0)) return; this.dipT = t + 0.1; p.cancelScheduledValues(t); p.setTargetAtTime(to, t, 0.025); p.setTargetAtTime(1, t + hold, 0.3); }

  // ---- one-shots
  has(name) { return name === 'none' || !!EFFECTS[name] || !!TAKES[name] || !!JINGLE[name]; }
  play(name, arg = 0, { pan = 0, gain = 1, rate = 1, at = 0 } = {}) {
    if (name === 'go') this.gone = true;
    if (!this.ctx || this.muted) return;
    if (name === 'finish') { this.finale(arg); return; } if (name === 'finallap') { this.lastLap(); return; } if (name === 'go') this.go();
    if (name === 'hit') { const k = this.me?.hitKind; if (k === 'launch' || k === 'squash') name = k; }
    const take = TAKES[name] ? TAKES[name](arg) : name, E = EFFECTS[take]; if (!E) return;
    const now = this.ctx.currentTime, t = at || now, gap = E.gap ?? 0.025; if (!at && now - (this.last[take] ?? -9) < gap) return; this.last[take] = now;
    let g = gain, r = rate * (E.vary ? 1 + (Math.random() - 0.5) * 2 * E.vary : 1);
    if (take === 'bump') { g *= 0.55 + 0.6 * clamp(arg); r *= 1.12 - 0.3 * clamp(arg); if (arg > 0.5) this.play('clang', 0, { pan, gain: 0.8 * arg }); }
    else if (take === 'bell' || take === 'horn' || take === 'explode' || take === 'gazecharge' || take === 'gazefire') g *= clamp(arg || 1, 0.05, 1) ** 1.2;
    else if (take === 'shard') r *= 2 ** (SCALE[clamp(arg | 0, 0, 10)] / 12);
    else if (take === 'tick') { this.reel = now - (this.reelT ?? -9) < 0.2 ? (this.reel || 0) + 1 : 0; this.reelT = now; r *= 2 ** (REEL[this.reel % 8] / 12); } // the reel turns through a chord
    if (take === 'explode' && g > 0.3) this.dip(0.45, 0.5); else if (take === 'hit' || take === 'launch') this.dip(0.6, 0.3); else if (take === 'use_bell' || take === 'use_express') this.dip(0.65, 0.5);
    this.shoot(`x:${take}:${E.v ? (Math.random() * E.v) | 0 : 0}`, E.bus || 'sfx', { pan, gain: g, rate: r, at: t, spare: `x:${take}:0` });
  }
  shoot(key, bus, { pan = 0, gain = 1, rate = 1, at = 0, spare = '' } = {}) {
    let e = this.bank.get(key); if (!e) { this.bank.need([key]); e = this.bank.get(spare); if (!e) return; }
    const { ctx } = this, t = Math.max(at, ctx.currentTime); this.voices = this.voices.filter((v) => v > t);
    if (this.voices.length > 26 && gain < 0.9) { this.stats.dropped++; return; }
    const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = e.buf; s.playbackRate.value = rate; a.gain.value = gain; s.connect(a); let n = a;
    if (pan && ctx.createStereoPanner) { n = ctx.createStereoPanner(); n.pan.value = clamp(pan, -1, 1); a.connect(n); } n.connect(this.bus[bus]); s.start(t); this.voices.push(t + e.buf.duration / rate);
  }
  voice(id, mood = 'happy', o = {}) {
    if (!this.ctx || this.muted) return; const t = this.ctx.currentTime, k = 'v' + id; if (t - (this.last[k] ?? -9) < 0.9 && mood !== 'win') return; this.last[k] = t;
    this.shoot(`v:${id}.${mood}`, 'voice', { rate: 0.97 + Math.random() * 0.06, ...o });
  }

  // ---- music
  playMusic(def) {
    if (!def) { this.stopMusic(); return; }
    const id = songOf(def); this.want = id; this.gone = false; this.later = null; if (!this.ctx) return;
    const race = !!AIRS[id], jing = race ? ['jFinal', 'jWin', 'jGood', 'jOk', 'comet'] : [];
    this.stopTune(0.5); this.star?.stop(0.2); this.star = null; const mine = samples(id), rest = jing.flatMap(samples);
    this.bank.trim(new Set([...mine, ...rest, ...samples('menu'), ...(race ? samples('result') : [])]));
    if (race) { this.bank.need(this.basics(), true); this.world.reset(); this.race = null; }
    // what the introduction needs comes first, so that it can start while the rest is still being made
    const S = score(id), early = race ? S.notes.filter((o) => S.tracks[o.k].calm).length : 0, start = () => { if (this.want !== id || this.tune) return; this.tune = new Tune(this.ctx, this.bank, this.musicBus, id, race && !this.gone ? { calm: true } : race ? { at: S.loop } : {}); };
    this.bank.need(mine, true).then(start); if (early) setTimeout(start, 900);
    if (!race) this.bank.need(this.basics(), true);
    this.bank.need(rest); if (race) this.bank.need([...['lap', 'finish', 'overtake', 'overtaken', 'warn', 'scrape', 'shieldpop', 'splat', 'use_bubble', 'use_pudding', 'use_homing', 'use_shield', 'explode', 'use_firework', 'cheer', 'hitother', 'respawn', 'chargejump', 'slipboost'].filter((n) => EFFECTS[n]).map((n) => `x:${n}:0`), ...samples('result')]);
  }
  stopTune(fade) { this.tune?.stop(fade); this.tune = null; this.jing?.stop(0.2); this.jing = null; }
  stopMusic() { this.want = null; this.later = null; if (!this.ctx) return; this.stopTune(0.4); this.star?.stop(0.2); this.star = null; }
  setTempo() { /* (the last lap brings its own version of the tune: see lastLap) */ }
  // GO: from the quiet introduction into the tune itself, exactly on the word
  go() {
    if (!this.want || !AIRS[this.want]) return; const id = this.want, S = score(id), old = this.tune; if (old && !old.calm) return;
    old?.stop(0.25); this.tune = new Tune(this.ctx, this.bank, this.musicBus, id, { at: S.loop }); this.world.cheer(1.2);
  }
  lastLap() {
    const id = this.want; if (!id || !AIRS[id]) return; const S = score(id), J = score('jFinal'), t = this.ctx.currentTime + 0.05; this.stopTune(0.12);
    this.jing = new Tune(this.ctx, this.bank, this.musicBus, 'jFinal', { key: ((S.key + 6) % 12 + 12) % 12 - 5, when: t }); this.world.cheer(1);
    this.tune = new Tune(this.ctx, this.bank, this.musicBus, id, { at: S.loop, last: true, when: t + J.length * 60 / J.bpm });
  }
  finale(place) {
    const id = place === 1 ? 'jWin' : place <= 4 ? 'jGood' : 'jOk', J = score(id), t = this.ctx.currentTime + 0.05; this.want = 'result'; this.stopTune(0.25); this.star?.stop(0.15); this.star = null;
    this.bank.need([...samples(id), ...samples('result')], true); this.jing = new Tune(this.ctx, this.bank, this.musicBus, id, { when: t });
    this.later = { at: t + J.length * 60 / J.bpm + 0.5, id: 'result' }; if (place <= 3) this.world.cheer(1.4);
  }
  band({ sp, first, star }) {
    const T = this.tune; if (T) { T.layer('sp', sp); T.layer('first', first); }
    if (star && !this.star && this.bank.get(samples('comet')[1])) { this.star = new Tune(this.ctx, this.bank, this.musicBus, 'comet', {}); this.tune?.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06); }
    else if (!star && this.star) { this.star.stop(0.3); this.star = null; if (T && T.held === undefined) T.out.gain.setTargetAtTime(T.vol, this.ctx.currentTime, 0.15); }
  }
  tick() {
    const now = this.ctx.currentTime; if (this.ctx.state !== 'running' && !this.test) return; this.lag = Math.max((this.lag || 0) * 0.98, Math.min(1.2, now - (this.tickT ?? now))); this.tickT = now;
    const ahead = Math.max(this.world.race ? 0.3 : 0.9, 0.15 + 1.6 * this.lag); // a slow machine gets its notes earlier
    if (this.later && now > this.later.at) { const id = this.later.id; this.later = null; if (this.want === id) this.tune = new Tune(this.ctx, this.bank, this.musicBus, id); }
    this.jing?.tick(ahead); this.tune?.tick(ahead); this.star?.tick(ahead);
    if (this.live && performance.now() - this.live > Math.max(400, 4000 * this.lag)) { this.live = 0; this.world.silence(0.15); } // the race is not being drawn any more
  }
  pause(on) {
    this.paused = on; if (!this.ctx) return; for (const T of [this.tune, this.jing, this.star]) T?.hold(on);
    if (on) { this.world.silence(0.06); this.live = 0; }
  }

  // ---- the race
  // (without frame() the old call still gives you your motor)
  engine(on, speed01 = 0, boost = false, drift = false) {
    if (!this.ctx || this.muted) return; if (!on) { this.world.silence(0.12); this.live = 0; return; }
    if (this.wired) return; this.live = performance.now(); const t = this.ctx.currentTime, dt = Math.min(0.05, t - (this.engT || t)); this.engT = t;
    this.world.motor(dt, this.me?.char.id || 'luna', Math.min(1, speed01), 1, { boost }); this.world.loop('skid', 'tyres').set(drift ? 0.5 : 0); this.band({ sp: speed01 > 0.6 ? 1 : 0, first: 0, star: false });
  }
  frame(dt, race, me, o = {}) {
    this.me = me; this.vr = !!o.vr; this.wired = true; if (!this.ctx || this.muted || !me || this.paused || (this.ctx.state !== 'running' && !this.test)) return; const t0 = performance.now();
    if (this.race !== race) { this.race = race; this.world.reset(); const id = race.track?.def?.id; this.bank.need([...this.world.open(id, [...new Set((race.karts || []).map((k) => k.char.id))]), `l:${me.char.id}.lo`, ...['happy', 'hurt', 'win'].map((m) => `v:${me.char.id}.${m}`), ...['wind', 'jet', 'skid', 'charge', 'chargeMax', 'roll', 'slip'].map((n) => 'l:' + n)]); }
    this.live = t0; this.world.race = !me.finished; this.world.frame(dt, race, me, o); this.stats.ms += performance.now() - t0; this.stats.frames++;
  }
  // race events: the sounds of the others, placed where they happen, and everybody's voices (your own effects are played by name, see main.js)
  event(type, d, me) {
    if (!this.ctx || this.muted || !me) return; this.me = me; const k = d.kart, mine = k === me, W = this.world, h = me.heading, rx = -Math.cos(h), rz = Math.sin(h);
    const near = (pos, reach) => { if (!pos) return 0; const x = W.hear(me, pos, null, rx, rz); return clamp(1 - x / reach) ** 1.4; };
    const from = (name, pos, reach, gain = 1, arg = 0) => { const g = near(pos, reach); if (g > 0.03) this.play(name, arg, { gain: g * gain, pan: W.pn }); };
    const says = (o, mood, reach = 26, gain = 0.8) => { if (o === me) { this.voice(o.char.id, mood); return; } const g = near(o.pos, reach); if (g > 0.08) this.voice(o.char.id, mood, { gain: g * gain, pan: W.pn }); };
    if (type === 'use') { if (mine && THROWN.has(d.item)) this.play('throw', 0, { gain: 0.7 }); else if (!mine) from('use_' + d.item, k.pos, 38, 0.7); }
    else if (type === 'shothit' || type === 'trap') { if (d.kind === 'pudding') { if (mine) this.play('splat'); else from('splat', k.pos, 34, 0.8); } if (d.hurt) { if (!mine && d.by !== me) from('hitother', k.pos, 34, 0.7); says(k, 'hurt'); if (d.by === me && !mine && Math.random() < 0.6) this.voice(me.char.id, 'happy', { gain: 0.9, at: this.ctx.currentTime + 0.25 }); } }
    else if (type === 'bounce') from('bounce', d.pos, 26, 0.8);
    else if (type === 'steal') { if (d.from === me || mine) this.play('steal'); }
    else if (type === 'cream') { if (!mine && d.hurt) from('cream', k.pos, 24, 0.5); }
    else if (type === 'kartfinish') { if (!mine) says(k, 'win', 40, 0.7); }
    else if (type === 'finish') { if (mine) this.voice(me.char.id, d.place <= 3 ? 'win' : 'hurt', { at: this.ctx.currentTime + 0.35 }); }
    else if (type === 'lap') { if (mine) W.cheer(0.9); }
    else if (type === 'kart:trick') { if (mine) this.voice(me.char.id, 'happy'); else from('trick', k.pos, 26, 0.4); }
    else if (type === 'kart:boost' && !mine) from('boost', k.pos, 24, 0.4);
    else if (type === 'kart:hop' && !mine) from('hop', k.pos, 14, 0.4);
    else if (type === 'kart:wall' && !mine) from('wall', k.pos, 22, 0.4);
    else if (type.startsWith('kart:miniturbo') && !mine) from('miniturbo', k.pos, 20, 0.35, Number(type.slice(-1)));
  }
}
