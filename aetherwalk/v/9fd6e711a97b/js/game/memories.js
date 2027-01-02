// js/game/memories.js — 島に散ったミナの思い出（6つ）。柱にふれると、その日の場面が流れる（場面は storyScenes.js、せりふは story.data.js）
import * as THREE from 'three';
import { glowBlend } from '../world/art.js';
import { heightAt, fx, flash, emit, toast, playerPos } from './util.js';
import { t, isEn } from '../core/i18n.js';
import { MEMORY_ACTS } from './storyScenes.js';

export const MEMORIES = [
  { id: 'mem_awakening', num: 'I', region: 'meadow', x: -7.5, z: 504.0, title: 'はじめて、風とはなした日', en: 'THE DAY THE WIND SPOKE', era: '十年前・約束の丘', eraEn: 'TEN YEARS AGO · THE PROMISED HILL',
    place: '目覚めの丘・ミドリノ町の入口', placeEn: 'Awakening Hill · Greenfield Gate', clue: '丘からミドリノ町へ下る道ばた。', clueEn: 'Along the road from Awakening Hill down into Greenfield Town.' },
  { id: 'mem_forge', num: 'II', region: 'meadow', x: -36.5, z: 463.5, title: 'ハーブパンの、はじまり', en: 'THE FIRST HERB BREAD', era: '五年前・ガンドの鍛冶場', eraEn: "FIVE YEARS AGO · GANDO'S SMITHY",
    place: 'ミドリノ町・鍛冶場前', placeEn: 'Greenfield Town · Smithy', clue: 'ミドリノ町の鍛冶屋ガンドのすぐ前。', clueEn: "Right in front of Gando's smithy in Greenfield Town." },
  { id: 'mem_forest', num: 'III', region: 'forest', x: -310.5, z: 34.5, title: '森でうたった、ないしょの歌', en: 'A SONG FOR THE FOREST', era: '三年前・キノハの町の夜', eraEn: 'THREE YEARS AGO · A NIGHT IN LEAFWOOD',
    place: 'キノハの町・ギルド支部前', placeEn: 'Leafwood Town · Forest Guild', clue: '西のキノハの町、森のギルド支部の前。', clueEn: 'Outside the Forest Guild hall in Leafwood Town.' },
  { id: 'mem_canyon', num: 'IV', region: 'canyon', x: 334.5, z: 24.5, title: '市場でえらんだ、おくりもの', en: 'A PRESENT FROM THE BAZAAR', era: '二年前・アカネの大市場', eraEn: 'TWO YEARS AGO · REDROCK BAZAAR',
    place: 'アカネの宿場町・大市場', placeEn: 'Redrock Market Town · Bazaar', clue: '東のアカネの宿場町、大市場の広場。', clueEn: 'In the bazaar square of Redrock Market Town.' },
  { id: 'mem_peaks', num: 'V', region: 'peaks', x: 24.5, z: -295.5, title: '雪の砦の、うそ', en: 'A LIE IN THE SNOW', era: '一年前・嵐の三日まえ', eraEn: 'ONE YEAR AGO · THREE DAYS BEFORE THE STORM',
    place: 'シロユキの砦町・北のギルド前', placeEn: 'Snowcrest Bastion · Northern Guild', clue: '北の雪山、シロユキの砦町のギルド前。', clueEn: 'Outside the Northern Guild in Snowcrest Bastion.' },
  { id: 'mem_pier', num: 'VI', region: 'lake', x: 3.5, z: 145.0, title: 'さいごの、半分', en: 'THE LAST HALF', era: '一年前・嵐の夜の桟橋', eraEn: 'ONE YEAR AGO · THE PIER, THAT NIGHT',
    place: 'ミナト町・湖の桟橋', placeEn: 'Harbor Town · Lake Pier', clue: '中央のミナト町、湖の城を見渡す桟橋のたもと。', clueEn: 'At the foot of the pier overlooking Lake Castle in Harbor Town.' },
];

export function createMemories(ctx, G) {
  const root = new THREE.Group(); root.name = 'game:memories'; ctx.scene?.add(root);
  const _p = new THREE.Vector3(), _v = new THREE.Vector3();
  const pillars = [];
  let nearMem = null, active = null, clock = 0, sparkT = 0, coolT = 0;

  const foundSet = () => { const f = G.quest ? G.quest.flags : {}; if (!Array.isArray(f.memories)) f.memories = []; return f.memories; };
  const isFound = (id) => foundSet().includes(id);

  // 思い出の結晶：しずくの形の光、まわりをまわる二つの輪、空へのぼる光の帯
  const coreGeo = new THREE.OctahedronGeometry(0.2, 0).scale(1, 1.55, 1), shellGeo = new THREE.OctahedronGeometry(0.34, 0).scale(1, 1.5, 1);
  const ringGeo = new THREE.TorusGeometry(0.62, 0.012, 5, 56).rotateX(Math.PI / 2), beamGeo = new THREE.CylinderGeometry(0.1, 0.34, 26, 14, 1, true).translate(0, 13, 0);
  const add = (color, opacity) => glowBlend(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const beamMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(0x8ef0ff) }, a: { value: 0.4 } },
    vertexShader: 'varying float y; varying float f; void main(){ y=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'uniform vec3 c; uniform float a; varying float y, f; void main(){ gl_FragColor=vec4(c*a*f*f*pow(1.-y,1.8)*smoothstep(0.,.02,y),1.); }' });
  function buildPillars() {
    for (const def of MEMORIES) {
      const y = heightAt(ctx, def.x, def.z), g = new THREE.Group(); g.position.set(def.x, y, def.z); g.name = 'glow-memory';
      const beam = new THREE.Mesh(beamGeo, beamMaterial()); beam.position.y = 0.2; beam.frustumCulled = false; g.add(beam);
      const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.9, 2.1), fog: false })), shell = new THREE.Mesh(shellGeo, add(0x7fe9ff, 0.3)); g.add(core, shell);
      const r1 = new THREE.Mesh(ringGeo, add(0xffe6a0, 0.85)), r2 = new THREE.Mesh(ringGeo, add(0x9ff2ff, 0.7)); r2.scale.setScalar(0.78); g.add(r1, r2);
      const halo = ctx.world?.art?.glow?.({ color: 0x8ef0ff, size: 1.5, opacity: 0.55 }); if (halo) g.add(halo);
      root.add(g); pillars.push({ def, group: g, beam, core, shell, r1, r2, halo });
    }
  }

  /** 思い出を見る。replay = メニューからふり返る */
  function play(id, { replay = false } = {}) {
    const def = MEMORIES.find((m) => m.id === id); if (!def || !MEMORY_ACTS[id] || G.cine?.active) return false;
    const p = playerPos(ctx, _p); flash(ctx, _v.set(def.x, p.y + 1.4, def.z), { color: 0x8ef0ff, size: 5, life: 0.7 });
    active = { def, replay };
    const acts = MEMORY_ACTS[id].map((a, i) => (i ? a : Object.assign({}, a, { title: [def.title, def.en], era: [def.era, def.eraEn] })));
    emit(ctx, 'memory:start', { id: def.id, num: def.num, title: isEn(ctx) ? def.en : def.title, en: def.en, era: isEn(ctx) ? def.eraEn : def.era });
    const ok = G.cine.play({ id: def.id, mode: 'memory', acts, end: { fade: '#eefcff', fadeIn: 1.2 } }, { onEnd: done });
    if (!ok) active = null; return ok;
  }
  function done() {
    if (!active) return; const { def, replay } = active; active = null; coolT = 4;
    emit(ctx, 'memory:end', { id: def.id, completed: true });
    const list = foundSet(), name = t(ctx, def.title, def.en);
    if (!list.includes(def.id)) {
      list.push(def.id); const n = list.length;
      G.vitals?.addStamina?.(60); G.vitals?.heal?.(4);
      emit(ctx, 'ui:title', { text: t(ctx, `「${def.title}」`, def.en), sub: t(ctx, `ミナの思い出 ${n} / ${MEMORIES.length}`, `MINA'S MEMORY ${n} / ${MEMORIES.length}`), ms: 3400 });
      if (n === MEMORIES.length) toast(ctx, t(ctx, 'ミナの思い出を、すべて拾い集めた', "You gathered all of Mina's memories"), t(ctx, 'ミナに会えたとき、手わたそう', 'Give them back when you find her'), 'quest', 7000);
      G.requestSave?.(true);
    } else if (replay) toast(ctx, t(ctx, `「${name}」をふり返った`, `Looked back on "${name}"`), '', 'info', 2500);
  }
  ctx.events?.on?.('cine:start', () => { root.visible = false; }); ctx.events?.on?.('cine:end', () => { root.visible = true; });
  function tryInteract() { if (G.cine?.active) return G.cine.press(); if (nearMem) return play(nearMem.id); return false; }

  function update(dt) {
    if (ctx.world?.isStub) return;
    if (!pillars.length) buildPillars();
    if (dt <= 0) return;
    clock += dt; sparkT -= dt; coolT -= dt; playerPos(ctx, _p);
    let closest = null, best = 4.6; const spark = sparkT <= 0; if (spark) sparkT = 0.16;
    for (const p of pillars) {
      const found = isFound(p.def.id), d = Math.hypot(p.def.x - _p.x, p.def.z - _p.z);
      p.group.visible = d < 420; if (!p.group.visible) continue;
      const y = 1.4 + Math.sin(clock * 1.7 + p.def.x) * 0.1; for (const o of [p.core, p.shell, p.r1, p.r2]) o.position.y = y; if (p.halo) p.halo.position.y = y;
      p.core.rotation.y += dt * 1.1; p.shell.rotation.y -= dt * 0.6; p.r1.rotation.set(0.5 + Math.sin(clock * 0.7) * 0.2, clock * 0.9, 0); p.r2.rotation.set(-0.7, -clock * 1.2, 0.4);
      p.beam.material.uniforms.a.value = (found ? 0.12 : 0.42) + 0.05 * Math.sin(clock * 2 + p.def.z); p.core.scale.setScalar(found ? 0.7 : 1 + 0.05 * Math.sin(clock * 3)); p.r1.visible = !found;
      if (spark && d < 40 && !found) fx(ctx, 'spark', _v.set(p.def.x + (Math.random() - 0.5) * 0.9, p.group.position.y + 0.3 + Math.random() * 1.8, p.def.z + (Math.random() - 0.5) * 0.9), { count: 1, color: 0x9ff2ff, speed: 0.4, life: 1.8 });
      if (d < best) { best = d; closest = p.def; }
      if (!found && d < 1.7 && coolT <= 0 && !G.cine?.active && !G.enemies?.inCombat?.()) play(p.def.id);
    }
    if ((closest && closest.id) !== (nearMem && nearMem.id)) { nearMem = closest; emit(ctx, 'memory:near', closest ? { id: closest.id, num: closest.num, title: t(ctx, closest.title, closest.en), en: closest.en, found: isFound(closest.id) } : { id: null }); }
  }

  return { list: MEMORIES, get active() { return active; }, get near() { return nearMem; }, isFound, foundCount: () => foundSet().length, play, stop: () => { if (active) G.cine.stop(true); }, advance: () => G.cine?.next?.(), tryInteract, update };
}
