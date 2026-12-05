// js/game/prologue.js — 6-Space Theatrical VR / 3D Opening Prologue.
// Transforms the entire 360° VR space across 6 distinct atmospheric worlds with smooth VR sphere curtain
// transitions, 20 dedicated JA/EN Gemini Live voiced lines (Narrator + Mina + Towa + Gando + Hana + Shadow King),
// intimate VR camera heights (standing, fallen low on the wet stone bridge, waking up in a sunlit bedroom),
// expressive 3D props (warm herb bread, honed sword, blazing gate, towering Shadow King, soup bowl),
// film-style VR subtitle ribbon, and pure WebAudio prologue.mp3 BGM with automatic voice ducking.
import * as THREE from 'three';
import { heightAt, fx, flash } from './util.js';
import { isEn } from '../core/i18n.js';
import { makePanel, card, text, C, wrap } from '../ui/text.js';
import { PROLOGUE_SPEAKERS, PROLOGUE_ACTS } from './prologue.data.js';

const DEG = Math.PI / 180;
const ISO_X = 520;
const ISO_Z = 520;

// ── Procedural 360° Sky Dome Textures (zero external assets, instant crisp VR skies!) ──
function makeStarDomeTex() {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#02040b');
  grad.addColorStop(0.45, '#070d22');
  grad.addColorStop(0.7, '#0b142c');
  grad.addColorStop(1, '#03050d');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  // Subtle milky-way nebula glow band
  const neb = g.createRadialGradient(512, 230, 30, 512, 230, 360);
  neb.addColorStop(0, 'rgba(92, 180, 255, 0.16)');
  neb.addColorStop(0.5, 'rgba(130, 105, 220, 0.08)');
  neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = neb;
  g.fillRect(0, 0, 1024, 512);
  // Crisp starfield
  let seed = 4219;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 650; i++) {
    const x = rnd() * 1024, y = rnd() * 440;
    const r = rnd() < 0.12 ? 1.8 : rnd() < 0.4 ? 1.1 : 0.65;
    const col = rnd() < 0.25 ? '#ffe8b0' : rnd() < 0.55 ? '#c6e8ff' : '#ffffff';
    g.globalAlpha = 0.35 + rnd() * 0.65;
    g.fillStyle = col;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStormDomeTex() {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#09030d');
  grad.addColorStop(0.35, '#1d0718');
  grad.addColorStop(0.62, '#3a0d1c');
  grad.addColorStop(0.82, '#220912');
  grad.addColorStop(1, '#0d0408');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  // Boiling storm cloud patches
  let seed = 9187;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 45; i++) {
    const x = rnd() * 1024, y = 70 + rnd() * 260, rad = 45 + rnd() * 110;
    const cg = g.createRadialGradient(x, y, 5, x, y, rad);
    cg.addColorStop(0, rnd() < 0.4 ? 'rgba(255, 60, 95, 0.22)' : 'rgba(145, 45, 220, 0.18)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMoonBridgeDomeTex() {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#040817');
  grad.addColorStop(0.38, '#0c1c3b');
  grad.addColorStop(0.58, '#173056');
  grad.addColorStop(0.72, '#0a1428');
  grad.addColorStop(1, '#040712');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  // Soft cyan-violet aurora ribbon
  const aur = g.createLinearGradient(120, 100, 900, 220);
  aur.addColorStop(0, 'rgba(60, 235, 220, 0)');
  aur.addColorStop(0.35, 'rgba(82, 240, 235, 0.20)');
  aur.addColorStop(0.65, 'rgba(150, 90, 255, 0.18)');
  aur.addColorStop(1, 'rgba(60, 235, 220, 0)');
  g.fillStyle = aur;
  g.fillRect(0, 80, 1024, 150);
  // Full moon glow
  const mg = g.createRadialGradient(512, 140, 14, 512, 140, 125);
  mg.addColorStop(0, 'rgba(240, 250, 255, 0.96)');
  mg.addColorStop(0.18, 'rgba(180, 225, 255, 0.45)');
  mg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = mg;
  g.fillRect(380, 10, 264, 264);
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 360; i++) {
    g.globalAlpha = 0.35 + rnd() * 0.65;
    g.fillStyle = '#e6f3ff';
    g.beginPath(); g.arc(rnd() * 1024, rnd() * 290, 0.6 + rnd() * 1.1, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeOverheadTag(name, role, color = '#ffe394') {
  const cv = document.createElement('canvas');
  cv.width = 400; cv.height = 92;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(8, 12, 22, 0.86)';
  g.beginPath();
  g.roundRect(8, 8, 384, 76, 18);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 3.5;
  g.stroke();
  g.fillStyle = color;
  g.font = 'bold 28px "Noto Sans JP", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 200, 36);
  g.fillStyle = '#d4e4f7';
  g.font = '600 16px system-ui, sans-serif';
  g.fillText(role, 200, 66);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(1.22, 0.28, 1);
  return sp;
}

function mBox(w, h, d, color, opts = {}) {
  const mat = opts.basic
    ? new THREE.MeshBasicMaterial({ color, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? !opts.transparent, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })
    : new THREE.MeshLambertMaterial({ color, emissive: opts.emissive || 0x000000 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  return m;
}

function mCyl(rt, rb, h, seg, color, opts = {}) {
  const mat = opts.basic
    ? new THREE.MeshBasicMaterial({ color, transparent: !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? !opts.transparent, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide, fog: false })
    : new THREE.MeshLambertMaterial({ color, emissive: opts.emissive || 0x000000 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!opts.openEnded), mat);
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  return m;
}

export function createPrologue(ctx, G) {
  const stage = new THREE.Group();
  stage.name = 'game:prologue-3d';
  stage.visible = false;
  if (ctx.scene) ctx.scene.add(stage);

  // Smooth 360° VR / 3D Fade Curtain Sphere (zero-nausea cinema transitions between spaces!)
  const fadeMat = new THREE.MeshBasicMaterial({
    color: 0x04060d,
    transparent: true,
    opacity: 0,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const fadeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), fadeMat);
  fadeSphere.name = 'ui:prologue-vr-fade';
  fadeSphere.renderOrder = 999;
  fadeSphere.visible = false;
  if (ctx.scene) ctx.scene.add(fadeSphere);

  // Film-style translucent VR subtitle ribbon (compact, floating comfortably below eye level!)
  let vrPanel = null;
  try {
    vrPanel = makePanel(ctx, 1080, 250, 1.44, { mipmaps: false, renderOrder: 78, depthTest: false });
    vrPanel.mesh.name = 'ui:prologue-vr-board';
    vrPanel.mesh.visible = false;
    if (ctx.scene) ctx.scene.add(vrPanel.mesh);
  } catch { /* headless / stub */ }

  let active = false;
  let actIdx = 0;
  let beatIdx = 0;
  let actT = 0;
  let beatT = 0;
  let fxTimer = 0;
  let actors = [];
  let animProps = [];
  let speakerTag = null;
  let savedState = null;
  let savedFog = null;
  let audioMuted = false;
  let autoPlay = true;
  let autoTimer = 0;
  let voiceEnded = false;
  let curCamYaw = 0;
  let targetCamYaw = 0;
  let vrInputCool = 0;
  let playGen = 0;

  // Fade transition state machine: 'none' | 'out' | 'in'
  let fadeState = 'none';
  let fadeAlpha = 0;
  let fadeSpeed = 2.0;
  let fadeDoneCb = null;

  const _h = new THREE.Vector3();
  const _v = new THREE.Vector3();
  const _t = new THREE.Vector3();
  const _camPos = new THREE.Vector3();

  // Cached sky textures so transitions are instant
  let texStar = null, texStorm = null, texMoon = null;

  function currentAct() { return PROLOGUE_ACTS[actIdx]; }
  function currentBeat() {
    const a = currentAct();
    return a.beats[Math.max(0, Math.min(a.beats.length - 1, beatIdx))];
  }
  function isLastBeat() {
    return actIdx >= PROLOGUE_ACTS.length - 1 && beatIdx >= currentAct().beats.length - 1;
  }

  function startFadeOut(colorHex, durationSec, onBlack) {
    fadeMat.color.set(colorHex || '#04060d');
    fadeState = 'out';
    fadeSpeed = 1 / Math.max(0.15, durationSec);
    fadeDoneCb = onBlack;
    fadeSphere.visible = true;
  }

  function startFadeIn(colorHex, durationSec) {
    fadeMat.color.set(colorHex || '#04060d');
    fadeAlpha = 1;
    fadeMat.opacity = 1;
    fadeState = 'in';
    fadeSpeed = 1 / Math.max(0.2, durationSec);
    fadeDoneCb = null;
    fadeSphere.visible = true;
  }

  function clearStage() {
    while (stage.children.length) stage.remove(stage.children[0]);
    actors = [];
    animProps = [];
    speakerTag = null;
  }

  function setFogEnabled(enabled) {
    if (!ctx.scene) return;
    if (!enabled) {
      if (ctx.scene.fog && !savedFog) savedFog = ctx.scene.fog;
      ctx.scene.fog = null;
    } else if (savedFog) {
      ctx.scene.fog = savedFog;
      savedFog = null;
    }
  }

  function makeFallbackActor(color) {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: color || 0xffe394 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.35, 8), mat);
    body.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), mat);
    head.position.y = 1.56;
    g.add(body, head);
    return { root: g, update() {}, play() {} };
  }

  function spawnActor(def, worldX, worldY, worldZ, baseYaw) {
    const holder = new THREE.Group();
    holder.position.set(worldX, worldY, worldZ);
    holder.rotation.y = -(baseYaw * DEG);
    stage.add(holder);

    // Subtle glowing spotlight ring under active character speaker
    let halo = null;
    if (!def.noHalo && def.id !== 'horse') {
      halo = new THREE.Mesh(
        new THREE.RingGeometry(0.46, 0.68, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xffe394, transparent: true, opacity: 0.56,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        })
      );
      halo.position.y = 0.05;
      halo.visible = false;
      holder.add(halo);
    }

    // Optional tactile storytelling prop held in front of character (warm herb bread / sword / soup bowl / hammer!)
    if (def.prop === 'bread') {
      const basket = new THREE.Group();
      basket.add(mCyl(0.26, 0.20, 0.15, 10, 0x8b5a2b));
      basket.add(mBox(0.30, 0.13, 0.18, 0xe8b566, { pos: [0, 0.09, 0] }));
      basket.add(mBox(0.22, 0.11, 0.14, 0xf5ce82, { pos: [0.03, 0.17, -0.02], rot: [0, 0.3, 0] }));
      basket.position.set(0.0, 1.02, -0.44);
      holder.add(basket);
    } else if (def.prop === 'sword') {
      const sw = new THREE.Group();
      sw.add(mBox(0.065, 1.02, 0.024, 0xd8f3ff, { pos: [0, 0.56, 0], basic: true }));
      sw.add(mBox(0.30, 0.055, 0.06, 0xe8c468, { pos: [0, 0.1, 0] }));
      sw.add(mCyl(0.025, 0.025, 0.22, 6, 0x4b2e1b, { pos: [0, -0.02, 0] }));
      sw.position.set(-0.38, 0.90, -0.30);
      sw.rotation.set(-0.22, 0, 0.18);
      holder.add(sw);
    } else if (def.prop === 'hammer') {
      const hm = new THREE.Group();
      hm.add(mCyl(0.035, 0.035, 0.96, 6, 0x5c3a1e, { pos: [0, 0.42, 0] }));
      hm.add(mBox(0.36, 0.22, 0.22, 0x454a54, { pos: [0, 0.88, 0] }));
      hm.position.set(-0.44, 0.82, -0.32);
      hm.rotation.set(-0.42, 0, 0.22);
      holder.add(hm);
    } else if (def.prop === 'soup') {
      const bowl = new THREE.Group();
      bowl.add(mCyl(0.20, 0.12, 0.13, 10, 0x7c4e29));
      bowl.add(mCyl(0.17, 0.17, 0.03, 10, 0xffd27a, { pos: [0, 0.06, 0], basic: true }));
      bowl.position.set(0.0, 1.00, -0.42);
      holder.add(bowl);
    }

    const entry = {
      def,
      holder,
      inst: null,
      halo,
      basePos: new THREE.Vector3(worldX, worldY, worldZ),
      baseY: worldY,
      baseYaw,
      curYaw: baseYaw,
      targetYaw: baseYaw,
    };

    const pf = ctx.world?.polyfork;
    const spawnNow = () => {
      if (!pf) return null;
      return def.shadow
        ? pf.spawnGhost(def.key, { color: def.color || 0xff2b55, opacity: def.opacity ?? 0.86, clip: def.clip || 'Idle', scale: def.scale || 1 })
        : pf.spawnAnimated(def.key, { clip: def.clip || 'Idle', scale: def.scale || 1 });
    };

    const inst = spawnNow();
    if (inst) {
      entry.inst = inst;
      holder.add(inst.root);
    } else {
      const fb = makeFallbackActor(def.color || 0xffe394);
      entry.inst = fb;
      holder.add(fb.root);
      if (pf && pf.whenLoaded) {
        pf.whenLoaded(def.key, () => {
          if (!active || !actors.includes(entry)) return;
          const i2 = spawnNow();
          if (i2) { holder.remove(fb.root); holder.add(i2.root); entry.inst = i2; }
        });
      }
    }
    actors.push(entry);
    return entry;
  }

  // ── Build Each of the 6 Completely Distinct 360° VR Spaces ──
  function buildSpace(act) {
    clearStage();
    const t = act.spaceType;
    let camX = ISO_X, camY = 330, camZ = ISO_Z, camYaw = 0, camPitch = -4;

    if (t === 'star_void') {
      // ── ACT 1: Infinite 360° Starlit Memory Void ──
      setFogEnabled(false);
      camY = 330;
      camPitch = 2;
      if (!texStar) texStar = makeStarDomeTex();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(52, 28, 18),
        new THREE.MeshBasicMaterial({ map: texStar, side: THREE.BackSide, fog: false })
      );
      dome.position.set(camX, camY, camZ);
      stage.add(dome);
      animProps.push({ kind: 'spin', mesh: dome, speed: 0.015 });

      // 120 golden memory fireflies drifting all around the player in 360° VR!
      const fGeo = new THREE.SphereGeometry(0.055, 6, 5);
      const fMat1 = new THREE.MeshBasicMaterial({ color: 0xffe799, fog: false });
      const fMat2 = new THREE.MeshBasicMaterial({ color: 0x7ef2ff, fog: false });
      for (let i = 0; i < 110; i++) {
        const ang = (i / 110) * Math.PI * 2 + (i % 7) * 0.4;
        const rad = 2.6 + ((i * 37) % 16);
        const hOff = -1.2 + ((i * 19) % 70) * 0.1;
        const m = new THREE.Mesh(fGeo, i % 3 === 0 ? fMat2 : fMat1);
        const bx = camX + Math.sin(ang) * rad;
        const by = camY + hOff;
        const bz = camZ - Math.cos(ang) * rad;
        m.position.set(bx, by, bz);
        stage.add(m);
        animProps.push({ kind: 'float', mesh: m, baseY: by, phase: i * 0.7, amp: 0.35 + (i % 4) * 0.12 });
      }

      // Faint luminous memory silhouette of Yura Island & floating Lake Castle ahead
      const sil = new THREE.Group();
      sil.position.set(camX, camY + 0.4, camZ - 14);
      sil.add(mCyl(4.4, 3.2, 0.7, 18, 0x5ceeff, { basic: true, transparent: true, opacity: 0.18, additive: true }));
      const peak = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 3.0, 6),
        new THREE.MeshBasicMaterial({ color: 0xffe49c, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })
      );
      peak.position.set(0, 1.8, -0.6);
      sil.add(peak);
      const castle = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshBasicMaterial({ color: 0x9ef5ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })
      );
      castle.position.set(0, 4.4, 0);
      sil.add(castle);
      animProps.push({ kind: 'spin', mesh: castle, speed: 0.35 });
      for (let r = 0; r < 2; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(3.2 + r * 1.6, 0.03, 8, 44),
          new THREE.MeshBasicMaterial({ color: r === 0 ? 0xffe394 : 0x5ceeff, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })
        );
        ring.rotation.x = Math.PI / 2 + (r === 0 ? 0.25 : -0.22);
        ring.position.y = 1.6 + r * 1.5;
        sil.add(ring);
        animProps.push({ kind: 'spin', mesh: ring, speed: r === 0 ? 0.22 : -0.16 });
      }
      stage.add(sil);
    } else if (t === 'town_morning') {
      // ── ACT 2: Sunlit Greenfield Town Square (live world, intimate morning warmth) ──
      setFogEnabled(true);
      const ax = -24.0, az = 461.0;
      camYaw = -28;
      camPitch = -9;
      const dist = 3.45;
      const yr = camYaw * DEG;
      camX = ax - Math.sin(yr) * dist;
      camZ = az + Math.cos(yr) * dist;
      camY = heightAt(ctx, camX, camZ);
      const sinY = Math.sin(yr), cosY = Math.cos(yr);
      const place = (rx, bz) => {
        const px = ax + rx * cosY - bz * sinY;
        const pz = az + rx * sinY + bz * cosY;
        return [px, heightAt(ctx, px, pz), pz];
      };
      const [mx, my, mz] = place(0.0, 0.15);
      spawnActor({ id: 'mina', key: 'char_oracle', scale: 1.04, clip: 'Idle', prop: 'bread' }, mx, my, mz, camYaw + 180);
      const [tx, ty, tz] = place(-1.35, -0.25);
      spawnActor({ id: 'towa', key: 'char_mage', scale: 0.96, clip: 'Idle' }, tx, ty, tz, camYaw + 158);
      const [gx, gy, gz] = place(1.45, -0.30);
      spawnActor({ id: 'gando', key: 'char_smith', scale: 1.05, clip: 'Idle', prop: 'sword' }, gx, gy, gz, camYaw + 205);
    } else if (t === 'storm_gate') {
      // ── ACT 3: 360° Stormy Night at the Burning Town Gate (towering vertical Shadow King!) ──
      setFogEnabled(false);
      camY = 355;
      camPitch = 5; // look slightly up toward the blazing gate & towering Shadow King!
      if (!texStorm) texStorm = makeStormDomeTex();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(54, 28, 18),
        new THREE.MeshBasicMaterial({ map: texStorm, side: THREE.BackSide, fog: false })
      );
      dome.position.set(camX, camY, camZ);
      stage.add(dome);

      // Wet dark cobblestone plaza ground
      stage.add(mBox(48, 0.3, 48, 0x221b22, { pos: [camX, camY - 0.15, camZ] }));
      stage.add(new THREE.HemisphereLight(0x883b58, 0x241016, 1.05));

      // Blazing Timber Town Gate & Tall Stone Ramparts ahead (wide high arch framing the Shadow King cleanly!)
      const gz = camZ - 6.4;
      stage.add(mBox(3.4, 6.2, 1.8, 0x3b3338, { pos: [camX - 4.0, camY + 3.1, gz] }));
      stage.add(mBox(3.4, 6.2, 1.8, 0x3b3338, { pos: [camX + 4.0, camY + 3.1, gz] }));
      stage.add(mBox(11.6, 0.9, 1.9, 0x453530, { pos: [camX, camY + 6.4, gz] }));
      // Shattered timber gate doors & roaring fire cones
      stage.add(mBox(1.8, 3.2, 0.25, 0x40271a, { pos: [camX - 2.0, camY + 1.6, gz + 0.3], rot: [0, 0.52, 0.08] }));
      stage.add(mBox(1.8, 3.2, 0.25, 0x40271a, { pos: [camX + 2.0, camY + 1.6, gz + 0.3], rot: [0, -0.55, -0.1] }));
      const fireSpots = [[-2.9, 0.5], [2.9, 0.5], [-4.8, 1.6], [4.8, 1.6], [-2.1, -0.4], [2.1, -0.4]];
      for (const [fxOff, fzOff] of fireSpots) {
        const f1 = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 1.85, 7),
          new THREE.MeshBasicMaterial({ color: 0xff5a1f, fog: false })
        );
        f1.position.set(camX + fxOff, camY + 0.9, gz + fzOff);
        const f2 = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 1.3, 7),
          new THREE.MeshBasicMaterial({ color: 0xffd152, fog: false })
        );
        f2.position.set(camX + fxOff + 0.08, camY + 0.72, gz + fzOff + 0.08);
        stage.add(f1, f2);
        animProps.push({ kind: 'flame', mesh: f1, phase: fxOff * 2.1 }, { kind: 'flame', mesh: f2, phase: fxOff * 3.4 });
      }
      const fireLt = new THREE.PointLight(0xff5e2b, 3.6, 22, 1.5);
      fireLt.position.set(camX, camY + 3.2, gz + 2.2);
      stage.add(fireLt);
      animProps.push({ kind: 'flicker', light: fireLt, base: 3.6 });

      // Towering Shadow King floating unobstructed inside the blazing archway!
      const skY = camY + 1.85;
      const skAura = mCyl(1.15, 1.85, 14, 18, 0xb824ff, { pos: [camX, camY + 7.0, gz - 0.5], basic: true, transparent: true, opacity: 0.22, additive: true, doubleSide: true, openEnded: true });
      stage.add(skAura);
      animProps.push({ kind: 'spin', mesh: skAura, speed: 1.3 });
      const skRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.06, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xff2b5e, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })
      );
      skRing.rotation.x = Math.PI / 2;
      skRing.position.set(camX, skY + 0.2, gz - 0.1);
      stage.add(skRing);
      animProps.push({ kind: 'spin', mesh: skRing, speed: -1.6 });
      const skLt = new THREE.PointLight(0xc238ff, 3.2, 18, 1.6);
      skLt.position.set(camX, skY + 2.2, gz + 1.0);
      stage.add(skLt);

      spawnActor({ id: 'shadow', key: 'char_knight', scale: 1.68, clip: 'Idle', shadow: true, color: 0xff2454, opacity: 0.92, noHalo: true }, camX, skY, gz - 0.1, 180);
      // Flanking shadow knights in smoke
      spawnActor({ id: 'sk1', key: 'char_knight', scale: 1.18, clip: 'Walk', shadow: true, color: 0xa32eff, opacity: 0.82, noHalo: true }, camX - 2.35, camY, gz + 1.6, 165);
      spawnActor({ id: 'sk2', key: 'char_guard', scale: 1.18, clip: 'Walk', shadow: true, color: 0xff2b55, opacity: 0.82, noHalo: true }, camX + 2.35, camY, gz + 1.7, 195);
      // Front-line heroes defending!
      spawnActor({ id: 'mina', key: 'char_oracle', scale: 1.04, clip: 'Idle' }, camX + 0.05, camY, camZ - 3.25, 180);
      spawnActor({ id: 'towa', key: 'char_mage', scale: 0.96, clip: 'Idle' }, camX - 1.35, camY, camZ - 2.95, 155);
      spawnActor({ id: 'gando', key: 'char_smith', scale: 1.05, clip: 'Idle', prop: 'hammer' }, camX + 1.6, camY, camZ - 3.05, 205);
    } else if (t === 'lake_bridge') {
      // ── ACT 4: 360° Moonlit Mirror Lake Stone Bridge (low wounded eye-level + 4 glowing horizon barrier towers!) ──
      setFogEnabled(false);
      camY = 380;
      camPitch = 2; // fallen low on wet stone, looking cleanly at Mina & looming Lake Castle!
      if (!texMoon) texMoon = makeMoonBridgeDomeTex();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(68, 28, 18),
        new THREE.MeshBasicMaterial({ map: texMoon, side: THREE.BackSide, fog: false })
      );
      dome.position.set(camX, camY, camZ);
      stage.add(dome);
      stage.add(new THREE.HemisphereLight(0x88c8ff, 0x162440, 1.15));

      // Vast moonlit Mirror Lake stretching 360° beneath the bridge
      const lake = new THREE.Mesh(
        new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: 0x0d213d, emissive: 0x0a1c36 })
      );
      lake.position.set(camX, camY - 1.8, camZ);
      stage.add(lake);

      // Wet cobblestone Stone Bridge deck + carved side parapet walls & moonlit lantern posts
      stage.add(mBox(5.2, 0.5, 44, 0x3b4454, { pos: [camX, camY - 0.25, camZ - 12] }));
      for (const side of [-1, 1]) {
        stage.add(mBox(0.42, 0.92, 44, 0x4b5568, { pos: [camX + side * 2.55, camY + 0.46, camZ - 12] }));
        for (let bz = 2; bz >= -24; bz -= 6.5) {
          stage.add(mBox(0.62, 1.35, 0.62, 0x5c687d, { pos: [camX + side * 2.55, camY + 0.68, camZ + bz] }));
        }
      }

      // Towering Dark Lake Castle floating ahead across the moonlit water
      const cz = camZ - 26;
      const castle = new THREE.Group();
      castle.position.set(camX + 2.8, camY + 4.5, cz);
      castle.add(mCyl(5.2, 2.2, 3.8, 10, 0x192033));
      castle.add(mBox(4.8, 5.2, 4.4, 0x1e263d, { pos: [0, 4.4, 0] }));
      castle.add(new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.5, 6), new THREE.MeshLambertMaterial({ color: 0x141a2e })));
      castle.children[2].position.set(0, 9.6, 0);
      const castleAura = new THREE.Mesh(
        new THREE.TorusGeometry(6.8, 0.14, 8, 42),
        new THREE.MeshBasicMaterial({ color: 0xb23dff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })
      );
      castleAura.rotation.x = Math.PI / 2;
      castleAura.position.y = 2.8;
      castle.add(castleAura);
      animProps.push({ kind: 'spin', mesh: castleAura, speed: 0.55 });
      stage.add(castle);

      // 4 glowing violet Barrier Pillars igniting across the four distant horizons!
      const pillarDirs = [[-26, -24], [26, -24], [-30, 8], [30, 8]];
      for (const [px, pz] of pillarDirs) {
        const beam = mCyl(0.45, 0.75, 42, 12, 0xa83dff, { pos: [camX + px, camY + 18, camZ + pz], basic: true, transparent: true, opacity: 0.42, additive: true, doubleSide: true, openEnded: true });
        stage.add(beam);
      }

      // Planted Wayfarer Sword + shimmering violet abduction light coiling around Mina
      const sw = new THREE.Group();
      sw.add(mBox(0.07, 1.05, 0.024, 0xc8f8ff, { pos: [0, 0.52, 0], basic: true }));
      sw.add(mBox(0.32, 0.06, 0.06, 0xe8c468, { pos: [0, 1.05, 0] }));
      sw.position.set(camX - 1.15, camY, camZ - 2.15);
      sw.rotation.z = 0.24;
      stage.add(sw);

      const mRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.035, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xc26eff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, fog: false, depthWrite: false })
      );
      mRing.rotation.x = Math.PI / 2;
      mRing.position.set(camX, camY + 0.55, camZ - 2.75);
      stage.add(mRing);
      animProps.push({ kind: 'float', mesh: mRing, baseY: camY + 0.55, phase: 0, amp: 0.32 });

      const moonLt = new THREE.PointLight(0x8cd4ff, 2.4, 14, 1.6);
      moonLt.position.set(camX, camY + 2.4, camZ - 1.5);
      stage.add(moonLt);

      // Mina close before your fallen low sightline with Lake Castle visible past her shoulder!
      spawnActor({ id: 'mina', key: 'char_oracle', scale: 1.04, clip: 'Idle' }, camX - 0.15, camY, camZ - 2.75, 180);
    } else if (t === 'inn_bedroom') {
      // ── ACT 5A: Cozy Sunlit Timber Cottage Bedroom (waking up after 1 year!) ──
      setFogEnabled(false);
      camY = 405;
      camPitch = -4;
      const W = 8.6, D = 7.8, H = 3.7;
      stage.add(new THREE.HemisphereLight(0xfff1d6, 0x705236, 1.28));

      // Warm oak floor, ceiling beams & timber plaster walls
      stage.add(mBox(W + 0.3, 0.25, D + 0.3, 0x7a5230, { pos: [camX, camY - 0.125, camZ - 0.6] }));
      stage.add(mBox(W + 0.3, 0.25, D + 0.3, 0x54351c, { pos: [camX, camY + H + 0.125, camZ - 0.6] }));
      stage.add(mBox(W + 0.3, H, 0.25, 0xa88f6c, { pos: [camX, camY + H / 2, camZ - 0.6 - D / 2] }));
      stage.add(mBox(W + 0.3, H, 0.25, 0xa88f6c, { pos: [camX, camY + H / 2, camZ - 0.6 + D / 2] }));
      stage.add(mBox(0.25, H, D + 0.3, 0xa18763, { pos: [camX - W / 2, camY + H / 2, camZ - 0.6] }));
      stage.add(mBox(0.25, H, D + 0.3, 0xa18763, { pos: [camX + W / 2, camY + H / 2, camZ - 0.6] }));
      // Ceiling rafters & warm woven rug
      for (let bz = -3.4; bz <= 2.4; bz += 1.9) {
        stage.add(mBox(W, 0.18, 0.20, 0x52341b, { pos: [camX, camY + H - 0.12, camZ + bz] }));
      }
      stage.add(mBox(3.4, 0.03, 3.8, 0x2e6e50, { pos: [camX, camY + 0.015, camZ - 1.5] }));

      // Wooden bed right beneath the player (blanket & footboard visible when you look down in VR!)
      stage.add(mBox(1.85, 0.42, 2.35, 0x6b4322, { pos: [camX, camY + 0.21, camZ - 0.35] }));
      stage.add(mBox(1.72, 0.22, 2.18, 0xf6f0e4, { pos: [camX, camY + 0.46, camZ - 0.35] }));
      stage.add(mBox(1.74, 0.25, 1.55, 0xa83846, { pos: [camX, camY + 0.50, camZ - 0.65] }));

      // Bright Morning Window on the North Wall with slanting translucent golden sunbeam shafts!
      const wz = camZ - 0.6 - D / 2 + 0.16;
      stage.add(mBox(2.2, 1.55, 0.08, 0xd8f3ff, { pos: [camX, camY + 2.05, wz], basic: true }));
      stage.add(mBox(2.36, 0.12, 0.14, 0x5c391e, { pos: [camX, camY + 2.86, wz] }));
      stage.add(mBox(2.36, 0.12, 0.14, 0x5c391e, { pos: [camX, camY + 1.24, wz] }));
      stage.add(mBox(0.12, 1.64, 0.14, 0x5c391e, { pos: [camX - 1.12, camY + 2.05, wz] }));
      stage.add(mBox(0.12, 1.64, 0.14, 0x5c391e, { pos: [camX + 1.12, camY + 2.05, wz] }));
      stage.add(mBox(0.08, 1.55, 0.10, 0x5c391e, { pos: [camX, camY + 2.05, wz] }));

      // Slanting morning sunbeam shaft streaming warmly into the room!
      const shaft = mBox(1.8, 3.6, 0.6, 0xfff0b8, {
        pos: [camX, camY + 1.45, wz + 1.35],
        rot: [0.58, 0, 0],
        basic: true, transparent: true, opacity: 0.12, additive: true, depthWrite: false,
      });
      stage.add(shaft);
      const sunLt = new THREE.PointLight(0xffe7b3, 2.4, 14, 1.5);
      sunLt.position.set(camX, camY + 2.6, wz + 1.4);
      stage.add(sunLt);

      // Bedside table, flower vase & cozy wooden bookshelf
      stage.add(mBox(0.75, 0.68, 0.65, 0x6b4322, { pos: [camX - 1.55, camY + 0.34, camZ - 0.8] }));
      stage.add(mCyl(0.08, 0.11, 0.24, 8, 0x5ceeff, { pos: [camX - 1.55, camY + 0.8, camZ - 0.8] }));
      stage.add(mBox(1.6, 2.1, 0.42, 0x5c391e, { pos: [camX - 3.1, camY + 1.05, wz + 0.25] }));
      // Sunlit wooden doorway frame on the right wall
      stage.add(mBox(1.4, 2.4, 0.16, 0x5c391e, { pos: [camX + 2.2, camY + 1.2, wz + 0.1] }));
      stage.add(mBox(1.16, 2.24, 0.12, 0xffeec8, { pos: [camX + 2.2, camY + 1.12, wz + 0.14], basic: true }));

      // Floating warm morning dust motes
      const dGeo = new THREE.SphereGeometry(0.025, 5, 4);
      const dMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false });
      for (let i = 0; i < 36; i++) {
        const m = new THREE.Mesh(dGeo, dMat);
        const bx = camX - 2.4 + ((i * 29) % 48) * 0.1;
        const by = camY + 0.6 + ((i * 17) % 24) * 0.1;
        const bz = camZ - 3.6 + ((i * 23) % 34) * 0.1;
        m.position.set(bx, by, bz);
        stage.add(m);
        animProps.push({ kind: 'float', mesh: m, baseY: by, phase: i * 0.9, amp: 0.16 });
      }

      // Towa close beside your bed (-22°), Hana stepping into the sunlit doorway (+26°) holding warm soup!
      spawnActor({ id: 'towa', key: 'char_mage', scale: 0.96, clip: 'Idle' }, camX - 0.88, camY, camZ - 2.05, 158);
      spawnActor({ id: 'hana', key: 'char_townswoman', scale: 1.02, clip: 'Idle', prop: 'soup' }, camX + 1.15, camY, camZ - 2.55, 206);
    } else if (t === 'awakening_hill') {
      // ── ACT 5B: Sweeping Sunlit Awakening Hill Overlooking the Entire Island ──
      setFogEnabled(true);
      const sp = ctx.world?.spawnPoints?.player || { x: 0, z: 510, yaw: 0 };
      camX = sp.x;
      camZ = sp.z;
      camYaw = sp.yaw || 0;
      camPitch = -8;
      camY = heightAt(ctx, camX, camZ);
      const yr = camYaw * DEG;
      const sinY = Math.sin(yr), cosY = Math.cos(yr);
      const ax = camX + sinY * 3.8, az = camZ - cosY * 3.8;
      const place = (rx, bz) => {
        const px = ax + rx * cosY - bz * sinY;
        const pz = az + rx * sinY + bz * cosY;
        return [px, heightAt(ctx, px, pz), pz];
      };
      const [tx, ty, tz] = place(-0.75, -0.2);
      spawnActor({ id: 'towa', key: 'char_mage', scale: 0.98, clip: 'Idle' }, tx, ty, tz, camYaw + 168);
      const [gx, gy, gz] = place(1.15, -0.1);
      spawnActor({ id: 'gando', key: 'char_smith', scale: 1.05, clip: 'Idle', prop: 'sword' }, gx, gy, gz, camYaw + 204);
      const [hx, hy, hz] = place(-2.3, -1.1);
      spawnActor({ id: 'horse', key: 'horse', scale: 1.28, clip: 'Idle', noHalo: true }, hx, hy, hz, camYaw + 128);
    }

    // Apply time-of-day & teleport player rig cleanly into this 360° VR Space
    if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(act.timeOfDay ?? 9.5);
    const floorY = camY + (act.cameraHeightOffset || 0);
    if (ctx.player?.teleport) {
      ctx.player.teleport(camX, camZ, camYaw, floorY);
    } else if (ctx.rig) {
      ctx.rig.position.set(camX, floorY, camZ);
    }
    curCamYaw = camYaw;
    targetCamYaw = camYaw;
    if (!ctx.flags?.xr && ctx.input?.virtual?.setLook) {
      ctx.input.virtual.setLook(camYaw, camPitch);
    }
    try { ctx.world?.update?.(0.016, ctx); } catch {}

    // Subtle atmospheric arrival cue per space
    if (t === 'storm_gate') {
      try { ctx.audio?.play?.('explosion', { gain: 0.65 }); } catch {}
    } else if (t === 'lake_bridge') {
      try { ctx.audio?.play?.('bellSmall', { gain: 0.55 }); } catch {}
    } else if (t === 'inn_bedroom') {
      try { ctx.audio?.play?.('sting:dawn', { gain: 0.55 }); } catch {}
    } else if (t === 'awakening_hill') {
      try { ctx.audio?.play?.('sting:vista', { gain: 0.65 }); } catch {}
    }

    return { camX, camY, camZ, camYaw, camPitch };
  }

  let spaceCam = { camX: ISO_X, camY: 330, camZ: ISO_Z, camYaw: 0, camPitch: 0 };

  function updateSpeakerFocus() {
    const beat = currentBeat();
    const meta = PROLOGUE_SPEAKERS[beat.speaker] || PROLOGUE_SPEAKERS.narrator;
    const L = isEn(ctx) ? 'en' : 'ja';

    if (speakerTag) {
      stage.remove(speakerTag);
      speakerTag.material.map?.dispose?.();
      speakerTag.material.dispose();
      speakerTag = null;
    }

    const activeActor = meta.isNarrator ? null : actors.find((a) => a.def.id === beat.speaker);
    for (const a of actors) {
      const isSpk = a === activeActor;
      if (a.halo) {
        a.halo.visible = isSpk;
        a.halo.material.color.setHex(meta.hex);
      }
      if (isSpk) {
        a.targetYaw = a.baseYaw;
      } else if (activeActor && !a.def.shadow && a.def.id !== 'horse') {
        const dx = activeActor.basePos.x - a.basePos.x;
        const dz = activeActor.basePos.z - a.basePos.z;
        const lookAtSpk = Math.atan2(dx, -dz) / DEG;
        const diff = ((lookAtSpk - a.baseYaw + 540) % 360) - 180;
        a.targetYaw = a.baseYaw + diff * 0.42;
      } else {
        a.targetYaw = a.baseYaw;
      }
    }

    if (activeActor) {
      const tagY = activeActor.def.id === 'shadow' ? activeActor.baseY + 3.25 : activeActor.baseY + 2.04;
      speakerTag = makeOverheadTag(meta[L], L === 'en' ? meta.roleEn : meta.roleJa, meta.color);
      speakerTag.position.set(activeActor.basePos.x, tagY, activeActor.basePos.z);
      stage.add(speakerTag);

      const dx = activeActor.basePos.x - spaceCam.camX;
      const dz = activeActor.basePos.z - spaceCam.camZ;
      const spkYaw = Math.atan2(dx, -dz) / DEG;
      const diff = ((spkYaw - spaceCam.camYaw + 540) % 360) - 180;
      targetCamYaw = spaceCam.camYaw + Math.max(-16, Math.min(16, diff * 0.6));
    } else {
      targetCamYaw = spaceCam.camYaw;
    }
  }

  function drawVrBoard() {
    if (!vrPanel) return;
    const act = currentAct();
    const beat = currentBeat();
    const meta = PROLOGUE_SPEAKERS[beat.speaker] || PROLOGUE_SPEAKERS.narrator;
    const L = isEn(ctx) ? 'en' : 'ja';
    const g = vrPanel.g, W = vrPanel.w, H = vrPanel.h;
    g.clearRect(0, 0, W, H);

    // Translucent cinema subtitle ribbon (clean, unobstructed VR theater aesthetic)
    card(g, 8, 8, W - 16, H - 16, 14, 'rgba(6, 10, 18, 0.84)', meta.color || C.goldLine, false);
    g.fillStyle = meta.color || C.gold;
    g.fillRect(8, 22, 7, H - 44);

    text(g, `${act.era[L]}  ·  ${act.title[L]}`, 32, 36, { size: 16, weight: 700, color: C.cyan, maxW: W - 210 });
    text(g, `${beatIdx + 1} / ${act.beats.length}`, W - 32, 36, { size: 17, weight: 700, align: 'right', color: C.gold });

    const spkHeading = meta.isNarrator
      ? (L === 'en' ? '— Narration —' : '— 語り部 —')
      : `${meta[L]}（${L === 'en' ? meta.roleEn : meta.roleJa}）`;
    text(g, spkHeading, 32, 74, { size: 22, weight: 800, color: meta.color || C.goldBright, serif: true });

    const displayLine = meta.isNarrator
      ? beat[L]
      : (L === 'en' ? `"${beat.en}"` : `「${beat.ja}」`);
    const lines = wrap(g, displayLine, W - 64, 24, 600).slice(0, 3);
    lines.forEach((ln, i) => text(g, ln, 32, 114 + i * 35, { size: 24, color: '#fffbf2', weight: 600 }));

    const autoTxt = autoPlay ? (L === 'en' ? 'Auto ON' : '自動進行 ON') : (L === 'en' ? 'Auto OFF' : '自動進行 OFF');
    const hint = isLastBeat()
      ? (L === 'en' ? `Trigger / A: Begin Your Journey   ·   B: Close` : `トリガー / A：旅を始める   ·   B：閉じる`)
      : (L === 'en' ? `Trigger / A: Next   ·   L-Trig: Back   ·   X: ${autoTxt}   ·   B: Skip` : `トリガー / A：次へ   ·   左トリガー：戻る   ·   X：${autoTxt}   ·   B：スキップ`);
    text(g, hint, 32, H - 20, { size: 15.5, weight: 700, color: '#a8d8ff' });
    vrPanel.flush();
  }

  function emitUiState() {
    const act = currentAct();
    const beat = currentBeat();
    const meta = PROLOGUE_SPEAKERS[beat.speaker] || PROLOGUE_SPEAKERS.narrator;
    const L = isEn(ctx) ? 'en' : 'ja';
    drawVrBoard();
    ctx.events?.emit?.('prologue:scene', {
      active,
      idx: actIdx,
      total: PROLOGUE_ACTS.length,
      beatIdx,
      beatTotal: act.beats.length,
      isLast: isLastBeat(),
      isNarrator: !!meta.isNarrator,
      muted: audioMuted,
      autoPlay,
      era: act.era[L],
      title: act.title[L],
      speaker: meta.isNarrator ? (L === 'en' ? 'Narration' : '語り部') : `${meta[L]}（${L === 'en' ? meta.roleEn : meta.roleJa}）`,
      speakerColor: meta.color,
      quote: meta.isNarrator ? beat[L] : (L === 'en' ? `"${beat.en}"` : `「${beat.ja}」`),
      line: beat[L],
    });
  }

  function enterBeat(bIdx) {
    const act = currentAct();
    beatIdx = Math.max(0, Math.min(act.beats.length - 1, bIdx | 0));
    beatT = 0;
    voiceEnded = false;
    autoTimer = 0;
    const myGen = ++playGen;

    const beat = currentBeat();
    const L = isEn(ctx) ? 'en' : 'ja';
    const lineText = beat[L] || beat.ja;

    updateSpeakerFocus();
    emitUiState();

    // Play dedicated Gemini Live voice clip via pure WebAudio (works identically in VR & PC!)
    ctx.audio?.resume?.();
    const voices = ctx.audio?.voices;
    let playedVoice = false;

    if (beat.id && voices && ctx.settings?.get?.('voiceOver') !== false) {
      playedVoice = voices.play(beat.id, lineText, {
        onEnded: () => {
          if (!active || playGen !== myGen) return;
          voiceEnded = true;
          if (autoPlay && !isLastBeat()) autoTimer = 0.95;
        },
      });
    }

    if (!playedVoice) {
      const est = Math.max(4.4, Math.min(9.5, 2.3 + lineText.length * 0.085));
      voiceEnded = true;
      if (autoPlay && !isLastBeat()) autoTimer = est;
    }
  }

  function enterAct(i, startBeat = 0, useFade = true) {
    const nextIdx = Math.max(0, Math.min(PROLOGUE_ACTS.length - 1, i | 0));
    const targetAct = PROLOGUE_ACTS[nextIdx];
    ctx.audio?.voices?.stop?.();

    const doSwap = () => {
      if (!active) return;
      actIdx = nextIdx;
      actT = 0;
      fxTimer = 0.2;
      spaceCam = buildSpace(targetAct);
      startFadeIn(targetAct.fadeColor, targetAct.fadeInSec || 1.0);
      enterBeat(startBeat);
    };

    if (useFade && active && stage.children.length > 0) {
      startFadeOut(targetAct.fadeColor, 0.45, doSwap);
    } else {
      doSwap();
    }
  }

  function start({ idx = 0, beat = 0 } = {}) {
    ctx.audio?.resume?.();
    if (active) { enterAct(idx, beat, true); return true; }

    const pl = ctx.player;
    savedState = {
      x: pl?.pos?.x ?? ctx.rig?.position?.x ?? 0,
      z: pl?.pos?.z ?? ctx.rig?.position?.z ?? 510,
      yaw: ((pl?.yaw || 0) * 180) / Math.PI,
      timeOfDay: ctx.world?.time ?? 8.0,
      fromLanding: typeof document !== 'undefined' && document.body.classList.contains('landing'),
    };

    if (ctx.ui?.menuOpen) ctx.ui.closeMenu();
    active = true;
    stage.visible = true;
    if (ctx.input?.hands?.left?.object3D) ctx.input.hands.left.object3D.visible = false;
    if (ctx.input?.hands?.right?.object3D) ctx.input.hands.right.object3D.visible = false;
    if (typeof document !== 'undefined') document.body.classList.add('aw-prologue-open');

    // Pure WebAudio prologue.mp3 playback via music.js (with automatic ducking while characters speak!)
    ctx.audio?.setBgmDuck?.(false);
    ctx.audio?.music?.kick?.();

    enterAct(idx, beat, false);
    return true;
  }

  function stop({ startGame = false } = {}) {
    if (!active) return false;
    active = false;
    playGen++;
    stage.visible = false;
    fadeSphere.visible = false;
    fadeState = 'none';
    fadeAlpha = 0;
    if (vrPanel) vrPanel.mesh.visible = false;
    if (ctx.input?.hands?.left?.object3D) ctx.input.hands.left.object3D.visible = true;
    if (ctx.input?.hands?.right?.object3D) ctx.input.hands.right.object3D.visible = true;
    ctx.audio?.voices?.stop?.();
    clearStage();
    setFogEnabled(true);
    if (typeof document !== 'undefined') document.body.classList.remove('aw-prologue-open');

    if (G?.quest?.flags) {
      G.quest.flags.prologueSeen = 1;
      G.requestSave?.(false);
    }
    ctx.audio?.music?.kick?.();

    if (startGame) {
      const sp = ctx.world?.spawnPoints?.player;
      if (sp && ctx.player?.teleport) ctx.player.teleport(sp.x, sp.z, sp.yaw ?? 0);
      if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(8.5);
      if (savedState?.fromLanding && !ctx.flags?.xr && typeof document !== 'undefined') {
        const pcBtn = document.getElementById('pc-preview');
        if (pcBtn) pcBtn.click();
      }
      // Seamless handoff so the player is never left adrift after the prologue curtain lifts!
      const L = isEn(ctx) ? 'en' : 'ja';
      setTimeout(() => {
        ctx.events?.emit?.('ui:title', {
          text: L === 'en' ? 'AWAKENING HILL' : '目覚めの丘',
          sub: L === 'en' ? 'YURA ISLAND · A NEW MORNING' : 'ユラ島 · 旅立ちの朝',
          ms: 3400,
        });
        ctx.events?.emit?.('ui:toast', {
          text: L === 'en'
            ? 'Walk down the hill ahead into Greenfield Town'
            : 'まずは目の前の坂を下って「ミドリノ町」へ行こう',
          sub: L === 'en'
            ? 'Towa, Old Gando, the Guild & Shop are waiting safely in town'
            : 'トワ・ガンド爺・ギルド・道具屋が待っている（町の中は安全）',
          kind: 'quest',
          ms: 5200,
          tag: 'prologue_handoff',
        });
      }, 450);
    } else if (savedState) {
      if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(savedState.timeOfDay);
      if (ctx.player?.teleport) ctx.player.teleport(savedState.x, savedState.z, savedState.yaw);
    }
    savedState = null;
    ctx.events?.emit?.('prologue:end', { startGame });
    return true;
  }

  function next() {
    if (!active || fadeState === 'out') return;
    const act = currentAct();
    if (beatIdx < act.beats.length - 1) {
      enterBeat(beatIdx + 1);
    } else if (actIdx < PROLOGUE_ACTS.length - 1) {
      enterAct(actIdx + 1, 0, true);
    } else {
      // Final poetic fade directly into live Awakening Hill exploration!
      startFadeOut('#fff6dc', 0.55, () => stop({ startGame: true }));
    }
  }

  function prev() {
    if (!active || fadeState === 'out') return;
    if (beatIdx > 0) {
      enterBeat(beatIdx - 1);
    } else if (actIdx > 0) {
      const prevAct = PROLOGUE_ACTS[actIdx - 1];
      enterAct(actIdx - 1, prevAct.beats.length - 1, true);
    }
  }

  function toggleMute() {
    audioMuted = !audioMuted;
    ctx.audio?.music?.kick?.();
    emitUiState();
    return audioMuted;
  }

  function toggleAuto() {
    autoPlay = !autoPlay;
    if (autoPlay && voiceEnded && !isLastBeat()) autoTimer = 0.65;
    if (!autoPlay) autoTimer = 0;
    emitUiState();
    return autoPlay;
  }

  function update(dt) {
    if (!active || dt <= 0) return;
    actT += dt;
    beatT += dt;

    // 1. Update 360° VR Fade Curtain Sphere locked around the live camera
    if (ctx.camera && fadeSphere.visible) {
      ctx.camera.getWorldPosition(_camPos);
      fadeSphere.position.copy(_camPos);
    }
    if (fadeState === 'out') {
      fadeAlpha = Math.min(1, fadeAlpha + dt * fadeSpeed);
      fadeMat.opacity = fadeAlpha;
      if (fadeAlpha >= 1) {
        const cb = fadeDoneCb;
        fadeDoneCb = null;
        fadeState = 'none';
        if (cb) cb();
        return;
      }
    } else if (fadeState === 'in') {
      fadeAlpha = Math.max(0, fadeAlpha - dt * fadeSpeed);
      fadeMat.opacity = fadeAlpha;
      if (fadeAlpha <= 0) {
        fadeState = 'none';
        fadeSphere.visible = false;
      }
    }

    const act = currentAct();
    const beat = currentBeat();

    // 2. Natural auto-advance after character finishes speaking
    if (autoPlay && fadeState === 'none' && autoTimer > 0) {
      autoTimer -= dt;
      if (autoTimer <= 0) {
        autoTimer = 0;
        next();
        return;
      }
    }

    // 3. Animate characters, natural listener turns & expressive speaking rhythm
    for (const a of actors) {
      if (a.inst && a.inst.update) a.inst.update(dt);
      const isSpk = a.def.id === beat.speaker;
      const diff = ((a.targetYaw - a.curYaw + 540) % 360) - 180;
      a.curYaw += diff * (1 - Math.exp(-dt * 5.0));
      a.holder.rotation.y = -(a.curYaw * DEG);
      const bob = isSpk && !voiceEnded ? Math.abs(Math.sin(beatT * 6.0)) * 0.04 : 0;
      a.holder.position.y = a.baseY + bob;
      if (a.halo && a.halo.visible) {
        const s = 1 + Math.sin(beatT * 4.2) * 0.05;
        a.halo.scale.set(s, s, 1);
      }
    }

    // 4. Animate space-specific 3D environment props (stars, fireflies, roaring flames, castle rings, dust motes)
    for (const p of animProps) {
      if (p.kind === 'spin') p.mesh.rotation.y += dt * (p.speed || 0.5);
      else if (p.kind === 'float') p.mesh.position.y = p.baseY + Math.sin(actT * 1.4 + p.phase) * p.amp;
      else if (p.kind === 'flame') {
        p.mesh.scale.y = 0.82 + Math.sin(actT * 12 + p.phase) * 0.24;
        p.mesh.scale.x = 0.90 + Math.cos(actT * 9 + p.phase) * 0.12;
      } else if (p.kind === 'flicker') {
        p.light.intensity = p.base + Math.sin(actT * 10.5) * 0.45 + Math.cos(actT * 17.3) * 0.22;
      }
    }

    // 5. Ambient particles & storm lightning flashes
    fxTimer -= dt;
    if (fxTimer <= 0) {
      const t = act.spaceType;
      fxTimer = t === 'storm_gate' ? 0.65 : 1.5;
      if (t === 'town_morning' || t === 'awakening_hill') {
        fx(ctx, 'petal', _v.set(spaceCam.camX + (Math.random() - 0.5) * 5, spaceCam.camY + 2.4, spaceCam.camZ - 3.5 + (Math.random() - 0.5) * 3), { count: 10, color: 0xfff0b8, speed: 1.4, life: 3.4 });
      } else if (t === 'storm_gate') {
        fx(ctx, 'ember', _v.set(spaceCam.camX + (Math.random() - 0.5) * 6, spaceCam.camY + 2.2, spaceCam.camZ - 4.0), { count: 20, color: 0xff5436, speed: 3.4, life: 2.6 });
        if (Math.random() < 0.35) {
          flash(ctx, _v.set(spaceCam.camX + (Math.random() - 0.5) * 6, spaceCam.camY + 9.0, spaceCam.camZ - 6.5), { color: 0xd070ff, size: 7, life: 0.18 });
        }
      } else if (t === 'lake_bridge') {
        fx(ctx, 'shard', _v.set(spaceCam.camX + (Math.random() - 0.5) * 4, spaceCam.camY + 1.8, spaceCam.camZ - 2.4), { count: 10, color: 0xa2dfff, speed: 1.3, life: 3.2 });
      }
    }

    // 6. Smooth PC speaker-framing camera (in Meta Quest VR the user looks around freely 360°!)
    const vr = !!(ctx.flags?.xr || ctx.renderer?.xr?.isPresenting);
    if (!vr && ctx.input?.virtual?.setLook) {
      const yawDiff = ((targetCamYaw - curCamYaw + 540) % 360) - 180;
      curCamYaw += yawDiff * (1 - Math.exp(-dt * 2.5));
      const sway = Math.sin(actT * 0.28) * 1.8;
      const bob = Math.sin(actT * 0.2) * 0.7;
      ctx.input.virtual.setLook(curCamYaw + sway, (spaceCam.camPitch || 0) + bob);
    }

    // 7. Meta Quest VR floating cinema subtitle ribbon & controller inputs
    if (vr && vrPanel) {
      _h.copy(ctx.input.head.pos);
      const yaw = ctx.input.head.yaw || 0;
      // Place ribbon slightly lower (-0.54 m) at 1.9 m so 85% of the 360° VR view is completely open!
      _t.set(_h.x + Math.sin(yaw) * 1.9, _h.y - 0.54, _h.z - Math.cos(yaw) * 1.9);
      if (!vrPanel.mesh.visible) vrPanel.mesh.position.copy(_t);
      vrPanel.mesh.position.lerp(_t, 1 - Math.exp(-dt / 0.24));
      vrPanel.mesh.lookAt(_h);
      vrPanel.mesh.visible = true;

      if (vrInputCool > 0) vrInputCool -= dt;
      if (vrInputCool <= 0 && ctx.input?.justPressed) {
        if (ctx.input.justPressed('triggerR') || ctx.input.justPressed('a')) { vrInputCool = 0.32; next(); }
        else if (ctx.input.justPressed('triggerL')) { vrInputCool = 0.32; prev(); }
        else if (ctx.input.justPressed('x')) { vrInputCool = 0.32; toggleAuto(); }
        else if (ctx.input.justPressed('b')) { vrInputCool = 0.32; stop({ startGame: true }); }
      }
    } else if (vrPanel) {
      vrPanel.mesh.visible = false;
    }
  }

  ctx.loop?.addHook?.('prologue', (dt) => update(dt), 'pre');
  ctx.events?.on?.('settings:change', (p) => { if (active && p?.key === 'lang') { updateSpeakerFocus(); emitUiState(); } });

  return {
    acts: PROLOGUE_ACTS,
    scenes: PROLOGUE_ACTS,
    get active() { return active; },
    get actIdx() { return actIdx; },
    get sceneIdx() { return actIdx; },
    get beatIdx() { return beatIdx; },
    get muted() { return audioMuted; },
    get autoPlay() { return autoPlay; },
    start,
    stop,
    goTo: (i) => enterAct(i, 0, true),
    next,
    prev,
    toggleMute,
    toggleAuto,
    update,
  };
}
