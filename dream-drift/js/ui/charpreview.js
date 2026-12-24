// ui/charpreview.js — the stage of the character select screen: the chosen racer in their kart, large, on a polished
// floor that mirrors them, in front of a backdrop in their own colours; a new choice drives in, brakes and shows off.
import * as THREE from 'three';
import { CHARACTERS, buildKart, animateDriver, holdExpression, studioEnv, EXPR } from '../race/characters.js';
import { damp, clamp } from '../engine/util.js';

// how the racers present themselves: which clip they play when picked (race/racers/anim.js) and the camera's extra distance
const SHOW = { luna: ['pump', 0], bolt: ['calc', 0], chili: ['wave', -0.5], garu: ['wave', 0.4], abuku: ['pump', 0.3], doron: ['bow', 0.9], popo: ['wave', -0.1], goro: ['cheer', 0.7] };

const BACK_VS = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4( position.xy, 0.9999, 1.0 ); }';
const BACK_FS = `varying vec2 vP; uniform vec3 uA, uB; uniform float uT, uAsp, uPop, uHor;
void main() {
  vec2 p = vec2( vP.x * uAsp, vP.y - 0.12 ); float r = length( p ), a = atan( p.y, p.x );
  vec3 c = mix( uA * 1.05, uA * 0.30 + vec3( 0.015, 0.0, 0.06 ), smoothstep( 0.05, 1.9, r ) );
  float ray = smoothstep( -0.15, 0.15, sin( a * 9.0 + uT * 0.10 ) ); c += uB * ray * 0.10 * smoothstep( 0.2, 0.9, r ) * smoothstep( 2.4, 0.9, r );
  c += mix( uA, vec3( 1.0 ), 0.55 ) * exp( -r * r * 2.6 ) * 0.55;
  vec2 g = vec2( p.x + p.y * 0.35, p.y ) * 7.0; vec2 q = fract( g + vec2( uT * 0.06, 0.0 ) ) - 0.5; float dots = smoothstep( 0.03, 0.0, length( q ) - 0.26 * smoothstep( 0.4, 1.7, r ) ); c += uB * dots * 0.10;
  float w = abs( r - uPop * 3.2 ); c += mix( uB, vec3( 1.0 ), 0.5 ) * smoothstep( 0.16, 0.0, w ) * ( 1.0 - uPop ) * step( 0.001, uPop ) * 0.9;
  float fl = smoothstep( uHor + 0.012, uHor - 0.012, vP.y ); c = mix( c, uA * 0.20 + vec3( 0.02, 0.01, 0.06 ), fl );
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
}`;

export class CharPreview {
  constructor(canvas) {
    this.canvas = canvas;
    this.rigs = new Map();
    this.cur = null; this.c = null;
    this.t = 0; this.hop = 0; this.in = 1; this.spinV = 0; this.pop = 0; this.yaw = 0.55;
    this.running = false; this.lite = matchMedia?.('(pointer: coarse)').matches || false;
    this.fake = { speed: 0, steer: 0, boost: 0, spin: 0, finished: false, idle: true, drift: { active: false }, throttle: 0 };
  }

  init() {
    if (this.r) return true;
    try { this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, stencil: true }); } catch { return false; }
    const r = this.r; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false;
    const s = this.scene = new THREE.Scene(); s.environment = studioEnv(r); s.environmentIntensity = 0.55;
    this.hemi = new THREE.HemisphereLight('#fff6ff', '#8a78c0', 0.6); s.add(this.hemi);
    const key = this.key = new THREE.SpotLight('#fff0da', 95, 0, 0.42, 0.55, 2); key.position.set(3.4, 5.6, 5.0); key.target.position.set(0, 0.9, 0); key.castShadow = true;
    key.shadow.mapSize.set(this.lite ? 1024 : 2048, this.lite ? 1024 : 2048); key.shadow.camera.near = 3; key.shadow.camera.far = 14; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    this.rimL = new THREE.DirectionalLight('#9fdcff', 3.4); this.rimL.position.set(-4.4, 3.0, -4.0);
    this.rimR = new THREE.DirectionalLight('#ffffff', 2.4); this.rimR.position.set(4.6, 2.2, -3.6);
    const fill = new THREE.DirectionalLight('#bcd0ff', 0.7); fill.position.set(-4, 1.4, 4);
    s.add(key, key.target, this.rimL, this.rimR, fill);
    // backdrop: drawn first, over the whole picture
    this.bu = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uT: { value: 0 }, uAsp: { value: 1 }, uPop: { value: 0 }, uHor: { value: -0.3 } };
    this.back = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: BACK_VS, fragmentShader: BACK_FS, uniforms: this.bu, depthTest: false, depthWrite: false, toneMapped: false })); q.frustumCulled = false; this.back.add(q);
    // the stage: a dark polished disc the kart is mirrored in, a lit edge, a turning star ring
    const st = this.stage = new THREE.Group(); s.add(st);
    this.floorM = new THREE.MeshStandardMaterial({ color: '#241a4a', roughness: 0.22, metalness: 0.0, transparent: true, opacity: 0.80, envMapIntensity: 0.7 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.55, 96).rotateX(-Math.PI / 2), this.floorM); floor.receiveShadow = true; floor.renderOrder = 2; st.add(floor);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.78, 0.26, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#1a1238', roughness: 0.35, metalness: 0.3 })); side.position.y = -0.15; st.add(side);
    this.ringM = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.60, 0.035, 10, 128).rotateX(Math.PI / 2), this.ringM); ring.renderOrder = 3; st.add(ring);
    this.marks = new THREE.Mesh(marks(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false })); this.marks.position.y = 0.004; this.marks.renderOrder = 3; st.add(this.marks);
    // bits of light drifting up
    const n = 46, pos = new Float32Array(n * 3); this.seed = Float32Array.from({ length: n * 4 }, () => Math.random());
    this.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 0.075, map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.dust.frustumCulled = false; s.add(this.dust);
    this.turn = new THREE.Group(); s.add(this.turn);
    this.cam = new THREE.PerspectiveCamera(27, 1, 0.1, 60);
    // the mirror image is drawn into the floor's stencil only
    this.mirrorCam = new THREE.PerspectiveCamera(); this.mirrorCam.matrixAutoUpdate = false;
    return true;
  }

  rigFor(id) {
    if (!this.rigs.has(id)) {
      const c = CHARACTERS.find((x) => x.id === id) || CHARACTERS[0], rig = buildKart(c);
      rig.root.traverse((o) => { if (o.isMesh && o.material) { o.castShadow = !o.material.transparent; o.receiveShadow = !o.material.transparent; } });
      rig.blob.visible = false;
      this.rigs.set(id, { rig, c });
    }
    return this.rigs.get(id);
  }

  // show a racer (they drive in and show off unless `quiet`)
  set(id, quiet = false) {
    if (!this.init()) return;
    const { rig, c } = this.rigFor(id);
    if (this.cur !== rig) {
      if (this.cur) this.turn.remove(this.cur.root);
      this.turn.add(rig.root); this.cur = rig; this.c = c; this.in = quiet ? 1 : 0; this.pop = quiet ? 0 : 0.001; this.greeted = quiet;
      const a = new THREE.Color(c.kart), b = new THREE.Color(c.kart2); this.bu.uA.value.copy(a).lerp(new THREE.Color(c.accent), 0.10); this.bu.uB.value.copy(b);
      this.ringM.color.copy(a).lerp(b, 0.35).multiplyScalar(1.7); this.marks.material.color.copy(b); this.dust.material.color.copy(b).lerp(a, 0.4); this.floorM.color.copy(a).multiplyScalar(0.14).add(new THREE.Color(0.012, 0.008, 0.03));
      this.rimL.color.copy(a).lerp(new THREE.Color('#ffffff'), 0.45);
    } else if (!quiet) { this.greeted = false; this.in = Math.max(this.in, 0.55); }
  }
  greet() {
    const s = SHOW[this.c.id] || ['wave', 0]; this.greeted = true; this.hop = 1;
    if (!this.cur.act?.(s[0], { force: true })) holdExpression(this.cur, EXPR.happy, 1.4);
  }

  start() {
    if (this.running || !this.init()) return;
    this.running = true;
    let last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; // (the first frame's time may lie before start())
      this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  frame(dt) {
    const cv = this.canvas, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h || !this.cur) return;
    const dpr = Math.min(this.lite ? 1.5 : 2, window.devicePixelRatio || 1);
    if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(h * dpr)) {
      this.r.setPixelRatio(dpr); this.r.setSize(w, h, false);
      this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.bu.uAsp.value = w / h;
    }
    this.t += dt; const t = this.t, rig = this.cur, c = this.c;
    // the entrance: from the back right in a quarter circle, nose dips as they brake
    const before = this.in; this.in = Math.min(1, this.in + dt * 1.25); const u = 1 - (1 - this.in) ** 3, v = (u - (1 - (1 - before) ** 3)) / Math.max(dt, 1e-3);
    if (this.in > 0.62 && !this.greeted) this.greet();
    if (this.pop > 0) { this.pop += dt * 1.6; if (this.pop > 1) this.pop = 0; } this.bu.uPop.value = this.pop; this.bu.uT.value = t;
    this.yaw = 0.52 + Math.sin(t * 0.42) * 0.34; this.turn.rotation.y = this.yaw + (1 - u) * 2.1; this.turn.position.set((1 - u) * 3.6, 0, -(1 - u) * 3.2);
    this.hop = Math.max(0, this.hop - dt * 2.1); const p = 1 - this.hop, y = this.hop > 0 ? Math.max(0, Math.sin(Math.min(1, p * 1.7) * Math.PI)) * 0.16 : 0, sq = this.hop > 0 && p > 0.55 ? Math.sin(((p - 0.55) / 0.45) * Math.PI) * 0.05 : 0;
    rig.visual.position.y = y; rig.visual.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.3); rig.visual.rotation.x = this.in < 1 ? Math.sin(this.in * Math.PI) * 0.05 : 0;
    // the driver idles: looks about, plays with the wheel, is thrown about by the entrance
    const f = this.fake; f.steer = this.in < 0.9 ? -0.7 * (1 - this.in) : Math.sin(t * 0.7) * 0.28; f.speed = v * 4; f.drift.active = false; f.idle = this.in >= 1;
    this.watch = this.watch || new THREE.Vector3(); this.watch.copy(this.cam.position); rig.D && (rig.D.watch = Math.sin(t * 0.31) > -0.55 ? this.localCam() : null);
    animateDriver(rig, f, dt);
    for (const wheel of rig.pivots) wheel.rotation.y = -f.steer * 0.45; for (let i = 0; i < rig.wheels.length; i++) rig.wheels[i].rotation.x += (f.speed * dt) / (rig.wheelR[i] || 0.35);
    this.marks.rotation.y = -t * 0.12;
    const P = this.dust.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const a = this.seed[i * 4] * 6.283 + t * 0.12, R = 1.6 + this.seed[i * 4 + 1] * 1.9, yy = (this.seed[i * 4 + 2] * 3.4 + t * (0.10 + this.seed[i * 4 + 3] * 0.16)) % 3.4; P.setXYZ(i, Math.cos(a) * R, yy, Math.sin(a) * R - 0.4); } P.needsUpdate = true;
    // the camera: low, a little closer on a narrow canvas; on a wide one the kart stands right of the name
    const asp = this.cam.aspect, d = (asp < 1 ? 8.4 : asp > 1.6 ? 6.5 : 7.1) + (SHOW[c.id]?.[1] || 0), ox = asp > 1.2 ? -0.72 : 0;
    this.cam.position.set(ox + Math.sin(t * 0.23) * 0.12, 1.72, d); this.cam.lookAt(ox, 1.18, 0); this.cam.updateMatrixWorld(); _v.set(ox, 0, -9).project(this.cam); this.bu.uHor.value = clamp(_v.y, -1, 1);
    this.draw();
  }
  localCam() { return this.watch; }

  draw() {
    const r = this.r, cam = this.cam, m = this.mirrorCam;
    r.clear(); r.render(this.back, cam); r.clearDepth();
    if (!this.lite) { // the kart upside down below the floor; the floor, not quite opaque, is laid over it
      this.stage.visible = this.dust.visible = false; m.projectionMatrix.copy(cam.projectionMatrix); m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      this.turn.scale.y = -1; this.turn.updateMatrixWorld(true); const sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.render(this.scene, cam); r.shadowMap.enabled = sh; this.turn.scale.y = 1; this.turn.updateMatrixWorld(true);
      this.stage.visible = this.dust.visible = true; r.clearDepth();
    }
    r.render(this.scene, cam);
  }
}
const _v = new THREE.Vector3();

// a ring of dashes and five stars on the floor
function marks() {
  const pos = [], idx = []; const quad = (a0, a1, r0, r1) => { const n = pos.length / 3; for (const [a, r] of [[a0, r0], [a1, r0], [a1, r1], [a0, r1]]) pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (let i = 0; i < 60; i++) if (i % 12) quad((i * Math.PI) / 30 - 0.028, (i * Math.PI) / 30 + 0.028, 2.26, 2.32);
  for (let k = 0; k < 5; k++) { const a = (k * Math.PI * 2) / 5, cx = Math.sin(a) * 2.29, cz = Math.cos(a) * 2.29, n = pos.length / 3; pos.push(cx, 0, cz); for (let j = 0; j < 10; j++) { const b = (j * Math.PI) / 5 + a, R = j % 2 ? 0.055 : 0.13; pos.push(cx + Math.sin(b) * R, 0, cz + Math.cos(b) * R); } for (let j = 0; j < 10; j++) idx.push(n, n + 1 + j, n + 1 + ((j + 1) % 10)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
function glow() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
