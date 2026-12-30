// courses/angkor/neon/gaze.js — the faces open their eyes. Every tower of the Bayon, the gates and Ta Prohm looks out with light;
// some of them look at the road: the eyes flare up, a line on the road shows the way the beams will take, then two beams sweep across.
// Who is touched spins (like a trap: shields, stars and ghosts help). There is always room beside the beams, and they leave a pause.
import * as THREE from 'three';

const CHARGE = 1.15, FIRE = 1.9, REST = 2.0, CYCLE = CHARGE + FIRE + REST, REACH = 1.35, HOT = '#ff2a4a', HOT2 = '#ffb03a';
const inst = (attrs, n, quad) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s)); g.instanceCount = n; return g; };
const shader = (o) => { const m = new THREE.ShaderMaterial({ fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, defines: { DD_ADDITIVE: '' }, ...o, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...o.uniforms },
  fragmentShader: o.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}') }); m.userData.linearOut = true; return m; };
const FOGV = '\n#include <common>\n#include <fog_pars_vertex>\n', FOGF = '\n#include <common>\n#include <fog_pars_fragment>\n';

/** faces: [{ x, y, z (between the eyes, on the skin of the stone), ry (where it looks), s (half width of the face) }]
 *  spots: [{ f (lap fraction), len (metres the beams travel along the road), face?: which face, else the best one is looked for }] */
export function gaze(K, ctx, faces, spots) {
  const { track } = ctx, N = track.N, step = track.step, n = spots.length, V = new THREE.Vector3();
  // ---- who looks at which place: a high face that is turned towards it, each face only once
  const taken = new Set(), G = spots.map((s, i) => {
    const prog = s.f * N, k = Math.round(prog) % N, p = track.pointAt(prog, 0, new THREE.Vector3()); let best = null, bs = -1e9;
    faces.forEach((f, j) => {
      if (taken.has(j) || (s.want && !s.want(f))) return; const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz), dot = (dx * Math.sin(f.ry) + dz * Math.cos(f.ry)) / d;
      const score = dot * 60 + f.y * 1.6 - Math.abs(d - 60) * 0.35; if (dot > 0.5 && (d < 130 || f.holo) && score > bs) { bs = score; best = j; }
    });
    if (best === null) { console.warn('gaze: nobody looks at ' + s.f); return null; } taken.add(best);
    return { i, prog, hw: track.HW[k], len: (s.len ?? 9) / step, side: i % 2 ? 1 : -1, t: s.at ?? (i * 1.7) % CYCLE, face: faces[best], j: best, pos: p, spot: p.clone(), on: 0, token: {}, sparkT: 0 };
  });
  const list = G.filter(Boolean), flare = new Float32Array(Math.max(1, n)), run = new Float32Array(Math.max(1, n) * 2);
  /** where the beams of g touch the road at time t of its round; null while it rests */
  const place = (g, t, out = {}) => { if (t < 0 || t > CHARGE + FIRE) return null; const u = Math.max(0, (t - CHARGE) / FIRE); out.d = g.side * g.hw * 0.93 * (1 - 2 * u); out.prog = g.prog + (0.5 - u) * g.len; out.u = u; return out; };

  // ---- the eyes: a slit of light under a heavy lid
  const at = [], dir = [], who = []; faces.forEach((f, j) => { const g = list.find((q) => q.j === j); for (const s of [-1, 1]) { at.push(f.x + Math.cos(f.ry) * s * 0.5 * f.s, f.y, f.z - Math.sin(f.ry) * s * 0.5 * f.s, f.s * (f.holo ? 0.7 : 1)); dir.push(Math.sin(f.ry), Math.cos(f.ry), s); who.push(g ? g.i : -1); } });
  const uFlare = { value: flare }, defs = { DD_ADDITIVE: '', GAZES: Math.max(1, n) };
  const eyes = new THREE.Mesh(inst({ aAt: [at, 4], aDir: [dir, 3], aWho: [who, 1] }, who.length, new THREE.PlaneGeometry(1, 1)), shader({
    defines: defs, uniforms: { time: K.U.time, flare: uFlare, cool: { value: new THREE.Color('#4ff2ff') }, hot: { value: new THREE.Color(HOT) } },
    vertexShader: /* glsl */`attribute vec4 aAt; attribute vec3 aDir; attribute float aWho; uniform float time; uniform float flare[GAZES]; varying vec2 vP; varying vec2 vG; ${FOGV}
      void main() {
        float f = 0.0; for (int i = 0; i < GAZES; i++) if (abs(aWho - float(i)) < 0.5) f = flare[i];
        float wave = 0.55 + 0.45 * sin(time * 1.7 + aAt.x * 0.09 + aAt.z * 0.07); vG = vec2(f, wave); vP = uv * 2.0 - 1.0; vP.x *= aDir.z;
        float big = 1.0 + f * 1.1; vec3 n = vec3(aDir.x, 0.0, aDir.y), r = vec3(aDir.y, 0.0, -aDir.x);
        vec3 p = aAt.xyz + r * position.x * aAt.w * 1.5 * big + vec3(0.0, position.y * aAt.w * 1.1 * big, 0.0) + n * 0.03;
        vec4 mvPosition = viewMatrix * vec4(p, 1.0); mvPosition.xyz *= 0.994; gl_Position = projectionMatrix * mvPosition; vP *= big;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform vec3 cool, hot; varying vec2 vP; varying vec2 vG; ${FOGF}
      void main() {
        vec2 p = vP * vec2(1.7, 2.6); float up = p.y - 0.10 * (1.0 - p.x * p.x) * (1.0 + 2.0 * vG.x), lo = -p.y - 0.30 * (1.0 - p.x * p.x); // almond: the lower edge hangs, the lid rises when it wakes
        float slit = (1.0 - smoothstep(0.0, 0.06, max(up, lo))) * step(abs(p.x), 1.0), halo = exp(-dot(vP * vec2(1.25, 1.9), vP * vec2(1.25, 1.9)) * 2.2) * smoothstep(1.0, 0.6, max(abs(vP.x), abs(vP.y)) / (1.0 + vG.x * 1.1));
        vec3 c = mix(cool, hot, min(1.0, vG.x * 1.6)); float k = mix(0.75 + 0.7 * vG.y, 4.5, vG.x);
        gl_FragColor = vec4((c * 1.4 + vec3(0.55 + vG.x)) * slit * k + c * halo * (0.16 + 0.12 * vG.y + 1.5 * vG.x), 1.0);
      }`,
  })); eyes.frustumCulled = false; eyes.renderOrder = 4; eyes.name = 'eyes'; K.add(eyes);

  // ---- the beams: those that sweep the road (moved from here), and a light show over the trees (moved by the shader)
  const a = [], b = [], kk = []; for (const g of list) for (let s = 0; s < 2; s++) { a.push(0, 0, 0); b.push(0, 1, 0); kk.push(0, 0, 0.30, 0); }
  const shows = faces.map((f, j) => [f, j]).filter(([f, j]) => !taken.has(j) && f.show); shows.forEach(([f, j], q) => { for (const s of [-1, 1]) { a.push(f.x + Math.cos(f.ry) * s * 0.5 * f.s, f.y, f.z - Math.sin(f.ry) * s * 0.5 * f.s); b.push(Math.sin(f.ry), 0.16 + 0.05 * (q % 3), Math.cos(f.ry)); kk.push(1, (j * 0.618) % 1, 0.17, q % 2); } });
  const beamG = inst({ aA: [a, 3], aB: [b, 3], aK: [kk, 4] }, kk.length / 4, new THREE.PlaneGeometry(1, 1)), beams = new THREE.Mesh(beamG, shader({
    uniforms: { time: K.U.time, hot: { value: new THREE.Color(HOT) }, c1: { value: new THREE.Color('#33e4ff') }, c2: { value: new THREE.Color('#b24bff') } },
    vertexShader: /* glsl */`attribute vec3 aA, aB; attribute vec4 aK; uniform float time; varying vec2 vP; varying vec4 vK; varying float vL; ${FOGV}
      void main() {
        vec3 a = aA, b = aB; float on = aK.y, w = aK.z;
        if (aK.x > 0.5) { float t = fract(time / 7.4 + aK.y), y = sin(time * 0.55 + aK.y * 30.0) * 0.62, c = cos(y), s = sin(y); vec3 d = aB; d.xz = mat2(c, -s, s, c) * d.xz; d.y += 0.10 * sin(time * 0.8 + aK.y * 17.0); b = a + normalize(d) * 130.0;
          on = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.50, 0.56, t)) * (0.85 + 0.15 * sin(time * 40.0 + aK.y * 9.0)); }
        float u = uv.y; vec3 p = mix(a, b, u); vec4 q = viewMatrix * vec4(p, 1.0); vec3 d = (viewMatrix * vec4(b - a, 0.0)).xyz, s = cross(d, q.xyz); s /= max(length(s), 1e-4);
        w = max(w * (aK.x > 0.5 ? 1.0 + 2.2 * u : 1.0 + 0.8 * u), -q.z * 0.004); vP = vec2(uv.x * 2.0 - 1.0, u); vK = vec4(aK.x, on, aK.w, aK.y); vL = length(b - a);
        vec4 mvPosition = vec4(q.xyz + s * position.x * 2.0 * w * 2.6, 1.0); gl_Position = projectionMatrix * mvPosition; if (on < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform vec3 hot, c1, c2; uniform float time; varying vec2 vP; varying vec4 vK; varying float vL; ${FOGF}
      void main() {
        float x = abs(vP.x), core = smoothstep(0.30, 0.10, x), halo = exp(-x * x * 7.0) * (1.0 - x), m = vP.y * vL; float flow = 0.75 + 0.25 * sin(m * 1.3 - time * 46.0) + 0.18 * sin(m * 0.37 - time * 21.0);
        vec3 c = vK.x > 0.5 ? mix(c1, c2, vK.z) : hot; float fade = vK.x > 0.5 ? (1.0 - vP.y) * smoothstep(0.0, 0.006, vP.y) * 0.62 : 1.0, thin = vK.x > 0.5 ? 1.0 : smoothstep(0.05, 0.6, vK.y);
        gl_FragColor = vec4((c * halo * 1.5 * flow + (c * 0.6 + vec3(1.15)) * core * 1.5 * thin) * fade * vK.y, 1.0);
      }`,
  })); beams.frustumCulled = false; beams.renderOrder = 6; beams.name = 'beams'; K.add(beams);

  // ---- on the road: the way the beams will take, the burning spot, the line that glows out behind it
  const pos = [], uv = [], id = [], idx = [], SEG = 14; for (const g of list) { const o = pos.length / 3, q = {}, half = 1.55;
    const P = []; for (let i = 0; i <= SEG; i++) { place(g, CHARGE + (FIRE * i) / SEG, q); P.push(track.pointAt(q.prog, q.d, new THREE.Vector3())); }
    for (let i = 0; i <= SEG; i++) { const p = P[i], t = V.copy(P[Math.min(SEG, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(), U = track.U[((Math.round(g.prog) % N) + N) % N], sx = t.y * U.z - t.z * U.y, sy = t.z * U.x - t.x * U.z, sz = t.x * U.y - t.y * U.x;
      for (const s of [-1, 1]) { pos.push(p.x + sx * s * half + U.x * 0.05, p.y + sy * s * half + U.y * 0.05, p.z + sz * s * half + U.z * 0.05); uv.push(s, i / SEG); id.push(g.i); }
      if (i) idx.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2, o + i * 2 - 1, o + i * 2 + 1); } }
  const stripG = new THREE.BufferGeometry(); stripG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); stripG.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); stripG.setAttribute('aWho', new THREE.Float32BufferAttribute(id, 1)); stripG.setIndex(idx);
  const strip = new THREE.Mesh(stripG, shader({
    defines: defs, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { time: K.U.time, run: { value: run }, hot: { value: new THREE.Color(HOT) }, warm: { value: new THREE.Color(HOT2) } },
    vertexShader: /* glsl */`attribute float aWho; uniform vec2 run[GAZES]; varying vec2 vP, vR; ${FOGV}
      void main() { vR = vec2(-1.0); for (int i = 0; i < GAZES; i++) if (abs(aWho - float(i)) < 0.5) vR = run[i]; vP = uv; vec4 mvPosition = viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; if (vR.x < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <fog_vertex>
      }`, // run: seconds since the eyes flared up, metres
    fragmentShader: /* glsl */`uniform vec3 hot, warm; uniform float time; varying vec2 vP, vR; ${FOGF}
      void main() {
        float t = vR.x, L = vR.y, x = vP.x, m = vP.y * L, u = clamp((t - ${CHARGE.toFixed(2)}) / ${FIRE.toFixed(2)}, 0.0, 1.0) * L, e = smoothstep(1.0, 0.90, abs(x));
        // before: an edge on both sides and arrows that run the way the beams will go
        float in_ = smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(${(CHARGE - 0.05).toFixed(2)}, ${(CHARGE + 0.25).toFixed(2)}, t)), grow = smoothstep(0.0, 0.5, t * L / 9.0 * 2.2 - m / 9.0 + 0.1);
        float edge = smoothstep(0.80, 0.86, abs(x)) * e, arrow = step(fract((m + abs(x) * 1.1) / 2.0 - time * 1.9), 0.42) * smoothstep(0.72, 0.66, abs(x)); vec3 c = hot * (edge * 1.5 + arrow * (0.75 + 0.4 * sin(time * 24.0))) * in_ * grow;
        // while it burns: a hot spot; behind it the road glows out
        float back = u - m, burn = t > ${CHARGE.toFixed(2)} ? 1.0 : 0.0, spot = exp(-(x * x * 3.4 + back * back * 0.9)) * (1.0 - smoothstep(${(CHARGE + FIRE).toFixed(2)}, ${(CHARGE + FIRE + 0.12).toFixed(2)}, t));
        float trail = step(0.0, back) * exp(-back * 0.16) * (exp(-pow(abs(x) - 0.30, 2.0) * 90.0)) * (1.0 - smoothstep(${(CHARGE + FIRE - 0.2).toFixed(2)}, ${CYCLE.toFixed(2)}, t));
        c += burn * ((hot * 2.2 + vec3(1.4)) * spot * 1.6 + mix(hot, warm, exp(-back * 0.5)) * trail * 2.0); gl_FragColor = vec4(c, 1.0);
      }`,
  })); strip.frustumCulled = false; strip.renderOrder = 2; strip.name = 'gaze-road'; K.add(strip);
  for (const g of list) g.metres = (() => { let l = 0; const q = {}, p = new THREE.Vector3(), w = new THREE.Vector3(); for (let i = 0; i <= 8; i++) { place(g, CHARGE + (FIRE * i) / 8, q); track.pointAt(q.prog, q.d, w); if (i) l += w.distanceTo(p); p.copy(w); } return l; })();

  const A = beamG.attributes.aA, B = beamG.attributes.aB, KK = beamG.attributes.aK; A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); KK.setUsage(THREE.DynamicDrawUsage);
  const q = {}, P = new THREE.Vector3(), draw = () => {
    run.fill(-1);
    list.forEach((g, i) => {
      const t = g.t, c = Math.min(1, t / CHARGE), firing = t >= CHARGE && t < CHARGE + FIRE; flare[g.i] = t < CHARGE ? c * c * 0.75 : firing ? 1 : Math.max(0, 1 - (t - CHARGE - FIRE) / 0.5); run[g.i * 2] = t; run[g.i * 2 + 1] = g.metres;
      const on = firing ? Math.min(1, (t - CHARGE) / 0.07, (CHARGE + FIRE - t) / 0.1) : 0; g.on = firing; const w = place(g, t, q); if (w) { track.pointAt(w.prog, w.d, P); g.spot.copy(P); }
      const f = g.face, cx = Math.cos(f.ry), sz = -Math.sin(f.ry);
      for (let s = 0; s < 2; s++) { const e = (s ? 1 : -1) * 0.5 * f.s, o = i * 2 + s; A.setXYZ(o, f.x + cx * e, f.y, f.z + sz * e); B.setXYZ(o, g.spot.x + cx * (s ? 0.42 : -0.42), g.spot.y + 0.05, g.spot.z + sz * (s ? 0.42 : -0.42)); KK.setXYZW(o, 0, on, f.holo ? 0.6 : 0.24, 0); }
    });
    for (const at of [A, B, KK]) { at.clearUpdateRanges(); at.addUpdateRange(0, list.length * 2 * at.itemSize); at.needsUpdate = true; }
  };
  draw(); K.every(draw);

  const say = (race, what, g) => { const me = race.phase === 'intro' ? null : race.karts.find((k) => k.isHuman), vol = me ? 1 - me.pos.distanceTo(g.pos) / 110 : 0; if (vol > 0.05) race.emit(what, { vol }); }; // (heard near the road it looks at)
  const mod = (v) => (v < -N / 2 ? v + N : v > N / 2 ? v - N : v), w = {};
  return ctx.addHazard({
    gazes: list, place, CHARGE, FIRE, CYCLE,
    hold: null, // tests: [which, second] keeps one pair of eyes at one moment
    step(dt, race) {
      for (const g of list) {
        if (this.hold && this.hold[0] === g.i) { g.t = this.hold[1]; continue; }
        const was = g.t; g.t += dt; if (g.t >= CYCLE) { g.t -= CYCLE; g.token = {}; say(race, 'gazecharge', g); }
        if (was < CHARGE && g.t >= CHARGE) say(race, 'gazefire', g);
        if (place(g, g.t, w) && g.t >= CHARGE) { track.pointAt(w.prog, w.d, g.spot); g.sparkT -= dt; if (g.sparkT <= 0) { g.sparkT = 0.06; race.fx?.burst?.('gaze', g.spot, { vx: 0, vz: 0 }); } }
      }
    },
    collide(k, race) {
      if (k.air && k.pos.y - k.loc.y > 1.0) return; // jumped over
      for (const g of list) { if (g.t < CHARGE || !place(g, g.t, w)) continue; if (Math.abs(mod(w.prog - k.prog)) * step < REACH + 0.5 && Math.abs(w.d - k.loc.d) < REACH + 0.35 && k.hit('spin')) race.emit('trap', { kart: k, hurt: true, kind: 'gaze' }); }
    },
    /** for the drivers: where the beams will be when a kart that is `m` metres away gets there → lateral place, or null */
    ahead(g, seconds) { let t = g.t + seconds; if (t >= CYCLE) t -= CYCLE; return place(g, t, w) && t > CHARGE - 0.3 ? w.d : null; },
  });
}
