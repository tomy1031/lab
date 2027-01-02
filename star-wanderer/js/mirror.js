// js/mirror.js — the water of みずかがみ星: a round, almost still mirror.
//
// A planet-sized mirror ball cannot use the flat-mirror trick (draw the scene upside down), so everything is
// mirrored point by point: for each vertex the shader finds the spot P on the sphere where light from the
// vertex bounces into YOUR eye (angle in = angle out), and draws the vertex along that line of sight, as deep
// "under" the water as it stands above it. Each eye gets its own reflection, so in VR it has real depth.
//   the sky         worked out per pixel from the same formula as the sky itself (env.js SKY_GLSL)
//   things, people  a second copy of their meshes with mirrorMaterial()
//   stars, lamps    points placed on the water at P (mirrorPoints())
// Order: water → mirrored things → islands → the water's depth (so nothing shows through the planet) → the rest.
import * as THREE from 'three';
import { SKY_GLSL } from './env.js';
import { glowTexture, VIEW, POINT_PX } from './fx.js';

const BOUNCE = `
// where on the ball (radius R, centre 0) does light from Q reach the eye E?  .xyz: the spot, .w: 1 = there is one
vec4 bounce(vec3 E, vec3 Q, float R) {
  float rE = length(E), rQ = max(length(Q), R + 0.002);
  vec3 e = E / rE, q = normalize(Q);
  float ct = clamp(dot(e, q), -1.0, 1.0), th = acos(ct), hz = acos(min(1.0, R / rE)), see = hz + acos(R / rQ);
  float ok = step(th, see);
  th = min(th, see * 0.9995);
  float a = 0.0, b = min(th, hz), x = b * min(0.9, (rE - R) / (rE + rQ - 2.0 * R) + 0.12);
  for (int i = 0; i < 4; i++) {
    float s1 = sin(2.0 * x - th), s2 = sin(x), s3 = sin(th - x);
    float f = rE * rQ * s1 - R * rE * s2 + R * rQ * s3;
    if (f < 0.0) a = x; else b = x;
    float y = x - f / (2.0 * rE * rQ * cos(2.0 * x - th) - R * rE * cos(x) - R * rQ * cos(th - x));
    x = (y >= a && y <= b) ? y : 0.5 * (a + b);
  }
  vec3 t = q - e * ct; float l = length(t);
  t = l > 1e-5 ? t / l : normalize(cross(e, vec3(0.31, 0.2, 0.93)));
  return vec4((e * cos(x) + t * sin(x)) * R, ok);
}`;
// the slope of the little waves at a point of the water (in the planet's frame); it is a mirror: very flat
const WAVES = `
uniform float uT;
vec3 waves(vec3 p) {
  vec3 g = vec3(0.0), k;
  k = vec3(1.1, 0.4, -0.7); g += k * cos(dot(k, p) + uT * 0.6) * 0.0050;
  k = vec3(-0.8, 1.7, 1.3); g += k * cos(dot(k, p) - uT * 0.8) * 0.0026;
  k = vec3(2.9, -1.3, 2.2); g += k * cos(dot(k, p) + uT * 1.3) * 0.0013;
  k = vec3(-3.7, 2.1, 4.4); g += k * cos(dot(k, p) - uT * 1.9) * 0.0008;
  float gust = 0.55 + 0.45 * sin(dot(p, vec3(0.21, 0.13, -0.17)) + uT * 0.15);
  return g * gust;
}`;
const DEEP = `
uniform vec3 uDeep;
float gloss(float c) { return mix(0.42, 1.0, pow(1.0 - c, 1.5)); } // how much is mirror, how much is water (c: 1 = straight down)`;

export class Mirror {
  // p: the planet, R: the water's radius
  constructor(p, R, detail) {
    this.p = p; this.R = R;
    this.rip = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 99)); // rings on the water: where, how old
    this.next = 0;
    this.u = {
      uT: { value: 0 }, uR: { value: R }, uDeep: { value: new THREE.Color(0.02, 0.045, 0.1) }, uRip: { value: this.rip },
      uInv: { value: new THREE.Matrix4() }, uFwd: { value: new THREE.Matrix4() }, uRot: { value: new THREE.Matrix3() },
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() }, uSunColor: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunSize: { value: 0 }, uGlow: { value: 0.25 }, uTex: { value: glowTexture() }, uH: VIEW.uH,
      uLand: { value: Array.from({ length: 4 }, (_, i) => this.shore(p.bumps[i])) }, uGalaxy: p.app.sky.u.uGalaxy, uGalaxyRot: p.app.sky.u.uGalaxyRot, uNebula: { value: 0 },
    };
    const g = new THREE.SphereGeometry(R, detail * 2, detail);
    const water = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vL, vW; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vL, vW; uniform vec4 uRip[6]; uniform mat3 uRot, uGalaxyRot; uniform samplerCube uGalaxy; uniform float uNebula; ${SKY_GLSL} ${WAVES} ${DEEP}
        void main(){
          vec3 N = normalize(vL), E = cameraPosition - vW; float dist = length(E);
          vec3 g = waves(vL) / (1.0 + dist * 0.03);
          for (int i = 0; i < 6; i++) { float a = uRip[i].w; if (a < 3.0) { vec3 d = vL - uRip[i].xyz; float l = length(d) + 1e-3, w = l - a * 0.95; g += d / l * cos(w * 17.0) * exp(-w * w * 9.0) * 0.17 * (1.0 - a / 3.0) * (1.0 - a / 3.0) * smoothstep(0.0, 0.12, a); } }
          vec3 n = uRot * normalize(N - (g - N * dot(g, N))), v = E / dist;
          float c = clamp(dot(n, v), 0.0, 1.0);
          vec3 r = reflect(-v, n), sky = skyBase(r);
          if (uNebula > 0.0) { vec3 gx = textureCube(uGalaxy, uGalaxyRot * r).rgb; sky += uNebula * gx * gx * 1.5; }
          // the sun's road: every small wave that leans the right way flashes
          if (uSunSize > 0.001) {
            vec3 q = vL * 9.0, k1 = vec3(0.8, 0.5, -0.6), k2 = vec3(-0.5, 0.9, 0.7);
            vec3 f = k1 * sin(dot(q, k1 * 1.7) + uT * 2.1 + sin(dot(q, k2)) * 1.6) + k2 * sin(dot(q, k2 * 2.3) - uT * 1.7 + sin(dot(q, k1 * 0.7)) * 1.9);
            vec3 r2 = reflect(-v, normalize(n + uRot * (f - N * dot(f, N)) * 0.055));
            sky += pow(uSunColor, vec3(0.45)) * smoothstep(0.985, 0.999, dot(r2, uSunDir)) * 0.7;
          }
          vec3 deep = uDeep + uHorizon * 0.03 + uTop * 0.03;
          gl_FragColor = vec4(mix(deep, sky * 0.94, gloss(c)), 1.0); }`,
    }));
    water.renderOrder = -7; water.frustumCulled = false;
    const depth = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, fog: false }));
    depth.renderOrder = -4; depth.frustumCulled = false;
    p.group.add(water, depth);
    this.water = water;
    // everything drawn with the planet's material stops at the water line
    p.u.uWaterR.value = R - 0.012;
    this.mat = this.mirrorMaterial(p.mat);
    p.updaters.push((dt) => this.update(dt));
    this.update(0);
  }
  update(dt) {
    const u = this.u, p = this.p, e = p.env;
    u.uT.value += dt;
    for (const r of this.rip) r.w += dt;
    u.uTop.value.copy(e.top); u.uHorizon.value.copy(e.horizon); u.uBottom.value.copy(e.bottom); u.uSunColor.value.copy(e.sunColor);
    u.uSunSize.value = e.sunSize; u.uGlow.value = e.glow; u.uNebula.value = e.nebula;
    u.uSunDir.value.copy(e.sunDir).applyQuaternion(p.group.quaternion);
    u.uRot.value.setFromMatrix4(p.group.matrixWorld);
    u.uFwd.value.copy(p.group.matrixWorld);
    u.uInv.value.copy(p.group.matrixWorld).invert();
  }
  // an island: its direction and the cosine of the angle out to its shore
  shore(b) {
    if (!b) return new THREE.Vector4(0, 1, 0, 2);
    let d = b.r; const a = new THREE.Vector3().crossVectors(b.dir, new THREE.Vector3(0.3, 0.2, 0.9)).normalize(), v = new THREE.Vector3();
    while (d > 0.1 && this.p.height(v.copy(b.dir).applyAxisAngle(a, d / this.R)) < 0) d -= 0.1;
    return new THREE.Vector4(b.dir.x, b.dir.y, b.dir.z, Math.cos(d / this.R));
  }
  // a ring spreads on the water from a planet-local point
  ring(local) { this.rip[this.next].set(local.x, local.y, local.z, 0); const r = this.rip[this.next], l = Math.hypot(r.x, r.y, r.z) || 1; r.x *= this.R / l; r.y *= this.R / l; r.z *= this.R / l; this.next = (this.next + 1) % this.rip.length; }
  mirrorMaterial(src) {
    const m = src.clone(), before = src.onBeforeCompile;
    m.userData = src.userData; // the same lamps, the same time
    m.side = THREE.BackSide;   // a mirror turns everything inside out …
    m.onBeforeCompile = (sh) => {
      before(sh);
      Object.assign(sh.uniforms, { uT: this.u.uT, uR: this.u.uR, uDeep: this.u.uDeep, uInv: this.u.uInv, uFwd: this.u.uFwd });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nuniform mat4 uInv, uFwd; uniform float uR; varying vec3 vM; ${BOUNCE} ${WAVES}`)
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal = -transformedNormal;') // … but not the light on it
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec3 mQ = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz, mE = (uInv * vec4(cameraPosition, 1.0)).xyz;
          vec4 mP = bounce(mE, mQ, uR); float mD = distance(mP.xyz, mQ);
          vec3 mR = normalize(mP.xyz - mE), mG = waves(mP.xyz);
          vec3 mV = mE + mR * (distance(mP.xyz, mE) + mD) + (mG - normalize(mP.xyz) * dot(mG, normalize(mP.xyz))) * mD * 1.7;
          vM = vec3(length(mQ) - uR, dot(-mR, normalize(mP.xyz)), mP.w);
          gl_Position = projectionMatrix * viewMatrix * uFwd * vec4(mV, 1.0);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vM; ${DEEP}`)
        .replace('if (uWaterR > 0.0)', 'if (vM.x < 0.0 || vM.z < 0.5) discard;\nif (false)')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(pow(uDeep, vec3(2.2)), outgoingLight * 0.9, gloss(clamp(vM.y, 0.0, 1.0)));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'mirror-' + src.customProgramCacheKey();
    return m;
  }
  // the mirrored twin of a mesh (or of every mesh under an object) drawn with the planet's material
  twin(obj) {
    const list = [];
    obj.traverse((o) => { if (o.isMesh && !o.userData.twin && o.material?.userData?.u === this.p.mat.userData.u) list.push(o); });
    for (const o of list) {
      const t = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, this.mat) : new THREE.Mesh(o.geometry, this.mat);
      if (o.isSkinnedMesh) t.bind(o.skeleton, o.bindMatrix);
      t.frustumCulled = false; t.renderOrder = -6; t.userData.twin = true;
      o.add(t);
    }
  }
  // stars and lamps on the water. pts: [{ p: planet-local, c: Color, s: metres, k: 0 star / 1 lamp (a trembling
  // streak) / 2 dot of a guide line }]; uniforms uA (all), uG (guide dots)
  points(pts) {
    const n = pts.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dat = new Float32Array(n * 3);
    pts.forEach((q, i) => { pos.set([q.p.x, q.p.y, q.p.z], i * 3); col.set([q.c.r, q.c.g, q.c.b], i * 3); dat.set([q.s, q.k || 0, Math.random() * 6.28], i * 3); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('dat', new THREE.BufferAttribute(dat, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...this.u, uA: { value: 1 }, uG: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `attribute vec3 color, dat; uniform mat4 uInv; uniform float uR, uA, uG; uniform vec4 uLand[4]; varying vec4 vC; varying vec4 vP; varying vec3 vO; varying float vK; ${POINT_PX} ${BOUNCE} ${WAVES}
        void main(){ vec3 E = (uInv * vec4(cameraPosition, 1.0)).xyz; vec4 P = bounce(E, position, uR); vec3 g = waves(P.xyz * 1.0);
          float d = distance(P.xyz, E) + distance(P.xyz, position), far = min(1.0, distance(P.xyz, position) * 0.12);
          vec4 mv = viewMatrix * modelMatrix * vec4(P.xyz + g * 5.0 * far, 1.0);
          gl_Position = projectionMatrix * mv;
          vK = dat.y; float tw = 0.72 + 0.28 * sin(uT * (1.6 + dat.z * 0.4) + dat.z * 9.0);
          float a = P.w * tw * uA; if (dat.y > 1.5) a = P.w * uG * (0.6 + 0.4 * sin(uT * 3.0 - dat.z));
          for (int i = 0; i < 4; i++) a *= 1.0 - smoothstep(uLand[i].w - 0.004, uLand[i].w, dot(uLand[i].xyz, P.xyz) / uR); // no mirror where there is land
          vC = vec4(color, dat.x > 0.0 ? a : 0.0);
          gl_PointSize = vC.a > 0.001 ? clamp(pointPx(abs(dat.x), d) * (dat.y > 0.5 && dat.y < 1.5 ? 2.2 : 1.0), 1.8, 170.0) : 0.0;
          vP = vec4(mv.xyz, gl_PointSize / (projectionMatrix[1][1] * uH * 0.5) * -mv.z); vO = (viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; }`,
      // each pixel lies exactly on the round water, so whatever stands in front of it hides it
      fragmentShader: `uniform sampler2D uTex; uniform float uT, uR; uniform mat4 projectionMatrix; varying vec4 vC; varying vec4 vP; varying vec3 vO; varying float vK;
        void main(){ vec2 q = gl_PointCoord; float a;
          vec3 ray = normalize(vP.xyz + vec3(q.x - 0.5, 0.5 - q.y, 0.0) * vP.w); float b = dot(ray, vO), D = b * b - dot(vO, vO) + uR * uR;
          if (D < 0.0) discard;
          float z = ray.z * (b - sqrt(D)) * 0.996; gl_FragDepth = 0.5 - 0.5 * (projectionMatrix[2][2] * z + projectionMatrix[3][2]) / z;
          if (vK > 0.5 && vK < 1.5) { float y = q.y - 0.5, w = y > 0.0 ? y : -y * 3.5; float x = (q.x - 0.5 + sin(y * 44.0 + uT * 3.0) * 0.05 * w) * (5.5 + 5.0 * w); a = exp(-x * x * 3.0) * exp(-w * 6.0) * smoothstep(0.5, 0.36, w) * (0.72 + 0.28 * sin(y * 70.0 - uT * 5.0)); }
          else a = texture2D(uTex, q).a;
          gl_FragColor = vec4(vC.rgb * 1.35, a * vC.a); }`,
    });
    const pt = new THREE.Points(g, m);
    pt.frustumCulled = false; pt.renderOrder = 1;
    this.p.group.add(pt);
    return pt;
  }
}
