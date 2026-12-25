// js/world/trail.js — 草の刈りあとと踏みあと。プレイヤーのまわり 64 m を 128×128 の小さな絵に持ち、草のシェーダーが読む。
//  R 刈った量 / GB 倒れる向き（128 が真ん中） / A 倒れる強さ
import * as THREE from 'three';
import { U } from './art.js';

const N = 128, SPAN = 64, S = N / SPAN;

export function createTrail(env) {
  const { hf } = env;
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { d[i * 4 + 1] = 128; d[i * 4 + 2] = 128; }
  const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  U.uTrailTex.value = tex;
  U.uTrailP.value.set(0, 0, 1 / SPAN, 1);
  const w4 = [0, 0, 0, 0];
  let ox = null, oz = null, dirty = false, decayT = 0, growT = 0, active = 0, frame = 0;
  const mod = (a) => ((a % N) + N) % N;
  const clearTexel = (ix, iz) => { const k = (mod(iz) * N + mod(ix)) * 4; d[k] = 0; d[k + 1] = 128; d[k + 2] = 128; d[k + 3] = 0; };

  /** その場所に草が生えているか（0..1） */
  function grassAt(x, z) {
    const { colorData, colorSize } = env.tex;
    const i = Math.floor((x + 800) / 1600 * colorSize), j = Math.floor((z + 800) / 1600 * colorSize);
    if (i < 0 || j < 0 || i >= colorSize || j >= colorSize) return 0;
    if (hf.pathDistAt(x, z) < 2.4) return 0;
    return colorData[(j * colorSize + i) * 4 + 3] / 255;
  }
  /** 円の中の草を刈る。→ 新しく刈れた広さ（m²） */
  function cut(x, z, r = 0.7) {
    if (ox === null) return 0;
    const cx = Math.floor(x * S), cz = Math.floor(z * S), R = Math.ceil(r * S) + 1;
    if (Math.abs(cx - ox) > N / 2 - R || Math.abs(cz - oz) > N / 2 - R) return 0;
    let got = 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const wx = (cx + i + 0.5) / S, wz = (cz + j + 0.5) / S, q = Math.hypot(wx - x, wz - z);
      if (q > r + 0.35) continue;
      const k = (mod(cz + j) * N + mod(cx + i)) * 4, v = q < r ? 255 : 140;
      if (d[k] < v) { if (d[k] < 90 && v > 200 && grassAt(wx, wz) > 0.25) got += 1 / (S * S); d[k] = v; dirty = true; }
    }
    return got;
  }
  /** 足や体が通った所の草を倒す */
  function press(x, z, r = 0.55, dx = 0, dz = 0, k = 1) {
    if (ox === null) return;
    const cx = Math.floor(x * S), cz = Math.floor(z * S), R = Math.ceil(r * S) + 1;
    if (Math.abs(cx - ox) > N / 2 - R || Math.abs(cz - oz) > N / 2 - R) return;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const wx = (cx + i + 0.5) / S - x, wz = (cz + j + 0.5) / S - z, q = Math.hypot(wx, wz);
      if (q > r + 0.3) continue;
      const a = Math.round(255 * k * Math.max(0, 1 - q / (r + 0.3)));
      const t = (mod(cz + j) * N + mod(cx + i)) * 4;
      if (d[t + 3] > a) continue;
      const vx = wx / (q + 0.12) + dx, vz = wz / (q + 0.12) + dz, l = Math.hypot(vx, vz) || 1;
      d[t + 1] = 128 + Math.round(vx / l * 120); d[t + 2] = 128 + Math.round(vz / l * 120); d[t + 3] = a;
    }
    dirty = true; active = 3;
  }
  const last = new THREE.Vector3(1e9, 0, 0);
  function update(view) {
    const ix = Math.floor(view.px * S), iz = Math.floor(view.pz * S), h = N / 2;
    if (ox === null || Math.abs(ix - ox) > h || Math.abs(iz - oz) > h) {
      for (let i = 0; i < N * N; i++) { d[i * 4] = 0; d[i * 4 + 1] = d[i * 4 + 2] = 128; d[i * 4 + 3] = 0; }
      ox = ix; oz = iz; dirty = true;
    } else if (ix !== ox || iz !== oz) {
      // 進んだぶん、新しく入ってきた列と行を消す
      for (let x = ox; x !== ix;) { const c = ix > ox ? x + h : x - 1 - h; for (let j = 0; j < N; j++) clearTexel(c, j); x += ix > ox ? 1 : -1; }
      for (let z = oz; z !== iz;) { const c = iz > oz ? z + h : z - 1 - h; for (let i = 0; i < N; i++) clearTexel(i, c); z += iz > oz ? 1 : -1; }
      ox = ix; oz = iz; dirty = true;
    }
    U.uTrailP.value.x = view.px; U.uTrailP.value.y = view.pz;
    const p = view.player;
    if (p && p.pos) {
      const g = p.state ? p.state.grounded !== false : true;
      U.uActor.value.set(p.pos.x, g ? p.pos.y : -999, p.pos.z, 0.75);
      const mx = p.pos.x - last.x, mz = p.pos.z - last.z, l = Math.hypot(mx, mz);
      if (g && l > 0.12 && l < 6) { press(p.pos.x, p.pos.z, 0.5, mx / l * 0.8, mz / l * 0.8, 1); last.copy(p.pos); } else if (l >= 6) last.copy(p.pos);
    }
    // 倒れた草は数秒で起き上がり、刈った草は少しずつのびる
    decayT += view.dt; growT += view.dt;
    if (active > 0 && decayT > 0.06) {
      const k = Math.max(1, Math.round(decayT * 95)); decayT = 0; active -= 0.06;
      let any = false;
      for (let i = 3; i < d.length; i += 4) if (d[i]) { d[i] = d[i] > k ? d[i] - k : 0; any = true; }
      if (any) { active = Math.max(active, 0.2); dirty = true; }
    }
    if (growT > 1.5) { growT = 0; for (let i = 0; i < d.length; i += 4) if (d[i]) { d[i]--; dirty = true; } }
    frame++;
    if (dirty && (env.ctx.gfx?.post || frame % 3 === 0)) { tex.needsUpdate = true; dirty = false; }
  }
  return { update, cut, press, grassAt };
}
