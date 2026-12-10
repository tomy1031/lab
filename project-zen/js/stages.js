// js/stages.js — the flow of a session: the menu on the scroll, 礼 (stand still: calibration), the bout,
// the guided first stage, pause, and the results (守・破・離). Records live in localStorage (best effort).
import * as THREE from 'three';
import { STAGES, RESCUE, TIME } from './config.js';
import { playerGauge } from './combat/gauges.js';

const KEY = 'zen.v1';
export function loadStore() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
export function saveStore(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

const KANJI = ['一', '二', '三', '四', '五'];
const GRADE_ORDER = ['守', '破', '離'];

const TUTORIAL = [
  { need: ['still'], title: '止まると、時が止まる', lines: ['構えて、静かに。', '宙の塵が止まり、音がこもる。', '動けば、世界が動く。'] },
  { need: ['dodge', 'graze'], move: 'jodan', title: '朱の線を、避ける', lines: ['朱は「危ない」の色。', '線の先は、あなたの頭。', '首を傾けるか、のけぞる。'] },
  { need: ['block'], move: 'chudan', title: '掌で、受ける', lines: ['開いた手を、朱の線の上に。', '動かさずに、受け止める。'] },
  { need: ['parry'], move: 'chudan', title: '開いた手で、いなす', lines: ['打ちの直前、相手の前腕を', '横へ払う。', '金の弧が出れば、いなし。'] },
  { need: ['counter'], move: 'chudan', title: '残心に、打ち込む', lines: ['打ち終わりは、隙。', '受けるか避けて、', '拳を打ち込む。'] },
  { need: ['break'], title: '稽古', lines: ['あとは自由に。', '止まって読み、', '動いて返す。'] },
];

export class Flow {
  constructor(game) {
    this.game = game;
    this.state = 'title';
    this.store = loadStore();
    this.stageNo = 1;
    this.bowT = 0;
    this.endT = 0;
    this.pausedFrom = null;
    this.tut = 0; this.tutStill = 0;
    this.result = null;
  }

  // the scroll hangs at the player's own eye height (tall, short or seated)
  anchor() {
    const g = this.game;
    g.scroll.home.y = Math.max(0.95, Math.min(1.7, g.head.pos.y - 0.05));
  }

  // ---------- the menu ----------
  menu() {
    const g = this.game;
    this.clearFight();
    g.dojo.setPlace('dojo');
    this.anchor();
    this.state = 'menu';
    const best = this.store.best || {};
    g.scroll.place('home');
    g.scroll.show({ title: 'Project ZEN', sub: '暁の間 — 時を肌で聴く組手', big: '禅', lines: ['止まれば、世界が息をひそめ、', '動けば、世界が動く。', '', '木札を叩いて選ぶ'], foot: '拳でも掌でも、強めに叩く' });
    const list = STAGES.map((s, i) => ({ id: 'stage' + s.id, label: `${KANJI[i]}${s.name}`, sub: best[s.id] ? `記録 ${best[s.id]}` : '' }));
    list.push({ id: 'settings', label: '設定' }, { id: 'quit', label: 'やめる' });
    g.plaques.set(list, g.scroll.home);
  }

  settingsMenu() {
    const g = this.game, s = g.settings;
    this.state = 'settings'; this.anchor();
    g.scroll.show({ title: '設定', lines: [`座って遊ぶ: ${s.seated ? '入' : '切'}`, `振動の強さ: ${['弱', '中', '強'][s.haptic]}`, `音量: ${Math.round(s.volume * 100)}`, `時の粒: ${s.grains ? '入' : '切'}`, '', '座ると、物の置き場所が', '0.4 m 下がります'], foot: '木札を叩くと切り替わる' });
    g.plaques.set([
      { id: 'set-seated', label: '座り', on: s.seated }, { id: 'set-haptic', label: '振動' }, { id: 'set-volume', label: '音量' },
      { id: 'set-grains', label: '時の粒', on: s.grains }, { id: 'back', label: '戻る' },
    ], g.scroll.home);
  }

  choose(id) {
    const g = this.game;
    g.sfx.wood();
    g.haptics.play('both', 'select');
    const s = g.settings;
    if (id.startsWith('stage')) return this.start(Number(id.slice(5)));
    switch (id) {
      case 'settings': return this.settingsMenu();
      case 'back': case 'menu': return this.menu();
      case 'quit': return g.quit();
      case 'set-seated': s.seated = !s.seated; break;
      case 'set-haptic': s.haptic = (s.haptic + 1) % 3; break;
      case 'set-volume': s.volume = s.volume >= 1 ? 0.25 : Math.round((s.volume + 0.25) * 100) / 100; break;
      case 'set-grains': s.grains = !s.grains; break;
      case 'resume': return this.resume();
      case 'recenter': g.needRecenter = 'force'; return;
      case 'retry': return this.start(this.stageNo);
      case 'next': return this.start(Math.min(5, this.stageNo + 1));
    }
    if (id.startsWith('set-')) { g.applySettings(); this.store.settings = s; saveStore(this.store); this.settingsMenu(); }
  }

  // ---------- a stage ----------
  start(n, { skipBow = false } = {}) {
    const g = this.game;
    this.stageNo = n;
    const base = STAGES[n - 1];
    const losses = (this.store.losses || {})[n] || 0;
    const rescue = losses >= RESCUE.losses;
    const stage = { ...base, rescue, windup: base.windup * (rescue ? RESCUE.windup : 1), forceMove: null };
    this.stage = stage;
    g.pg = playerGauge();
    g.log.length = 0;
    g.time.gameTime = 0;
    const where = g.dojo.setPlace(stage.place);
    g.fight.setup(stage, g.rng);
    g.plaques.clear();
    this.tut = 0; this.tutStill = 0; this.endT = 0; this.result = null;
    this.realStart = g.clock;
    if (skipBow) return this.beginFight();
    this.state = 'bow'; this.bowT = 0; this.bowAll = 0; this.anchor();
    g.time.beginCalibration();
    g.scroll.place('home');
    g.scroll.show({ title: `${KANJI[n - 1]} ${base.name}`, sub: base.sub.replace(/^.+? — /, ''), big: '礼', lines: [`場所：${where.name}`, '構えて、止まる。', `${TIME.calib} 秒、静かに。`, '', rescue ? '（構えを長めにしています）' : ''], foot: '止まっている間に、あなたの揺れを測る' });
  }

  beginFight() {
    const g = this.game;
    if (g.time.calib) g.time.endCalibration();
    this.state = 'fight';
    this.fightStart = g.clock;
    g.time.gameTime = 0;
    g.sfx.drum();
    if (this.stage.tutorial) { this.tutorialStep(0); g.scroll.place('side'); }
    else { g.scroll.place('away'); g.scroll.show({ title: `${KANJI[this.stageNo - 1]} ${this.stage.name}`, big: KANJI[this.stageNo - 1], lines: [this.stage.sub.replace(/^.+? — /, '')] }); }
  }

  tutorialStep(i) {
    const g = this.game;
    this.tut = i;
    const t = TUTORIAL[i];
    this.stage.forceMove = t.move || null;
    if (i === 5) this.stage.moves = ['jodan', 'chudan'];
    for (const e of g.fight.enemies) if (e.alive && e.state === 'approach') e.wait = i === 0 ? 99 : Math.min(e.wait, 1.4);
    if (i > 0) for (const e of g.fight.enemies) if (e.wait > 50) e.wait = 1.4;
    g.scroll.show({ title: t.title, sub: `手引き ${i + 1} / ${TUTORIAL.length}`, lines: t.lines, foot: i === 0 ? '' : '気は減りません' });
    g.fight.log('tutorial', { step: i });
  }

  // called by the fight for every outcome
  onEvent(type, e, extra = {}) {
    if (this.state !== 'fight' || !this.stage?.tutorial) return;
    const t = TUTORIAL[this.tut];
    let ev = type;
    if (type === 'hit' && extra.state === 'recover') ev = 'counter';
    if (type === 'block' && this.tut === 2 && extra.shape !== 'open') return;
    if (t.need.includes(ev) && this.tut < TUTORIAL.length - 1) {
      this.game.sfx.catchBell(this.game.head.pos.clone().add(new THREE.Vector3(0, 0.3, -0.5)));
      this.tutorialStep(this.tut + 1);
    }
  }

  // ---------- per frame ----------
  update(dt, gdt) {
    const g = this.game;
    if (this.state === 'bow') {
      // quiet enough counts (a trembling hand should not restart the bow); never wait more than 6 s
      this.bowAll += dt;
      if (g.time.m < 0.12) this.bowT += dt; else this.bowT = Math.max(0, this.bowT - dt * 2);
      if (this.bowT >= TIME.calib || this.bowAll >= 6) this.beginFight();
      return;
    }
    if (this.state !== 'fight') return;
    g.fight.update(dt, gdt);
    if (this.stage.tutorial) {
      for (const e of g.fight.enemies) if (e.alive && this.tut < 5) e.g.hp = Math.max(e.g.hp, 1);
      if (this.tut === 0) {
        this.tutStill = g.time.still ? this.tutStill + dt : 0;
        if (this.tutStill >= 1.0) this.tutorialStep(1);
      }
    }
    if (g.fight.done) {
      this.endT += dt;
      if (this.endT >= 1.4) this.finish(true);
    }
  }

  defeat() {
    if (this.state !== 'fight') return;
    this.game.fight.log('defeat');
    this.finish(false);
  }

  finish(won) {
    const g = this.game, st = g.fight.stats, n = this.stageNo;
    const real = g.clock - this.fightStart, gameT = g.time.gameTime;
    let grade = null;
    if (won) {
      grade = '守';
      if (st.hurt <= 1) grade = '破';
      if (st.hurt === 0 && gameT <= this.stage.par) grade = '離';
      if (this.stage.rescue) grade = GRADE_ORDER[Math.max(0, GRADE_ORDER.indexOf(grade) - 1)];
    }
    this.result = { won, grade, real, game: gameT, ...st };
    // the bout is over: clear the floating shards and the vessels from the room
    for (const e of g.fight.enemies) { g.fx.sparks.burst(e.pos.clone().setY(1.1), 20, 0.6); e.remove(); g.audio.dropHum(e.id); }
    for (const [, l] of g.fight.lines) l.hide();
    this.store.best ||= {}; this.store.losses ||= {};
    if (won) {
      const prev = this.store.best[n];
      if (!prev || GRADE_ORDER.indexOf(grade) > GRADE_ORDER.indexOf(prev)) this.store.best[n] = grade;
      this.store.losses[n] = 0;
    } else this.store.losses[n] = (this.store.losses[n] || 0) + 1;
    saveStore(this.store);
    g.fight.log('result', { won, grade });
    this.state = 'result'; this.anchor();
    g.scroll.place('home');
    const fmt = (s) => `${s.toFixed(1)} 秒`;
    g.scroll.show({
      title: won ? `${KANJI[n - 1]} ${this.stage.name} — 突破` : '稽古終了',
      big: won ? grade : '止', bigColor: won && grade === '離' ? 'rgba(232,184,74,0.9)' : null,
      lines: [`所要 ${fmt(real)}　流れた時 ${fmt(gameT)}`, `被弾 ${st.hurt}　いなし ${st.parry}　見切り ${st.graze}`, `崩し ${st.breaks}　投げ ${st.throws}　投げ返し ${st.throwbacks}`, '', won ? (grade === '離' ? '無駄のない稽古でした。' : grade === '破' ? '流れた時を短く。' : '被弾を減らすと「破」。') : '掛け軸の木札を叩いて、もう一度。'],
      foot: '流れた時が短いほど、無駄な動きが少ない',
    });
    const list = [{ id: 'retry', label: 'もう一度' }];
    if (won && n < 5) list.push({ id: 'next', label: '次へ' });
    list.push({ id: 'menu', label: '戻る' });
    g.plaques.set(list, g.scroll.home);
  }

  pause() {
    if (this.state !== 'fight' && this.state !== 'bow') return;
    const g = this.game;
    this.pausedFrom = this.state; this.state = 'paused';
    this.prevScroll = { spec: g.scroll.spec, where: g.scroll.where };
    this.anchor();
    g.scroll.place('home');
    g.scroll.show({ title: '一時停止', big: '間', lines: ['時は止まっています。'] });
    g.plaques.set([{ id: 'resume', label: '続ける' }, { id: 'retry', label: 'やり直す' }, ...(g.mode === 'xr' ? [{ id: 'recenter', label: '正面合せ' }] : []), { id: 'menu', label: 'やめる' }], g.scroll.home);
  }
  resume() {
    const g = this.game;
    if (this.state !== 'paused') return;
    this.state = this.pausedFrom || 'fight';
    g.plaques.clear();
    if (this.prevScroll?.spec) g.scroll.show(this.prevScroll.spec);
    g.scroll.place(this.prevScroll?.where || 'away');
  }

  clearFight() { this.game.fight.clear(); this.game.plaques.clear(); }
}
