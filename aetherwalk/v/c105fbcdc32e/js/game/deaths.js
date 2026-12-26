// js/game/deaths.js — 凪の倒れ方。斬られた向きに二つに割れ、中の光がこぼれ、灰は風にほどけて花びらと光になって空へ帰る。
// 体は「凪がまとった殻」なので、割れても中は光だけ（血や傷は描かない）。
import * as THREE from 'three';
import { U, AW_PARS, AwMaterial, sharedUniforms, FOG_LIGHT_UNIFORMS } from '../world/art.js';

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion();
const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], N = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const MAX = 10;

export function createDeaths(ctx, root) {
  const art = ctx.art || ctx.world?.art;
  const pieces = [];
  let shell = null, inner = null;
  const mats = () => {
    if (!shell) {
      shell = art.material({ vertexColors: true, rim: 0.75, side: THREE.DoubleSide });
      // 殻の中：切り口のふちは白く熱い金、奥へいくほど凪の紫。中で光がゆらぎ、やがて冷めていく
      inner = new AwMaterial({
        uniforms: sharedUniforms([...FOG_LIGHT_UNIFORMS, 'uNoiseTex']), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -2,
        vertexShader: `${AW_PARS}
          attribute vec2 aCut; varying vec2 vC; varying vec3 vP;
          void main(){ vC = aCut; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `${AW_PARS}
          uniform sampler2D uNoiseTex; varying vec2 vC; varying vec3 vP;
          void main(){
            float d = vC.x, age = clamp((uTime - vC.y) / 1.1, 0.0, 1.0), cool = 1.0 - age;
            float n = texture2D(uNoiseTex, vP.xy * 0.42 + vec2(uTime * 0.07, -uTime * 0.11)).r, n2 = texture2D(uNoiseTex, vP.zy * 0.8 - uTime * 0.09).g;
            float e = d + (n - 0.5) * 0.05, w = 0.02 + 0.05 * cool;
            if (gl_FrontFacing && e > w) discard;                    // おもては、切り口のふちだけが光る
            float edge = smoothstep(w, w * 0.2, e), deep = smoothstep(0.02, 0.3, d);
            vec3 c = mix(vec3(1.5, 0.72, 0.26), vec3(0.34, 0.07, 0.62), deep) * (0.35 + 1.1 * n * n2 * 2.2);
            c += vec3(0.9, 0.35, 1.5) * pow(max(n2 * n * 2.0, 0.0), 3.0) * deep;
            c = mix(c, vec3(2.2, 1.7, 0.9), edge) * (0.45 + 0.55 * cool);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      });
    }
  };

  /** 三角形の束を平面で切る → [表がわ, 裏がわ] の頂点配列 */
  function cut(mesh, point, normal, out) {
    const g = mesh.geometry, pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color, ix = g.index;
    mesh.updateWorldMatrix(true, false);
    const M = mesh.matrixWorld; _m.copy(M); const nm = new THREE.Matrix3().getNormalMatrix(M);
    const n = ix ? ix.count : pa.count, d = [0, 0, 0], C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) {
        const j = ix ? ix.getX(i + k) : i + k;
        P[k].fromBufferAttribute(pa, j).applyMatrix4(M); if (na) N[k].fromBufferAttribute(na, j).applyMatrix3(nm).normalize(); else N[k].set(0, 1, 0);
        if (ca) { C[k][0] = ca.getX(j); C[k][1] = ca.getY(j); C[k][2] = ca.getZ(j); } else C[k][0] = C[k][1] = C[k][2] = 0.8;
        d[k] = _v.copy(P[k]).sub(point).dot(normal);
      }
      const A = [[], []];                                       // それぞれの側の多角形 [x,y,z,nx,ny,nz,r,g,b]
      for (let k = 0; k < 3; k++) {
        const l = (k + 1) % 3, a = [P[k].x, P[k].y, P[k].z, N[k].x, N[k].y, N[k].z, ...C[k]];
        A[d[k] >= 0 ? 0 : 1].push(a);
        if ((d[k] >= 0) !== (d[l] >= 0)) {
          const f = d[k] / (d[k] - d[l]), b = [P[l].x, P[l].y, P[l].z, N[l].x, N[l].y, N[l].z, ...C[l]], c = a.map((v, q) => v + (b[q] - v) * f);
          A[0].push(c); A[1].push(c);
        }
      }
      for (let s = 0; s < 2; s++) for (let k = 1; k < A[s].length - 1; k++) out[s].push(...A[s][0], ...A[s][k], ...A[s][k + 1]);
    }
  }

  /** 斬られた向き dir で二つに割る */
  function slice(model, center, dir, view, strength = 1) {
    mats();
    // 切り口の面：斬った向きと、目からの向きを含む面
    _n.copy(dir).cross(view); if (_n.lengthSq() < 1e-4) _n.set(0, 1, 0); _n.normalize();
    const out = [[], []];
    for (const m of [model.body, model.arms, model.cloth]) if (m && m.visible !== false) cut(m, center, _n, out);
    for (let s = 0; s < 2; s++) {
      const a = out[s]; if (a.length < 27) continue;
      const cnt = a.length / 9, pos = new Float32Array(cnt * 3), nor = new Float32Array(cnt * 3), col = new Float32Array(cnt * 3), cu = new Float32Array(cnt * 2), born = U.uTime.value;
      const c = new THREE.Vector3();
      for (let i = 0; i < cnt; i++) { c.x += a[i * 9]; c.y += a[i * 9 + 1]; c.z += a[i * 9 + 2]; }
      c.multiplyScalar(1 / cnt);
      for (let i = 0; i < cnt; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = a[i * 9 + k] - (k === 0 ? c.x : k === 1 ? c.y : c.z); nor[i * 3 + k] = a[i * 9 + 3 + k]; col[i * 3 + k] = a[i * 9 + 6 + k]; }
      for (let i = 0; i < cnt; i++) { cu[i * 2] = Math.abs((a[i * 9] - center.x) * _n.x + (a[i * 9 + 1] - center.y) * _n.y + (a[i * 9 + 2] - center.z) * _n.z); cu[i * 2 + 1] = born; }
      const g = new THREE.BufferGeometry(); g.setAttribute('aCut', new THREE.BufferAttribute(cu, 2));
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const grp = new THREE.Group(); grp.position.copy(c); grp.name = 'enemy-half';
      const a1 = new THREE.Mesh(g, shell), a2 = new THREE.Mesh(g, inner); a2.name = 'glow-half';
      grp.add(a1, a2); root.add(grp);
      const sg = s ? -1 : 1;
      push({ g, grp, vel: new THREE.Vector3().copy(_n).multiplyScalar(sg * (1.0 + strength)).addScaledVector(dir, (s ? 0.5 : 1.3) * strength).add(_v.set(0, s ? 0.4 : 1.6, 0)), ax: new THREE.Vector3().copy(dir).cross(_n).normalize(), w: sg * (1.4 + Math.random()), t: 0, T: 1.15, fx: 0 });
    }
  }
  function push(p) {
    pieces.push(p);
    while (pieces.length > MAX) { const o = pieces.shift(); o.grp.removeFromParent(); o.g.dispose(); }
  }
  const fx = (k, p, o) => { try { ctx.world.fx.emit(k, p, o); } catch (e) { /* stub */ } };
  /** 灰がほどけて、花びらと光になる */
  function release(center, k = 1) {
    fx('petal', center, { count: Math.round(12 * k), speed: 2.0, color: 0xfff0dc, life: 3.4 });
    fx('petal', center, { count: Math.round(8 * k), speed: 1.6, color: 0xbfeeff, life: 3.8 });
    fx('ember', center, { count: Math.round(10 * k), speed: 1.4, color: 0xffe0a0, life: 2.2, size: 0.07 });
    fx('gust', center, { count: Math.round(8 * k), speed: 3.2, dir: _v.set(0, 1, 0), spread: 0.5 });
  }

  function update(dt) {
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i]; p.t += dt;
      const k = p.t / p.T;
      p.vel.y -= 7.5 * dt * (k < 0.6 ? 1 : 0.1); p.vel.multiplyScalar(Math.exp(-dt * 1.1));
      p.grp.position.addScaledVector(p.vel, dt);
      try { const h = ctx.world.heightAt(p.grp.position.x, p.grp.position.z) + 0.15; if (p.grp.position.y < h) { p.grp.position.y = h; p.vel.y *= -0.25; p.vel.x *= 0.7; p.vel.z *= 0.7; p.w *= 0.6; } } catch (e) { /* stub */ }
      _q.setFromAxisAngle(p.ax, p.w * dt); p.grp.quaternion.premultiply(_q);
      const s = k < 0.55 ? 1 : Math.max(0.01, 1 - Math.pow((k - 0.55) / 0.45, 1.5));
      p.grp.scale.setScalar(s);
      p.fx -= dt;
      if (k > 0.3 && p.fx <= 0) { p.fx = 0.07; fx('poof', p.grp.position, { count: 3, speed: 0.8, size: 0.16 }); fx('ember', p.grp.position, { count: 2, speed: 1, color: 0xffe0a0 }); }
      if (k >= 1) { release(p.grp.position, 0.5); p.grp.removeFromParent(); p.g.dispose(); pieces.splice(i, 1); }
    }
  }
  return { slice, release, update, clear() { for (const p of pieces) { p.grp.removeFromParent(); p.g.dispose(); } pieces.length = 0; }, get count() { return pieces.length; } };
}
