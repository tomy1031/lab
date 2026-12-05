// js/game/magic.js — 4-Spell Action Magic System + Browser Web Speech API Voice Casting (音声認識魔法).
// Spells with distinct tactical identities:
//   1. ヒール (Heal)    — Self emerald restoration (+50% Max HP, MP 25, CD 3.0s)
//   2. ファイア (Fire)  — High-power 4.5m AoE exploding Fireball + Burn DoT (MP 22, CD 1.8s)
//   3. アイス (Ice)     — Medium-range 4.2m Frost Burst that FREEZES enemies for 4.5s (MP 20, CD 2.2s)
//   4. サンダー (Thunder) — Instant 38m Sky Lightning Strike + Guard Break + Chain Shock to 3 foes (MP 28, CD 2.8s)
import * as THREE from 'three';
import { emit, fx, flash, heightAt, playerPos, toast } from './util.js';
import { getLang, isEn, t } from '../core/i18n.js';

export const SPELLS = [
  {
    id: 'heal', key: '1', name: 'ヒール', en: 'Heal', icon: '✦', color: '#4ef29c', hex: 0x4ef29c,
    mp: 25, cd: 3.0, range: 0, radius: 2.2,
    desc: 'HPを半分回復（最低+8）し、炎上を治す。',
    descEn: 'Restores 50% Max HP (min +8) and cures burn.',
    words: ['ヒール', 'ひーる', '回復', 'かいふく', '治癒', 'ちゆ', 'ケアル', 'けある', 'heal', 'cure'],
  },
  {
    id: 'fire', key: '2', name: 'ファイア', en: 'Fire', icon: '🔥', color: '#ff6e3a', hex: 0xff6e3a,
    mp: 22, cd: 1.8, range: 34, radius: 4.5, baseDmg: 14,
    desc: '着弾で大きく爆発する高火力火球（範囲4.5m＋炎上）。盾・氷鎧に有効。',
    descEn: 'High-damage exploding fireball (4.5m AoE + Burn). Melts ice & breaks shields.',
    words: ['ファイア', 'ふぁいあ', 'ファイヤー', 'ファイアー', '炎', 'ほのお', '火', 'メラ', 'fire', 'flame', 'fireball'],
  },
  {
    id: 'ice', key: '3', name: 'アイス', en: 'Ice', icon: '❄', color: '#6ae8ff', hex: 0x6ae8ff,
    mp: 20, cd: 2.2, range: 22, radius: 4.2, baseDmg: 9, freeze: 4.5,
    desc: '冷気の波で敵を4.5秒間凍らせて足止め（範囲4.2m）。強敵の足止めに最適。',
    descEn: 'Frost burst (4.2m AoE) freezing enemies solid for 4.5s for crowd control.',
    words: ['アイス', 'あいす', '氷', 'こおり', 'ブリザド', 'ぶりざど', 'フリーズ', 'ヒャド', 'ice', 'freeze', 'frost', 'blizzard'],
  },
  {
    id: 'thunder', key: '4', name: 'サンダー', en: 'Thunder', icon: '⚡', color: '#ffe364', hex: 0xffe364,
    mp: 28, cd: 2.8, range: 38, radius: 8.5, baseDmg: 16,
    desc: '38m先の敵へ空から即座に落雷！防御を粉砕し周囲2体へ連鎖する。',
    descEn: 'Instant 38m sky lightning strike that shatters guard and chains to 2 nearby foes.',
    words: ['サンダー', 'さんだー', '雷', 'かみなり', 'ライトニング', '電撃', 'でんげき', 'デイン', 'thunder', 'lightning', 'bolt'],
  },
];

export const SPELL_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s]));

export function createMagic(ctx, G) {
  let selected = 'fire';
  const cds = { heal: 0, fire: 0, ice: 0, thunder: 0 };
  const effects = []; // active 3D projectiles & visual columns
  const root = new THREE.Group();
  root.name = 'game:magic';
  if (ctx.scene) ctx.scene.add(root);

  const _orig = new THREE.Vector3(), _dir = new THREE.Vector3(), _tmp = new THREE.Vector3(), _to = new THREE.Vector3();

  // Shared lightweight geometries
  const sphereGeo = new THREE.IcosahedronGeometry(0.28, 1);
  const boltGeo = new THREE.CylinderGeometry(0.11, 0.24, 18, 7, 1, true);
  const ringGeo = new THREE.RingGeometry(0.4, 1.0, 24).rotateX(-Math.PI / 2);
  const pillarGeo = new THREE.CylinderGeometry(1.0, 1.15, 3.0, 16, 1, true);

  function aimOriginDir(hand = 'right') {
    if (ctx.flags?.xr && ctx.input?.hands?.[hand]) {
      const h = ctx.input.hands[hand];
      _orig.copy(h.pos);
      _dir.set(0, 0, -1).applyQuaternion(h.quat).normalize();
    } else if (ctx.camera) {
      ctx.camera.getWorldPosition(_orig);
      ctx.camera.getWorldDirection(_dir);
      _orig.addScaledVector(_dir, 0.65);
      _orig.y -= 0.12;
    } else {
      playerPos(ctx, _orig);
      _orig.y += 1.4;
      _dir.set(0, 0, -1);
    }
  }

  function livingEnemies() {
    const list = G.enemies?.list || [];
    return list.filter((e) => e && e.state !== 'dead' && !e.ctrl);
  }

  function findAimedEnemy(maxDist) {
    let best = null, bestScore = Infinity;
    for (const e of livingEnemies()) {
      _to.copy(e.center || e.pos).sub(_orig);
      const d = _to.length();
      if (d > maxDist || d < 0.4) continue;
      const dot = _to.dot(_dir) / d;
      if (dot < 0.55) continue; // within ~56° cone of aim
      const score = d * (1.35 - dot);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (!best) {
      // Fallback: nearest threat within half range
      let bd = Math.min(18, maxDist * 0.55);
      for (const e of livingEnemies()) {
        const d = e.pos.distanceTo(_orig);
        if (d < bd) { bd = d; best = e; }
      }
    }
    return best;
  }

  function hitEnemyMagic(e, dmg, element, opts = {}) {
    if (!e || e.state === 'dead') return;
    if (opts.freeze && G.enemies?.freezeEnemy) G.enemies.freezeEnemy(e, opts.freeze);
    if (opts.breakGuard && G.enemies?.breakEnemy) G.enemies.breakEnemy(e, opts.stun || 2.0);
    else if (opts.stun && G.enemies?.stagger) G.enemies.stagger(e, opts.stun);
    if (opts.burn) { e.burnT = Math.max(e.burnT || 0, 4.0); }
    const dir = _tmp.copy(e.center || e.pos).sub(_orig).normalize();
    G.enemies?.damage?.(e, dmg, 'player', {
      source: 'player', itemId: `magic_${element}`, type: 'magic', element,
      damage: dmg, point: (e.center || e.pos).clone(), dir: dir.clone(), speed: 8, part: 'body',
      bypassGuard: !!opts.breakGuard || element === 'fire' || element === 'thunder',
    });
  }

  function spawnRingBurst(pos, hex, maxR, life = 0.55) {
    const mat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.82, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const m = new THREE.Mesh(ringGeo, mat);
    m.position.set(pos.x, heightAt(ctx, pos.x, pos.z) + 0.14, pos.z);
    m.scale.setScalar(0.3);
    root.add(m);
    effects.push({ kind: 'ring', mesh: m, mat, t: 0, life, maxR });
  }

  function spawnLightningBolt(pos, hex = 0xffe364) {
    const mat = new THREE.MeshBasicMaterial({
      color: hex, transparent: true, opacity: 0.96,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(boltGeo, mat);
    m.position.set(pos.x, pos.y + 9, pos.z);
    root.add(m);
    effects.push({ kind: 'bolt', mesh: m, mat, t: 0, life: 0.36 });
  }

  function detonateFire(pos, spell) {
    const dmg = Math.round(spell.baseDmg * (G.vitals?.spellMul || 1));
    flash(ctx, pos, { color: 0xff6e3a, size: 7, life: 0.4 });
    fx(ctx, 'ember', pos, { count: 28, color: 0xff7a33, speed: 5.5, life: 0.9 });
    fx(ctx, 'ring', pos, { color: 0xffb347, size: spell.radius });
    spawnRingBurst(pos, 0xff6e3a, spell.radius, 0.55);
    emit(ctx, 'explosion', { pos: pos.clone(), radius: spell.radius, source: 'magic_fire' });
    for (const e of livingEnemies()) {
      const d = e.pos.distanceTo(pos);
      if (d <= spell.radius + (e.def?.radius || 0.5)) {
        const falloff = 1 - Math.max(0, d - 1.2) / (spell.radius * 1.6);
        hitEnemyMagic(e, Math.max(4, Math.round(dmg * falloff)), 'fire', { burn: true, breakGuard: d < 2.8, stun: 1.0 });
      }
    }
  }

  function detonateIce(pos, spell) {
    const dmg = Math.round(spell.baseDmg * (G.vitals?.spellMul || 1));
    flash(ctx, pos, { color: 0x6ae8ff, size: 6, life: 0.4 });
    fx(ctx, 'shard', pos, { count: 26, color: 0x8ef3ff, speed: 4.5, life: 1.0 });
    spawnRingBurst(pos, 0x6ae8ff, spell.radius, 0.65);
    for (const e of livingEnemies()) {
      const d = e.pos.distanceTo(pos);
      if (d <= spell.radius + (e.def?.radius || 0.5)) {
        hitEnemyMagic(e, dmg, 'ice', { freeze: spell.freeze, stun: 0.6 });
      }
    }
  }

  function cast(spellId, opts = {}) {
    const id = spellId || selected;
    const spell = SPELL_BY_ID[id];
    if (!spell) return false;
    selected = id;
    if (ctx.ui?.menuOpen || G.vitals?.dead) return false;

    if (cds[id] > 0) {
      toast(ctx,
        t(ctx, `${spell.name} クールダウン中…`, `${spell.en} cooling down…`),
        `${cds[id].toFixed(1)}s`, 'info', 1000, 'magic');
      return false;
    }
    if (!G.vitals?.spendMp?.(spell.mp)) {
      toast(ctx,
        t(ctx, `MPが足りない！（必要 MP ${spell.mp}）`, `Not enough MP! (Need ${spell.mp} MP)`),
        t(ctx, '少し待つかマジックポーションで回復しよう', 'Wait a moment or use a Mana Potion'),
        'warn', 1600, 'magic');
      return false;
    }

    cds[id] = spell.cd;
    aimOriginDir(opts.hand || 'right');
    const spellMul = G.vitals?.spellMul || 1;
    const castPos = _orig.clone();

    if (id === 'heal') {
      const healAmt = Math.max(8, Math.round((G.vitals?.maxHp || 12) * 0.5 * Math.min(1.5, spellMul)));
      G.vitals?.heal?.(healAmt);
      const pp = new THREE.Vector3();
      playerPos(ctx, pp);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x4ef29c, transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const col = new THREE.Mesh(pillarGeo, mat);
      col.position.set(pp.x, pp.y + 1.5, pp.z);
      root.add(col);
      effects.push({ kind: 'pillar', mesh: col, mat, t: 0, life: 0.85 });
      spawnRingBurst(pp, 0x4ef29c, 2.4, 0.75);
      fx(ctx, 'petal', pp.clone().add(new THREE.Vector3(0, 1.2, 0)), { count: 22, color: 0x6bffb2, speed: 2.0, life: 1.2 });
      toast(ctx,
        t(ctx, `${opts.viaVoice ? '🎤 ' : ''}✦ ヒール発動！ HP +${healAmt}`, `${opts.viaVoice ? '🎤 ' : ''}✦ Heal Cast! HP +${healAmt}`),
        `MP -${spell.mp}`, 'info', 1800, 'magic');
    } else if (id === 'fire') {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff6e3a });
      const orb = new THREE.Mesh(sphereGeo, mat);
      orb.position.copy(_orig);
      root.add(orb);
      const target = findAimedEnemy(spell.range);
      const vel = _dir.clone();
      if (target) {
        vel.copy(target.center || target.pos).sub(_orig).normalize();
      }
      vel.multiplyScalar(26);
      effects.push({ kind: 'fireball', mesh: orb, mat, pos: _orig.clone(), vel, t: 0, life: 1.35, spell });
      fx(ctx, 'ember', _orig, { count: 10, color: 0xff8a47, speed: 3 });
      toast(ctx,
        t(ctx, `${opts.viaVoice ? '🎤 ' : ''}🔥 ファイア！`, `${opts.viaVoice ? '🎤 ' : ''}🔥 Fireball!`),
        `MP -${spell.mp}`, 'info', 1200, 'magic');
    } else if (id === 'ice') {
      const target = findAimedEnemy(spell.range);
      const hitPt = target
        ? (target.center || target.pos).clone()
        : _orig.clone().addScaledVector(_dir, 9.5);
      hitPt.y = Math.max(heightAt(ctx, hitPt.x, hitPt.z) + 0.6, hitPt.y);
      const mat = new THREE.MeshBasicMaterial({ color: 0x7ef2ff });
      const orb = new THREE.Mesh(sphereGeo, mat);
      orb.scale.set(0.85, 0.85, 1.6);
      orb.position.copy(_orig);
      root.add(orb);
      const vel = hitPt.clone().sub(_orig).normalize().multiplyScalar(28);
      effects.push({ kind: 'icebolt', mesh: orb, mat, pos: _orig.clone(), vel, targetPos: hitPt, t: 0, life: 0.9, spell });
      toast(ctx,
        t(ctx, `${opts.viaVoice ? '🎤 ' : ''}❄ アイス！`, `${opts.viaVoice ? '🎤 ' : ''}❄ Frost Burst!`),
        t(ctx, '敵を4.5秒間凍結', 'Freezes foes for 4.5s'), 'info', 1400, 'magic');
    } else if (id === 'thunder') {
      const target = findAimedEnemy(spell.range);
      const hitPos = target
        ? target.pos.clone()
        : _orig.clone().addScaledVector(_dir, 14);
      hitPos.y = heightAt(ctx, hitPos.x, hitPos.z);
      const dmg = Math.round(spell.baseDmg * spellMul);
      spawnLightningBolt(hitPos, 0xffe364);
      spawnRingBurst(hitPos, 0xffe364, 4.2, 0.5);
      flash(ctx, hitPos.clone().add(new THREE.Vector3(0, 1.8, 0)), { color: 0xffe875, size: 9, life: 0.35 });
      fx(ctx, 'spark', hitPos.clone().add(new THREE.Vector3(0, 1.0, 0)), { count: 28, color: 0xfff1a6, speed: 6 });

      const hitSet = new Set();
      if (target) {
        hitEnemyMagic(target, dmg, 'thunder', { breakGuard: true, stun: 2.2 });
        hitSet.add(target);
      }
      // Chain lightning to up to 2 nearby enemies within 8.5 m!
      let chains = 0;
      for (const e of livingEnemies()) {
        if (hitSet.has(e) || chains >= 2) continue;
        if (e.pos.distanceTo(hitPos) <= spell.radius) {
          chains++;
          hitSet.add(e);
          spawnLightningBolt(e.pos, 0x9be8ff);
          hitEnemyMagic(e, Math.round(dmg * 0.72), 'thunder', { breakGuard: true, stun: 1.6 });
        }
      }
      toast(ctx,
        t(ctx, `${opts.viaVoice ? '🎤 ' : ''}⚡ サンダー！${chains > 0 ? `（${chains + (target ? 1 : 0)}体連鎖！）` : ''}`,
          `${opts.viaVoice ? '🎤 ' : ''}⚡ Thunder!${chains > 0 ? ` (${chains + (target ? 1 : 0)} chained!)` : ''}`),
        t(ctx, '防御粉砕・スタン', 'Guard Break & Stun'), 'info', 1500, 'magic');
    }

    emit(ctx, 'magic:cast', { spell: id, pos: castPos, viaVoice: !!opts.viaVoice });
    return true;
  }

  // ── Browser Web Speech API Voice Recognition (音声認識魔法) ──
  const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  let rec = null;
  let voiceWanted = false;
  let voiceListening = false;
  let lastHeard = '';
  const lastVoiceCast = { heal: 0, fire: 0, ice: 0, thunder: 0 };

  function matchSpokenSpell(transcript) {
    const low = String(transcript || '').toLowerCase().trim();
    if (!low) return null;
    for (const s of SPELLS) {
      for (const w of s.words) {
        if (low.includes(w)) return s.id;
      }
    }
    return null;
  }

  function startVoice(silent = false) {
    if (!SpeechRec) {
      if (!silent) {
        toast(ctx,
          t(ctx, 'このブラウザは音声認識に未対応です', 'Voice Recognition is not supported in this browser'),
          t(ctx, '1〜4キー または魔法アイコンから詠唱できます', 'Use keys 1–4 or tap the spell bar instead'),
          'warn', 3000, 'voiceMagic');
      }
      return false;
    }
    voiceWanted = true;
    if (rec) return true;
    try {
      rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = isEn(ctx) ? 'en-US' : 'ja-JP';
      rec.onstart = () => {
        voiceListening = true;
        emit(ctx, 'magic:voice', { active: true });
      };
      rec.onresult = (ev) => {
        const res = ev.results[ev.results.length - 1];
        if (!res || !res[0]) return;
        const text = res[0].transcript || '';
        lastHeard = text.trim();
        const spellId = matchSpokenSpell(lastHeard);
        if (spellId) {
          const now = performance.now();
          if (now - lastVoiceCast[spellId] > 1400) {
            lastVoiceCast[spellId] = now;
            cast(spellId, { viaVoice: true });
          }
        }
      };
      rec.onerror = (ev) => {
        if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
          voiceWanted = false;
          voiceListening = false;
          toast(ctx,
            t(ctx, 'マイク権限が拒否されました', 'Microphone permission denied'),
            t(ctx, 'ブラウザのマイク許可をオンにするか、1〜4キーで魔法を使えます', 'Allow mic access or use keys 1–4'),
            'warn', 3200, 'voiceMagic');
          emit(ctx, 'magic:voice', { active: false });
        }
      };
      rec.onend = () => {
        voiceListening = false;
        rec = null;
        if (voiceWanted) setTimeout(() => { if (voiceWanted) startVoice(); }, 350);
        else emit(ctx, 'magic:voice', { active: false });
      };
      rec.start();
      if (!silent) {
        toast(ctx,
          t(ctx, '🎤 音声魔法 ON！「ヒール・ファイア・アイス・サンダー」と唱えよう', '🎤 Voice Magic ON! Say "Heal", "Fire", "Ice", or "Thunder"!'),
          t(ctx, 'TキーまたはマイクボタンでOFFにできます', 'Press T or click the mic icon to turn off'),
          'quest', 3200, 'voiceMagic');
      }
      return true;
    } catch {
      voiceWanted = false;
      rec = null;
      return false;
    }
  }

  function stopVoice() {
    voiceWanted = false;
    voiceListening = false;
    if (rec) {
      try { rec.stop(); } catch {}
      rec = null;
    }
    emit(ctx, 'magic:voice', { active: false });
  }

  function toggleVoice() {
    if (voiceWanted || voiceListening) {
      stopVoice();
      ctx.settings?.set?.('voiceMagic', false);
      toast(ctx, t(ctx, '🎤 音声魔法 OFF', '🎤 Voice Magic OFF'), '', 'info', 1400, 'voiceMagic');
      return false;
    }
    ctx.settings?.set?.('voiceMagic', true);
    return startVoice(false);
  }

  // Sync recognition language & voiceMagic toggle from Settings
  ctx.events?.on?.('settings:change', (p) => {
    if (p && p.key === 'lang' && voiceWanted) {
      stopVoice();
      setTimeout(() => startVoice(true), 120);
    } else if (p && p.key === 'voiceMagic') {
      if (p.value && !voiceWanted) startVoice(true);
      else if (!p.value && voiceWanted) stopVoice();
    }
  });

  // Auto-start Voice Magic silently on first play interaction when voiceMagic setting is ON (default)
  let autoTried = false;
  function tryAutoStartVoice() {
    if (autoTried || voiceWanted || !SpeechRec || ctx.flags?.nosound || ctx.flags?.autoplay) return;
    if (ctx.settings?.get?.('voiceMagic') === false) return;
    if (document.body.classList.contains('landing')) return;
    autoTried = true;
    startVoice(true);
  }
  ctx.events?.on?.('xr:start', () => setTimeout(tryAutoStartVoice, 600));
  try {
    window.addEventListener('pointerdown', () => setTimeout(tryAutoStartVoice, 250), { passive: true });
  } catch {}

  // PC hotkeys: 1=Heal, 2=Fire, 3=Ice, 4=Thunder, T=Toggle Browser Voice Magic (🎤)
  try {
    window.addEventListener('keydown', (ev) => {
      if (ev.repeat || ctx.flags?.xr || ctx.ui?.menuOpen || ctx.paused) return;
      if (ev.target && ['INPUT', 'TEXTAREA'].includes(ev.target.tagName)) return;
      if (ev.code === 'Digit1') cast('heal');
      else if (ev.code === 'Digit2') cast('fire');
      else if (ev.code === 'Digit3') cast('ice');
      else if (ev.code === 'Digit4') cast('thunder');
      else if (ev.code === 'KeyT') toggleVoice();
    });
  } catch { /* headless */ }

  function update(dt) {
    if (dt <= 0) return;
    for (const k of Object.keys(cds)) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - dt);

    // VR quick-cast: hold B button or click left thumbstick / press B when not climbing/talking
    if (ctx.flags?.xr && ctx.input?.justPressed?.('b') && !ctx.ui?.menuOpen && !ctx.player?.climbing && !G.npcs?.talking) {
      cast(selected, { hand: 'left' });
    }

    for (let i = effects.length - 1; i >= 0; i--) {
      const ef = effects[i];
      ef.t += dt;
      let dead = ef.t >= ef.life;
      if (ef.kind === 'fireball' || ef.kind === 'icebolt') {
        ef.pos.addScaledVector(ef.vel, dt);
        ef.mesh.position.copy(ef.pos);
        ef.mesh.rotation.y += dt * 8;
        const gy = heightAt(ctx, ef.pos.x, ef.pos.z);
        let hit = ef.pos.y <= gy + 0.25;
        if (!hit) {
          for (const e of livingEnemies()) {
            if (e.pos.distanceTo(ef.pos) < (e.def?.radius || 0.5) + 0.95) { hit = true; break; }
          }
        }
        if (!hit && ef.targetPos && ef.pos.distanceTo(ef.targetPos) < 1.0) hit = true;
        if (hit || dead) {
          if (ef.kind === 'fireball') detonateFire(ef.pos, ef.spell);
          else detonateIce(ef.pos, ef.spell);
          dead = true;
        }
      } else if (ef.kind === 'ring') {
        const k = Math.min(1, ef.t / ef.life);
        ef.mesh.scale.setScalar(0.3 + k * ef.maxR);
        ef.mat.opacity = 0.82 * (1 - k);
      } else if (ef.kind === 'bolt') {
        const k = Math.min(1, ef.t / ef.life);
        ef.mat.opacity = 0.95 * (1 - k);
        ef.mesh.scale.set(1 + k * 0.6, 1, 1 + k * 0.6);
      } else if (ef.kind === 'pillar') {
        const k = Math.min(1, ef.t / ef.life);
        ef.mat.opacity = 0.45 * (1 - k);
        ef.mesh.rotation.y += dt * 3;
      }
      if (dead) {
        root.remove(ef.mesh);
        if (ef.mat) ef.mat.dispose();
        effects.splice(i, 1);
      }
    }
  }

  return {
    spells: SPELLS,
    byId: SPELL_BY_ID,
    select(id) { if (SPELL_BY_ID[id]) { selected = id; emit(ctx, 'magic:select', { spell: id }); } },
    get selected() { return selected; },
    cooldown(id) { return cds[id] || 0; },
    cast,
    castSelected: (opts) => cast(selected, opts),
    startVoice,
    stopVoice,
    toggleVoice,
    get voiceSupported() { return !!SpeechRec; },
    get voiceActive() { return !!(voiceWanted || voiceListening); },
    get lastHeard() { return lastHeard; },
    update,
  };
}
