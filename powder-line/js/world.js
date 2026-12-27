// js/world.js — everything you see on a course: sky, clouds, far ranges, the snow (with the shadows of the
// trees, old ski tracks, blue ice and dye arrows painted into it), firs, rocks, ice, the ice cave, huts,
// snowmen, hares, kickers' flags, balloons, rings, signs, gates, falling snow, your track and the shadow
// under your board. Powder and the avalanche are in fx.js.
import * as THREE from 'three';
import { treeGeometry, farTreeGeometry, rockGeometry, iceGeometry, logGeometry, snowmanGeometry, hareGeometry, cabinGeometry, balloonGeometry, facet, dotTexture, snowTexture, textCanvas, FONT, wrap, merge, M } from './geo.js';
import { noise2, rng, clamp, smoothstep } from './course.js';
import { Powder, Snowfall, Trail, Avalanche } from './fx.js';

const KIND_COLOR = { red: '#ff3d4a', blue: '#2f8cff', gold: '#ffc21f' };
const BURST = { red: '#ff7a84', blue: '#8cc4ff', gold: '#ffe27a' };
const BAKE_W = 96, BAKE_PX = 4; // metres across a painted snow tile, pixels per metre

export class World {
  constructor(app) {
    this.app = app;
    this.scene = app.scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.far = new THREE.Group(); // follows the camera: sky, stars, aurora, mountains
    this.scene.add(this.far);
    this.snowTex = snowTexture();
    this.dot = dotTexture();
    this.shadowTex = dotTexture('rgba(30,45,100,0.9)', 'rgba(30,45,100,0)');
    this.hemi = new THREE.HemisphereLight('#ffffff', '#888888', 1);
    this.sun = new THREE.DirectionalLight('#ffffff', 2);
    this.fill = new THREE.DirectionalLight('#ffffff', 0.8); // from up the hill, so what you see from behind is never black
    this.scene.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.keep = new Set([this.snowTex, this.dot, this.shadowTex]); // textures shared between courses
    this.t = 0;
    this.signMode = 'pc';
  }

  clear() {
    const dispose = (o) => o.traverse((m) => {
      if (m.geometry) m.geometry.dispose();
      if (m.material) for (const mm of [].concat(m.material)) { if (mm.map && !this.keep.has(mm.map)) mm.map.dispose(); mm.userData.bake?.dispose(); mm.dispose(); }
    });
    dispose(this.root); dispose(this.far);
    this.root.clear(); this.far.clear();
  }

  load(course, { signMode = 'pc', lessons = {} } = {}) {
    this.clear();
    this.course = course;
    this.cullable = [];
    this.lods = [];
    this.smoke = null;
    this.signMode = signMode;
    this.lessons = lessons;
    const th = course.theme;
    this.theme = th;
    this.scene.fog = new THREE.FogExp2(th.fog, th.fogDensity);
    this.scene.background = new THREE.Color(th.fog);
    this.hemi.color.set(th.hemi[0]); this.hemi.groundColor.set(th.hemi[1]); this.hemi.intensity = th.hemi[2];
    this.sun.color.set(th.sunColor); this.sun.intensity = th.sunI;
    this.sunDir = new THREE.Vector3(...th.sun).normalize();
    this.fill.color.set(th.hemi[0]); this.fill.intensity = th.fill ?? 1.2;
    this.buildSky();
    this.buildMountains();
    this.buildTerrain();
    this.buildForest();
    this.buildObstacles();
    this.buildBalloons();
    this.buildRings();
    this.buildFlagsAndGates();
    this.buildPoles();
    this.buildSigns();
    this.buildIce();
    this.buildCaves();
    this.buildCabins();
    this.buildHares();
    this.buildCrowd();
    this.buildLanterns();
    this.snowfall = new Snowfall(this.root, th.snowfall || 0);
    this.powder = new Powder(this.root);
    this.trails = [new Trail(this.root, th), new Trail(this.root, th)];
    this.slide = course.avalanche ? new Avalanche(this.root, course, th) : null;
    this.buildShadow();
  }

  // ---- sky, clouds, stars, aurora ----
  buildSky() {
    const th = this.theme;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(th.sky[0]) }, horizon: { value: new THREE.Color(th.sky[1]) }, haze: { value: new THREE.Color(th.fog) },
        sunDir: { value: this.sunDir }, sunColor: { value: new THREE.Color(th.sunColor) }, night: { value: th.night ? 1 : 0 },
        clouds: { value: th.clouds || 0 }, cloudColor: { value: new THREE.Color(th.cloudColor || '#ffffff') }, t: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top, horizon, haze, sunDir, sunColor, cloudColor; uniform float night, clouds, t; varying vec3 vDir;
        float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
        void main(){
          vec3 d = normalize(vDir); float h = d.y;
          vec3 c = mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.55));
          c = mix(haze, c, smoothstep(-0.02, 0.13, h));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += sunColor * (pow(s, 7.0) * (night > 0.5 ? 0.04 : 0.22) + pow(s, 60.0) * (night > 0.5 ? 0.1 : 0.35));
          if (clouds > 0.0 && h > 0.02) {
            vec2 p = d.xz / (h + 0.16) * 1.35 + vec2(t * 0.006, 0.0);
            float f = n2(p) * 0.55 + n2(p * 2.3 + 4.1) * 0.28 + n2(p * 5.1 + 9.7) * 0.17;
            float k = smoothstep(1.02 - clouds * 0.75, 1.22 - clouds * 0.62, f) * smoothstep(0.02, 0.16, h);
            vec3 cc = mix(mix(top, horizon, 0.6), cloudColor, smoothstep(0.35, 0.8, f)) + sunColor * pow(s, 8.0) * 0.4;
            c = mix(c, cc, k * 0.85);
          }
          c += sunColor * pow(s, 1400.0) * (night > 0.5 ? 1.0 : 6.0);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), this.skyMat);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    this.far.add(sky);
    if (th.stars) {
      const n = 1600, pos = new Float32Array(n * 3), r = rng(5);
      for (let i = 0; i < n; i++) {
        const u = r() * 2 * Math.PI, y = 0.04 + r() * 0.96, R = 1200, k = Math.sqrt(1 - y * y);
        pos[i * 3] = Math.cos(u) * k * R; pos[i * 3 + 1] = y * R; pos[i * 3 + 2] = Math.sin(u) * k * R;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe8ff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
      stars.renderOrder = -9; stars.frustumCulled = false;
      this.far.add(stars);
    }
    this.auroraMat = null;
    if (th.aurora) {
      this.auroraMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { t: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float t; varying vec2 vUv;
          float h(float x){ return fract(sin(x * 127.1) * 43758.5453); }
          float n(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); }
          void main(){
            float x = vUv.x * 18.0;
            float curtain = n(x + t * 0.15) * 0.6 + n(x * 3.1 - t * 0.3) * 0.4;
            float rays = 0.55 + 0.45 * sin(vUv.x * 220.0 + n(x * 2.0 + t * 0.2) * 9.0);
            float base = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
            vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.35, 1.0), smoothstep(0.35, 0.9, vUv.y));
            float a = base * curtain * rays * 0.85 * smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
            gl_FragColor = vec4(col * a, a);
            #include <colorspace_fragment>
          }`,
      });
      for (const [r, y, th0, len] of [[900, 200, 2.5, 1.5], [1000, 290, 3.3, 1.5], [850, 150, 3.9, 1.3]]) {
        const g = new THREE.CylinderGeometry(r, r, 320, 64, 1, true, th0, len);
        const m = new THREE.Mesh(g, this.auroraMat);
        m.position.y = y; m.renderOrder = -8; m.frustumCulled = false;
        this.far.add(m);
      }
    }
  }

  // far ranges: two rings of ridges, faceted and lit by the course's sun; they never get closer
  buildMountains() {
    const th = this.theme, seed = this.course.spec.seed;
    const rock = new THREE.Color(th.mountains[0]), snow = new THREE.Color(th.mountains[1]), haze = new THREE.Color(th.fog), horizon = new THREE.Color(th.sky[1]);
    const L = this.sunDir;
    const ring = (R, hMin, hMax, n, rows, sd, fade, y0) => {
      const H = (a) => {
        let v = 0, amp = 1, f = 2.2, sum = 0;
        for (let o = 0; o < 4; o++) { const q = 1 - Math.abs(noise2(Math.cos(a) * f + sd + o * 7, Math.sin(a) * f + sd * 3)); v += q * q * amp; sum += amp; amp *= 0.5; f *= 2.1; }
        return hMin + (hMax - hMin) * Math.pow(v / sum, 2.2);
      };
      const P = [];
      for (let i = 0; i <= n; i++) {
        const a = ((i % n) / n) * Math.PI * 2, h = H(a), row = [];
        for (let k = 0; k <= rows; k++) {
          const u = k / rows, bump = noise2(a * 26 + sd, u * 5 + sd) * 0.5 + noise2(a * 60 + sd, u * 11) * 0.25;
          const r = R + (1 - Math.pow(1 - u, 1.5)) * h * 0.95 + bump * h * 0.32 * (1 - u * 0.8);
          const aa = a + (k % 2 ? Math.PI / n : 0) * (k < rows ? 1 : 0);
          row.push([Math.sin(aa) * r, k ? y0 + h * Math.pow(u, 1.15) : y0 - R * 0.36, Math.cos(aa) * r]); // the foot goes down out of sight
        }
        P.push(row);
      }
      const arr = [], lv = [];
      for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) {
        const a = P[i][k], b = P[i + 1][k], c = P[i][k + 1], d = P[i + 1][k + 1];
        arr.push(...a, ...c, ...b, ...b, ...c, ...d); lv.push(k / rows, k / rows);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3));
      facet(g, (c, p, nn, f) => {
        const lit = clamp(nn.x * L.x + nn.y * L.y + nn.z * L.z, 0, 1), u = lv[f];
        const s = smoothstep(0.28, 0.5, u * 0.6 + nn.y * 0.55 + noise2(p.x * 0.02, p.z * 0.02) * 0.12);
        c.copy(rock).multiplyScalar(0.55 + lit * 0.7);
        const sn = snow.clone().multiplyScalar(0.45 + lit * 0.75).lerp(rock, 0.32 * (1 - lit));
        c.lerp(sn, s);
        c.lerp(haze, fade);
        c.lerp(horizon, fade * 0.25);
      });
      // towards the horizon the range sinks into the haze
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.hazeC = { value: haze };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform vec3 hazeC;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(hazeC, diffuseColor.rgb, smoothstep(-0.03, 0.17, (vP.y - 30.0) / length(vP.xz)));');
      };
      mat.customProgramCacheKey = () => 'range';
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      return m;
    };
    this.mountains = new THREE.Group();
    const back = ring(1080, 170, 620, 120, 7, seed * 1.7 + 3, th.night ? 0.25 : 0.34, -60), front = ring(760, 60, 330, 96, 6, seed * 2.9 + 11, th.night ? 0.08 : 0.12, -70);
    back.renderOrder = -7; front.renderOrder = -6;
    back.material.depthWrite = false; front.material.depthWrite = false;
    this.mountains.add(back, front);
    this.far.add(this.mountains);
  }

  // ---- the snow ----
  // a painted tile for one stretch of snow, multiplied over it: shadows, tracks, ice, dye
  bake(sa, sb, x0) {
    const C = this.course, th = this.theme, pad = 0.5;
    const s0 = sa - pad, s1 = sb + pad;
    const W = BAKE_W * BAKE_PX, H = Math.round((s1 - s0) * BAKE_PX);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    // draw in metres: x across, s down the course
    const k = BAKE_PX, ky = H / (s1 - s0);
    g.setTransform(k, 0, 0, -ky, -x0 * k, H + s0 * ky);
    const sh = new THREE.Color(th.shadow || '#7f9fdc');
    const rgba = (a, c = sh) => `rgba(${Math.round(c.clone().convertLinearToSRGB().r * 255)},${Math.round(c.clone().convertLinearToSRGB().g * 255)},${Math.round(c.clone().convertLinearToSRGB().b * 255)},${a})`;
    const path = (f, from = sa - 2, to = sb + 2, step = 1) => { g.beginPath(); for (let s = from; s <= to + 1e-6; s += step) { const x = f(s); if (s === from) g.moveTo(x, s); else g.lineTo(x, s); } };
    // big soft patches so the slope is not one flat white
    for (let s = Math.floor(s0 / 8) * 8; s < s1 + 8; s += 8) for (let x = Math.floor(x0 / 8) * 8; x < x0 + BAKE_W; x += 8) {
      const v = noise2(x * 0.045 + 3, s * 0.045);
      if (v < 0.05) continue;
      const q = g.createRadialGradient(x, s, 0, x, s, 9); q.addColorStop(0, rgba(0.2 * v)); q.addColorStop(1, rgba(0));
      g.fillStyle = q; g.fillRect(x - 9, s - 9, 18, 18);
    }
    // old tracks winding down the run
    const r = rng(C.spec.seed + 71);
    for (let i = 0; i < 7; i++) {
      const a = 2 + r() * 5, L = 9 + r() * 12, ph = r() * 6, o = (r() - 0.5) * 12;
      const f = (s) => C.cx(s) + o + a * Math.sin(s / L + ph) + Math.sin(s / 47 + ph) * 3;
      path(f); g.lineWidth = 0.26; g.strokeStyle = rgba(0.3); g.stroke();
      path((s) => f(s) + 0.3); g.lineWidth = 0.14; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke();
    }
    // blue ice
    for (const a of C.iceAreas) {
      if (a.s1 < s0 - 2 || a.s0 > s1 + 2) continue;
      const w = (s) => a.w * Math.sqrt(Math.sin(Math.PI * clamp((s - a.s0) / (a.s1 - a.s0), 0, 1))) + noise2(s * 0.5, a.s0) * 0.5;
      g.beginPath();
      for (let s = a.s0; s <= a.s1; s += 0.5) g.lineTo(C.cx(s) + a.ox - w(s), s);
      for (let s = a.s1; s >= a.s0; s -= 0.5) g.lineTo(C.cx(s) + a.ox + w(s), s);
      g.closePath();
      g.fillStyle = th.night ? 'rgba(90,170,235,0.8)' : 'rgba(96,190,232,0.78)'; g.fill();
      g.lineWidth = 0.35; g.strokeStyle = 'rgba(255,255,255,0.75)'; g.stroke();
      g.save(); g.clip();
      const q = rng(Math.round(a.s0));
      for (let i = 0; i < (a.s1 - a.s0) * 0.8; i++) {
        const s = a.s0 + q() * (a.s1 - a.s0), x = C.cx(s) + a.ox + (q() - 0.5) * 2 * a.w;
        g.lineWidth = 0.12 + q() * 0.3; g.strokeStyle = `rgba(255,255,255,${0.2 + q() * 0.5})`;
        g.beginPath(); g.moveTo(x, s); g.lineTo(x + (q() - 0.5) * 3, s + 1.5 + q() * 5); g.stroke();
      }
      g.restore();
    }
    // shadows of trees, rocks and huts, lying away from the sun
    const D = this.sunDir, sx = clamp(-D.x / D.y, -1.7, 1.7), ss = clamp(D.z / D.y, -1.7, 1.7);
    const cast = (x, s, h, w, a) => {
      const ox = sx * h, os = ss * h, l = Math.hypot(ox, os) || 1, nx = -os / l, ns = ox / l;
      for (const [kw, ka] of [[1.35, 0.3], [1, 0.4], [0.62, 0.5]]) {
        g.fillStyle = rgba(a * ka);
        g.beginPath(); g.moveTo(x + nx * w * kw * 0.55, s + ns * w * kw * 0.55);
        g.lineTo(x + ox * 0.22 + nx * w * kw, s + os * 0.22 + ns * w * kw); g.lineTo(x + ox * (0.94 + kw * 0.06), s + os * (0.94 + kw * 0.06));
        g.lineTo(x + ox * 0.22 - nx * w * kw, s + os * 0.22 - ns * w * kw); g.lineTo(x - nx * w * kw * 0.55, s - ns * w * kw * 0.55); g.fill();
      }
      const q = g.createRadialGradient(x, s, 0, x, s, w * 1.3); q.addColorStop(0, rgba(a * 0.8)); q.addColorStop(1, rgba(0));
      g.fillStyle = q; g.fillRect(x - w * 1.4, s - w * 1.4, w * 2.8, w * 2.8);
    };
    const dark = th.night ? 0.75 : 1;
    for (const t of C.trees) if (t.s > s0 - 14 && t.s < s1 + 14 && Math.abs(t.x - x0 - BAKE_W / 2) < BAKE_W / 2 + 8) cast(t.x, t.s, 4.4 * t.scale, 1.45 * t.scale, dark);
    for (const o of C.obstacles) if (o.kind !== 'tree' && o.s > s0 - 9 && o.s < s1 + 9) cast(o.x, o.s, Math.min(o.h, 5), o.r * 1.05, dark);
    for (const b of C.cabins) if (b.s > s0 - 16 && b.s < s1 + 16) cast(b.x, b.s, 5 * b.k, 3.6 * b.k, dark);
    // dye arrows before a fork
    for (const a of C.arrows) {
      if (a.s < s0 - 9 || a.s > s1 + 9) continue;
      const x = C.cx(a.s) + a.ox;
      g.save(); g.translate(x, a.s); g.rotate(-a.dir * 0.5);
      g.fillStyle = 'rgba(40,120,245,0.8)';
      g.beginPath(); for (const [px, py] of [[-0.55, -4], [0.55, -4], [0.55, 1], [1.7, 1], [0, 4], [-1.7, 1], [-0.55, 1]]) g.lineTo(px, py); g.fill();
      g.restore();
    }
    // kickers: a painted ramp, chevrons, and the orange line to jump from
    for (const f of C.kickers) {
      if (f.s < s0 - 2 || f.s - Math.min(f.len, 10) > s1 + 2) continue;
      const len = Math.min(f.len, 10), x = C.cx(f.s) + f.ox, w = f.w / 2;
      const q = g.createLinearGradient(0, f.s - len, 0, f.s); q.addColorStop(0, 'rgba(255,150,60,0)'); q.addColorStop(1, 'rgba(255,150,60,0.4)');
      g.fillStyle = q; g.fillRect(x - w, f.s - len, f.w, len);
      g.strokeStyle = 'rgba(255,110,40,0.75)'; g.lineWidth = 0.4;
      for (let i = 1; i <= 3; i++) { const y = f.s - len + (len * i) / 4; g.beginPath(); g.moveTo(x - w * 0.5, y - 0.8); g.lineTo(x, y + 0.5); g.lineTo(x + w * 0.5, y - 0.8); g.stroke(); }
      g.fillStyle = 'rgba(255,92,30,0.95)'; g.fillRect(x - w, f.s - 0.8, f.w, 0.9);
    }
    // start line, chequered finish
    const inner = (s) => C.hw(s) - 5;
    if (s0 < 2 && s1 > -1) { g.fillStyle = 'rgba(47,140,255,0.85)'; g.fillRect(C.cx(0) - inner(0), 0, inner(0) * 2, 0.9); }
    const F = C.length;
    if (s0 < F + 4 && s1 > F - 1) for (let i = -Math.ceil(inner(F)); i < inner(F); i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) & 1 ? 'rgba(235,45,80,0.92)' : 'rgba(255,255,255,1)'; g.fillRect(C.cx(F) + i, F + j, 1, 1); }
    // inside the ice cave the light is dim and blue
    for (const c of C.caves) {
      if (c.s1 < s0 - 12 || c.s0 > s1 + 12) continue;
      g.globalCompositeOperation = 'multiply';
      const q = g.createLinearGradient(0, c.s0 - 9, 0, c.s1 + 9), a = 9 / (c.s1 - c.s0 + 18), col = (v) => `rgb(${255 - v * 170},${255 - v * 110},${255 - v * 50})`;
      q.addColorStop(0, col(0)); q.addColorStop(a * 1.6, col(1)); q.addColorStop(1 - a * 1.8, col(1)); q.addColorStop(1, col(0));
      g.fillStyle = q; g.fillRect(x0, s0, BAKE_W, s1 - s0);
      g.globalCompositeOperation = 'source-over';
    }
    // fade the paint out at the sides of the tile, where it stops
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const [a, b] of [[0, 26], [W, W - 26]]) { const q = g.createLinearGradient(a, 0, b, 0); q.addColorStop(0, '#fff'); q.addColorStop(0.15, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(Math.min(a, b), 0, 26, H); }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.snowTex.anisotropy;
    tex.onUpdate = () => { cv.width = cv.height = 1; tex.onUpdate = null; }; // it lives on the GPU now
    return { tex, box: new THREE.Vector4(x0, BAKE_W, s0, s1 - s0) };
  }

  snowMaterial(bake) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: this.snowTex });
    mat.userData.bake = bake.tex;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.bakeMap = { value: bake.tex };
      sh.uniforms.bakeBox = { value: bake.box };
      sh.uniforms.sunW = { value: this.sunDir };
      sh.uniforms.sunC = { value: this.sun.color };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBake; varying vec3 vW; uniform vec4 bakeBox;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vBake = vec2((position.x - bakeBox.x) / bakeBox.y, (-position.z - bakeBox.z) / bakeBox.w);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBake; varying vec3 vW; uniform sampler2D bakeMap; uniform vec3 sunW, sunC;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(bakeMap, vBake).rgb;')
        // ice crystals catching the sun as you move past
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 toCam = cameraPosition - vW; float dist = length(toCam);
            if (dist < 42.0) {
              vec2 g = vW.xz * 11.0, cell = floor(g); float a = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), b = fract(a * 57.31), c2 = fract(a * 311.7);
              vec2 dot2 = fract(g) - 0.5 - vec2(b - 0.5, c2 - 0.5) * 0.7;
              vec3 facetN = normalize(vec3(b - 0.5, 0.75, c2 - 0.5));
              float gl = pow(max(dot(facetN, normalize(sunW + toCam / dist)), 0.0), 160.0) * step(0.6, a) * (1.0 - smoothstep(0.03 + dist * 0.006, 0.09 + dist * 0.018, length(dot2)));
              totalEmissiveRadiance += sunC * gl * 1.8 * (1.0 - dist / 42.0);
            } }`);
    };
    mat.customProgramCacheKey = () => 'snow';
    return mat;
  }

  buildTerrain() {
    const C = this.course, th = this.theme;
    this.snowTex.anisotropy = Math.min(8, this.app.renderer.capabilities.getMaxAnisotropy());
    this.snowTex.needsUpdate = true;
    const snow = new THREE.Color(th.snow), shade = new THREE.Color(th.shade), rock = new THREE.Color(th.ice ? '#6fb0d2' : th.night ? '#3d4670' : '#77809c');
    const lips = C.kickers.map((k) => k.s);
    const NI = 52, OUT = [5, 12, 22, 36, 56, 84, 125, 180, 250];
    const CH = 40;
    this.terrain = new THREE.Group();
    for (let sa = C.sMin; sa < C.sMax - 1e-6; sa += CH) {
      const sb = Math.min(sa + CH, C.sMax);
      const rows = [];
      for (let s = sa; s <= sb + 1e-6; s += 1) rows.push(s);
      for (const ls of lips) if (ls > sa + 0.1 && ls < sb - 0.1) rows.push(ls - 0.03, ls + 0.03);
      rows.sort((a, b) => a - b);
      const cols = NI + 1 + OUT.length * 2;
      const nv = rows.length * cols;
      const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
      let v = 0;
      for (const s of rows) {
        const cx = C.cx(s), hw = C.hw(s), inner = hw + 10;
        const offs = [];
        for (let j = OUT.length - 1; j >= 0; j--) offs.push(-(inner + OUT[j]));
        for (let j = 0; j <= NI; j++) offs.push(-inner + (2 * inner * j) / NI);
        for (let j = 0; j < OUT.length; j++) offs.push(inner + OUT[j]);
        for (const o of offs) {
          const x = cx + o;
          pos[v * 3] = x; pos[v * 3 + 1] = C.heightS(x, s); pos[v * 3 + 2] = -s;
          uv[v * 2] = x / 7; uv[v * 2 + 1] = s / 7;
          const e = Math.abs(o) - (hw - 6);
          const c = snow.clone();
          if (e > 1) c.lerp(shade, Math.min(0.55, (e - 1) / 40));
          col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
          v++;
        }
      }
      const idx = [];
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j, b = a + 1, c2 = a + cols, d = c2 + 1;
        idx.push(a, b, c2, b, d, c2); // counter-clockwise seen from above: the snow faces up
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      // the normals at a chunk's first and last row come from the surface itself, so no seam shows
      const n = g.attributes.normal;
      for (const i of [0, rows.length - 1]) for (let j = 0; j < cols; j++) { const q = i * cols + j, m = C.normal(pos[q * 3], pos[q * 3 + 2]); n.setXYZ(q, m.x, m.y, m.z); }
      // steep snow shows rock (or blue ice)
      for (let i = 0; i < nv; i++) {
        const ny = n.getY(i);
        if (ny < 0.72) {
          const k = Math.min(1, (0.72 - ny) / 0.2) * 0.75;
          col[i * 3] += (rock.r - col[i * 3]) * k; col[i * 3 + 1] += (rock.g - col[i * 3 + 1]) * k; col[i * 3 + 2] += (rock.b - col[i * 3 + 2]) * k;
        }
      }
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.snowMaterial(this.bake(sa, sb, C.cx((sa + sb) / 2) - BAKE_W / 2)));
      mesh.matrixAutoUpdate = false;
      mesh.userData.range = [sa, sb];
      this.terrain.add(mesh);
      this.cullable.push(mesh);
    }
    this.root.add(this.terrain);
  }

  // instanced models in chunks along the course (so whole chunks are culled when out of view);
  // `lod` = lighter geometries for chunks further away (middle distance, far)
  instanced(geo, mat, items, place, { chunk = 200, lod = null } = {}) {
    const by = new Map();
    for (const it of items) { const k = Math.floor(it.s / chunk); if (!by.has(k)) by.set(k, []); by.get(k).push(it); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const out = [];
    for (const list of by.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        const o = place(it, p, e, sc, i);
        q.setFromEuler(e);
        m4.compose(p, q, sc);
        im.setMatrixAt(i, m4);
        if (o && o.color) im.setColorAt(i, o.color);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      let a = Infinity, b = -Infinity;
      for (const it of list) { a = Math.min(a, it.s); b = Math.max(b, it.s); }
      im.userData.range = [a - 10, b + 10];
      im.userData.items = list;
      this.root.add(im);
      if (lod) {
        const [lo, far] = lod.map((g) => {
          const q = new THREE.InstancedMesh(g, mat, 0);
          q.instanceMatrix = im.instanceMatrix; q.instanceColor = im.instanceColor; q.count = list.length; q.boundingSphere = im.boundingSphere;
          this.root.add(q);
          return q;
        });
        this.lods.push({ hi: im, lo, far, range: im.userData.range });
      } else this.cullable.push(im);
      out.push(im);
    }
    return out;
  }

  buildForest() {
    const C = this.course, th = this.theme;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const r = rng(C.spec.seed + 9);
    const tint = new THREE.Color();
    for (const kind of [0, 1]) {
      this.instanced(treeGeometry(th.treeTint, kind + 1, kind ? 5 : 4), mat, C.trees.filter((_, i) => i % 2 === kind), (t, p, e, sc) => {
        p.set(t.x, C.heightS(t.x, t.s) - 0.2, -t.s);
        e.set((r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.1);
        const w = 0.92 + r() * 0.22;
        sc.set(t.scale * w, t.scale * (0.95 + r() * 0.35), t.scale * w);
        const v = 0.82 + r() * 0.3;
        return { color: tint.setRGB(v, v, v * 1.02) };
      }, { chunk: 80, lod: [treeGeometry(th.treeTint, kind + 1, 3, 4), farTreeGeometry(th.treeTint)] });
    }
  }

  buildObstacles() {
    const C = this.course;
    const of = (k) => C.obstacles.filter((o) => o.kind === k);
    const r = rng(3), vc = () => new THREE.MeshLambertMaterial({ vertexColors: true });
    if (of('rock').length) this.instanced(rockGeometry(4), vc(), of('rock'), (o, p, e, sc) => { p.set(o.x, C.heightS(o.x, o.s) - 0.15, -o.s); e.set(0, r() * 6, 0); sc.set(o.scale, o.scale, o.scale); });
    if (of('ice').length) this.instanced(iceGeometry(), this.iceMaterial(), of('ice'), (o, p, e, sc) => { p.set(o.x, C.heightS(o.x, o.s) - 0.2, -o.s); e.set(0, r() * 6, 0); sc.set(o.r * 1.2, o.h * 0.8, o.r * 1.2); });
    this.men = of('snowman').length ? this.instanced(snowmanGeometry(), vc(), of('snowman'), (o, p, e, sc) => { p.set(o.x, C.heightS(o.x, o.s), -o.s); e.set(0, Math.PI + (r() - 0.5) * 0.7, 0); sc.setScalar(o.scale); }) : []; // facing up the slope, at you
    for (const im of this.men) im.userData.rest = im.instanceMatrix.array.slice();
    for (const l of C.logs) {
      const m = new THREE.Mesh(logGeometry(l.x1 - l.x0), vc());
      m.position.set((l.x0 + l.x1) / 2, C.heightS((l.x0 + l.x1) / 2, l.s) - 0.05, -l.s);
      this.root.add(m);
    }
  }
  iceMaterial() { return new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#ffffff', emissive: '#1d6f9a', emissiveIntensity: this.theme.night ? 0.5 : 0.28 }); }

  smashMan(o, turbo) {
    for (const im of this.men) {
      const i = im.userData.items.indexOf(o);
      if (i < 0) continue;
      im.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true;
    }
    const y = this.course.heightS(o.x, o.s);
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.28, k = Math.random();
      this.powder.emit(o.x + Math.cos(a) * 0.4, y + 0.3 + k * 1.9, -o.s + Math.sin(a) * 0.4, Math.cos(a) * (1.5 + Math.random() * 4), 1.5 + Math.random() * 4, Math.sin(a) * 3 - (turbo ? 16 : 9) * Math.random(), 0.5 + Math.random() * 0.6, '#ffffff', 0.18 + Math.random() * 0.5);
    }
    for (const [c, n] of [['#e0364f', 5], ['#3a78d8', 4], ['#ff8a2a', 2]]) for (let i = 0; i < n; i++) this.powder.emit(o.x, y + 1.6, -o.s, (Math.random() - 0.5) * 7, 4 + Math.random() * 4, -8 - Math.random() * 6, 1, c, 0.16, 1);
  }

  // ---- balloons (instanced, bobbing on their strings) ----
  buildBalloons() {
    const C = this.course, night = this.theme.night;
    this.bl = { list: [...C.balloons].sort((a, b) => a.s - b.s), meshes: {} };
    for (const k of ['red', 'blue', 'gold']) {
      const items = this.bl.list.map((c, i) => ({ c, i })).filter((o) => o.c.kind === k);
      if (!items.length) continue;
      const mat = new THREE.MeshLambertMaterial({ color: KIND_COLOR[k], vertexColors: true, emissive: KIND_COLOR[k], emissiveIntensity: night ? 0.55 : 0.2 });
      const im = new THREE.InstancedMesh(balloonGeometry(k === 'gold' ? 0.54 : 0.42), mat, items.length);
      im.frustumCulled = false;
      this.root.add(im);
      this.bl.meshes[k] = { im, items };
    }
    for (const c of this.bl.list) c.wy = C.heightS(c.x, c.s) + c.y;
    this.bl.got = new Uint8Array(this.bl.list.length);
    this.bl.glow = null;
    const n = this.bl.list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    this.bl.list.forEach((c, i) => {
      pos.set([c.x, c.wy, -c.s], i * 3);
      const cc = new THREE.Color(KIND_COLOR[c.kind]); col.set([cc.r, cc.g, cc.b], i * 3);
      if (!night && c.kind !== 'gold') pos[i * 3 + 1] = -1e5; // by day only the gold ones shine
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.bl.glow = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, map: this.dot, vertexColors: true, transparent: true, opacity: night ? 0.7 : 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.bl.glow.frustumCulled = false;
    this.bl.glow.userData.rest = pos.slice();
    this.root.add(this.bl.glow);
    this.updateBalloons(0, 0, true);
  }

  // the run's balloons are sorted the same way as ours (by s), so index i matches
  collect(i) {
    this.bl.got[i] = 1;
    const c = this.bl.list[i], p = this.bl.glow.geometry.attributes.position;
    p.setY(i, -1e5); p.needsUpdate = true;
    for (let j = 0; j < (c.kind === 'gold' ? 46 : 24); j++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * 2 - 1, sp = 2.5 + Math.random() * 3.5, q = Math.sqrt(1 - b * b);
      this.powder.emit(c.x, c.wy, -c.s, Math.cos(a) * sp * q, b * sp + 1, Math.sin(a) * sp * q - 7, 0.4 + Math.random() * 0.35, j % 3 ? KIND_COLOR[c.kind] : BURST[c.kind], 0.05 + Math.random() * 0.07, 1);
    }
  }

  // a new run: everything is back in its place
  resetRun() {
    if (!this.bl) return;
    this.bl.got.fill(0);
    const p = this.bl.glow.geometry.attributes.position;
    p.array.set(this.bl.glow.userData.rest); p.needsUpdate = true;
    this.updateBalloons(0, 0, true);
    for (const r of this.rings) { r.mesh.visible = true; r.mesh.scale.setScalar(1); r.mesh.material.opacity = 0.95; r.passed = 0; }
    for (const im of this.men) { im.instanceMatrix.array.set(im.userData.rest); im.instanceMatrix.needsUpdate = true; }
    for (const h of this.hareList) { h.go = 0; h.mesh.visible = true; }
    for (const t of this.trails) t.reset();
    this.slide?.reset();
  }

  updateBalloons(t, s, all = false) {
    const m4 = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), p = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler();
    for (const k in this.bl.meshes) {
      const { im, items } = this.bl.meshes[k];
      for (let j = 0; j < items.length; j++) {
        const { c, i } = items[j];
        if (Math.abs(c.s - s) > 260 && !all) continue;
        e.set(Math.sin(t * 1.3 + i) * 0.13, 0, Math.cos(t * 1.6 + i * 1.7) * 0.13);
        q.setFromEuler(e);
        p.set(c.x, c.wy + Math.sin(t * 2.2 + i) * 0.1, -c.s);
        sc.setScalar(this.bl.got[i] ? 0 : 1);
        im.setMatrixAt(j, m4.compose(p, q, sc));
      }
      im.instanceMatrix.needsUpdate = true;
    }
  }

  buildRings() {
    const C = this.course;
    const arrow = textCanvas(128, 128);
    { const g = arrow.ctx; g.lineWidth = 15; g.lineCap = g.lineJoin = 'round'; for (const [y, a] of [[92, 0.45], [58, 0.95]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(30, y); g.lineTo(64, y - 30); g.lineTo(98, y); g.stroke(); } arrow.tex.needsUpdate = true; }
    this.rings = [...C.rings].sort((a, b) => a.s - b.s).map((g) => {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(g.r, 0.13, 8, 36), new THREE.MeshBasicMaterial({ color: '#ff5fae', transparent: true, opacity: 0.95 }));
      const inner = new THREE.Mesh(new THREE.TorusGeometry(g.r - 0.24, 0.035, 6, 36), new THREE.MeshBasicMaterial({ color: '#fff0f8' }));
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(g.r * 1.1, g.r * 1.1), new THREE.MeshBasicMaterial({ map: arrow.tex, color: '#ff9fd0', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
      const at = new THREE.Group();
      at.position.set(g.x, C.heightS(g.x, g.s) + g.y, -g.s);
      mesh.add(inner);
      at.add(mesh, disc);
      this.root.add(at);
      return { g, at, mesh, disc, passed: 0 };
    });
  }
  passRing(i) { const r = this.rings[i]; if (r) r.passed = 0.001; }

  buildFlagsAndGates() {
    const C = this.course;
    const parts = [];
    for (const f of C.flags) {
      const y = C.heightS(f.x, f.s);
      parts.push([new THREE.CylinderGeometry(0.04, 0.04, 2.6, 5), '#333844', M(f.x, y + 1.3, -f.s)]);
      parts.push([new THREE.BoxGeometry(0.03, 0.6, 0.95), '#ff6a2a', M(f.x, y + 2.25, -f.s + 0.48)]);
      parts.push([new THREE.BoxGeometry(0.035, 0.18, 0.95), '#ffffff', M(f.x, y + 2.25, -f.s + 0.48)]);
    }
    if (parts.length) this.root.add(new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.gate(0, 'START', '#2f8cff');
    this.gate(C.length, 'FINISH', '#ff3b5c');
  }

  gate(s, label, color) {
    const C = this.course, cx = C.cx(s), w = C.hw(s) - 4.5;
    const yl = C.heightS(cx - w, s), yr = C.heightS(cx + w, s), top = Math.max(yl, yr) + 5.6;
    const parts = [];
    for (const [x, y] of [[cx - w, yl], [cx + w, yr]]) {
      const n = 6, h = (top - y + 0.6) / n;
      for (let i = 0; i < n; i++) parts.push([new THREE.CylinderGeometry(0.42, 0.42, h, 8), i % 2 ? '#ffffff' : color, M(x, y + h * (i + 0.5), -s)]);
      parts.push([new THREE.IcosahedronGeometry(0.62, 1), '#ffd23f', M(x, top + 0.9, -s)]);
    }
    this.root.add(new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const { ctx, tex } = textCanvas(1024, 128);
    const g = ctx.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#ffffff'); g.addColorStop(0.12, color); g.addColorStop(1, color);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 128);
    if (label === 'FINISH') for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(i * 32, j * 32, 32, 32); }
    ctx.fillStyle = '#fff'; ctx.font = `italic 900 92px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(10,20,50,0.55)'; ctx.strokeText(label, 512, 70); ctx.fillText(label, 512, 70);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(2 * w, 2), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    banner.position.set(cx, top - 0.5, -s);
    this.root.add(banner);
  }

  // marker poles along both edges: they show the way and make the speed readable
  buildPoles() {
    const C = this.course, items = [];
    for (let s = 14; s < C.length; s += 14) for (const side of [-1, 1]) {
      if (C.caveAt(s)) continue;
      const x = C.cx(s) + side * (C.hw(s) - 4.4);
      items.push({ s, x, y: C.heightS(x, s) });
    }
    const geo = merge([[new THREE.CylinderGeometry(0.045, 0.045, 1.5, 5), '#ff5a2a', M(0, 0.75, 0)], [new THREE.CylinderGeometry(0.05, 0.05, 0.3, 5), '#ffffff', M(0, 1.05, 0)], [new THREE.SphereGeometry(0.07, 6, 4), '#ffffff', M(0, 1.52, 0)]]);
    this.instanced(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), items, (o, p, e, sc) => { p.set(o.x, o.y, -o.s); e.set(0, 0, 0); sc.set(1, 1, 1); });
  }

  buildSigns() {
    const C = this.course;
    this.signs = [];
    for (const sg of C.signs) {
      const lesson = sg.kind === 'lesson';
      const W = lesson ? 3.6 : 3.2, Hh = lesson ? 2.0 : 1.0;
      const { ctx, tex } = textCanvas(1024, lesson ? 570 : 300);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      const y = C.heightS(sg.x, sg.s);
      mesh.position.set(sg.x, y + (lesson ? 2.6 : 3.4), -sg.s);
      // face the rider coming down (a little toward the centre)
      mesh.rotation.y = lesson ? Math.sign(sg.x - C.cx(sg.s)) * -0.35 : 0;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, lesson ? 1.8 : 3, 5), new THREE.MeshLambertMaterial({ color: '#5a3c28' }));
      post.position.set(sg.x, y + (lesson ? 0.9 : 1.5), -sg.s - 0.05);
      this.root.add(mesh, post);
      const item = { sg, ctx, tex, mesh };
      this.signs.push(item);
      this.drawSign(item);
    }
  }

  drawSign({ sg, ctx, tex }) {
    const c = ctx.canvas, W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    const bg = sg.kind === 'warn' ? '#ff6a2a' : sg.kind === 'fork' ? '#2f8cff' : 'rgba(12,22,48,0.92)';
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(6, 6, W - 12, H - 12, 34); ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (sg.kind === 'lesson') {
      const L = this.lessons[sg.key] || { title: sg.key, vr: '', pc: '' };
      ctx.font = `900 76px ${FONT}`;
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(L.title, W / 2, 86);
      ctx.fillStyle = '#fff';
      ctx.font = `700 50px ${FONT}`;
      const lines = wrap(ctx, L[this.signMode] || L.pc, W - 90);
      lines.slice(0, 6).forEach((l, i) => ctx.fillText(l, W / 2, 180 + i * 66));
    } else {
      ctx.font = `900 120px ${FONT}`;
      ctx.fillText(sg.text, W / 2, H / 2 + 6);
    }
    tex.needsUpdate = true;
  }
  setSignMode(mode) {
    if (mode === this.signMode) return;
    this.signMode = mode;
    for (const s of this.signs || []) this.drawSign(s);
  }

  buildIce() {
    const C = this.course, mat = this.iceMaterial();
    const col = (geo) => facet(geo, (c, p, n) => c.set('#4aa6d2').lerp(new THREE.Color('#e6fbff'), clamp(0.35 + n.y * 0.45 + n.x * 0.2, 0, 1)));
    for (const a of C.arches) {
      const R = C.hw(a.s) - 2.5;
      const g = new THREE.TorusGeometry(R, 1.1, 6, 22, Math.PI), p = g.attributes.position, r = rng(Math.round(a.s));
      const jit = new Map();
      for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!jit.has(k)) jit.set(k, [r() - 0.5, r() - 0.5, r() - 0.5]); const j = jit.get(k); p.setXYZ(i, p.getX(i) + j[0], p.getY(i) + j[1], p.getZ(i) + j[2] * 1.4); }
      const m = new THREE.Mesh(col(g), mat);
      m.position.set(C.cx(a.s), C.base(a.s) - 0.4, -a.s);
      m.scale.set(1, 0.75, 1);
      this.root.add(m);
    }
    const blocks = [];
    const r = rng(C.spec.seed + 4);
    for (const w of C.icewalls) {
      for (let s = w.s0; s <= w.s1; s += 5) {
        const e = 3 + r() * 7;
        blocks.push({ s, x: C.cx(s) + w.side * (C.hw(s) - 6 + e), h: 4 + r() * 7, w: 2 + r() * 2.5 });
      }
    }
    if (blocks.length) this.instanced(col(new THREE.DodecahedronGeometry(1, 0)), mat, blocks, (b, p, e, sc) => {
      p.set(b.x, C.heightS(b.x, b.s) + b.h * 0.3, -b.s); e.set(r() * 0.4, r() * 6, r() * 0.4); sc.set(b.w, b.h, b.w);
    });
  }

  // a tunnel of glacier ice: a faceted vault, a snow-covered back, icicles and glowing crystals
  buildCaves() {
    const C = this.course;
    for (const cv of C.caves) {
      const r = rng(Math.round(cv.s0) + 5), K = 16, step = 3.2;
      const inn = [], out = [];
      for (let s = cv.s0; s <= cv.s1 + 0.1; s += step) {
        const cx = C.cx(s), hw = C.hw(s), b = C.base(s), a1 = [], a2 = [];
        for (let k = 0; k <= K; k++) {
          const a = Math.PI * (1 - k / K), j = 1 + (r() - 0.5) * 0.16;
          const y = Math.pow(Math.sin(a), 0.72);
          a1.push([cx + Math.cos(a) * (hw - 0.6) * (k === 0 || k === K ? 1.08 : j), b - 0.6 + y * cv.h * j, -s + (r() - 0.5) * 1.6]);
          a2.push([cx + Math.cos(a) * (hw + 12), b + 5 + Math.sin(a) * (cv.h - 1.5) + (r() - 0.5) * 1.2, -s + (r() - 0.5)]);
        }
        inn.push(a1); out.push(a2);
      }
      const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...b, ...d, ...c);
      const vault = [], back = [], face = [];
      for (let i = 0; i < inn.length - 1; i++) for (let k = 0; k < K; k++) {
        quad(vault, inn[i][k], inn[i][k + 1], inn[i + 1][k], inn[i + 1][k + 1]);
        quad(back, out[i][k], out[i + 1][k], out[i][k + 1], out[i + 1][k + 1]);
      }
      for (const [i, z] of [[0, 1], [inn.length - 1, -1]]) for (let k = 0; k < K; k++) {
        const mid = (q) => { const a = inn[i][q], b = out[i][q]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + Math.sin(q * 5) * 0.5, a[2] + z * (1.2 + Math.sin(q * 3.3))]; };
        quad(face, inn[i][k], mid(k), inn[i][k + 1], mid(k + 1)); quad(face, mid(k), out[i][k], mid(k + 1), out[i][k + 1]);
      }
      const mk = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3)); return g; };
      const deep = new THREE.Color('#0d4a86'), mid = new THREE.Color('#2a97cf'), pale = new THREE.Color('#c4f4ff');
      const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
      this.root.add(new THREE.Mesh(facet(mk(vault), (c, p, n, f) => {
        const u = clamp((p.y - C.base(-p.z)) / cv.h, 0, 1), h = Math.abs(noise2(f * 0.77, f * 0.31)), ends = Math.min(-p.z - cv.s0, cv.s1 + p.z);
        c.copy(deep).lerp(mid, clamp(u * 0.9 + h * 0.5, 0, 1)).lerp(pale, clamp((h > 0.62 ? 0.55 : 0) + (1 - clamp(ends / 14, 0, 1)) * 0.55, 0, 0.9)).multiplyScalar(0.8 + Math.abs(n.z) * 0.5);
      }), basic()));
      this.root.add(new THREE.Mesh(facet(mk(face), (c, p, n) => c.set('#3d9bcc').lerp(pale, clamp(0.35 + Math.abs(n.x) * 0.4 + n.y * 0.4, 0, 1))), basic()));
      this.root.add(new THREE.Mesh(facet(mk(back), (c) => c.set(this.theme.snow)), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
      // icicles
      const ic = [], gl = [];
      for (let s = cv.s0 + 1; s < cv.s1; s += 1.5) { const a = Math.PI * (0.22 + r() * 0.56), hw = C.hw(s); ic.push({ s, x: C.cx(s) + Math.cos(a) * (hw - 1), y: C.base(s) - 0.4 + Math.pow(Math.sin(a), 0.72) * cv.h, l: 0.8 + r() * 2.4 }); }
      this.instanced(new THREE.ConeGeometry(0.22, 1, 5), new THREE.MeshBasicMaterial({ color: '#a9ecff' }), ic, (o, p, e, sc) => { p.set(o.x, o.y - o.l / 2, -o.s); e.set(Math.PI, 0, 0); sc.set(1, o.l, 1); });
      for (let s = cv.s0 + 5; s < cv.s1 - 3; s += 5) for (const side of [-1, 1]) if (r() < 0.8) { const x = C.cx(s) + side * (C.hw(s) - 2.6 - r()); for (let j = 0; j < 3; j++) gl.push({ s: s + r() * 1.6, x: x + (r() - 0.5) * 1.4, k: 0.3 + r() * 0.6, c: r() < 0.7 ? '#5ff2ff' : '#d58bff', a: (r() - 0.5) * 0.9 }); }
      const cc = new THREE.Color();
      this.instanced(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), gl, (o, p, e, sc) => { p.set(o.x, C.heightS(o.x, o.s) + o.k * 0.7, -o.s); e.set(o.a, o.a * 7, o.a * 0.7); sc.set(o.k, o.k * 2.6, o.k); return { color: cc.set(o.c) }; });
      this.glows(gl.filter((_, i) => i % 3 === 0).map((o) => [o.x, C.heightS(o.x, o.s) + 1, -o.s, o.c]), 6, 0.55);
    }
  }

  // soft lights as one cloud of points: [x, y, z, colour]
  glows(list, size, opacity) {
    if (!list.length) return;
    const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3), c = new THREE.Color();
    list.forEach(([x, y, z, k], i) => { pos.set([x, y, z], i * 3); c.set(k); col.set([c.r, c.g, c.b], i * 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ vertexColors: true, size, map: this.dot, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.frustumCulled = false;
    this.root.add(m);
  }

  buildCabins() {
    const C = this.course, th = this.theme;
    if (!C.cabins.length) return;
    const { body, windows } = cabinGeometry();
    const place = (b, p, e, sc) => { p.set(b.x, C.heightS(b.x - b.side * 2.5, b.s) - 0.2, -b.s); e.set(0, b.side > 0 ? -0.9 : 0.9, 0); sc.setScalar(b.k); };
    this.instanced(body, new THREE.MeshLambertMaterial({ vertexColors: true }), C.cabins, place);
    this.instanced(windows, new THREE.MeshBasicMaterial({ color: th.night || th.music.mood === 'chase' ? '#ffffff' : '#ffe9b8', vertexColors: true }), C.cabins, place);
    this.glows(C.cabins.map((b) => [b.x - b.side * 3.6, C.heightS(b.x, b.s) + 1.7, -b.s + 1.5, '#ffb648']), 9, th.night ? 0.6 : 0.25);
    this.smoke = C.cabins.map((b) => ({ x: b.x, y: C.heightS(b.x - b.side * 2.5, b.s) + 6.4 * b.k, z: -b.s, s: b.s }));
  }

  buildHares() {
    const C = this.course, geo = hareGeometry(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.hareList = C.hares.map((h, i) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.setScalar(1.5);
      mesh.position.set(h.x, C.heightS(h.x, h.s), -h.s);
      mesh.rotation.y = i % 2 ? 0.6 : -0.6;
      this.root.add(mesh);
      return { ...h, mesh, go: 0, dir: Math.sign(h.ox) || 1 };
    });
  }
  updateHares(dt, t, rider) {
    const C = this.course;
    for (const h of this.hareList) {
      if (Math.abs(h.s - rider.s) > 120) continue;
      if (!h.go && h.s - rider.s < 13 && h.s > rider.s - 4) h.go = 0.001;
      if (h.go) {
        h.go += dt;
        const hop = h.go * 2.8, k = Math.min(1, h.go / 2.2), x = h.x + h.dir * k * 9, s = h.s + k * 5;
        h.mesh.position.set(x, C.heightS(x, s) + Math.abs(Math.sin(hop * Math.PI)) * 0.7, -s);
        h.mesh.rotation.set(Math.cos(hop * Math.PI * 2) * 0.25, h.dir > 0 ? Math.PI / 2 + 0.4 : -Math.PI / 2 - 0.4, 0);
        if (h.go > 2.3) h.mesh.visible = false;
      } else h.mesh.rotation.y += Math.sin(t * 0.7 + h.s) * dt * 0.5;
    }
  }

  // snowmen with little flags along the finish
  buildCrowd() {
    const C = this.course;
    this.crowd = null;
    if (!C.crowd.length) return;
    const geo = merge([[snowmanGeometry(), null], [new THREE.CylinderGeometry(0.025, 0.025, 1.4, 4), '#5a3c28', M(0.95, 2.3, 0)], [new THREE.BoxGeometry(0.62, 0.42, 0.03), '#ffd23f', M(1.28, 2.78, 0)]]);
    this.crowd = this.instanced(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), C.crowd, (o, p, e, sc) => { p.set(o.x, C.heightS(o.x, o.s), -o.s); e.set(0, o.side > 0 ? -Math.PI / 2 - 0.5 : Math.PI / 2 + 0.5, 0); sc.setScalar(0.85); });
    for (const im of this.crowd) im.userData.rest = im.instanceMatrix.array.slice();
  }
  updateCrowd(t, s) {
    if (!this.crowd) return;
    for (const im of this.crowd) {
      if (Math.abs(im.userData.range[0] - s) > 130) continue;
      const a = im.instanceMatrix.array, r = im.userData.rest;
      for (let i = 0; i < im.count; i++) a[i * 16 + 13] = r[i * 16 + 13] + Math.abs(Math.sin(t * 6 + i * 1.9)) * 0.45;
      im.instanceMatrix.needsUpdate = true;
    }
  }

  buildLanterns() {
    const C = this.course;
    if (!C.lanterns.length) return;
    const items = [];
    for (const l of C.lanterns) for (const side of [-1, 1]) {
      const x = C.cx(l.s) + side * (C.hw(l.s) - 3.2);
      items.push({ s: l.s, x, y: C.heightS(x, l.s) });
    }
    const flat = (dy) => (o, p, e, sc) => { p.set(o.x, o.y + dy, -o.s); e.set(0, 0, 0); sc.set(1, 1, 1); };
    this.instanced(new THREE.CylinderGeometry(0.05, 0.07, 1.6, 5), new THREE.MeshLambertMaterial({ color: '#2a2f3f' }), items, flat(0.8));
    this.instanced(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd590' }), items, flat(1.7));
    this.glows(items.map((o) => [o.x, o.y + 1.7, -o.s, '#ffa63d']), 2.6, 0.75);
    // the light it throws on the snow
    const pool = new THREE.MeshBasicMaterial({ map: this.dot, color: '#ff9d3a', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 });
    const q = new THREE.Quaternion(), n = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
    this.instanced(new THREE.PlaneGeometry(6, 6), pool, items, (o, p, e, sc) => { const m = C.normal(o.x, -o.s); p.set(o.x + m.x * 0.12, o.y + 0.1, -o.s); q.setFromUnitVectors(z, n.set(m.x, m.y, m.z)); e.setFromQuaternion(q); sc.set(1, 1, 1); });
  }

  // a soft shadow under the board: in the air it shows where you will land
  buildShadow() {
    const mk = () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.6 }));
      m.renderOrder = 2; m.visible = false;
      this.root.add(m);
      return m;
    };
    this.shadow = mk(); this.shadow2 = mk();
  }
  updateShadow(rider, sh = this.shadow) {
    const C = this.course, p = rider.pos;
    const h = C.height(p.x, p.z), n = C.normal(p.x, p.z);
    const above = Math.max(0, p.y - h);
    sh.position.set(p.x, h + 0.05, p.z);
    sh.quaternion.setFromUnitVectors(this._z || (this._z = new THREE.Vector3(0, 0, 1)), this._sn ? this._sn.set(n.x, n.y, n.z) : (this._sn = new THREE.Vector3(n.x, n.y, n.z)));
    sh.rotateZ(rider.boardYaw);
    const k = 1 + above * 0.07;
    sh.scale.set(0.95 * k, 2.1 * k, 1);
    sh.material.opacity = 0.8 * Math.max(0.3, 1 - above / 16);
    sh.visible = true;
  }

  update(dt, t, cam, rider, vel) {
    const s = rider.s;
    this.t = t;
    // only what is near enough to see through the fog (ahead) or looking back up the hill
    for (const m of this.cullable) { const [a, b] = m.userData.range; m.visible = a < s + 560 && b > s - 260; }
    const hd = this.signMode === 'pc' ? 105 : 60; // a headset and a phone draw the full firs only close by
    for (const { hi, lo, far, range: [a, b] } of this.lods) {
      const on = a < s + 560 && b > s - 220, near = a < s + hd && b > s - 20, mid = a < s + hd + 130 && b > s - 60;
      hi.visible = on && near; lo.visible = on && !near && mid; far.visible = on && !near && !mid;
    }
    this.far.position.set(cam.x, cam.y, cam.z);
    this.mountains.position.y = -30;
    this.skyMat.uniforms.t.value = t;
    if (this.auroraMat) this.auroraMat.uniforms.t.value = t;
    this.sun.position.set(cam.x + this.sunDir.x * 100, cam.y + this.sunDir.y * 100, cam.z + this.sunDir.z * 100);
    this.sun.target.position.set(cam.x, cam.y, cam.z);
    this.fill.position.set(cam.x + 20, cam.y + 38, cam.z + 100); this.fill.target.position.set(cam.x, cam.y, cam.z);
    this.updateBalloons(t, s);
    this.updateHares(dt, t, rider);
    this.updateCrowd(t, s);
    this.snowfall.update(t, cam, vel);
    this.powder.update(dt);
    for (const o of this.smoke || []) if (Math.abs(o.s - s) < 130 && Math.random() < dt * 7) this.powder.emit(o.x, o.y, o.z, 0.5, 1.2, (Math.random() - 0.5) * 0.4, 2.6, '#c9cede', 0.8, 0, -0.1);
    for (const r of this.rings) {
      r.at.visible = r.g.s > s - 40 && r.g.s < s + 230;
      if (!r.at.visible) continue;
      if (r.passed > 0) {
        r.passed += dt;
        r.mesh.scale.setScalar(1 + r.passed * 1.5);
        r.mesh.material.opacity = Math.max(0, 0.95 - r.passed * 1.6);
        if (r.passed > 0.6) r.mesh.visible = false;
      } else r.mesh.rotation.z = t * 0.6;
      r.disc.visible = r.passed === 0;
      r.disc.position.y = Math.sin(t * 5) * 0.12;
    }
  }
}

