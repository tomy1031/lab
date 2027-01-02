// js/world/shadows.js — 太陽の影。
//  1) 近い影：太陽から見た深さの絵（three の影の仕組みを使い、自作シェーダーからも同じ絵を読む）
//  2) 島全体の影：高さの絵を太陽の方へたどって作る地形の影（時刻が進んだときだけ描き直す）＋木の茂りとくぼみの陰
import * as THREE from 'three';
import { U } from './art.js';
import { GFX } from '../core/gfx.js';

const HALF = 800;

/** 木の茂り（R）とくぼみの陰（G）を 1 枚の絵に描く。2 m / 画素 */
function occlusionTexture(hf, trees) {
  const N = 800, S = (HALF * 2) / N, d = new Uint8Array(N * N * 2);
  const acc = new Float32Array(N * N);
  for (const t of trees) {
    const r = t.canopyR * (t.kind === 'giant' ? 1.05 : 1.0), cx = (t.x + HALF) / S, cz = (t.z + HALF) / S, rr = r / S + 0.8;
    const x0 = Math.max(0, Math.floor(cx - rr)), x1 = Math.min(N - 1, Math.ceil(cx + rr)), z0 = Math.max(0, Math.floor(cz - rr)), z1 = Math.min(N - 1, Math.ceil(cz + rr));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const q = Math.hypot(x + 0.5 - cx, z + 0.5 - cz) / rr;
      if (q < 1) { const k = z * N + x, v = (1 - q * q * q) * 0.92; acc[k] = acc[k] + v - acc[k] * v; }
    }
  }
  const H = hf.H, GN = Math.round(Math.sqrt(H.length));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    d[k * 2] = acc[k] * 255;
    // くぼみの陰：10 m・24 m まわりの平均より低いほど暗い
    let c = 0;
    const gi = Math.min(GN - 1, i), gj = Math.min(GN - 1, j), h = H[gj * GN + gi];
    if (h > -2) for (const [r, w] of [[4, 0.09], [11, 0.035]]) {
      const a = Math.max(0, gi - r), b = Math.min(GN - 1, gi + r), e = Math.max(0, gj - r), f = Math.min(GN - 1, gj + r);
      const m = (H[gj * GN + a] + H[gj * GN + b] + H[e * GN + gi] + H[f * GN + gi]) * 0.25 - h;
      if (m > 0) c += m * w;
    }
    d[k * 2 + 1] = Math.min(1, c) * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

export function createShadows(env, sunLight) {
  const { renderer, scene } = env.ctx;

  // ── 島全体の地形の影 ──
  const SN = GFX.shade;
  const rt = new THREE.WebGLRenderTarget(SN, SN, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  rt.texture.name = 'aw-shade';
  const hillMat = new THREE.ShaderMaterial({
    uniforms: { uHeightTex: U.uHeightTex, uDir: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform highp sampler2D uHeightTex; uniform vec3 uDir; varying vec2 vUv;
      float H(vec2 p) { return texture2D(uHeightTex, (p + 801.0) / 1602.0).r; }
      void main() {
        vec2 p = vUv * 1600.0 - 800.0;
        float h0 = max(H(p), 0.0) + 0.4;
        vec2 hd = uDir.xz; float hl = max(length(hd), 1e-3); hd /= hl;
        float tanE = uDir.y / hl;
        float vis = 1.0, t = 3.0;
        for (int i = 0; i < 44; i++) {
          float ray = h0 + t * tanE;
          if (ray > 150.0) break;
          float over = H(p + hd * t) - ray;
          vis = min(vis, 0.5 - over / (t * 0.055 + 0.8));      // 遠くの山ほど、ふちがぼける（半影）
          if (vis <= 0.0) break;
          t += 2.2 + t * 0.085;
        }
        vis = clamp(vis, 0.0, 1.0);
        gl_FragColor = vec4(vis * vis * (3.0 - 2.0 * vis), 0.0, 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), hillMat);
  quad.frustumCulled = false; quadScene.add(quad);
  U.uShadeTex.value = rt.texture;
  U.uOccTex.value = occlusionTexture(env.hf, env.flora.trees);
  U.uShP.value.y = 1;
  U.uCanopy.value.set(0, 0, 0.62, 0.55);
  const lastDir = new THREE.Vector3(0, -1, 0);
  const minStep = Math.cos((GFX.software ? 2.5 : 0.35) * Math.PI / 180);
  function hill(dir) {
    if (lastDir.dot(dir) > minStep) return;
    lastDir.copy(dir);
    hillMat.uniforms.uDir.value.copy(dir);
    const prev = renderer.getRenderTarget(), xr = renderer.xr.enabled, sh = renderer.shadowMap.enabled;
    renderer.xr.enabled = false; renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(rt);
    renderer.render(quadScene, quadCam);
    renderer.setRenderTarget(prev);
    renderer.xr.enabled = xr; renderer.shadowMap.enabled = sh;
  }

  // ── 近い影 ──
  const on = GFX.shadow > 0;
  const R = GFX.shadowR, target = sunLight.target;
  const sd = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3(), ay = new THREE.Vector3(), c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), NZ = new THREE.Vector3(0, 0, 1);
  let frame = 0, strength = 1, flagT = 0;
  scene.add(target);
  if (on) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(GFX.shadow, GFX.shadow);
    const cam = sunLight.shadow.camera;
    cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 1; cam.far = 320;
    cam.updateProjectionMatrix();
    sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.04; sunLight.shadow.radius = 1.5;
    U.uShP.value.set(1, 1, R, 1 / GFX.shadow);
    // 日没・夜明けから始めると影の絵がまだ無い。絵が無いまま描くと、影を読む物（木・草・武器）が全部消えるので、空の絵を入れておく
    const blank = new THREE.DepthTexture(1, 1); blank.compareFunction = THREE.LessEqualCompare; blank.minFilter = blank.magFilter = THREE.LinearFilter; blank.needsUpdate = true;
    U.uShadowMap.value = blank;
  }
  // 影を落とすもの：描く側のマテリアルから決める（モジュールごとの書き忘れをなくす）
  const NO = /^(aw-terrain|aw-water|aw-sky|aw-grass|aw-fx|aw-breeze|gale|swing-trail|sword-aura|vignette|center-ring|hud|ui|panel|item-shadows|holster-|grab-aim|warm-|glow|no-shadow|prologue|memory-dome)/;
  function flag(o, skip) {
    if (skip || NO.test(o.name || '') || o.userData.noShadow) return;
    if ((o.isMesh || o.isInstancedMesh) && o.material && !o.userData._sh) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const lit = m.castsShadow === true || ((m.isMeshLambertMaterial || m.isMeshStandardMaterial) && !m.transparent);
      if (lit) {
        o.userData._sh = 1;
        o.castShadow = true;
        o.receiveShadow = !!(m.isMeshLambertMaterial || m.isMeshStandardMaterial);
        if (m.shadowMaterial) o.customDepthMaterial = m.shadowMaterial;
      }
    }
    for (const k of o.children) flag(k, false);
  }

  function update(view) {
    const dir = view.st.lightDir;
    hill(dir);
    // 木の影のずれ：太陽と反対の側へ（低い太陽ほど長い）
    const k = 5.5 / Math.max(dir.y, 0.22) / 1600;
    U.uCanopy.value.x = dir.x * k; U.uCanopy.value.y = dir.z * k;
    U.uCanopy.value.z = 0.62 * (0.25 + 0.75 * view.st.sunVis);
    if (!on) return;
    // 影の絵は three が最初に影を描いたときにできる
    const map = sunLight.shadow.map;
    if (map && map.depthTexture) U.uShadowMap.value = map.depthTexture;
    frame++;
    flagT -= view.dt;
    if (flagT <= 0 || view.jump) { flagT = 0.8; flag(scene, false); }
    // 高い所や室内では影の仕事を休む
    const vis = view.st.sunVis * (env.quality > 1 ? 0 : 1);
    strength += ((vis > 0.05 ? 1 : 0) - strength) * Math.min(1, view.dt * 2 + (view.jump ? 1 : 0));
    U.uShP.value.x = strength * 0.98;
    sunLight.castShadow = strength > 0.02 || !map;
    if (strength <= 0.02 && map) return;
    if (GFX.shadowEvery > 1 && frame % GFX.shadowEvery && !view.jump) return;
    // 影の箱の中心：見ている方の少し先。影の絵の 1 画素に合わせて動かす（ちらつき防止）
    sd.copy(dir);
    const f = R * 0.62, fl = Math.hypot(view.fwd.x, view.fwd.z) || 1;
    c.set(view.cam.x + view.fwd.x / fl * f, 0, view.cam.z + view.fwd.z / fl * f);
    c.y = Math.max(env.hf.heightAt(view.cam.x, view.cam.z), view.cam.y - 26, 0);
    ax.crossVectors(Math.abs(sd.y) > 0.99 ? NZ : UP, sd).normalize(); ay.crossVectors(sd, ax).normalize();
    const px = (R * 2) / GFX.shadow;
    const a = Math.round(c.dot(ax) / px) * px, b = Math.round(c.dot(ay) / px) * px, q = c.dot(sd);
    c.set(0, 0, 0).addScaledVector(ax, a).addScaledVector(ay, b).addScaledVector(sd, q);
    target.position.copy(c); target.updateMatrixWorld();
    sunLight.position.copy(c).addScaledVector(sd, 160); sunLight.updateMatrixWorld();
    U.uShC.value.copy(c);
    sunLight.shadow.updateMatrices(sunLight);
    U.uShMat.value.copy(sunLight.shadow.matrix);
    renderer.shadowMap.needsUpdate = true;
  }
  return { update, enabled: on, hill, flag: () => flag(scene, false), get strength() { return strength; } };
}
