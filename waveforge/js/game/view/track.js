// js/game/view/track.js — the player's stage: a forged floating platform, two light rails whose beat pulses arrive
// on the platform edge exactly on each beat, and soft strike markers where each hand's notes are met.
// The same in every world. 4 draw calls, < 1.5 k triangles. Browser only.
import * as THREE from 'three';
import { DEFAULT_EYE_HEIGHT, HIT_Z, PALETTES, laneX, laneY } from '../../core/constants.js';
import { kindForHand, normalizeLoadout } from '../../core/weapons.js';
import { glowTexture, additiveMaterial, disposeObject, NOISE_GLSL, OUTPUT_GLSL } from '../../gfx/common.js';

const RADIUS = 1.3;            // platform radius (m)
const THICK = 0.07;            // platform thickness (m); top face at y = 0
const RAIL_X = 1.0;            // rails at x = ±RAIL_X
const RAIL_Y = 0.03;
const RAIL_LEN = 60;           // metres of rail beyond the platform edge
const EDGE_Z = -Math.sqrt(RADIUS * RADIUS - RAIL_X * RAIL_X); // where the rails leave the platform rim
const SPACING = 5;             // metres between beat pulses
const RO = 5;                  // renderOrder band of the track

const PLATFORM_VS = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec3 vW;
void main() {
  vP = position; vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PLATFORM_FS = /* glsl */ `
uniform vec3 uLeft; uniform vec3 uRight; uniform vec3 uAccent;
uniform float uPulse; uniform float uPlay;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
${NOISE_GLSL}
float line(float d, float w, float aa) { return 1.0 - smoothstep(w, w + aa, abs(d)); }
void main() {
  float r = length(vP.xz);
  float a = atan(vP.x, -vP.z);                       // 0 = forward (−Z), + to the right
  vec3 sideC = mix(uLeft, uRight, smoothstep(-0.35, 0.35, vP.x));
  vec3 rimC = mix(uAccent, sideC, 0.6);
  float beat = uPulse * (0.35 + 0.65 * uPlay);
  vec3 col;
  if (vN.y > 0.5) {
    float aa = fwidth(r) * 1.2 + 1e-4;
    // turned (lathe) metal: fine concentric streaks + a soft fake reflection of a light above-front
    float lathe = wfHash(vec2(floor(r * 240.0), 7.0));
    vec3 base = vec3(0.030, 0.033, 0.040) + vec3(0.010) * lathe;
    vec3 V = normalize(cameraPosition - vW);
    vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
    float spec = pow(max(dot(R, normalize(vec3(0.15, 0.75, -0.65))), 0.0), 18.0);
    base += vec3(0.11, 0.115, 0.13) * spec * (0.55 + 0.9 * lathe);
    base *= 0.8 + 0.3 * smoothstep(1.3, 0.15, r);
    // engraved rings: a dark groove with a lit bevel just outside it
    float g = line(r - 0.30, 0.002, aa) + line(r - 0.74, 0.003, aa) + line(r - 1.02, 0.003, aa) + line(r - 1.20, 0.002, aa);
    float e = line(r - 0.31, 0.0015, aa) + line(r - 0.752, 0.002, aa) + line(r - 1.032, 0.002, aa) + line(r - 1.21, 0.0015, aa);
    base *= 1.0 - 0.65 * clamp(g, 0.0, 1.0);
    base += vec3(0.045, 0.047, 0.052) * clamp(e, 0.0, 1.0);
    col = base;
    // dial ticks between the outer rings: inlays glowing faintly in the hand colours
    float seg = a / (6.2831853 / 72.0);
    float dd = abs(fract(seg + 0.5) - 0.5) * (6.2831853 / 72.0) * r;          // metres to the nearest tick
    float major = step(abs(fract(seg / 6.0 + 0.5 / 6.0) - 0.5 / 6.0), 0.01);
    float band = (r > 1.05 - 0.02 * major && r < 1.16 + 0.025 * major) ? 1.0 : 0.0;
    float tick = band * (1.0 - smoothstep(0.0025, 0.0025 + fwidth(dd) * 1.2, dd));
    col += sideC * tick * (0.22 + 0.25 * major + 0.25 * beat);
    // inner foot ring: a faint accent inlay
    col += uAccent * line(r - 0.46, 0.0025, aa) * 0.10;
    // glowing rim band
    float rim = smoothstep(1.255, 1.272, r);
    col = mix(col, rimC * (0.85 + 0.45 * beat), rim);
    // forward marker: a small glowing chevron pointing −Z on the rim
    float ar = a * r;
    float tri = (1.24 - r) * 0.42 - abs(ar);
    float inner = (1.20 - r) * 0.42 - abs(ar) + 0.0;
    float chev = smoothstep(0.0, aa * 2.0, tri) * (1.0 - smoothstep(0.0, aa * 2.0, inner + 0.006)) * step(1.08, r);
    col += uAccent * chev * 1.1;
    // where the rails land: a small swell on every beat
    vec2 q = vec2(abs(vP.x) - ${RAIL_X.toFixed(3)}, vP.z - (${EDGE_Z.toFixed(4)}));
    col += sideC * exp(-dot(q, q) * 90.0) * (0.15 + 0.85 * beat) * 0.7;
  } else if (vN.y < -0.5) {
    col = vec3(0.012, 0.013, 0.016);
  } else {
    float h = clamp((vP.y + ${THICK.toFixed(3)}) / ${THICK.toFixed(3)}, 0.0, 1.0);   // 0 bottom .. 1 top
    col = vec3(0.022, 0.024, 0.029) * (0.5 + 0.8 * h);
    col += rimC * (smoothstep(0.78, 1.0, h) * (0.55 + 0.3 * beat) + 0.05);
    col += rimC * 0.25 * line(h - 0.35, 0.03, 0.04);                              // a thin inlay line around the side
  }
  gl_FragColor = vec4(col, 1.0);
  ${OUTPUT_GLSL}
}`;

const RAIL_VS = /* glsl */ `
attribute float aAcross; attribute float aD; attribute float aSide;
varying float vAcross; varying float vD; varying float vSide;
void main() {
  vAcross = aAcross; vD = aD; vSide = aSide;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RAIL_FS = /* glsl */ `
uniform vec3 uLeft; uniform vec3 uRight;
uniform float uPhase; uniform float uBeatFloor; uniform float uPlay; uniform float uOpacity;
varying float vAcross; varying float vD; varying float vSide;
void main() {
  vec3 c = vSide < 0.0 ? uLeft : uRight;
  float core = exp(-vAcross * vAcross * 22.0);
  float fade = (1.0 - smoothstep(18.0, ${RAIL_LEN.toFixed(1)}, vD));
  float u = vD / ${SPACING.toFixed(1)} + uPhase;   // pulse k sits at u = k
  float n = floor(u);
  float f = u - n;
  float down = 1.0 - step(0.5, mod(uBeatFloor + n, 4.0));
  float tailLen = mix(1.0, 1.8, down);
  float pulse = exp(-f * ${SPACING.toFixed(1)} / tailLen) + exp(-(1.0 - f) * ${SPACING.toFixed(1)} / 0.06) * 0.8;
  pulse *= mix(0.55, 1.0, down) * (1.0 + 0.8 * exp(-vD / 1.5));
  float base = 0.07 + 0.08 * uPlay;
  float pk = pulse * (0.15 + 0.85 * uPlay);
  float wide = exp(-vAcross * vAcross * 4.0);                     // a pulse blooms wider than the rail
  vec3 col = c * base * core + mix(c, vec3(1.0), 0.4) * pk * (core * 0.9 + wide * 0.45);
  gl_FragColor = vec4(col * fade * uOpacity, 1.0);
  ${OUTPUT_GLSL}
}`;

/**
 * The player's platform, rails and strike markers.
 * `group` is added to the stage by main.js. Call `update(dt, frame)` every frame with the EnvFrame.
 */
export class Track {
  /** @param {{ palette?: {left:number,right:number,accent:number}, eyeHeight?: number }} opts */
  constructor(opts = {}) {
    this.group = new THREE.Group();
    this.group.name = 'track';
    this._eye = opts.eyeHeight || DEFAULT_EYE_HEIGHT;
    this._loadout = normalizeLoadout(null);
    this._play = 0;
    this._u = {
      uLeft: { value: new THREE.Color() }, uRight: { value: new THREE.Color() }, uAccent: { value: new THREE.Color() },
      uPulse: { value: 0 }, uPlay: { value: 0 }, uPhase: { value: 0 }, uBeatFloor: { value: 0 }, uOpacity: { value: 1 },
    };
    this._buildPlatform();
    this._buildRails();
    this._markerMat = additiveMaterial({ vertexColors: true, side: THREE.DoubleSide, opacity: 0.9 });
    this._markers = new THREE.Mesh(new THREE.BufferGeometry(), this._markerMat);
    this._markers.renderOrder = RO + 1;
    this._markers.frustumCulled = false;
    this.group.add(this._markers);
    this.setPalette(opts.palette || PALETTES.ember);
  }

  _buildPlatform() {
    const geo = new THREE.CylinderGeometry(RADIUS, RADIUS - 0.06, THICK, 96, 1, false);
    geo.translate(0, -THICK / 2, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: this._u, vertexShader: PLATFORM_VS, fragmentShader: PLATFORM_FS });
    this._platform = new THREE.Mesh(geo, mat);
    this._platform.renderOrder = RO;
    this.group.add(this._platform);
    // soft glow under the platform so it floats in any world (only its halo outside the disc is visible from above)
    this._glowMat = additiveMaterial({ map: glowTexture(), opacity: 0.55 });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), this._glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.16;
    glow.renderOrder = RO - 1;
    this._glow = glow;
    this.group.add(glow);
  }

  _buildRails() {
    const N = 90;
    const pos = [], across = [], dist = [], side = [], idx = [];
    for (const s of [-1, 1]) {
      const v0 = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const d = RAIL_LEN * Math.pow(i / N, 1.5);
        const w = 0.03 + 0.0065 * d;              // widen with distance: constant apparent width, less shimmer
        for (const a of [-1, 1]) {
          pos.push(s * RAIL_X + a * w, RAIL_Y, EDGE_Z - d);
          across.push(a); dist.push(d); side.push(s);
        }
        if (i < N) { const b = v0 + i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aAcross', new THREE.Float32BufferAttribute(across, 1));
    geo.setAttribute('aD', new THREE.Float32BufferAttribute(dist, 1));
    geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: this._u, vertexShader: RAIL_VS, fragmentShader: RAIL_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this._rails = new THREE.Mesh(geo, mat);
    this._rails.renderOrder = RO + 1;
    this._rails.frustumCulled = false;
    this.group.add(this._rails);
  }

  /** Rebuild the strike markers (brackets at each hand's hit depth, lane ticks on the floor). Not per frame. */
  _buildMarkers() {
    const pos = [], col = [];
    const c = new THREE.Color();
    const quad = (p0, p1, p2, p3, color, a0, a1) => {
      // p0-p1 one edge (alpha a0), p2-p3 the opposite edge (alpha a1)
      for (const [p, a] of [[p0, a0], [p1, a0], [p2, a1], [p1, a0], [p3, a1], [p2, a1]]) {
        pos.push(p[0], p[1], p[2]); col.push(color.r, color.g, color.b, a);
      }
    };
    const vline = (x, y0, y1, z, w, color, a) => {     // vertical line in the XY plane, faded ends
      const ym0 = y0 + (y1 - y0) * 0.18, ym1 = y1 - (y1 - y0) * 0.18;
      quad([x - w, y0, z], [x + w, y0, z], [x - w, ym0, z], [x + w, ym0, z], color, 0, a);
      quad([x - w, ym0, z], [x + w, ym0, z], [x - w, ym1, z], [x + w, ym1, z], color, a, a);
      quad([x - w, ym1, z], [x + w, ym1, z], [x - w, y1, z], [x + w, y1, z], color, a, 0);
    };
    const hline = (x0, x1, y, z, w, color, a0, a1) => quad([x0, y - w, z], [x0, y + w, z], [x1, y - w, z], [x1, y + w, z], color, a0, a1);
    const floorDash = (x, z, len, w, color, a) => quad([x - len, 0.004, z - w], [x - len, 0.004, z + w], [x + len, 0.004, z - w], [x + len, 0.004, z + w], color, a, a);

    const lo = this._loadout;
    const kinds = [kindForHand(lo, 0), kindForHand(lo, 1)];
    const hz = kinds.map((k) => HIT_Z[k]);
    const same = kinds[0] === kinds[1];
    const yRows = [0, 1, 2].map((r) => laneY(r, this._eye));
    const y0 = yRows[0] - 0.12, y1 = yRows[2] + 0.12;
    for (let h = 0; h < 2; h++) {
      if (kinds[h] === 'shot') continue;
      const s = h === 0 ? -1 : 1;
      c.setHex(h === 0 ? this._pal.left : this._pal.right);
      const z = hz[h];
      const xb = s * 0.93;
      vline(xb, y0, y1, z, 0.003, c, 0.22);
      for (const y of yRows) hline(xb, xb - s * 0.06, y, z, 0.003, c, 0.4, 0.0);
      // lane ticks on the floor: own side only when the depths differ, coloured by side when shared
      for (let col4 = 0; col4 < 4; col4++) {
        const onSide = col4 < 2 ? 0 : 1;
        if (same && onSide !== h) continue;
        floorDash(laneX(col4), z, 0.07, 0.006, c, same ? 0.55 : (onSide === h ? 0.55 : 0.28));
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    this._markers.geometry.dispose();
    this._markers.geometry = geo;
  }

  /** A strike marker per hand at HIT_Z[kind] (shot hands: none). @param {{left:string,right:string}} loadout */
  setLoadout(loadout) { this._loadout = normalizeLoadout(loadout); this._buildMarkers(); }

  /** @param {number} h eye height (m) — the marker brackets span the three note rows */
  setEyeHeight(h) { this._eye = h || DEFAULT_EYE_HEIGHT; this._buildMarkers(); }

  /**
   * @param {number} dt
   * @param {{playing:boolean, beat:number, beatPulse:number}} frame  EnvFrame
   */
  update(dt, frame) {
    const target = frame && frame.playing ? 1 : 0;
    this._play += (target - this._play) * Math.min(1, dt * 2.5);
    const beat = frame ? frame.beat || 0 : 0;
    const bf = Math.floor(beat);
    const u = this._u;
    u.uPhase.value = beat - bf;
    u.uBeatFloor.value = bf;
    u.uPulse.value = frame ? frame.beatPulse || 0 : 0;
    u.uPlay.value = this._play;
    this._markerMat.opacity = (0.55 + 0.35 * this._play) * (0.85 + 0.15 * u.uPulse.value);
    this._glowMat.opacity = 0.42 + 0.1 * u.uPulse.value * this._play;
  }

  /** @param {{left:number,right:number,accent:number}} p */
  setPalette(p) {
    this._pal = { ...p };
    this._u.uLeft.value.setHex(p.left);
    this._u.uRight.value.setHex(p.right);
    this._u.uAccent.value.setHex(p.accent);
    this._glowMat.color.setHex(p.accent).lerp(new THREE.Color(0x6080ff), 0.35).multiplyScalar(0.55);
    this._buildMarkers();
  }

  /** @param {boolean} v */
  setVisible(v) { this.group.visible = !!v; }

  /** Free everything (the shared glow texture is kept). */
  dispose() { disposeObject(this.group); this.group.removeFromParent(); }
}
