// js/hitfx.js — what a hit looks like: a short burst of light where the strings met the ball and a puff of felt
// flying with it. Clean hits burst wide and warm, off-centre ones stay small and pale, a frame shot is a dull red
// chip. Everything is animated in the shaders (nothing is built or uploaded while you play); a burst that is over
// costs no draw call.
import * as THREE from 'three';

const N = 22;

const burstMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { t: { value: 1 }, size: { value: 0.3 }, ring: { value: new THREE.Color() }, clean: { value: 1 } },
  vertexShader: `varying vec2 vP; uniform float size;
    void main(){ vP = position.xy * 2.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      c.xy += position.xy * 2.0 * size; c.z += 0.05; gl_Position = projectionMatrix * c; }`,
  fragmentShader: `varying vec2 vP; uniform float t, clean; uniform vec3 ring;
    void main(){
      float r = length(vP); if (r > 1.0) discard;
      float e = 1.0 - (1.0 - t) * (1.0 - t), a = atan(vP.y, vP.x);
      float R = mix(0.12, 0.92, e), w = mix(0.16, 0.03, e);
      float k = smoothstep(w, 0.0, abs(r - R)) * (1.0 - t);
      float rays = pow(abs(cos(a * 4.0 + 0.6)), 22.0) * smoothstep(R + 0.05, 0.0, r) * (1.0 - t) * clean;
      float core = exp(-r * r * 26.0) * (1.0 - t) * (1.0 - t);
      float hot = core * (0.5 + 0.5 * clean);
      gl_FragColor = vec4(mix(ring, vec3(1.0, 0.99, 0.9), min(1.0, hot * 1.4 + k * 0.25)), min(1.0, k * 0.95 + rays * 0.9 + hot));
      #include <colorspace_fragment>
    }`,
});
const puffMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false,
  uniforms: { t: { value: 1 }, life: { value: 0.45 }, col: { value: new THREE.Color() }, spread: { value: 1 }, px: { value: 900 } },
  vertexShader: `attribute vec3 vel; attribute float s; uniform float t, life, spread, px; varying float vA;
    void main(){ float T = t * life, d = (1.0 - exp(-7.0 * T)) / 7.0;
      vec4 m = modelViewMatrix * vec4(vel * d * spread, 1.0); m.y -= 1.6 * T * T;
      vA = (1.0 - t); gl_Position = projectionMatrix * m; gl_PointSize = px * s / -m.z; }`,
  fragmentShader: `uniform vec3 col; varying float vA;
    void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(col, vA * smoothstep(0.5, 0.25, r) * 0.9);
      #include <colorspace_fragment>
    }`,
});

const WARM = new THREE.Color(0xffc62e), COOL = new THREE.Color(0xdcefff), RIM = new THREE.Color(0xff5a2c);
const FELT = new THREE.Color(0xe6f56a), CHIP = new THREE.Color(0xff8a5c);
const _z = new THREE.Vector3(0, 0, 1), _v = new THREE.Vector3();

export class HitFx {
  constructor(scene) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.BufferGeometry(), vel = new Float32Array(N * 3), s = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      // a cone along +z, a few to the sides
      const a = i * 2.39996, r = 0.25 + 0.75 * ((i * 0.618) % 1), out = i % 3 === 0 ? 2.6 : 1.1;
      vel[i * 3] = Math.cos(a) * r * out; vel[i * 3 + 1] = Math.sin(a) * r * out; vel[i * 3 + 2] = i % 3 === 0 ? 0.8 : 2.4 + 2.4 * ((i * 0.41) % 1);
      s[i] = 0.006 + 0.006 * ((i * 0.73) % 1);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('vel', new THREE.BufferAttribute(vel, 3));
    g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    this.pool = [0, 1].map(() => {
      const burst = new THREE.Mesh(quad, burstMat()), puff = new THREE.Points(g, puffMat());
      burst.frustumCulled = puff.frustumCulled = false;
      burst.renderOrder = puff.renderOrder = 12;
      burst.visible = puff.visible = false;
      scene.add(burst, puff);
      return { burst, puff, t: 9 };
    });
  }

  /**
   * who: 0 you, 1 the CPU; p: where; v: the ball's velocity after the hit; k: strength 0…1; sweet 0…1; frame.
   * far: seen from the other end of the court (drawn larger)
   */
  hit(who, p, v, k, sweet, frame, far = false) {
    const f = this.pool[who];
    const clean = frame ? 0 : Math.min(1, Math.max(0, (sweet - 0.2) / 0.45));
    f.t = 0;
    f.dur = 0.13 + 0.06 * clean;
    f.burst.position.set(p.x, p.y, p.z); f.puff.position.copy(f.burst.position);
    const u = f.burst.material.uniforms;
    u.size.value = (frame ? 0.1 : 0.13 + 0.12 * clean + 0.08 * k * clean) * (far ? 1.5 : 1);
    u.clean.value = clean;
    u.ring.value.copy(frame ? RIM : COOL); if (!frame) u.ring.value.lerp(WARM, clean);
    const q = f.puff.material.uniforms;
    q.col.value.copy(frame ? CHIP : FELT);
    q.spread.value = (0.45 + 0.75 * k) * (far ? 1.6 : 1);
    f.puff.quaternion.setFromUnitVectors(_z, _v.set(v.x, v.y, v.z).normalize());
  }

  update(dt, px) {
    for (const f of this.pool) {
      f.t += dt;
      const u = f.burst.material.uniforms, q = f.puff.material.uniforms;
      f.burst.visible = f.t < f.dur; f.puff.visible = f.t < q.life.value;
      u.t.value = Math.min(1, f.t / f.dur); q.t.value = Math.min(1, f.t / q.life.value); q.px.value = px;
    }
  }
}
