// js/core/post.js — PC だけで使う仕上げの描画。
//  HDR で描く → 物のすきまの陰（SSAO）→ 明るい所のにじみ → 太陽の光の筋 → トーンカーブと色の仕上げ。
// VR は両目ぶんの描画で手いっぱいなので通らない（素材ごとの仕上げ awGrade をそのまま使う）。
import * as THREE from 'three';
import { GFX, pixelRatio } from './gfx.js';
import { U } from '../world/art.js';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const MIPS = 6;

export function createPost(ctx) {
  const { renderer } = ctx;
  const want = GFX.post;
  const state = { hurt: 0, low: 0, memory: 0, focus: 0, focusDist: 3, flash: 0, exposure: 1, wind: 0 };   // ゲームから動かす効果
  const api = { enabled: want, fx: state, get active() { return api.enabled && !renderer.xr.isPresenting; }, render, scale: 1, governor: true, rays: GFX.rays, ssao: GFX.ssao };
  if (!want) return api;

  const HF = THREE.HalfFloatType;
  const rtOpt = { type: HF, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, depthBuffer: true, samples: GFX.msaa });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  main.depthTexture.minFilter = main.depthTexture.magFilter = THREE.NearestFilter;
  const ao0 = new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, type: THREE.UnsignedByteType }), ao1 = ao0.clone();
  const down = [], up = [];
  for (let i = 0; i < MIPS; i++) { down.push(new THREE.WebGLRenderTarget(4, 4, rtOpt)); if (i < MIPS - 1) up.push(new THREE.WebGLRenderTarget(4, 4, rtOpt)); }
  const ray0 = new THREE.WebGLRenderTarget(4, 4, rtOpt), ray1 = ray0.clone();

  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; quadScene.add(quad); quadScene.matrixWorldAutoUpdate = false;
  const mk = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
  const tx = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });

  // ── すきまの陰 ──
  const proj = { value: new THREE.Vector4() }, nf = { value: new THREE.Vector2(0.08, 3000) };
  const DEPTH = /* glsl */`
    uniform highp sampler2D tDepth; uniform vec4 uProj; uniform vec2 uNF;
    float viewZ(vec2 uv) { float d = texture2D(tDepth, uv).r; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
    vec3 viewP(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uProj.xy * z, -z); }`;
  const aoMat = mk({ tDepth: tx(), uProj: proj, uNF: nf, uPx: v2(), uRad: { value: 1 } }, /* glsl */`
    varying vec2 vUv; uniform vec2 uPx; uniform float uRad; ${DEPTH}
    void main() {
      float z = viewZ(vUv);
      if (z > 140.0) { gl_FragColor = vec4(1.0); return; }
      vec3 P = viewP(vUv, z);
      vec2 e = uPx;
      float zl = viewZ(vUv - vec2(e.x, 0.0)), zr = viewZ(vUv + vec2(e.x, 0.0)), zd = viewZ(vUv - vec2(0.0, e.y)), zu = viewZ(vUv + vec2(0.0, e.y));
      vec3 dx = abs(zl - z) < abs(zr - z) ? P - viewP(vUv - vec2(e.x, 0.0), zl) : viewP(vUv + vec2(e.x, 0.0), zr) - P;
      vec3 dy = abs(zd - z) < abs(zu - z) ? P - viewP(vUv - vec2(0.0, e.y), zd) : viewP(vUv + vec2(0.0, e.y), zu) - P;
      vec3 N = normalize(cross(dx, dy));
      // 遠いほど広い範囲を見る（木立や岩のかたまりの陰が残る）
      float R = mix(0.45, 3.2, smoothstep(2.0, 60.0, z));
      float rs = min(R / (z * uProj.y * 2.0), 0.16);
      float phi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
      float s = 0.0;
      for (int i = 0; i < 12; i++) {
        float a = (float(i) + 0.5) / 12.0, t = phi + float(i) * 2.399963;
        vec2 uv = vUv + vec2(cos(t) * uProj.y / uProj.x, sin(t)) * (rs * sqrt(a));
        vec3 v = viewP(uv, viewZ(uv)) - P;
        float vv = dot(v, v);
        float f = max(R * R - vv, 0.0) / (R * R);
        s += f * f * max(dot(v, N) - 0.012 * z * 0.12 - 0.015, 0.0) / (vv + 0.02 * R);
      }
      float ao = max(0.0, 1.0 - s * R * 0.34);
      gl_FragColor = vec4(mix(ao, 1.0, smoothstep(80.0, 140.0, z)), 0.0, 0.0, 1.0);
    }`);
  const aoBlur = mk({ tMap: tx(), tDepth: tx(), uProj: proj, uNF: nf, uDir: v2() }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uDir; ${DEPTH}
    void main() {
      float z = viewZ(vUv), s = 0.0, w = 0.0;
      for (int i = -3; i <= 3; i++) {
        vec2 uv = vUv + uDir * float(i);
        float k = exp(-float(i * i) * 0.16) * max(0.0, 1.0 - abs(viewZ(uv) - z) / (0.04 * z + 0.12));
        s += texture2D(tMap, uv).r * k; w += k;
      }
      gl_FragColor = vec4(w > 0.0 ? s / w : 1.0, 0.0, 0.0, 1.0);
    }`);

  // ── にじみ：半分ずつ縮めて、広げながら足す ──
  const downMat = mk({ tMap: tx(), uPx: v2(), uFirst: { value: 0 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform float uFirst;
    vec3 S(vec2 o) { return min(texture2D(tMap, vUv + o * uPx).rgb, vec3(24.0)); }
    float K(vec3 c) { return uFirst > 0.5 ? 1.0 / (1.0 + max(c.r, max(c.g, c.b))) : 1.0; }   // 点の光のちらつきをおさえる
    void main() {
      vec3 a = S(vec2(-1.0, -1.0)), b = S(vec2(1.0, -1.0)), c = S(vec2(-1.0, 1.0)), d = S(vec2(1.0, 1.0));
      vec3 e = S(vec2(-2.0, -2.0)), f = S(vec2(0.0, -2.0)), g = S(vec2(2.0, -2.0)), h = S(vec2(-2.0, 0.0)), i = S(vec2(0.0)), j = S(vec2(2.0, 0.0)), k = S(vec2(-2.0, 2.0)), l = S(vec2(0.0, 2.0)), m = S(vec2(2.0, 2.0));
      vec3 q0 = (a + b + c + d) * 0.25, q1 = (e + f + h + i) * 0.25, q2 = (f + g + i + j) * 0.25, q3 = (h + i + k + l) * 0.25, q4 = (i + j + l + m) * 0.25;
      float w0 = K(q0) * 0.5, w1 = K(q1) * 0.125, w2 = K(q2) * 0.125, w3 = K(q3) * 0.125, w4 = K(q4) * 0.125;
      gl_FragColor = vec4(max((q0 * w0 + q1 * w1 + q2 * w2 + q3 * w3 + q4 * w4) / (w0 + w1 + w2 + w3 + w4), 0.0), 1.0);
    }`);
  const upMat = mk({ tLow: tx(), tMap: tx(), uPx: v2(), uK: { value: 0.5 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tLow, tMap; uniform vec2 uPx; uniform float uK;
    void main() {
      vec2 p = uPx; vec3 s = texture2D(tLow, vUv).rgb * 4.0;
      s += (texture2D(tLow, vUv + vec2(p.x, 0.0)).rgb + texture2D(tLow, vUv - vec2(p.x, 0.0)).rgb + texture2D(tLow, vUv + vec2(0.0, p.y)).rgb + texture2D(tLow, vUv - vec2(0.0, p.y)).rgb) * 2.0;
      s += texture2D(tLow, vUv + p).rgb + texture2D(tLow, vUv - p).rgb + texture2D(tLow, vUv + vec2(p.x, -p.y)).rgb + texture2D(tLow, vUv + vec2(-p.x, p.y)).rgb;
      gl_FragColor = vec4(mix(texture2D(tMap, vUv).rgb, s / 16.0, uK), 1.0);
    }`);

  // ── 光の筋：太陽のまわりの明るい空だけを残し、太陽から外へ流す ──
  const rayMask = mk({ tMap: tx(), tDepth: tx(), uSun: { value: new THREE.Vector3() }, uAsp: { value: 1 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tMap; uniform highp sampler2D tDepth; uniform vec3 uSun; uniform float uAsp;
    void main() {
      float sky = step(0.99999, texture2D(tDepth, vUv).r);
      vec2 d = (vUv - uSun.xy) * vec2(uAsp, 1.0);
      float r = length(d);
      vec3 c = min(texture2D(tMap, vUv).rgb, vec3(3.0));
      float l = dot(c, vec3(0.3, 0.55, 0.15));
      gl_FragColor = vec4(c * smoothstep(0.35, 1.3, l) * sky * smoothstep(0.85, 0.0, r), 1.0);
    }`);
  const rayBlur = mk({ tMap: tx(), uSun: { value: new THREE.Vector3() }, uStep: { value: 0.06 } }, /* glsl */`
    varying vec2 vUv; uniform sampler2D tMap; uniform vec3 uSun; uniform float uStep;
    void main() {
      vec2 d = (uSun.xy - vUv) * uStep; vec2 uv = vUv; vec3 s = vec3(0.0); float w = 1.0, t = 0.0;
      uv += d * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.7;
      for (int i = 0; i < 14; i++) { s += texture2D(tMap, uv).rgb * w; t += w; w *= 0.93; uv += d; }
      gl_FragColor = vec4(s / t, 1.0);
    }`);

  // ── 合成 ──
  const cu = {
    tMap: tx(), tAo: tx(), tBloom: tx(), tRay: tx(), tB1: tx(), tB2: tx(), tDepth: tx(), uProj: proj, uNF: nf,
    uK: { value: new THREE.Vector4(1, 0, 1, 1) },      // x: 陰 y: 光の筋 z: 露出 w: 彩度
    uFx: { value: new THREE.Vector4() },               // x: 被弾 y: 瀕死 z: 記憶 w: 白
    uDof: { value: new THREE.Vector4(0, 3, 0, 0) },    // x: 強さ y: ピントの距離
    uRayCol: { value: new THREE.Color() }, uShadowTint: { value: new THREE.Color() }, uHiTint: { value: new THREE.Color() },
    uTime: U.uTime, uSeed: { value: 0 }, uAsp: { value: 1 },
  };
  const compMat = mk(cu, /* glsl */`
    varying vec2 vUv;
    uniform sampler2D tMap, tAo, tBloom, tRay, tB1, tB2; uniform vec4 uK, uFx, uDof; uniform vec3 uRayCol, uShadowTint, uHiTint; uniform float uTime, uSeed, uAsp;
    ${DEPTH}
    // 明部をやわらかく丸め、暗部に少しだけ締まりを残す曲線（まん中はまっすぐ）
    vec3 curve(vec3 x) {
      const float P = 1.0, a = 1.02, m = 0.2, l = 0.36, c = 1.22;
      const float l0 = ((P - m) * l) / a, S0 = m + l0, S1 = m + a * l0, C2 = (a * P) / (P - S1), CP = -C2 / P;
      vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(m + l0, x), w1 = 1.0 - w0 - w2;
      vec3 T = m * pow(max(x, 0.0) / m, vec3(c)), S = P - (P - S1) * exp(CP * (x - S0)), L = m + a * (x - m);
      return T * w0 + L * w1 + S * w2;
    }
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb;
      float z = 1000.0;
      #ifdef AO
        float ao = texture2D(tAo, vUv).r;
        z = viewZ(vUv);
        // 霞んだ遠くと、明るく光っているものには陰をのせない
        float lum0 = dot(c, vec3(0.3, 0.55, 0.15));
        ao = mix(1.0, ao, uK.x * smoothstep(1.6, 0.8, lum0));
        c *= mix(vec3(ao), vec3(1.0), (1.0 - ao) * vec3(0.0, 0.04, 0.14));
      #endif
      if (uDof.x > 0.01) {
        z = viewZ(vUv);
        float k = clamp((z - uDof.y * 1.35) / (uDof.y * 2.2), 0.0, 1.0) * uDof.x;
        c = mix(c, mix(texture2D(tB1, vUv).rgb, texture2D(tB2, vUv).rgb, smoothstep(0.4, 1.0, k)), smoothstep(0.0, 0.35, k));
      }
      vec3 bl = texture2D(tBloom, vUv).rgb;
      c = mix(c, bl, 0.075 + 0.09 * uFx.z);
      c += max(bl - 0.95, 0.0) * 0.35;
      c += texture2D(tRay, vUv).rgb * uRayCol * uK.y;
      c *= uK.z;
      // 色の仕上げ：陰は青く、日なたは暖かく
      float l = dot(c, vec3(0.3, 0.55, 0.15));
      c *= mix(uShadowTint, uHiTint, smoothstep(0.02, 0.62, l));
      c = curve(c);
      float g = dot(c, vec3(0.3, 0.55, 0.15));
      c = mix(vec3(g), c, uK.w * (1.0 - 0.45 * uFx.y));
      // 記憶：淡い金の光につつまれる
      c = mix(c, vec3(g) * vec3(1.12, 1.0, 0.82) + vec3(0.05, 0.035, 0.01), uFx.z * 0.26);
      vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAsp, 0.35), 1.0);
      float v = dot(q, q);
      c *= 1.0 - v * (0.34 + 0.3 * uFx.z);
      // 被弾・瀕死：画面の縁だけに赤をにじませる
      float ed = smoothstep(0.16, 0.62, v * 1.7);
      c = mix(c, vec3(0.62, 0.03, 0.06), ed * clamp(uFx.x * 0.85 + uFx.y * (0.34 + 0.12 * sin(uTime * 5.2)), 0.0, 0.9));
      c = mix(c, vec3(1.0, 0.985, 0.93), clamp(uFx.w, 0.0, 1.0));
      // sRGB へ。色の段差を消す細かなざらつき
      c = clamp(c, 0.0, 1.0);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      float n = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(c + n * 0.012, 1.0);
    }`, GFX.ssao ? { AO: 1 } : {});

  const size = new THREE.Vector2();
  let W = 0, H = 0;
  function resize() {
    renderer.getDrawingBufferSize(size);
    const cap = GFX.tier === 'high' ? 4.2e6 : 2.6e6;
    const k = Math.min(1, Math.sqrt(cap / Math.max(1, size.x * size.y))) * api.scale;
    const w = Math.max(16, Math.round(size.x * k)), h = Math.max(16, Math.round(size.y * k));
    if (w === W && h === H) return;
    W = w; H = h;
    main.setSize(w, h);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    ao0.setSize(hw, hh); ao1.setSize(hw, hh);
    for (let i = 0; i < MIPS; i++) { const a = Math.max(2, w >> (i + 1)), b = Math.max(2, h >> (i + 1)); down[i].setSize(a, b); if (i < MIPS - 1) up[i].setSize(a, b); }
    ray0.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); ray1.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
  }
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }

  const sunV = new THREE.Vector3(), fwd = new THREE.Vector3();
  let rayK = 0;
  function render(scene, camera, dt) {
    resize();
    const info = renderer.info, ar = info.autoReset;
    info.autoReset = false; info.reset();
    U.uGradeK.value = 0; U.uHdr.value = 1;
    const vh = U.uVH.value; U.uVH.value = H;
    renderer.setRenderTarget(main);
    renderer.render(scene, camera);
    U.uGradeK.value = 1; U.uHdr.value = 0; U.uVH.value = vh;
    const auto = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;

    const e = camera.projectionMatrix.elements;
    proj.value.set(1 / e[0], 1 / e[5], 0, 0); nf.value.set(camera.near, camera.far);
    // 陰
    if (GFX.ssao) {
      const on = api.ssao;
      cu.uK.value.x = on ? 0.95 : 0;
      if (on) {
        aoMat.uniforms.tDepth.value = main.depthTexture; aoMat.uniforms.uPx.value.set(1 / W, 1 / H);
        pass(aoMat, ao0);
        aoBlur.uniforms.tDepth.value = main.depthTexture;
        aoBlur.uniforms.tMap.value = ao0.texture; aoBlur.uniforms.uDir.value.set(2 / W, 0); pass(aoBlur, ao1);
        aoBlur.uniforms.tMap.value = ao1.texture; aoBlur.uniforms.uDir.value.set(0, 2 / H); pass(aoBlur, ao0);
      }
      cu.tAo.value = ao0.texture;
    }
    // にじみ
    let src = main;
    for (let i = 0; i < MIPS; i++) {
      downMat.uniforms.tMap.value = src.texture; downMat.uniforms.uPx.value.set(1 / src.width, 1 / src.height); downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
      pass(downMat, down[i]); src = down[i];
    }
    let low = down[MIPS - 1];
    for (let i = MIPS - 2; i >= 0; i--) {
      upMat.uniforms.tLow.value = low.texture; upMat.uniforms.tMap.value = down[i].texture; upMat.uniforms.uPx.value.set(1 / low.width, 1 / low.height); upMat.uniforms.uK.value = i === 0 ? 0.72 : 0.6;
      pass(upMat, up[i]); low = up[i];
    }
    // 光の筋
    camera.getWorldDirection(fwd);
    const face = fwd.dot(U.uGlowDir.value), glow = U.uSkyP.value.w * (1 - U.uFogP.value.z * 0.8);
    let k = 0;
    if (api.rays && face > 0.15 && glow > 0.02) {
      sunV.copy(U.uGlowDir.value).multiplyScalar(1000).add(camera.getWorldPosition(new THREE.Vector3())).project(camera);
      const sx = sunV.x * 0.5 + 0.5, sy = sunV.y * 0.5 + 0.5;
      k = Math.min(1, (face - 0.15) * 2.2) * glow * Math.max(0, 1 - Math.max(0, Math.hypot(sx - 0.5, sy - 0.5) - 0.75) * 1.6);
      if (k > 0.01) {
        rayMask.uniforms.tMap.value = down[0].texture; rayMask.uniforms.tDepth.value = main.depthTexture; rayMask.uniforms.uSun.value.set(sx, sy, 0); rayMask.uniforms.uAsp.value = W / H;
        pass(rayMask, ray0);
        rayBlur.uniforms.uSun.value.set(sx, sy, 0);
        rayBlur.uniforms.tMap.value = ray0.texture; rayBlur.uniforms.uStep.value = 0.052; pass(rayBlur, ray1);
        rayBlur.uniforms.tMap.value = ray1.texture; rayBlur.uniforms.uStep.value = 0.012; pass(rayBlur, ray0);
      }
    }
    rayK = k;
    // 合成
    const n = U.uFogP.value.z;
    cu.tMap.value = main.texture; cu.tBloom.value = up[0].texture; cu.tRay.value = ray0.texture; cu.tB1.value = down[1].texture; cu.tB2.value = up[2].texture; cu.tDepth.value = main.depthTexture;
    cu.uK.value.y = rayK * 0.62; cu.uK.value.z = 1.12 * state.exposure * (1 + n * 0.12); cu.uK.value.w = 1.06 - n * 0.1;
    cu.uRayCol.value.copy(U.uSunDiscCol.value);
    cu.uShadowTint.value.setRGB(0.93, 0.985, 1.09); cu.uHiTint.value.setRGB(1.035, 1.005, 0.955);
    cu.uFx.value.set(state.hurt, state.low, state.memory, state.flash);
    cu.uDof.value.set(state.focus, state.focusDist, 0, 0);
    cu.uSeed.value = (cu.uSeed.value + 17.13) % 911; cu.uAsp.value = W / H;
    pass(compMat, null);
    renderer.shadowMap.enabled = auto;
    info.autoReset = ar;
    govern(dt);
  }

  // 重い PC では、解像度 → 陰 → 草と影の順に自動で軽くする（軽くなっても戻さない：行ったり来たりのちらつきを防ぐ）
  let acc = 0, cnt = 0, warm = 0, step = 0;
  function govern() {
    if (!api.governor || GFX.asked || ctx.paused || document.hidden) { acc = cnt = 0; return; }
    const raw = ctx.clock.rawDt;
    warm += raw;
    if (warm < 6 || raw > 0.6) return;
    acc += raw; cnt++;
    if (acc < 2.5) return;
    const ms = (acc / cnt) * 1000; acc = cnt = 0;
    if (ms < 21) return;
    step++;
    if (step <= 2) { api.scale = Math.max(0.6, api.scale * (ms > 33 ? 0.72 : 0.85)); if (!api.enabled && !renderer.xr.isPresenting) { GFX.scale = Math.min(GFX.scale, api.scale); renderer.setPixelRatio(pixelRatio()); renderer.setSize(window.innerWidth, window.innerHeight); } }
    else if (step === 3) { api.ssao = false; api.rays = false; }
    else if (step === 4) ctx.loop.setPerfLevel(1, true);
    else if (step === 5) { ctx.loop.setPerfLevel(2, true); api.enabled = false; }
  }
  return api;
}
