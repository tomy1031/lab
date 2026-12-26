// ui/hud.js — what is drawn over the race: the item porthole with its roulette and the second slot (top left) with the
// running order under it, time, pause and minimap (top right) with the hit feed, lap and shards (bottom left), the place
// (bottom right), and what comes and goes: big words, announcements, the warning from behind, the drift charge beside
// the kart. The middle of the screen stays clear for the road. Nothing here blinks: things fade, slide and spring.
import * as THREE from 'three';
import { ITEM_IDS, ITEMS, itemIconURL } from '../race/items.js';

const $ = (id) => document.getElementById(id);
const UI = 'assets/ui/';
const SPRING = 'cubic-bezier(.2,1.5,.4,1)', OUT = 'cubic-bezier(.2,.9,.3,1)';
const DRIFT_AT = [0, 0.7, 1.45, 2.4], DRIFT_COL = ['#4fc3ff', '#ffb52e', '#ff5ad0'];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fmtTime = (t) => {
  if (!isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
};
export const itemName = (id) => ITEMS[id]?.name || '';
const icon = (id) => { try { return itemIconURL(id); } catch { return ''; } };

// a restart-able one-shot animation
const play = (el, frames, ms, easing = SPRING, extra = {}) => el.animate(frames, { duration: calm() ? Math.min(ms, 1) : ms, easing, ...extra });

// the names of the pictures of our own lettering (tools/ui/letters.py); decoded early, so the first "3" is on time
const WORDS = { 3: 'count-3', 2: 'count-2', 1: 'count-1', go: 'go', goal: 'goal', final: 'final', rocket: 'rocket' };

export class Hud {
  constructor(portraits) {
    this.portraits = portraits;
    this.el = $('hud');
    this.item = $('h-item'); this.itemIc = $('h-itemic'); this.itemCnt = $('h-itemcnt'); this.itemRay = this.item.querySelector('.ray'); this.reel = $('h-reel');
    this.item2 = $('h-item2'); this.item2Ic = this.item2.querySelector('.ic'); this.item2Cnt = this.item2.querySelector('.cnt');
    this.useEl = $('h-itemuse');
    this.lapEl = $('h-lap'); this.lapBox = $('h-lapbox'); this.timeEl = $('h-time');
    this.shards = $('h-shards'); this.shardN = $('h-shardn');
    this.pos = $('h-pos'); this.rank = $('h-rank'); this.feedEl = $('h-feed');
    this.msg = $('h-msg'); this.ann = $('h-ann'); this.banner = $('h-banner');
    this.warn = $('h-warn'); this.behind = $('h-behind'); this.behindIc = this.behind.querySelector('img');
    this.gauge = $('h-gauge'); this.slip = $('h-slip');
    this.cam = $('h-cam'); this.camCv = $('h-camcv'); this.speedfx = $('h-speed');
    this.map = $('h-map'); this.mctx = this.map.getContext('2d');
    this.touchItem = document.querySelector('#touch [data-touch="item"]'); this.touchItemHTML = this.touchItem?.innerHTML;
    this.last = {}; this.v = new THREE.Vector3(); this.f = new THREE.Vector3();
    // the eight place pictures wait in the page, one of them shown
    this.pos.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<img src="${UI}place-${n}.webp" alt="${n}位" style="visibility:hidden">`).join('');
    this.posImgs = [...this.pos.children];
    this.words = {}; for (const [k, f] of Object.entries(WORDS)) { const im = this.words[k] = new Image(); im.src = `${UI}${f}.webp`; im.alt = k === 'go' ? 'GO!' : k === 'goal' ? 'GOAL!' : k === 'final' ? 'ファイナルラップ' : k === 'rocket' ? 'ロケットスタート' : k; im.decode?.().catch(() => {}); }
    // the charge crescent: three segments on a dark bed (how many are full says as much as the colour)
    const arc = (a, b, r = 42) => { const p = (t) => `${(50 + Math.cos(t) * r).toFixed(1)} ${(50 + Math.sin(t) * r).toFixed(1)}`; return `M${p(a)}A${r} ${r} 0 0 0 ${p(b)}`; };
    const S = [[1.02, 0.42], [0.3, -0.3], [-0.42, -1.02]];
    this.gauge.innerHTML = `<svg viewBox="0 0 100 100"><g>${S.map(([a, b]) => `<path class="bg" d="${arc(a, b)}"/>`).join('')}${S.map(([a, b]) => `<path class="sg" pathLength="1" stroke-dasharray="0 2" d="${arc(a, b)}"/>`).join('')}</g></svg>`;
    this.segs = [...this.gauge.querySelectorAll('.sg')];
    this.slip.innerHTML = `<svg viewBox="0 0 60 84">${[62, 38, 14].map((y) => `<path d="M8 ${y + 14}L30 ${y - 4}l22 18" fill="none" stroke="#160c38" stroke-opacity=".5" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><path class="cv" d="M8 ${y + 14}L30 ${y - 4}l22 18" fill="none" stroke="#fff6e2" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;
    this.chev = [...this.slip.querySelectorAll('path')];
  }

  show(on) { this.el.classList.toggle('show', on); }

  setup(race, me, course, handMode) {
    this.race = race; this.me = me; this.last = {}; this.pendPlace = undefined; this.pendOrder = undefined;
    this.lapStart = 0; this.lapTimes = [];
    this.buildMap(race, course);
    // the running order: small portraits that slide to their new place
    this.rows = new Map();
    this.rank.replaceChildren(...race.karts.map((k) => {
      const d = document.createElement('div');
      d.className = 'rk' + (k === me ? ' me' : ''); d.style.setProperty('--c', k.char.kart);
      d.innerHTML = `<span class="p"></span><img alt="${k.char.name}" src="${this.portraits.get(k.char.id) || ''}"><span class="g"></span>`;
      this.rows.set(k, { el: d, p: d.children[0], g: d.children[2] });
      return d;
    }));
    // the roulette strip: every item once, in a mixed order, and the first again at the end so that it can run round
    const ids = [...ITEM_IDS].sort((a, b) => (a.charCodeAt(1) * 7 + a.length * 13) % 17 - (b.charCodeAt(1) * 7 + b.length * 13) % 17);
    this.reelN = ids.length;
    this.reel.innerHTML = [...ids, ids[0]].map((id) => `<img alt="" src="${icon(id)}">`).join('');
    this.reelP = 0; this.spinning = false; this.shown = null; this.shown2 = null;
    this.setItem(null); this.setItem2(null);
    this.useEl.classList.remove('on'); this.warn.classList.remove('on'); this.behind.classList.remove('on'); this.gauge.classList.remove('on'); this.ann.classList.remove('on');
    this.slip.style.opacity = 0; this.feedEl.replaceChildren(); this.wordAnim?.cancel(); this.msg.replaceChildren(); this.threat = null; this.slow = 0;
    this.shardN.textContent = '0'; this.shards.classList.remove('full');
    this.cam.classList.toggle('on', !!handMode); this.el.classList.toggle('cam', !!handMode);
    this.pos.style.visibility = this.rank.style.visibility = race.karts.length > 1 ? '' : 'hidden';
  }

  // ------------------------------------------------------------------ the two slots
  setItem(id, count = 1) {
    const key = id ? id + count : '';
    if (key === this.last.item) return;
    const was = this.shown; this.last.item = key; this.shown = id;
    this.item.classList.toggle('empty', !id);
    this.itemCnt.innerHTML = id && count > 1 ? `<small>×</small>${count}` : '';
    if (id && id !== was) this.itemIc.src = icon(id);
    if (this.touchItem) this.touchItem.innerHTML = id ? `<img alt="${itemName(id)}" src="${icon(id)}" style="width:80%;margin:auto;display:block">` : this.touchItemHTML;
    if (id && id !== was) {
      // it lands: drops in from above, the glass rings, the name shows for a moment
      play(this.itemIc, [{ transform: 'translateY(-70%) scale(.8)' }, { transform: 'translateY(6%) scale(1.16,.9)', offset: 0.45 }, { transform: 'translateY(-4%) scale(.96,1.06)', offset: 0.7 }, { transform: 'none' }], 420, OUT);
      play(this.itemRay, [{ opacity: 0.95, transform: 'scale(.72)' }, { opacity: 0, transform: 'scale(1.18)' }], 480, OUT);
      this.useEl.textContent = itemName(id); this.useEl.classList.add('on'); clearTimeout(this.useT); this.useT = setTimeout(() => this.useEl.classList.remove('on'), 1700);
    } else if (!id && was) this.useEl.classList.remove('on');
    else if (id) play(this.itemIc, [{ transform: 'scale(.82)' }, { transform: 'none' }], 260);
  }
  setItem2(id, count = 1) {
    const key = id ? id + count : '';
    if (key === this.last.item2) return;
    this.last.item2 = key; this.item2.classList.toggle('empty', !id);
    if (id) { this.item2Ic.src = icon(id); play(this.item2Ic, [{ transform: 'scale(.3)' }, { transform: 'none' }], 320); }
    this.item2Cnt.textContent = count > 1 ? count : '';
  }
  // the strip runs fast, brakes over the last third and stops with the item
  roulette(dt, me, audio) {
    const T = this.reelT = Math.max(this.reelT || 0, me.roulette);
    const u = 1 - me.roulette / T, v = 17 * (1 - 0.82 * clamp((u - 0.45) / 0.55) ** 1.4); // items per second
    const before = Math.floor(this.reelP); this.reelP += v * dt;
    this.reel.style.transform = `translateY(${(-(this.reelP % this.reelN) / (this.reelN + 1) * 100).toFixed(2)}%)`;
    if (Math.floor(this.reelP) !== before) audio?.play('tick');
  }

  // ------------------------------------------------------------------ words, announcements, feed
  /** big words. what: a picture name (3 2 1 go goal final rocket) or text; { sub, cls, dur, img } */
  word(what, { sub = '', cls = '', dur = 1.2 } = {}) {
    const m = this.msg, im = this.words[what];
    m.className = 'h-word ' + cls;
    m.replaceChildren(im || Object.assign(document.createElement('span'), { className: 'ot', textContent: what }));
    if (sub) m.append(Object.assign(document.createElement('small'), { className: 'ot', textContent: sub }));
    this.wordAnim?.cancel();
    const beat = typeof what === 'number'; // the countdown lands hard and shrinks away before the next one
    this.wordAnim = m.animate(calm() ? [{ opacity: 1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }]
      : beat ? [{ opacity: 0, transform: 'scale(2.1)' }, { opacity: 1, transform: 'scale(.92)', offset: 0.14 }, { opacity: 1, transform: 'scale(1)', offset: 0.24 }, { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 0, transform: 'scale(.55)' }]
        : [{ opacity: 0, transform: 'translateY(18%) scale(.5)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.16 / dur }, { opacity: 1, transform: 'scale(1)', offset: 0.3 / dur }, { opacity: 1, transform: 'scale(1)', offset: 1 - 0.22 / dur }, { opacity: 0, transform: 'translateY(-30%) scale(1.06)' }],
      { duration: dur * 1000, easing: 'ease-out', fill: 'none' });
  }
  flash(text, cls = '', dur = 1.2) { this.word(text, { cls, dur }); }

  showBanner(sub, title, on = true, tag = '', cup = '') {
    if (on) { $('h-bs').textContent = sub; $('h-bt').textContent = title; $('h-bg').textContent = tag; this.banner.querySelector('.krama').hidden = cup !== 'cambodia'; }
    this.banner.classList.toggle('on', on);
  }
  /** a line at the top for the big things: something flies over the race, a bell rings */
  announce(id, text, { mine = false, dur = 2.4 } = {}) {
    this.ann.innerHTML = `${ITEMS[id] ? `<img alt="" src="${icon(id)}">` : ''}<span>${text}</span>`;
    this.ann.classList.toggle('me', mine); this.ann.classList.add('on');
    clearTimeout(this.annT); this.annT = setTimeout(() => this.ann.classList.remove('on'), dur * 1000);
  }
  /** who got whom with what */
  feed(by, id, to) {
    const me = this.me, d = document.createElement('div');
    const face = (k) => `<img class="f${k === me ? ' i' : ''}" alt="${k.char.name}" style="--c:${k.char.kart}" src="${this.portraits.get(k.char.id) || ''}">`;
    d.className = by === me || to === me ? 'mine' : '';
    d.innerHTML = (by && by !== to ? face(by) : '') + (ITEMS[id] ? `<img alt="${itemName(id)}" src="${icon(id)}">` : '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 2l8 6-8 6z" fill="#fff6e2" stroke="#160c38" stroke-width="2" stroke-linejoin="round"/></svg>') + face(to);
    this.feedEl.prepend(d);
    while (this.feedEl.children.length > 3) this.feedEl.lastChild.remove();
    setTimeout(() => d.classList.add('out'), 2700); setTimeout(() => d.remove(), 3100);
  }
  /** the lap that has just ended; returns its time */
  lapDone(raceTime) { const t = raceTime - this.lapStart; this.lapStart = raceTime; this.lapTimes.push(t); return t; }

  // ------------------------------------------------------------------ every frame
  update(dt, race, me, hands, audio, camera) {
    const L = this.last;
    this.el.classList.toggle('intro', race.phase === 'intro');
    if (race.phase !== 'intro' && this.banner.classList.contains('on')) this.showBanner('', '', false);

    if (me.roulette > 0) {
      if (!this.spinning) { this.spinning = true; this.reelT = me.roulette; this.item.classList.add('spin'); if (!me.item) this.item.classList.remove('empty'); play(this.item, [{ transform: 'scale(1.16)' }, { transform: 'none' }], 300); }
      this.roulette(dt, me, audio);
    } else if (this.spinning) { this.spinning = false; this.reelT = 0; this.item.classList.remove('spin'); L.item = null; this.shown = null; }
    if (!this.spinning) this.setItem(me.item, me.itemCount);
    this.setItem2(me.item2 || null, me.item2Count);
    const guard = !!(race.items.hands?.get?.(me)?.guard);
    if (guard !== L.guard) { L.guard = guard; this.item.classList.toggle('hold', guard); }

    const lap = `${Math.min(race.laps, Math.max(1, me.lap))}/${race.laps}`;
    if (lap !== L.lap) {
      const [a, b] = lap.split('/'); this.lapEl.innerHTML = b > 90 ? a : `${a}<small>/${b}</small>`; // (a test drive has no end)
      this.lapBox.classList.toggle('final', race.laps > 1 && me.lap >= race.laps);
      if (L.lap && me.lap > 1) play(this.lapBox, [{ transform: 'scale(1.35)' }, { transform: 'none' }], 420);
      L.lap = lap;
    }
    if (me.shards !== L.shards) {
      const n = me.shards || 0;
      this.shardN.textContent = n; this.shards.classList.toggle('full', n >= 10);
      if (L.shards !== undefined) play(this.shards, n > L.shards ? [{ transform: 'translateY(-16%) scale(1.1)' }, { transform: 'none' }] : [{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 240);
      L.shards = me.shards;
    }
    const t = me.finished && !me.estimated ? me.finishTime : race.started ? race.raceTime : 0;
    const ts = fmtTime(t); if (ts !== L.time) { L.time = ts; this.timeEl.textContent = ts; }

    // a place must hold for a moment before the big number changes, so a close battle doesn't make it flicker
    if (me.place !== this.pendPlace) { this.pendPlace = me.place; this.pendT = 0; }
    this.pendT += dt;
    const place = L.place === undefined || this.pendT > 0.25 || me.finished ? this.pendPlace : L.place;
    if (place !== L.place) {
      const up = L.place === undefined || place < L.place;
      this.posImgs.forEach((im, i) => { im.style.visibility = i + 1 === place ? 'visible' : 'hidden'; });
      if (L.place !== undefined) play(this.pos, up ? [{ transform: 'scale(1.5) rotate(-7deg)' }, { transform: 'scale(.94)', offset: 0.55 }, { transform: 'none' }] : [{ transform: 'translateY(16%) scale(.82)' }, { transform: 'none' }], up ? 460 : 320, OUT);
      L.place = place;
    }

    this.slow -= dt; const tick = this.slow <= 0; if (tick) this.slow = 0.1; // things nobody needs sixty times a second
    if (tick) { this.order(race, me); this.lookBehind(race, me); }
    this.warn.classList.toggle('on', me.wrongWay > 1.2 && !me.finished);
    this.speedfx.classList.toggle('on', me.boost > 0.25 || me.comet > 0 || me.express > 0);
    this.beside(me, camera);
    this.mapT -= dt; if (!(this.mapT > 0)) { this.mapT = 1 / 32; this.drawMap(race, me); }

    if (hands && hands.ready && this.cam.classList.contains('on')) {
      this.camT = (this.camT || 0) + dt;
      if (this.camT > 1 / 20) { this.camT = 0; hands.drawPreview(this.camCv, hands.ctl.steer); }
      this.cam.classList.toggle('nohands', hands.hands.length === 0 && race.started);
    }
  }

  order(race, me) {
    const order = race.standings(), key = order.map((k) => k.index).join();
    if (key !== this.pendOrder) { this.pendOrder = key; this.orderT = 0; }
    this.orderT += 0.1;
    if (key !== this.last.order && (this.orderT > 0.25 || this.last.order === undefined)) {
      this.last.order = key;
      order.forEach((k, i) => { const r = this.rows.get(k); r.p.textContent = i + 1; r.el.style.transform = `translateY(${i * 108}%)`; r.i = i; });
    }
    const mi = order.indexOf(me), step = race.track.step;
    for (const [k, r] of this.rows) {
      const next = Math.abs(order.indexOf(k) - mi) === 1 && race.started && race.raceTime > 4 && !me.finished && !k.finished;
      r.g.classList.toggle('on', next);
      if (next) { const g = Math.min(99, Math.abs(k.raceDist - me.raceDist) * step / Math.max(10, me.speed)); const s = g.toFixed(1); if (r.gs !== s) { r.gs = s; r.g.textContent = s; } }
      if (k.finished !== r.done) { r.done = k.finished; r.el.classList.toggle('done', !!k.finished); }
    }
  }

  lookBehind(race, me) {
    const best = threatBehind(race, me);
    const on = !!best; if (on !== this.last.behind) { this.last.behind = on; this.behind.classList.toggle('on', on); }
    if (!on) { this.throb?.cancel(); this.throb = null; return; }
    if (best.src !== this.last.src) { this.last.src = best.src; this.behindIc.src = best.item ? icon(best.item) : this.portraits.get(best.kart.char.id) || ''; }
    const x = (best.side * innerWidth * 0.13).toFixed(0);
    this.behind.style.transform = `translateX(${x}px) scale(${(0.74 + 0.34 * best.near).toFixed(3)})`; this.behind.style.transition = 'opacity .2s, transform .12s linear';
    if (!this.throb && !calm()) this.throb = this.behindIc.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 700, iterations: Infinity, easing: 'ease-in-out' });
  }

  /** beside the kart: how far the drift (or the jump) is charged, and the slipstream building up */
  beside(me, camera) {
    const D = me.drift, jump = !D.active && (me.jumpCharge || 0) > 0.05 && !me.air, on = (D.active || jump) && !!camera, slip = camera && !D.active ? me.slip || 0 : 0;
    if (on !== this.last.gauge) { this.last.gauge = on; this.gauge.classList.toggle('on', on); }
    if (!on && !(slip > 0.02)) { if (this.last.slip) { this.last.slip = 0; this.slip.style.opacity = 0; } return; }
    const v = this.v.copy(me.pos); v.y += 0.9; v.project(camera);
    const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight, span = innerHeight * 0.17 / Math.tan((camera.fov * Math.PI) / 360) * 1.05;
    if (on) {
      const side = D.active ? -D.dir : 1, w = this.gauge.offsetWidth; // on the outside of the corner, so that you can see into it
      this.gauge.style.transform = `translate(${(x + side * (span * 1.15) - w / 2).toFixed(1)}px,${(y - w / 2).toFixed(1)}px) scaleX(${side})`;
      const c = D.active ? D.charge || 0 : 0, lv = D.active ? D.level : 0;
      this.segs.forEach((s, i) => {
        const f = D.active ? clamp((c - DRIFT_AT[i]) / (DRIFT_AT[i + 1] - DRIFT_AT[i])) : clamp(me.jumpCharge * 3 - i), q = Math.round(f * 40) / 40;
        const col = D.active ? DRIFT_COL[Math.max(0, lv > i ? lv - 1 : i)] : '#fff6e2', k = q + col;
        if (s.k !== k) { s.k = k; s.style.stroke = col; s.style.opacity = q > 0.02 ? 1 : 0; s.setAttribute('stroke-dasharray', `${q} 2`); }
      });
      if (lv > (this.last.lv || 0)) play(this.gauge.firstChild, [{ transform: 'scale(1.35)' }, { transform: 'none' }], 300);
      this.last.lv = lv;
    }
    if (slip > 0.02 || this.last.slip) {
      this.last.slip = slip; this.slip.style.opacity = clamp(slip * 4).toFixed(2);
      const w = this.slip.offsetWidth; this.slip.style.transform = `translate(${(x + span * 1.25 - w / 2).toFixed(1)}px,${(y - w * 0.7).toFixed(1)}px)`;
      const n = clamp(slip) * 3; this.chev.forEach((c, i) => { c.style.opacity = clamp(n - (i >> 1)).toFixed(2); });
    }
  }

  // ------------------------------------------------------------------ the map: one light line, faces on it
  buildMap(race, course) {
    const tr = race.track, W = this.map.width, pad = 40;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of tr.P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const sc = (W - pad * 2) / Math.max(x1 - x0, z1 - z0), ox = W - pad - (x1 - x0) * sc, oz = pad; // pushed into the corner of the screen
    this.mapAt = (p) => [ox + (p.x - x0) * sc, oz + (p.z - z0) * sc];
    this.mapBg = drawTrack(tr, W, this.mapAt);
    // round portraits, made once
    this.faces = new Map();
    for (const k of race.karts) {
      const R = k === this.me ? 26 : 18, s = (R + 6) * 2, cv = document.createElement('canvas'); cv.width = cv.height = s;
      const paint = () => {
        const c = cv.getContext('2d'); c.clearRect(0, 0, s, s); c.translate(s / 2, s / 2);
        c.beginPath(); c.arc(0, 0, R + 5, 0, 7); c.fillStyle = 'rgba(22,12,56,.8)'; c.fill();
        c.beginPath(); c.arc(0, 0, R + 2.5, 0, 7); c.fillStyle = k === this.me ? '#ffc62e' : k.char.kart; c.fill();
        c.save(); c.beginPath(); c.arc(0, 0, R - 1.5, 0, 7); c.clip(); c.fillStyle = k.char.kart; c.fill();
        if (im.complete && im.naturalWidth) c.drawImage(im, -R * 1.05, -R * 1.05, R * 2.1, R * 2.1);
        c.restore(); c.setTransform(1, 0, 0, 1, 0, 0);
      };
      const im = new Image(); im.onload = paint; im.src = this.portraits.get(k.char.id) || ''; paint();
      this.faces.set(k, cv);
    }
    this.mapT = 0;
  }
  drawMap(race, me) {
    const c = this.mctx, W = this.map.width, at = this.mapAt;
    c.clearRect(0, 0, W, W); c.drawImage(this.mapBg, 0, 0);
    const dot = (p, r, col, edge = 'rgba(22,12,56,.85)') => { const [x, y] = at(p); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = edge; c.stroke(); };
    for (const row of race.items.rows || []) for (const b of row.boxes || []) if (b.active) { const [x, y] = at(b.pos); c.fillStyle = '#35e0c8'; c.fillRect(x - 3, y - 3, 6, 6); }
    for (const t of race.items.traps || []) if (t.pos) dot(t.pos, 5, '#ffb35c');
    for (const h of race.hazards) for (const tr of h.trains || []) for (const car of tr.cars || []) if (car.visible && !tr.hidden) dot(car.position, 6, '#fff6e2');
    const ks = [...race.karts].sort((a, b) => b.place - a.place);
    for (const k of ks) { if (k === me) continue; const f = this.faces.get(k), [x, y] = at(k.pos); c.drawImage(f, x - f.width / 2, y - f.height / 2); }
    for (const s of race.items.shots) dot(s.pos, 7, s.target === me ? '#ff4d6d' : '#fff6e2', '#ff4d6d');
    const f = this.faces.get(me), [x, y] = at(me.pos);
    c.save(); c.translate(x, y); c.rotate(Math.PI - me.heading); c.beginPath(); c.moveTo(0, -46); c.lineTo(15, -26); c.lineTo(-15, -26); c.closePath(); c.fillStyle = '#ffc62e'; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = 'rgba(22,12,56,.85)'; c.stroke(); c.fill(); c.restore();
    c.drawImage(f, x - f.width / 2, y - f.height / 2);
  }
}

/** the outline of a course as a picture of W × W: a cream line on a soft shadow, the start line across it */
export function drawTrack(tr, W, at, { line = 10, bed = 20 } = {}) {
  if (!at) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of tr.P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const pad = bed, sc = (W - pad * 2) / Math.max(x1 - x0, z1 - z0);
    at = (p) => [W / 2 + (p.x - (x0 + x1) / 2) * sc, W / 2 + (p.z - (z0 + z1) / 2) * sc];
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = W;
  const c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round';
  c.beginPath(); tr.P.forEach((p, i) => { const [x, y] = at(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath();
  c.strokeStyle = 'rgba(22,12,56,.5)'; c.lineWidth = bed; c.stroke(); c.strokeStyle = 'rgba(255,246,226,.92)'; c.lineWidth = line; c.stroke();
  const [ax, ay] = at(tr.P[0]), [bx, by] = at(tr.P[Math.min(4, tr.P.length - 1)]), a = Math.atan2(by - ay, bx - ax);
  c.save(); c.translate(ax, ay); c.rotate(a); c.fillStyle = '#160c38'; c.fillRect(-5, -bed * 0.75, 10, bed * 1.5); c.fillStyle = '#ffc62e'; c.fillRect(-2.5, -bed * 0.65, 5, bed * 1.3); c.restore();
  return cv;
}

/** the nearest thing coming up from behind: a shot, or a kart that is out to run you over.
 *  → null or { src, item | kart, d: metres, near: 0…1, side: −1 left … 1 right } */
export function threatBehind(race, me) {
  if (!me || me.finished || !race.started) return null;
  let best = null, bd = 62;
  const fx = Math.sin(me.heading), fz = Math.cos(me.heading);
  const look = (pos, src, more, reach, always) => {
    const dx = pos.x - me.pos.x, dz = pos.z - me.pos.z, back = -(dx * fx + dz * fz), side = dx * -fz + dz * fx, d = Math.hypot(dx, dz);
    if (d > reach || d >= bd || (!always && (back < 2 || Math.abs(side) > back * 0.7 + 3))) return;
    bd = d; best = { src, d, side: clamp(side / 7, -1, 1), near: 1 - clamp(d / reach), ...more };
  };
  for (const s of race.items.shots) if (s.owner !== me && s.kind !== 'meteor') { const item = ITEMS[s.kind] ? s.kind : 'bubble'; look(s.pos, item, { item }, s.target === me ? 60 : 34, s.target === me); }
  for (const k of race.karts) if (k !== me && (k.comet > 0 || k.express > 0 || k.giant > 0) && k.speed > me.speed + 1) look(k.pos, k.char.id, { kart: k }, 34, false);
  return best;
}
