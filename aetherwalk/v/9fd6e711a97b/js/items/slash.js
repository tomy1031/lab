// js/items/slash.js — 斬撃の見た目。刃が実際に通った道をなぞる「風の帯」、当たった所の切り口、まとめて出す大きな弧。
// 帯は 12 本までを 1 つの頂点バッファに入れ、1 回の描画で済ませる（VR でも軽い）。時間は世界の時計（U.uTime）で進むので、
// 当たりの間やスローのときは斬撃も一緒に止まって見える。
import * as THREE from 'three';
import { U, AW_PARS, AwMaterial, sharedUniforms, FOG_LIGHT_UNIFORMS } from '../world/art.js';

const STRIPS = 12, SEG = 36, V = SEG * 2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _e = new THREE.Vector3(), _t = new THREE.Vector3(), _w = new THREE.Vector3(), _f = new THREE.Vector3();

/** 風の色。tint = 帯の色、core = 刃先の色 */
export const SLASH = {
  wind: { tint: 0x35c8ff, core: 0xe8fdff }, gold: { tint: 0xffa92e, core: 0xfff6d8 }, fire: { tint: 0xff5a1c, core: 0xffe9b0 },
  steel: { tint: 0x7fb4d8, core: 0xffffff }, leaf: { tint: 0x4fe0a0, core: 0xf0ffe8 }, storm: { tint: 0x7a7bff, core: 0xf0f0ff }, rose: { tint: 0xff7ab8, core: 0xfff0f6 },
};

export function createSlash(ctx) {
  const n = STRIPS * V;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 4), col = new Float32Array(n * 3), cor = new Float32Array(n * 3);
  const idx = [];
  for (let s = 0; s < STRIPS; s++) for (let i = 0; i < SEG - 1; i++) { const a = s * V + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const geo = new THREE.BufferGeometry();
  const attr = (arr, k) => new THREE.BufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr(pos, 3));
  geo.setAttribute('aS', attr(uv, 4));        // x: 弧にそった長さ y: 内 0 → 外 1 z: 生まれた時刻 w: 寿命（負 = 突き・切り口）
  geo.setAttribute('aTint', attr(col, 3));
  geo.setAttribute('aCore', attr(cor, 3));
  geo.setIndex(idx);
  const mat = new AwMaterial({
    uniforms: sharedUniforms([...FOG_LIGHT_UNIFORMS, 'uNoiseTex']),
    vertexShader: /* glsl */`
      ${AW_PARS}
      attribute vec4 aS; attribute vec3 aTint, aCore;
      varying vec4 vS; varying vec3 vT, vC;
      void main() {
        vS = aS; vT = aTint; vC = aCore;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AW_PARS}
      uniform sampler2D uNoiseTex; uniform float uHdr;
      varying vec4 vS; varying vec3 vT, vC;
      void main() {
        float life = abs(vS.w);
        float age = clamp((uTime - vS.z) / max(life, 1e-3), 0.0, 1.0);
        if (age >= 1.0) discard;
        float v = vS.y, a, core;
        float fade = 1.0 - age;
        if (vS.w < 0.0) {
          // 突き・切り口：両端が細くとがった光
          float y = abs(v * 2.0 - 1.0), x = vS.x;
          float w = max(sin(x * 3.14159), 0.0) * (1.0 - 0.7 * age);
          a = smoothstep(w, w * 0.1, y) * step(0.001, w);
          core = smoothstep(w * 0.45, 0.0, y);
          fade *= fade;
        } else {
          // 風の筋：弧にそって長くのびる濃淡で、古い所から糸のようにほどけていく
          float n1 = texture2D(uNoiseTex, vec2(vS.x * 0.11 - uTime * 0.12, v * 0.55)).r;
          float n2 = texture2D(uNoiseTex, vec2(vS.x * 0.05 + 0.31, v * 1.9)).g;
          float n = n1 * 0.65 + n2 * 0.35;
          a = smoothstep(0.0, 0.75, v) * smoothstep(1.0, 0.95, v);
          a *= 0.35 + 0.65 * smoothstep(0.25, 0.75, n + v * 0.25);
          a *= smoothstep(age * 1.15 - 0.12, age * 1.15 + 0.12, n * 0.55 + v * 0.5);
          core = smoothstep(0.80, 0.94, v) * smoothstep(1.0, 0.955, v) * (1.0 - age * 0.6);
        }
        vec3 c = (vT * a * (0.55 + 0.9 * fade) + vC * core * 1.7) * fade;
        // 明るい空の前でも帯が消えないよう、少しだけ下の色をおさえる
        gl_FragColor = vec4(c * mix(0.55, 1.0, uHdr), clamp((a * 0.42 + core * 0.7) * fade, 0.0, 0.9) * step(0.001, max(vT.g, vC.g)));
        #include <colorspace_fragment>
        // 画面にじかに描く道（VR）では、光った分だけ下の色もおさえる（水色の板にせず、透ける風のままにする）
        if (uHdr < 0.5) gl_FragColor.a += (1.0 - gl_FragColor.a) * 0.72 * min(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 1.0);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'swing-trail'; mesh.frustumCulled = false; mesh.renderOrder = 45; mesh.visible = false; mesh.userData.noShadow = true;
  ctx.scene.add(mesh);

  const strips = Array.from({ length: STRIPS }, (_, i) => ({ i, n: 0, u: 0, until: -1, live: false, life: 0.3, w: 1, t: new THREE.Color(), c: new THREE.Color(), base: new THREE.Vector3(), side: new THREE.Vector3(), tip: new THREE.Vector3(), tip0: new THREE.Vector3(), k: 0, wide: 0, dir: new THREE.Vector3(), len: 0, last: 0, gain: 1 }));
  let head = 0, dirty = false;
  const now = () => U.uTime.value;
  // 時間がゆっくり流れる技のあいだは、帯だけがいつまでも残らないよう、寿命も同じだけ縮める
  const slowK = () => { const A = ctx.items?.arts; return A && (A.storm > 0 || A.flurryT > 0) ? Math.max(0.12, ctx.clock.slow || 1) : 1; };

  function take() {
    for (let k = 0; k < STRIPS; k++) { const s = strips[(head + k) % STRIPS]; if (!s.live && s.until < now()) { head = (s.i + 1) % STRIPS; return s; } }
    let best = null;
    for (const s of strips) if (!s.live && (!best || s.until < best.until)) best = s;
    if (!best) best = strips[head];
    head = (best.i + 1) % STRIPS;
    return best;
  }
  function setCol(s, style, gain) {
    const st = typeof style === 'string' ? SLASH[style] || SLASH.wind : style || SLASH.wind;
    s.t.set(st.tint).multiplyScalar(gain); s.c.set(st.core).multiplyScalar(gain); s.gain = gain;
  }
  function writeRow(s, k, p0, p1, u, birth, life) {
    for (let j = 0; j < 2; j++) {
      const i = s.i * V + k * 2 + j, p = j ? p1 : p0;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      uv[i * 4] = u; uv[i * 4 + 1] = j; uv[i * 4 + 2] = birth; uv[i * 4 + 3] = life;
      col[i * 3] = s.t.r; col[i * 3 + 1] = s.t.g; col[i * 3 + 2] = s.t.b;
      cor[i * 3] = s.c.r; cor[i * 3 + 1] = s.c.g; cor[i * 3 + 2] = s.c.b;
    }
  }
  /** 使っていない行は、最後の行に重ねて見えなくする */
  function pad(s, k) {
    const src = (s.i * V + Math.max(0, k - 1) * 2);
    for (let r = k; r < SEG; r++) for (let j = 0; j < 2; j++) {
      const i = s.i * V + r * 2 + j, o = src + 1;
      pos[i * 3] = pos[o * 3]; pos[i * 3 + 1] = pos[o * 3 + 1]; pos[i * 3 + 2] = pos[o * 3 + 2];
      uv[i * 4 + 2] = -1e6; uv[i * 4 + 3] = 0.01;
    }
    dirty = true;
  }

  // ── 刃をなぞる帯：begin → add（毎フレーム）→ end ──
  /** @param o { style, gain, life, inner: 内がわの位置（刃の何割から） , ext: 外へのばす倍率 } */
  function begin(o = {}) {
    const s = take();
    s.live = true; s.n = 0; s.u = 0; s.life = (o.life ?? 0.3) * slowK(); s.inner = o.inner ?? 0.35; s.ext = o.ext ?? 1.15;
    s.until = now() + 9;
    s.wide = o.wide ?? (ctx.flags.xr ? 0.1 : 0.3); s.k = 0; s.side.set(0, 0, 0);
    setCol(s, o.style, o.gain ?? 1);
    return s;
  }
  function put(s, base, dir, len, birth) {
    if (s.n >= SEG) {
      // いっぱいになったら、いちばん古い行を捨ててずらす
      const o = s.i * V;
      pos.copyWithin(o * 3, (o + 2) * 3, (o + V) * 3); uv.copyWithin(o * 4, (o + 2) * 4, (o + V) * 4);
      col.copyWithin(o * 3, (o + 2) * 3, (o + V) * 3); cor.copyWithin(o * 3, (o + 2) * 3, (o + V) * 3);
      s.n = SEG - 1;
    }
    _a.copy(base).addScaledVector(dir, len * s.inner);
    _b.copy(base).addScaledVector(dir, len * s.ext);
    // 目の高さで水平に振ると、帯は真横から見えて線になる。目から見て太さが残るよう、内がわを体の方へひらいて三日月にする
    if (s.n > 0 && s.wide > 0) {
      _e.setFromMatrixPosition(ctx.camera.matrixWorld);
      _t.copy(_b).sub(s.tip); 
      if (_t.lengthSq() > 1e-6) {
        _w.copy(_b).sub(_e).cross(_t).normalize();
        const sg = s.side.lengthSq() > 0 ? _w.dot(s.side) : (_w.dot(_f.copy(base).sub(_b)) || -_w.y);
        if (sg < 0) _w.negate();
        s.side.copy(_w);
      }
      _a.addScaledVector(s.side, s.wide * len * s.k);
    }
    s.tip.copy(_b);
    writeRow(s, s.n, _a, _b, s.u, birth, s.life);
    s.n++;
  }
  function add(s, base, tip) {
    if (!s || !s.live) return;
    const t = now();
    {                                                         // 振り始めと振り終わりは細く、速い所ほど太く
      const sp = s.n ? _e.copy(tip).distanceTo(s.tip0) / Math.max(1e-3, ctx.clock.dt) : 0, want = Math.min(1, Math.max(0, (sp - 2.5) / 9));
      s.k += (want - s.k) * Math.min(1, ctx.clock.dt * 26); s.tip0.copy(tip);
    }
    _d.copy(tip).sub(base);
    const len = _d.length();
    if (len < 0.05) return;
    _d.multiplyScalar(1 / len);
    if (s.n > 0) {
      const ang = Math.acos(Math.min(1, Math.max(-1, s.dir.dot(_d))));
      const move = ang * len + s.base.distanceTo(base);
      if (move < 0.012) return;
      // 間があいたら、向きを球の上で補って、なめらかな弧にする
      const k = Math.min(7, Math.floor(ang / 0.1));
      if (k > 0) {
        _q.setFromUnitVectors(s.dir, _d);
        for (let i = 1; i <= k; i++) {
          const f = i / (k + 1);
          _q2.identity().slerp(_q, f);
          _c.copy(s.dir).applyQuaternion(_q2);
          const bx = s.base.x + (base.x - s.base.x) * f, by = s.base.y + (base.y - s.base.y) * f, bz = s.base.z + (base.z - s.base.z) * f;
          s.u += move / (k + 1);
          put(s, _tmpV.set(bx, by, bz), _c, s.len + (len - s.len) * f, s.last + (t - s.last) * f);
        }
        s.u += move / (k + 1);
      } else s.u += move;
    }
    put(s, base, _d, len, t);
    s.base.copy(base); s.dir.copy(_d); s.len = len; s.last = t;
    pad(s, s.n);
  }
  const _tmpV = new THREE.Vector3();
  function end(s) { if (s && s.live) { s.live = false; s.until = now() + s.life + 0.05; if (s.n < 2) pad(s, 0); } }

  // ── まとめて出す弧（回転斬り・必殺・衝撃）──
  /** center のまわりを、from の向きから axis まわりに angle 回る弧。sweep 秒かけて伸びる */
  function arc(center, from, axis, angle, r0, r1, o = {}) {
    const K = slowK(), s = take(), t = now() + (o.delay ?? 0) * K, life = (o.life ?? 0.4) * K, sweep = (o.sweep ?? 0.12) * K;
    setCol(s, o.style, o.gain ?? 1);
    const seg = Math.min(SEG, Math.max(8, Math.ceil(Math.abs(angle) / 0.11)));
    const grow = o.grow ?? 1, rise = o.rise ?? 0;
    for (let i = 0; i < seg; i++) {
      const f = i / (seg - 1);
      _d.copy(from).applyAxisAngle(axis, angle * f);
      const k = 1 + (grow - 1) * f, y = rise * f;
      _a.copy(center).addScaledVector(_d, r0 * k); _a.y += y;
      _b.copy(center).addScaledVector(_d, r1 * k); _b.y += y;
      writeRow(s, i, _a, _b, f * Math.abs(angle) * r1, t + sweep * f, life);
    }
    pad(s, seg);
    s.live = false; s.until = t + sweep + life + 0.05;
    return s;
  }
  /** a から b へ走る、両端のとがった光（突き・切り口）。width は太さの半分 */
  function line(a, b, width, o = {}) {
    const K = slowK(), s = take(), t = now() + (o.delay ?? 0) * K, life = (o.life ?? 0.2) * K;
    setCol(s, o.style, o.gain ?? 1.3);
    _c.setFromMatrixPosition(ctx.camera.matrixWorld);
    _d.copy(b).sub(a);
    const seg = 14;
    _tmpV.copy(a).add(b).multiplyScalar(0.5).sub(_c).cross(_d);
    if (_tmpV.lengthSq() < 1e-8) _tmpV.set(0, 1, 0);
    _tmpV.normalize().multiplyScalar(width);
    for (let i = 0; i < seg; i++) {
      const f = i / (seg - 1);
      _a.copy(a).addScaledVector(_d, f).sub(_tmpV);
      _b.copy(a).addScaledVector(_d, f).add(_tmpV);
      writeRow(s, i, _a, _b, f, t + (o.sweep ?? 0) * f, -life);
    }
    pad(s, seg);
    s.live = false; s.until = t + life + (o.sweep ?? 0) + 0.05;
    return s;
  }

  function update() {
    let any = false;
    const t = now();
    for (const s of strips) if (s.live || s.until > t) { any = true; break; }
    mesh.visible = any;
    if (dirty) { for (const k of ['position', 'aS', 'aTint', 'aCore']) geo.attributes[k].needsUpdate = true; dirty = false; }
  }
  return { begin, add, end, arc, line, update, mesh, get active() { return mesh.visible; } };
}
