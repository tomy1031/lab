// js/world/art.js — FABLE
// 見た目をそろえる道具：共有 uniform、共通の GLSL（光・霧）、art.material / basic / glow / blobShadow / canvasTexture。
import * as THREE from 'three';
import { GFX } from '../core/gfx.js';

// ── すべての世界のマテリアルが共有する uniform（値は world.update が毎フレーム書く）──
export const U = {
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, -0.5).normalize() },   // 影つけの光（昼は太陽、夜は月）
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uSkyCol: { value: new THREE.Color(0.5, 0.6, 0.8) },
  uGndCol: { value: new THREE.Color(0.3, 0.3, 0.2) },
  uFogCol: { value: new THREE.Color(0.7, 0.8, 0.9) },
  uFogSunCol: { value: new THREE.Color(1, 0.9, 0.8) },
  uGlowDir: { value: new THREE.Vector3(0.3, 0.8, -0.5).normalize() },  // 空でいちばん明るい天体の向き
  uFogP: { value: new THREE.Vector4(1 / (520 * 520), 1 / 90, 0, 0) },  // x: 濃さ(1/D²) y: 高さの減衰 z: 夜 w: 予備
  uTime: { value: 0 },
  uFill: { value: new THREE.Color(0, 0, 0) },                          // 人の顔をおこす、見る側からの弱い光（夜と、物語の場面）
  uVH: { value: 900 },                                                 // 描画バッファの高さ（px）。点の大きさ用
  uWind: { value: new THREE.Vector4(0.8, 0.6, 0.5, 0) },               // xy: 向き z: 強さ w: 位相
  uNoiseTex: { value: null },                                          // R 雲 G 粒 B/A さざ波
  uHeightTex: { value: null },                                         // 高さ（m、half float、801²）
  uColorTex: { value: null },
  uPathTex: { value: null },                                           // 道からの距離（R8、0..1 = 0..16 m）                                          // 地面の色（rgb）＋草の密度（a）
  uCloud: { value: new THREE.Vector4(1 / 420, 0, 0, 0.3) },            // 雲の影：scale, offset, 強さ
  // 空
  uZenith: { value: new THREE.Color(0.1, 0.3, 0.8) },
  uHorizon: { value: new THREE.Color(0.7, 0.85, 0.95) },
  uBand: { value: new THREE.Vector4(0.8, 0.3, 0.5, 0) },
  uSunDiscCol: { value: new THREE.Color(1, 0.95, 0.8) },
  uSkyP: { value: new THREE.Vector4(0, 0, 0, 1) },                     // x: 月か y: 夜 z: オーロラ w: にじみの強さ
  uRingN: { value: new THREE.Vector3(0.25, 0.82, 0.5).normalize() },
  uRingU: { value: new THREE.Vector3(1, 0, 0) },
  uRingCol: { value: new THREE.Color(1, 1, 1) },
  // 仕上げと影（gfx.js の段で決まる）
  uGradeK: { value: 1 },                                               // 1 = 画素ごとに仕上げる（VR・軽い段） 0 = 後処理でまとめて仕上げる
  uHdr: { value: 0 },                                                  // 1 = HDR の道（太陽や光るものを本当に明るく出してよい）
  uShP: { value: new THREE.Vector4(0, 0, 40, 1 / 2048) },              // x: 近い影の強さ y: 島の影の強さ z: 近い影の半径 w: 1/影の絵の大きさ
  uShC: { value: new THREE.Vector3() },                                // 近い影の中心
  uShMat: { value: new THREE.Matrix4() },                              // 世界 → 影の絵
  uShadowMap: { value: null },
  uShadeTex: { value: null },                                          // 島全体の地形の影（R、時刻で描き直す）
  uOccTex: { value: null },                                            // R 木の茂り G くぼみの陰
  uCanopy: { value: new THREE.Vector4(0, 0, 0, 0) },                   // xy: 木の影が落ちるずれ（uv） z: 木の影の強さ w: くぼみの陰の強さ
  uTrailTex: { value: null },                                          // 草の刈りあと・踏みあと（R 刈った量 GB 倒れる向き）
  uTrailP: { value: new THREE.Vector4(0, 0, 1 / 64, 0) },              // xy: 中心 z: 1/幅 w: 使うか
  uActor: { value: new THREE.Vector4(0, -999, 0, 0.9) },               // 足もとの草を分ける人：位置と半径
};

// ── 共通 GLSL：霧と光（頂点・フラグメントのどちらでも使える）──
export const AW_PARS = /* glsl */`
uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol, uFogCol, uFogSunCol, uGlowDir;
uniform vec4 uFogP;
uniform float uTime;
float awVis = 1.0;       // この点に太陽の光が届く量（影を使うシェーダーが、awShade を呼ぶ前に入れる）
vec3 awFogColorDir(vec3 dir) {
  float g = max(dot(dir, uGlowDir), 0.0);
  float g3 = g * g * g;
  return mix(uFogCol, uFogSunCol, g3 * (0.3 + 0.7 * g3));
}
vec4 awFog(vec3 wp) {
  vec3 v = wp - cameraPosition;
  float d = length(v);
  vec3 dir = v / max(d, 1e-3);
  float y0 = max(cameraPosition.y, -2.0) * uFogP.y, y1 = max(wp.y, -2.0) * uFogP.y;
  float dy = y1 - y0;
  float hf = exp(-y0) * (abs(dy) < 0.02 ? 1.0 - dy * 0.5 : (1.0 - exp(-dy)) / dy);
  float a = 1.0 - exp(-d * d * uFogP.x * min(hf, 1.5));
  // 太陽の方角は光が散って早く霞む（空気遠近）
  float g = max(dot(dir, uGlowDir), 0.0);
  a = min(1.0, a + g * g * g * g * (1.0 - exp(-d * 0.0035)) * 0.22 * min(hf, 1.0) * (1.0 - uFogP.z));
  return vec4(awFogColorDir(dir), a);
}
// 光のモデル：巻きこみ拡散＋半球の環境光＋頂点 AO＋逆光の透け＋安い鏡面（Blinn）と空の照り返し＋縁の光
vec3 awShade(vec3 n, vec3 albedo, vec3 vd, float rim, float ao, float trans, float spec, float gloss) {
  float nl = dot(n, uSunDir);
  float ndl = clamp((nl + 0.3) / 1.3, 0.0, 1.0);
  ndl *= ndl * (1.6 - 0.6 * ndl);
  vec3 hemi = mix(uGndCol, uSkyCol, n.y * 0.5 + 0.5) * (0.35 + 0.65 * ao);
  float f = 1.0 - max(dot(n, vd), 0.0);
  float f2 = f * f;
  vec3 sun = uSunCol * awVis;
  vec3 l = hemi + sun * (ndl * (0.55 + 0.45 * ao)) + uSkyCol * (rim * f2 * f * (0.5 + 0.5 * n.y));
  vec3 c = albedo * l;
  if (trans > 0.0) {
    float back = max(dot(vd, -uSunDir), 0.0);
    float t = (back * back * back * 0.9 + max(-nl, 0.0) * 0.35) * trans * (0.4 + 0.6 * ao);
    c += albedo * vec3(1.15, 1.1, 0.55) * sun * t;
  }
  if (spec > 0.0) {
    vec3 h = normalize(uSunDir + vd);
    float s = pow(max(dot(n, h), 0.0), gloss) * (gloss + 8.0) * 0.04;
    c += (sun * s * step(0.0, nl) + uSkyCol * (f2 * f2 * 0.6)) * (spec * ao);
  }
  return c;
}
vec3 awLight(vec3 n, vec3 albedo, vec3 viewDir, float rim) {
  return awShade(n, albedo, viewDir, rim, 1.0, 0.0, 0.0, 16.0);
}
`;

// 島全体の影：地形が落とす影（uShadeTex）と、木の茂りが落とす影・くぼみの陰（uOccTex）。頂点でも画素でも使える
export const AW_SHADE = /* glsl */`
uniform vec4 uShP, uCanopy;
uniform sampler2D uShadeTex, uOccTex;
float awHill(vec3 wp) { return mix(1.0, texture2D(uShadeTex, (wp.xz + 800.0) / 1600.0).r, uShP.y); }
// x: 太陽の光が届く量 y: 環境光が届く量
vec2 awGroundOcc(vec3 wp) {
  vec2 uv = (wp.xz + 800.0) / 1600.0;
  float c = texture2D(uOccTex, uv + uCanopy.xy).r;
  vec2 o = texture2D(uOccTex, uv).rg;
  return vec2(1.0 - c * uCanopy.z, (1.0 - o.r * 0.34 * uShP.y) * (1.0 - o.g * uCanopy.w));
}
`;
// 近い影：太陽から見た深さの絵。画素だけで使う（影のない段では 1 を返すだけ）
export const AW_NEAR = /* glsl */`
#ifdef AW_SH
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShMat;
uniform vec3 uShC;
float awShTap(vec3 q) { return texture(uShadowMap, q); }
// 5×5 の三角の重み（9 回の読み取り）で、ふちをやわらかくする
float awNearSun(vec3 wp, vec3 n) {
  if (uShP.x < 0.01) return 1.0;
  vec3 rel = wp - uShC;
  float edge = max(length(rel.xz) / uShP.z, 0.0);
  if (edge > 1.0) return 1.0;
  float slope = 1.0 - clamp(dot(n, uSunDir), 0.0, 1.0);
  vec4 sp = uShMat * vec4(wp + n * (0.03 + 0.09 * slope) + uSunDir * 0.03, 1.0);
  vec3 p = sp.xyz / sp.w;
  float ts = uShP.w, sz = 1.0 / ts;
  vec2 uv = p.xy * sz, b = floor(uv + 0.5), st = uv + 0.5 - b;
  b = (b - 0.5) * ts;
  float s = st.x, t = st.y;
  float uw0 = 4.0 - 3.0 * s, uw1 = 7.0, uw2 = 1.0 + 3.0 * s;
  float u0 = (3.0 - 2.0 * s) / uw0 - 2.0, u1 = (3.0 + s) / uw1, u2 = s / uw2 + 2.0;
  float vw0 = 4.0 - 3.0 * t, vw1 = 7.0, vw2 = 1.0 + 3.0 * t;
  float v0 = (3.0 - 2.0 * t) / vw0 - 2.0, v1 = (3.0 + t) / vw1, v2 = t / vw2 + 2.0;
  float z = p.z - 0.0004;
  float r = uw0 * vw0 * awShTap(vec3(b + vec2(u0, v0) * ts, z)) + uw1 * vw0 * awShTap(vec3(b + vec2(u1, v0) * ts, z)) + uw2 * vw0 * awShTap(vec3(b + vec2(u2, v0) * ts, z))
    + uw0 * vw1 * awShTap(vec3(b + vec2(u0, v1) * ts, z)) + uw1 * vw1 * awShTap(vec3(b + vec2(u1, v1) * ts, z)) + uw2 * vw1 * awShTap(vec3(b + vec2(u2, v1) * ts, z))
    + uw0 * vw2 * awShTap(vec3(b + vec2(u0, v2) * ts, z)) + uw1 * vw2 * awShTap(vec3(b + vec2(u1, v2) * ts, z)) + uw2 * vw2 * awShTap(vec3(b + vec2(u2, v2) * ts, z));
  return mix(1.0, r / 144.0, uShP.x * smoothstep(1.0, 0.82, edge));
}
// 1 回だけ読む軽い版（草の頂点で使う）
float awNearSun1(vec3 wp) {
  if (uShP.x < 0.01) return 1.0;
  float edge = length(wp.xz - uShC.xz) / uShP.z;
  if (edge > 1.0) return 1.0;
  vec3 p = (uShMat * vec4(wp + uSunDir * 0.06, 1.0)).xyz;
  return mix(1.0, awShTap(vec3(p.xy, p.z - 0.0006)), uShP.x * smoothstep(1.0, 0.82, edge));
}
// 近い影が効いている割合（効いている所では、茂りの影の絵を弱める）
float awNearK(vec3 wp) { return uShP.x * smoothstep(1.0, 0.82, length(wp.xz - uShC.xz) / uShP.z); }
#else
float awNearSun(vec3 wp, vec3 n) { return 1.0; }
float awNearSun1(vec3 wp) { return 1.0; }
float awNearK(vec3 wp) { return 0.0; }
#endif
`;

// 仕上げ：フィルム調のトーンカーブ（明部をやわらかく丸める）＋わずかな S 字＋彩度。AwMaterial が colorspace の直前に自動で入れる
export const AW_GRADE = /* glsl */`
uniform float uGradeK;
vec3 awGrade(vec3 c) {
  if (uGradeK < 0.5) return max(c, 0.0);
  c *= 1.1;
  vec3 x = max(c - 0.5, 0.0);
  c = min(c, 0.5) + x / (1.0 + x * 1.35);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(vec3(l), c, 1.07);
  return max(c, 0.0);
}
`;

const LIT_VERT = /* glsl */`
${AW_PARS}
${AW_SHADE}
#ifdef USE_SKINNING
#include <common>
#include <skinning_pars_vertex>
#endif
#ifdef AW_CLOTH
uniform vec3 uCloth;    // x: ゆれ始める高さ y: すその高さ z: ゆれ幅
#endif
uniform vec3 uColor;
uniform float uFogMul;
varying vec4 vCol;      // rgb: 色 a: AO（頂点色の 4 成分目。なければ 1）
varying vec4 vFog;
varying vec3 vWp;
varying vec3 vN;
varying float vHill;
#ifdef AW_MAP
varying vec2 vUv;
#endif
void main() {
  vec3 n = normal;
  #ifdef USE_SKINNING
    #include <skinbase_vertex>
    vec3 objectNormal = normal;
    #include <skinnormal_vertex>
    n = objectNormal;
    vec3 transformed = position;
    #include <skinning_vertex>
    vec4 lp = vec4(transformed, 1.0);
  #else
    vec4 lp = vec4(position, 1.0);
  #endif
  #ifdef AW_CLOTH
  {
    // 布：上は体にとめられ、すそへ行くほど風になびく
    float cw = clamp((uCloth.x - position.y) / (uCloth.x - uCloth.y), 0.0, 1.3); cw *= cw;
    vec3 cb = vec3(modelMatrix[3][0], 0.0, modelMatrix[3][2]);
    float ct = uTime * 2.6 + position.y * 3.4 + cb.x * 0.7 + cb.z * 0.9;
    vec3 co = vec3(sin(ct + position.z * 3.0) + 0.5 * sin(ct * 2.3 + position.x * 5.0), 0.35 * sin(ct * 1.7 + position.x * 4.0), 0.7 + cos(ct * 0.9 + position.x * 3.0) + 0.4 * sin(ct * 2.9 + position.z * 6.0));
    lp.xyz += co * cw * uCloth.z;
    n = normalize(n + vec3(cos(ct + position.z * 3.0), 0.0, -sin(ct * 0.9 + position.x * 3.0)) * cw * 0.35);
  }
  #endif
  #ifdef USE_INSTANCING
    lp = instanceMatrix * lp;
    n = mat3(instanceMatrix) * n;
  #endif
  vec4 wp = modelMatrix * lp;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #ifdef AW_MAP
    vUv = uv;
  #endif
  vec4 alb = vec4(uColor, 1.0);
  #ifdef USE_COLOR_ALPHA
    alb *= color;
  #elif defined(USE_COLOR)
    alb.rgb *= color.rgb;
  #endif
  #ifdef USE_INSTANCING_COLOR
    alb.rgb *= instanceColor.rgb;
  #endif
  vCol = alb; vWp = wp.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  vHill = awHill(wp.xyz);
  vFog = awFog(wp.xyz);
  vFog.a *= uFogMul;
}`;
const LIT_FRAG = /* glsl */`
${AW_PARS}
${AW_SHADE}
${AW_NEAR}
uniform vec3 uEmissive;
uniform float uRim, uOpacity, uSpec, uGloss, uTrans, uToon, uATest;
uniform vec3 uFill;
varying vec4 vCol;
varying vec4 vFog;
varying vec3 vWp;
varying vec3 vN;
varying float vHill;
#ifdef AW_MAP
uniform sampler2D uMap;
varying vec2 vUv;
#endif
// 人・動物・家の光：明るい面と陰の面をやわらかい段で分け、縁に空の光をのせる（絵の具で塗ったような陰影）
vec3 awFigure(vec3 n, vec3 alb, vec3 vd) {
  float nl = dot(n, uSunDir);
  float k = smoothstep(-0.12, 0.2, nl);
  float lit = k * (0.78 + 0.22 * max(nl, 0.0));
  vec3 hemi = mix(uGndCol * 0.9, uSkyCol, n.y * 0.42 + 0.58);
  float f = 1.0 - max(dot(n, vd), 0.0);
  float edge = smoothstep(0.55, 0.95, f);
  vec3 c = alb * (hemi * 1.08 + uSunCol * lit * awVis);
  // 縁の光：日なた側は太陽、陰側は空
  c += (uSunCol * (0.32 * k * awVis) + uSkyCol * 0.3) * (edge * uRim) * mix(vec3(1.0), alb, 0.55);
  // 光の境目に、ほんの少し暖かい色をにじませる
  c += alb * uFill * (0.3 + 0.7 * max(dot(n, vd), 0.0));
  c += alb * uSunCol * vec3(0.16, 0.05, 0.02) * (smoothstep(-0.25, 0.02, nl) * smoothstep(0.3, 0.05, nl)) * awVis;
  return c;
}
void main() {
  vec3 c = vCol.rgb;
  float al = uOpacity;
  #ifdef AW_MAP
    vec4 tx = texture2D(uMap, vUv);
    c *= tx.rgb;
    al *= tx.a;
  #endif
  if (al < uATest) discard;
  vec3 vd = cameraPosition - vWp;
  #ifdef AW_FLAT
    vec3 n = normalize(cross(dFdx(vWp), dFdy(vWp)));
    if (dot(n, vd) < 0.0) n = -n;
  #else
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
  #endif
  vd = normalize(vd);
  awVis = vHill * awNearSun(vWp, n);
  c = uToon > 0.5 ? awFigure(n, c, vd) : awShade(n, c, vd, uRim, vCol.a, uTrans, uSpec, uGloss);
  c += uEmissive;
  c = mix(c, vFog.rgb, vFog.a);
  gl_FragColor = vec4(c, al);
  #include <colorspace_fragment>
}`;

/** 光を足して重ねるマテリアルの重ね方。PC は HDR の絵に足してから仕上げるが、VR・軽い段は sRGB の画面にじかに足すので、
 *  そのまま足すと明るい空の上で白い塊になる。じかに足す道では、もう明るい所ほど足す量をへらして（スクリーン）色と形を残す。
 *  シェーダーは同じまま、描くときの uHdr で重ね方だけを選ぶ（PC で VR に入っても合う） */
export function glowBlend(m) {
  Object.defineProperty(m, 'blending', { get: () => (U.uHdr.value > 0.5 ? THREE.AdditiveBlending : THREE.CustomBlending), set() {}, enumerable: true, configurable: true });
  m.blendSrc = THREE.OneMinusDstColorFactor; m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.premultipliedAlpha = true; m.userData.glow = true;
  const clone = m.clone;
  m.clone = () => glowBlend(clone.call(m));
  return m;
}

// 共有 uniform を参照のまま持つマテリアル（clone しても時刻の光に従う）
export class AwMaterial extends THREE.ShaderMaterial {
  constructor(params) {
    // 仕上げ（awGrade）を colorspace の直前に入れる。加算など重ねる描画には入れない
    if (params && params.fragmentShader && !params.noGrade && (params.blending === undefined || params.blending === THREE.NormalBlending) && !params.fragmentShader.includes('awGrade(')) {
      params = Object.assign({}, params, { fragmentShader: AW_GRADE + params.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = awGrade(gl_FragColor.rgb);\n#include <colorspace_fragment>') });
    }
    if (params && 'noGrade' in params) { params = Object.assign({}, params); delete params.noGrade; }
    if (params && params.fragmentShader) {
      params = Object.assign({}, params);
      // シェーダーの中で使っている共有 uniform を自動でつなぐ（書き忘れをなくす）
      const src = params.vertexShader + params.fragmentShader, un = params.uniforms = params.uniforms || {};
      for (const k in U) if (!un[k] && src.includes(k)) un[k] = U[k];
      if (GFX.shadow > 0) params.defines = Object.assign({}, params.defines, { AW_SH: 1 });
    }
    super(params);
    this._relink();
  }
  /** 太陽から見た深さを描くための、同じ形・同じ揺れのマテリアル（影の絵に使う） */
  get shadowMaterial() {
    if (this._shadowMat) return this._shadowMat;
    const defines = Object.assign({}, this.defines, { AW_DEPTH: 1 });
    delete defines.AW_SH;
    const leaf = !!defines.AW_LEAF, map = !!defines.AW_MAP && this.uniforms.uATest && this.uniforms.uATest.value > 0;
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms, defines, vertexShader: this.vertexShader, vertexColors: this.vertexColors, side: this.side,
      fragmentShader: leaf
        ? 'uniform sampler2D uLeafTex; varying vec2 vUv; void main() { if (vUv.x > -0.5 && texture2D(uLeafTex, vUv).a < 0.35) discard; gl_FragColor = vec4(1.0); }'
        : map ? 'uniform sampler2D uMap; varying vec2 vUv; void main() { if (texture2D(uMap, vUv).a < 0.4) discard; gl_FragColor = vec4(1.0); }'
          : 'void main() { gl_FragColor = vec4(1.0); }',
    });
    this._shadowMat = m;
    return m;
  }
  _relink() {
    for (const k in this.uniforms) if (U[k]) this.uniforms[k] = U[k];
    const u = this.uniforms;
    if (u.uColor && !Object.getOwnPropertyDescriptor(this, 'color')) {
      Object.defineProperty(this, 'color', { get: () => this.uniforms.uColor.value, set: (v) => { this.uniforms.uColor.value.copy(v); }, enumerable: false, configurable: true });
    }
    if (u.uEmissive && !Object.getOwnPropertyDescriptor(this, 'emissive')) {
      Object.defineProperty(this, 'emissive', { get: () => this.uniforms.uEmissive.value, set: (v) => { this.uniforms.uEmissive.value.copy(v); }, enumerable: false, configurable: true });
    }
  }
  onBeforeRender() {
    const u = this.uniforms.uOpacity;
    if (u) u.value = this.opacity;
  }
  copy(source) {
    // 共有 uniform とテクスチャは複製せず、同じものを指す
    const src = source.uniforms, own = {}, tex = {};
    for (const k in src) { if (U[k] === src[k]) continue; const v = src[k].value; if (v && v.isTexture) tex[k] = { value: v }; else own[k] = src[k]; }
    source.uniforms = own;
    try { super.copy(source); } finally { source.uniforms = src; }
    Object.assign(this.uniforms, tex);
    for (const k in src) if (U[k] === src[k]) this.uniforms[k] = U[k];
    this._relink();
    this.castsShadow = source.castsShadow;
    this._shadowMat = null;
    return this;
  }
}
export function sharedUniforms(names, extra = {}) {
  const o = {};
  for (const n of names) o[n] = U[n];
  return Object.assign(o, extra);
}
export const FOG_LIGHT_UNIFORMS = ['uSunDir', 'uSunCol', 'uSkyCol', 'uGndCol', 'uFogCol', 'uFogSunCol', 'uGlowDir', 'uFogP', 'uTime'];

export function createArt() {
  const palette = {
    gold: 0xffd76a, cyan: 0x7fe9ff, white: 0xfffbe8, danger: 0xff3b5c, ash: 0x6b6770, core: 0xc23bff,
    fireA: 0xffb347, fireB: 0xff6a2b, uiBg: 0x1b2440, uiInk: 0xf4ecd8,
  };
  const cache = new Map();
  const hex = (c) => (c && c.isColor ? c.getHex() : (c | 0));

  // flat: 面で陰影（既定はなめらか）  spec/gloss: 鏡面の強さ 0..1 と鋭さ  translucency: 逆光で透ける量 0..1
  // 頂点色が 4 成分（RGBA）なら a を AO（1 = 明るい）として使う
  function material({ color = 0xffffff, vertexColors = false, flat = false, emissive = 0x000000, rim = 0.25, map = null, side = THREE.FrontSide, fogMul = 1,
    spec = 0, gloss = 24, translucency = 0, cloth = null } = {}) {
    const key = `m|${hex(color)}|${vertexColors}|${flat}|${hex(emissive)}|${rim}|${map ? map.uuid : 0}|${side}|${fogMul}|${spec}|${gloss}|${translucency}|${cloth || ''}`;
    let m = cache.get(key);
    if (m) return m;
    const defines = {};
    if (flat) defines.AW_FLAT = 1;
    if (map) defines.AW_MAP = 1;
    if (cloth) defines.AW_CLOTH = 1;
    m = new AwMaterial({
      uniforms: sharedUniforms(FOG_LIGHT_UNIFORMS, {
        uColor: { value: new THREE.Color(color) }, uEmissive: { value: new THREE.Color(emissive) },
        uRim: { value: rim }, uOpacity: { value: 1 }, uFogMul: { value: fogMul }, uMap: { value: map },
        uSpec: { value: spec }, uGloss: { value: gloss }, uTrans: { value: translucency }, uToon: { value: 0 }, uATest: { value: 0 },
        uCloth: { value: new THREE.Vector3().fromArray(cloth || [1, 0, 0]) },
      }),
      defines, vertexShader: LIT_VERT, fragmentShader: LIT_FRAG, vertexColors, side,
    });
    m.castsShadow = true;
    cache.set(key, m);
    return m;
  }

  // GLB の人・動物・家のマテリアル（骨つきも可）：世界と同じ光・影・霞みで塗る
  function figure({ color = 0xffffff, map = null, emissive = 0x000000, emissiveIntensity = 1, vertexColors = false, transparent = false, opacity = 1,
    alphaTest = 0, side = THREE.FrontSide, rim = 1, toon = 1, flat = false, name = '' } = {}) {
    const m = new AwMaterial({
      uniforms: sharedUniforms(FOG_LIGHT_UNIFORMS, {
        uColor: { value: new THREE.Color(color) }, uEmissive: { value: new THREE.Color(emissive).multiplyScalar(emissiveIntensity) },
        uRim: { value: rim }, uOpacity: { value: opacity }, uFogMul: { value: 1 }, uMap: { value: map },
        uSpec: { value: 0 }, uGloss: { value: 16 }, uTrans: { value: 0 }, uToon: { value: toon }, uATest: { value: alphaTest },
      }),
      defines: Object.assign({}, map ? { AW_MAP: 1 } : {}, flat ? { AW_FLAT: 1 } : {}),
      vertexShader: LIT_VERT, fragmentShader: LIT_FRAG, vertexColors, side, transparent, opacity, depthWrite: !transparent,
    });
    m.name = name;
    m.castsShadow = !transparent;
    return m;
  }

  // MeshBasicMaterial に共通の霧を入れる
  function patchBasic(m, additive, useFog) {
    m.onBeforeCompile = (shader) => {
      for (const n of ['uFogCol', 'uFogSunCol', 'uGlowDir', 'uFogP', 'uSunDir', 'uSunCol', 'uSkyCol', 'uGndCol', 'uTime', 'uGradeK']) shader.uniforms[n] = U[n];
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${AW_PARS}\nvarying vec4 vAwFog;`)
        .replace('#include <fog_vertex>', `
          vec4 awWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            awWp = instanceMatrix * awWp;
          #endif
          awWp = modelMatrix * awWp;
          vAwFog = awFog(awWp.xyz);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vAwFog;' + (additive ? '' : AW_GRADE))
        .replace('#include <colorspace_fragment>', (useFog
          ? (additive ? 'gl_FragColor.rgb *= (1.0 - vAwFog.a);' : 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vAwFog.rgb, vAwFog.a);')
          : '') + (additive ? '' : '\ngl_FragColor.rgb = awGrade(gl_FragColor.rgb);') + '\n#include <colorspace_fragment>');
    };
    m.customProgramCacheKey = () => `awbasic${additive ? 1 : 0}${useFog ? 1 : 0}`;
    const baseClone = m.clone.bind(m);
    m.clone = () => patchBasic(baseClone(), additive, useFog);
    return m;
  }
  function basic({ color = 0xffffff, map = null, transparent = false, additive = false, fog = true, depthWrite, side = THREE.FrontSide, vertexColors = false, opacity = 1 } = {}) {
    if (depthWrite === undefined) depthWrite = !transparent && !additive;
    const key = `b|${hex(color)}|${map ? map.uuid : 0}|${transparent}|${additive}|${fog}|${depthWrite}|${side}|${vertexColors}|${opacity}`;
    let m = cache.get(key);
    if (m) return m;
    m = new THREE.MeshBasicMaterial({
      color, map, transparent: transparent || additive, depthWrite, side, vertexColors, opacity,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
    });
    patchBasic(m, additive, fog);
    if (additive) glowBlend(m);
    cache.set(key, m);
    return m;
  }

  // 加算のにじみ板（いつもカメラを向く）
  const glowGeo = new THREE.PlaneGeometry(2, 2);
  const GLOW_VERT = /* glsl */`
    ${AW_PARS}
    varying vec2 vP; varying float vF;
    void main() {
      vP = position.xy;
      vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float s = length(modelMatrix[0].xyz);
      vec4 mv = viewMatrix * vec4(c, 1.0);
      // 板をカメラの方へ寄せる（地面や壁に切られない）。見かけの大きさは保つ
      float dist = length(mv.xyz);
      float sc = (dist - min(s * 0.85, dist * 0.6)) / max(dist, 1e-3);
      mv.xyz *= sc;
      mv.xy += position.xy * s * sc;
      vF = (1.0 - awFog(c).a * 0.85) * smoothstep(s * 0.45, s * 1.4, dist);   // にじみの中に入ったら消す
      gl_Position = projectionMatrix * mv;
    }`;
  const GLOW_FRAG = /* glsl */`
    uniform vec3 uColor; uniform float uOpacity;
    varying vec2 vP; varying float vF;
    void main() {
      float r = length(vP);
      float a = max(1.0 - r, 0.0);
      a = a * a * (0.6 + 0.9 * a * a);
      gl_FragColor = vec4(uColor * (a * uOpacity * vF), 1.0);
      #include <colorspace_fragment>
    }`;
  function glow({ color = 0xffd76a, size = 0.3, opacity = 1 } = {}) {
    const m = glowBlend(new AwMaterial({
      uniforms: sharedUniforms(['uFogCol', 'uFogSunCol', 'uGlowDir', 'uFogP', 'uSunDir', 'uSunCol', 'uSkyCol', 'uGndCol', 'uTime'], { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } }),
      vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    m.opacity = opacity;
    const mesh = new THREE.Mesh(glowGeo, m);
    mesh.scale.setScalar(size);
    mesh.frustumCulled = false;
    mesh.renderOrder = 20;
    return mesh;
  }

  // 丸い影
  const blobGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const blobMat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vP; void main(){ float r = length(vP); float a = (1.0 - r * r); gl_FragColor = vec4(0.02, 0.03, 0.08, 0.42 * a * a); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  function blobShadow(radius = 0.4) {
    const mesh = new THREE.Mesh(blobGeo, blobMat);
    mesh.scale.setScalar(radius);
    mesh.renderOrder = 2;
    return mesh;
  }

  function canvasTexture(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c2 = cv.getContext('2d');
    if (draw) draw(c2);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }

  return { palette, material, figure, basic, glow, blobShadow, canvasTexture, uniforms: U, glsl: AW_PARS, grade: AW_GRADE };
}
