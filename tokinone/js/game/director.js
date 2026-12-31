// 演出：話す 人へ 目を みちびく。人は 目の前まで 来てから 話す。大事な ものを 見せる
import * as T from 'three'; import { U } from '../core/gfx.js'; import { V, clamp, damp, lerp, smooth, wrap } from '../core/util.js';
const a = V(), b = V(), c = V(), d = V(); const STILL = new Set(['sit', 'kneel', 'kneelcry', 'sitcry', 'lie', 'sleep', 'stir', 'rope', 'cradle', 'bow']);
export class Director {
  constructor(g) { this.g = g; this.k = 0; this.f = 1; this.who = null; this.t = 99; this.eye = V(); this.back = new Map(); this.marks = []; this.shk = 0; }
  get base() { return innerWidth > innerHeight ? 70 : 84; }
  dist(p) { const q = this.g.player.head; return Math.hypot(p.pos.x - q.x, p.pos.z - q.z); }
  /** いま 見て いる 向きからの ずれ（ラジアン） */
  off(p) { const pl = this.g.player, q = p.pos || p; return Math.abs(wrap(Math.atan2(-(q.x - pl.head.x), -(q.z - pl.head.z)) - pl.fyaw)); }
  face(p, out) { if (p.headPos) { if (this.dist(p) > 9 || p.root?.visible === false) return out.copy(p.pos).setY(p.pos.y + (p.eyeH || 1.4) + .06); p.headPos(out); return out; } return out.copy(p); }
  /** 話しに 来られるか：すわって いる 人・動けない 人・かべの むこうの 人は、来ない */
  canCome(p) { const g = this.g; if (!p.walkTo || p.stay || p.frozen || (g.frozen && !p.free) || STILL.has(p.basePose) || STILL.has(p.pose) || Math.abs(p.pos.y - g.player.pos.y) > 1.6) return false; const s = this.spot(p); if (!s) return false; for (let i = 1; i < 12; i++) { const t = i / 12, x = lerp(p.pos.x, s.x, t), z = lerp(p.pos.z, s.z, t); if (g.world.solid.wall(x, z, .16, g.player.pos.y)) return false; } return true; }
  /** 目の前の、だれも いない 場所。いま 見て いる 向きに いちばん 近い ところ */
  spot(p) { const g = this.g, pl = g.player, me = Math.atan2(-(p.pos.x - pl.head.x), -(p.pos.z - pl.head.z)); let best = null, bs = 1e9; for (const o of [0, .34, -.34, .66, -.66, 1.0, -1.0]) for (const r of [1.72, 2.05]) { const y = pl.fyaw + o, x = pl.head.x - Math.sin(y) * r, z = pl.head.z - Math.cos(y) * r; if (g.world.solid.wall(x, z, .28, g.player.pos.y) || Math.abs(g.world.ground(x, z, pl.pos.y + 1) - pl.pos.y) > .9) continue; if (g.people.some((q) => q !== p && q.root.visible && Math.hypot(q.pos.x - x, q.pos.z - z) < .72)) continue; const s = Math.abs(o) * 1.1 + Math.abs(wrap(me - y)) * .55 + (r - 1.72); if (s < bs) { bs = s; best = V(x, pl.pos.y, z); } } return best; }
  /** 話す まえに：来て、向きあって、目が 合う */
  async attend(p) {
    const g = this.g, pl = g.player, fresh = this.who !== p || this.t > 1.6; this.who = p; this.t = 0; if (g.fast || g.title || p.noFocus || !p.root?.parent || !fresh) return;
    const near = 2.55, walking = (p === g.elsie || g.pals.includes(p)) && !p.busy && pl.lock <= 0 && pl.speed > .6;
    if (walking) { this.lead = p; let t = 0; await g.until((dt) => { t += dt; return this.off(p) < .95 || t > 3; }); return; }
    // なかまが かべの むこうに いる ときは、見えない うちに 近くへ
    if (p.walkTo && !p.held && !p.stay && !p.frozen && (!g.frozen || p.free) && !STILL.has(p.basePose) && this.dist(p) > .6 && Math.abs(p.pos.y - pl.pos.y) < 2.5 && this.hid(p)) { const s = this.spot(p), dk = this.off(p) < 1.1 || this.dist(p) > 6; if (s) { if (dk) { pl.lock++; await pl.fade(1, .28, '#05060c'); } p.stop?.(); p.pos.x = s.x; p.pos.z = s.z; p.pos.y = g.world.ground(s.x, s.z, pl.pos.y + 1); p.root.position.copy(p.pos); p.faceTo?.(pl.head); if (p.tyaw !== undefined) p.yaw = p.tyaw; if (dk) { this.face(p, this.eye); pl.lock--; await pl.fade(0, .34); } } }
    if (this.dist(p) > near && this.canCome(p)) {
      if (!this.back.has(p)) this.back.set(p, p.busy || 0); p.busy = 1; if (this.off(p) > .7 || this.dist(p) > 6) { this.emote(p, '！'); g.sfx('hand', 880); } let t = 0, re = 0; const lim = clamp(this.dist(p) / 1.7 + 1.4, 2, 7); pl.lock++;
      await g.until((dt) => { t += dt; re -= dt; if (re <= 0) { re = .4; const s = this.spot(p); if (s) p.walkTo(s, { near: .2, speed: clamp(this.dist(p) * .85, 1.5, 4.4) }); } return this.dist(p) < 2.2 || t > lim; }); pl.lock--; p.stop();
    } else if (p.dest && this.dist(p) > near) { let t = 0; await g.until((dt) => { t += dt; return !p.dest || this.dist(p) < near || t > 3; }); }
    if (!p.noTurn && !p.lookAway) p.faceTo?.(pl.head);
    let t = 0; await g.until((dt) => { t += dt; const o = this.off(p); if (pl.xr) { if (o > .55 && Math.random() < dt * 34) this.trail(p); return o < .62 || t > 7; } return o < .14 || t > 1.0; });
    await g.wait(.16);
  }
  /** 話す人の まえに 立って いる 人は、よこへ よける */
  clear(dt, w) { const g = this.g, h = g.player.head, dw = this.dist(w), aw = Math.atan2(w.pos.x - h.x, w.pos.z - h.z); if (dw < .5) return; for (const q of g.people) { if (q === w || !q.root.visible || q.held || q.stay || q.frozen || q.noStep || (g.frozen && !q.free) || Math.abs(q.pos.y - w.pos.y) > 1.6) continue; const dq = this.dist(q), o = wrap(Math.atan2(q.pos.x - h.x, q.pos.z - h.z) - aw); if (dq > dw + .15 || dq < .1) { q.asd = 0; continue; } const need = Math.atan2(.62, dq) + Math.atan2(.24, dw); if (Math.abs(o) > need) { q.asd = 0; continue; } const s = q.asd ||= o < 0 ? -1 : 1, a = Math.atan2(q.pos.x - h.x, q.pos.z - h.z) + s * Math.min(dt * 1.5 / Math.max(.8, dq), .08), x = h.x + Math.sin(a) * dq, z = h.z + Math.cos(a) * dq; if (!g.world.solid.wall(x, z, .18, g.player.pos.y)) { q.pos.x = x; q.pos.z = z; } else q.asd = -s; } }
  /** かべや 柱で 見えないか */
  /* 目の 高さより 低い 物と、話す 人の すぐ そば（いす・つくえ・木の 根もと）は、かくれて いる うちに 入れない */ hid(p) { const g = this.g, h = g.player.head, D = Math.hypot(p.pos.x - h.x, p.pos.z - h.z), n = Math.max(6, Math.ceil(D / .25)); for (let i = 1; i < n; i++) { const t = i / n; if (D * (1 - t) < .95 || D * t < .3) continue; if (g.world.solid.wall(lerp(h.x, p.pos.x, t), lerp(h.z, p.pos.z, t), .06, g.player.pos.y, Math.max(.3, h.y - g.player.pos.y - .35))) return true; } return false; }
  /** VR：見て ほしい ほうへ、光の つぶが ながれる */
  trail(p) { const g = this.g, h = g.player.head, l = g.player.look; this.face(p, c); a.copy(h).addScaledVector(l, 1.5); const q = Math.random(); b.copy(a).lerp(c, q * .8); b.y += Math.sin(q * 3.1) * .12 - .1; d.copy(c).sub(a).normalize(); g.fx.add(b.clone(), { k: 2, c: '#ffe6a0', s0: .035, life: .7, vx: d.x * 1.3, vy: d.y * 1.3, vz: d.z * 1.3 }); }
  /** 景色や できごとを 見せる。pos：場所（関数でも よい） */
  async show(pos, o = {}) { const g = this.g, pl = g.player, f = typeof pos === 'function' ? pos : () => pos; if (g.fast) return; pl.lock++; this.look = f; this.lk = o; let t = 0; const v = f(); await g.until((dt) => { t += dt; if (pl.xr) { if (this.off(v) > .5 && Math.random() < dt * 40) this.trail(v); return this.off(v) < .6 || t > 5; } return t > (o.ease ?? 1.1); }); await g.wait(o.sec ?? 2); if (!o.keep) this.look = null; pl.lock--; }
  end() { this.look = null; }
  /** 頭の 上の 小さな しるし */
  emote(p, ch, sec = 1.5) { const g = this.g, m = (this.tx ??= {})[ch] ??= (() => { const q = document.createElement('canvas'); q.width = q.height = 128; const x = q.getContext('2d'); x.beginPath(); x.moveTo(64, 122); x.lineTo(48, 100); x.lineTo(80, 100); x.closePath(); x.fillStyle = '#fffaf0'; x.fill(); x.beginPath(); x.roundRect(8, 8, 112, 96, 40); x.fill(); x.fillStyle = { '！': '#d8503a', '？': '#3a6ab8', '♪': '#d87a2a', '♥': '#e0567a', '…': '#5a5a72' }[ch] || '#4a3a2a'; x.font = '700 74px "Zen Maru Gothic",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 58); const t = new T.CanvasTexture(q); t.colorSpace = T.SRGBColorSpace; return new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }); })(); const s = new T.Sprite(m.clone()); s.position.y = (p.eyeH || 1.4) + .44; s.renderOrder = 60; p.root.add(s); this.marks.push({ s, t: 0, sec, y: s.position.y }); }
  shake(k = .05, sec = .6) { this.shk = k; this.shT = this.shS = sec; }
  tick(dt) {
    const g = this.g, pl = g.player, ui = g.ui, cur = ui.cur; this.t += dt; if (this.lead && this.t > 1 && !cur) this.lead = null; pl.calm = cur?.who && !pl.lock && pl.speed > .3 ? .62 : 1;
    // 近すぎる ときは、相手が 半歩 さがる
    { const p = this.who; if (p?.pos && this.t < 9 && !p.held && !p.busyHold && p.walkTo && !STILL.has(p.pose) && !p.noStep && Math.abs(p.pos.y - pl.pos.y) < 1.2) { const dx = p.pos.x - pl.head.x, dz = p.pos.z - pl.head.z, d = Math.hypot(dx, dz); if (d < 1.38) { const a = d > .12 ? Math.atan2(dx, dz) : pl.fyaw + Math.PI, k = Math.min(1.38 - d, dt * 1.6), x = p.pos.x + Math.sin(a) * k, z = p.pos.z + Math.cos(a) * k; if (!g.world.solid.wall(x, z, .2, g.player.pos.y)) { p.pos.x = x; p.pos.z = z; } else if (!pl.xr && d < 1.1) { const b0 = Math.min(1.1 - d, dt * 1.2), q = g.world.solid.push(c.set(pl.pos.x - Math.sin(a) * b0, 0, pl.pos.z - Math.cos(a) * b0), .28, pl.pos.y); pl.rig.position.x += q.x - pl.pos.x; pl.rig.position.z += q.z - pl.pos.z; pl.pos.x = q.x; pl.pos.z = q.z; } } } } if (cur?.who?.pos) { this.who = cur.who; this.t = 0; if (!g.fast) this.clear(dt, cur.who); } const has = this.look || (this.who?.root?.parent && this.who); let on = 0; if (this.look) on = 1; else if (has) on = cur?.who ? 1 : cur ? (this.t < 9 ? .55 : 0) : ui.ch ? (this.t < 14 ? .85 : 0) : this.t < .8 ? .9 : 0; if (g.title || g.fast || this.off_) on = 0;
    if (has) this.face(this.look ? this.look() : this.who, this.eye); this.k = damp(this.k, on, on > this.k ? 4 : 2.6, dt); const F = U.uFoc.value; F.set(this.eye.x, this.eye.y, this.eye.z, this.look ? 0 : this.k * (pl.xr ? .85 : 1));
    // 画面：カメラが しずかに 話す 人へ むく。歩いて いる ときは じゃま しない
    const cam = pl.cam; if (!pl.xr && g.started && !g.title) { const move = pl.lock <= 0 && pl.speed > .7 && !this.look; if (has && on > .1 && !move) { a.copy(this.eye).sub(pl.head); const D = Math.hypot(a.x, a.z), yw = Math.atan2(-a.x, -a.z), pt = Math.atan2(a.y - (this.look ? 0 : .17), D), k = (1 - Math.exp(-dt * (this.look ? 2.6 : 4.6))) * on; pl.yaw += wrap(yw - pl.yaw) * k; pl.pitch += (clamp(pt, -1.2, 1.2) - pl.pitch) * k; const want = this.look ? (this.lk?.fov || this.base * .8) : clamp(2 * Math.atan(.80 / Math.max(1.2, D)) * 57.3, D > 5 ? 15 : 32, this.base); this.want = lerp(this.base, want, Math.min(1, on)); } else this.want = this.base; const v = damp(cam.fov, this.want, this.look ? 2 : 3.2, dt); if (Math.abs(v - cam.fov) > .01) { cam.fov = v; cam.updateProjectionMatrix(); } }
    if (this.shT > 0) { this.shT -= dt; pl.shakeV = this.shk * clamp(this.shT / this.shS); } else pl.shakeV = 0;
    // 会話が おわったら、もとの うごきに もどる
    if (this.t > 1.4 && this.back.size) { for (const [p, bz] of this.back) if (!this.holdAll) p.busy = bz; this.back.clear(); }
    for (const m of this.marks) { m.t += dt; const q = m.t < .22 ? smooth(0, .22, m.t) * 1.12 : 1; m.s.scale.setScalar(.34 * q); m.s.position.y = m.y + Math.sin(Math.min(1, m.t * 3) * 1.57) * .06; m.s.material.opacity = 1 - smooth(m.sec - .3, m.sec, m.t); if (m.t > m.sec) m.s.removeFromParent(); } this.marks = this.marks.filter((m) => m.t <= m.sec);
  }
}
