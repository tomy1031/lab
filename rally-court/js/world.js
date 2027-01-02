// js/world.js — the stadium on a clear afternoon: court to ITF dimensions (lines, net with its sag, posts and singles
// sticks), three surfaces, boards, stands with a crowd under a roof, flags, floodlights, the umpire's chair and the
// benches, sky and sunlight. The sun stands behind you, so what you look at is lit. What doesn't move is merged by
// material into a few meshes (vertex colours), so the whole stadium is about ten draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURT, netHeight } from './physics.js';

const SURF_STYLE = {
  hard: { inner: '#3468ad', outer: '#4b8f70', noise: 0.05 },
  clay: { inner: '#b9582f', outer: '#b45530', noise: 0.09 },
  grass: { inner: '#4f8f3c', outer: '#4a8638', noise: 0.08 },
};

function noiseTexture(base, amount, size = 256, seed = 1, stripes = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 255 * amount;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  g.putImageData(img, 0, 0);
  if (stripes) {
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(0, 0, size, size / 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** collects coloured boxes, cylinders … and merges them into one mesh */
class Paint {
  constructor() { this.geos = []; }
  geo(g, color, x = 0, y = 0, z = 0, ry = 0, rx = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.geos.push(g);
    return this;
  }
  box(w, h, d, x, y, z, color, ry = 0, rx = 0) { return this.geo(new THREE.BoxGeometry(w, h, d), color, x, y, z, ry, rx); }
  cyl(r1, r0, h, x, y, z, color, seg = 12) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y, z); }
  mesh(mat) { return new THREE.Mesh(mergeGeometries(this.geos), mat); }
}

/** the boards around the court: lettering, balls and bright stripes on a blue the ball stands out from */
function boardTexture() {
  const W = 2048, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#14508c'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#0f4176'; g.fillRect(0, 0, W, 66);
  const slash = (x, w, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + 60, 0); g.lineTo(x + 60 + w, 0); g.lineTo(x + w - 40, H); g.lineTo(x - 40, H); g.fill(); };
  slash(1060, 90, '#1fb7a6'); slash(1170, 34, '#ffd23f'); slash(1224, 16, '#ff6f4e');
  slash(1870, 16, '#ff6f4e'); slash(1906, 34, '#ffd23f'); slash(1960, 90, '#1fb7a6');
  const ball = (x, y, r) => { g.fillStyle = '#d9ee3f'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 1.25, y, r * 0.95, s < 0 ? -0.72 : Math.PI - 0.72, s < 0 ? 0.72 : Math.PI + 0.72); g.stroke(); } };
  ball(120, 156, 50);
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillStyle = '#ffffff'; g.font = '900 120px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  g.fillText('RALLY COURT', 200, 160, 820);
  g.fillStyle = '#cfe6ff'; g.font = '800 76px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  g.fillText('PLAY・RALLY・SMILE', 1290, 160, 540);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/** soft fair-weather clouds in a band above the horizon (u: around, v: up) */
function cloudTexture() {
  const W = 1024, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 17; k++) {
    const x = ((k + r() * 0.8) / 17) * W, y = 70 + r() * 130, w = 34 + r() * 70;
    for (let i = 0; i < 18; i++) {
      // (narrow here: the band is stretched around the whole sky)
      const a = (i / 17 - 0.5) * 2, px = x + a * w * 0.6, py = y - (1 - a * a) * 18 * r(), rad = 8 + (1 - a * a) * 20 * (0.5 + 0.5 * r());
      for (const ox of [-W, 0, W]) {
        g.setTransform(0.45, 0, 0, 1, px + ox, py);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
        gr.addColorStop(0, 'rgba(255,255,255,0.42)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(-rad, -rad, rad * 2, rad * 2);
      }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const SUN = new THREE.Vector3(-0.46, 0.66, 0.6).normalize();

export class World {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.surfaceGroup = new THREE.Group();
    this.group.add(this.surfaceGroup);
    this.buildSky();
    this.buildLights();
    this.buildNet();
    this.buildStadium();
    this.setSurface('hard');
  }

  buildSky() {
    const geo = new THREE.SphereGeometry(400, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { sun: { value: SUN }, clouds: { value: cloudTexture() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vDir; uniform vec3 sun; uniform sampler2D clouds;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.2, 1.0);
          vec3 top = vec3(0.08, 0.27, 0.68), hor = vec3(0.56, 0.79, 0.95), low = vec3(0.55, 0.66, 0.72);
          vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.5)) : mix(hor, low, -h * 5.0);
          c = mix(c, vec3(1.0, 0.88, 0.70), 0.45 * exp(-max(h, 0.0) * 9.0));
          float s = max(dot(d, sun), 0.0);
          c += vec3(1.0, 0.9, 0.7) * (pow(s, 600.0) * 1.5 + pow(s, 12.0) * 0.18);
          float v = d.y / 0.62;
          if (v > 0.0 && v < 1.0) {
            // (a fixed mip level: no seam where the angle wraps)
            float k = textureLod(clouds, vec2(atan(d.z, d.x) / 6.28318 + 0.5, v), 0.0).r * smoothstep(0.0, 0.12, v) * smoothstep(1.0, 0.7, v);
            c = mix(c, vec3(1.0, 0.985, 0.96), k * 0.85);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(0xcfe0ea, 70, 330);
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0xdfeeff, 0x98a6b0, 1.35);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffefd2, 2.7);
    sun.position.copy(SUN).multiplyScalar(40);
    sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 24; sc.bottom = -24; sc.near = 5; sc.far = 80;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target);
    this.sun = sun;
  }

  setSurface(kind) {
    this.kind = kind;
    const st = SURF_STYLE[kind] || SURF_STYLE.hard;
    for (const c of [...this.surfaceGroup.children]) { this.surfaceGroup.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
    const W = COURT.fenceX * 2, L = COURT.fenceZ * 2;
    // outer area (runoff)
    const outerTex = noiseTexture(st.outer, st.noise, 256, 3);
    outerTex.repeat.set(W / 4, L / 4);
    const cw = COURT.doublesHalfW * 2 + (kind === 'hard' ? 0.6 : 0), cl = COURT.halfLen * 2 + (kind === 'hard' ? 0.6 : 0);
    // the run-off is a frame around the court: two floors on top of each other flicker in the distance
    const rect = (w, l) => [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]].map(([x, y]) => new THREE.Vector2(x, y));
    const shape = new THREE.Shape(rect(W, L));
    if (kind !== 'grass') shape.holes.push(new THREE.Path(rect(cw, cl).reverse()));
    const og = new THREE.ShapeGeometry(shape), ouv = og.attributes.uv;
    for (let i = 0; i < ouv.count; i++) ouv.setXY(i, ouv.getX(i) / W, ouv.getY(i) / L);
    const outer = new THREE.Mesh(og, new THREE.MeshStandardMaterial({ map: outerTex, roughness: kind === 'hard' ? 0.75 : 0.95 }));
    outer.rotation.x = -Math.PI / 2;
    outer.visible = kind !== 'grass';     // grass is mown stripes from fence to fence
    outer.receiveShadow = true;
    this.surfaceGroup.add(outer);
    // the court itself (doubles court plus a band around it, the playing colour)
    if (kind === 'grass') {
      // mowing stripes across the court
      const stripes = new THREE.Group();
      const n = 14;
      for (let i = 0; i < n; i++) {
        const tex = noiseTexture(i % 2 ? '#4f8f3c' : '#5a9a45', st.noise, 128, 7 + i);
        tex.repeat.set(W / 4, (L / n) / 4);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(W, L / n), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, 0, -L / 2 + (i + 0.5) * (L / n));
        m.receiveShadow = true;
        stripes.add(m);
      }
      this.surfaceGroup.add(stripes);
      // worn patches behind the baselines
      for (const s of [-1, 1]) {
        const worn = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshStandardMaterial({ color: 0x9a8a5a, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
        worn.rotation.x = -Math.PI / 2;
        worn.scale.set(2.2, 1.3, 1);
        worn.position.set(0, 0.002, s * (COURT.halfLen + 0.4));
        this.surfaceGroup.add(worn);
      }
    } else {
      const innerTex = noiseTexture(st.inner, st.noise, 256, 5);
      innerTex.repeat.set(cw / 4, cl / 4);
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(cw, cl), new THREE.MeshStandardMaterial({ map: innerTex, roughness: kind === 'hard' ? 0.7 : 0.95 }));
      inner.rotation.x = -Math.PI / 2;
      inner.receiveShadow = true;
      this.surfaceGroup.add(inner);
    }
    this.buildLines(kind);
  }

  buildLines(kind) {
    const mat = new THREE.MeshStandardMaterial({ color: kind === 'clay' ? 0xf4efe6 : 0xffffff, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    const geos = [];
    const add = (x0, x1, z0, z1) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
      g.rotateX(-Math.PI / 2);
      g.translate((x0 + x1) / 2, 0.003, (z0 + z1) / 2);
      geos.push(g);
    };
    const L = COURT.halfLen, S = COURT.singlesHalfW, D = COURT.doublesHalfW, SV = COURT.serviceZ, w = 0.05;
    for (const s of [-1, 1]) {
      // baselines (10 cm), inside the court
      add(-D, D, s > 0 ? L - 0.10 : -L, s > 0 ? L : -L + 0.10);
      // service lines
      add(-S, S, s > 0 ? SV - w : -SV, s > 0 ? SV : -SV + w);
      // centre marks
      add(-w / 2, w / 2, s > 0 ? L - 0.10 - 0.10 : -L + 0.10, s > 0 ? L - 0.10 : -L + 0.20);
      // centre service line
      add(-w / 2, w / 2, s > 0 ? 0 : -SV + w, s > 0 ? SV - w : 0);
    }
    for (const s of [-1, 1]) {
      add(s > 0 ? S - w : -S, s > 0 ? S : -S + w, -L, L);     // singles sidelines
      add(s > 0 ? D - w : -D, s > 0 ? D : -D + w, -L, L);     // doubles sidelines
    }
    const lines = new THREE.Mesh(mergeGeometries(geos), mat);    // one draw call
    lines.receiveShadow = true;
    this.surfaceGroup.add(lines);
  }

  buildNet() {
    const g = new THREE.Group();
    // mesh
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const cx = c.getContext('2d');
    cx.clearRect(0, 0, 64, 64);
    cx.strokeStyle = 'rgba(25,25,25,0.95)';
    cx.lineWidth = 6;
    cx.strokeRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const E = COURT.netEndX, segs = 64;
    const pos = [], uv = [], idx = [];
    const tape = 0.06;
    for (let i = 0; i <= segs; i++) {
      const x = -E + (2 * E * i) / segs;
      const top = netHeight(x) - tape;
      pos.push(x, 0.03, 0, x, top, 0);
      uv.push(x / 0.045, 0.03 / 0.045, x / 0.045, top / 0.045);
      if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const net = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9, color: 0x222222 }));
    net.castShadow = true;
    g.add(net);
    // tape: a white band following the top
    const tpos = [], tidx = [];
    for (let i = 0; i <= segs; i++) {
      const x = -E + (2 * E * i) / segs;
      const top = netHeight(x);
      tpos.push(x, top - tape, 0.012, x, top, 0.012, x, top, -0.012, x, top - tape, -0.012);
      if (i < segs) {
        const a = i * 4, b = a + 4;
        for (let k = 0; k < 3; k++) tidx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
      }
    }
    const tgeo = new THREE.BufferGeometry();
    tgeo.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
    tgeo.setIndex(tidx);
    tgeo.computeVertexNormals();
    const tapeMesh = new THREE.Mesh(tgeo, new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.6, side: THREE.DoubleSide }));
    tapeMesh.castShadow = true;
    g.add(tapeMesh);
    // centre strap, posts, winders and singles sticks
    const hw = new Paint();
    hw.box(0.05, COURT.netCenterH, 0.006, 0, COURT.netCenterH / 2, 0, 0xf6f6f2);
    for (const s of [-1, 1]) {
      hw.cyl(0.04, 0.045, COURT.netPostH + 0.05, s * (E + 0.04), (COURT.netPostH + 0.05) / 2, 0, 0x1c6b4c);
      hw.box(0.06, 0.12, 0.08, s * (E + 0.04), 0.6, 0.06, 0x1c6b4c);
      hw.box(0.04, COURT.netPostH, 0.04, s * COURT.stickX, COURT.netPostH / 2, 0, 0xe9edf0);
    }
    const hwm = hw.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
    hwm.castShadow = true;
    g.add(hwm);
    this.group.add(g);
  }

  buildStadium() {
    const g = new THREE.Group();
    const FX = COURT.fenceX, FZ = COURT.fenceZ;
    const lambert = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
    // boards around the court, with a white rail on top
    const boards = [], rail = new Paint();
    const wall = (w, x, z, ry) => {
      const b = new THREE.PlaneGeometry(w, 2.2), uv = b.attributes.uv;
      const rep = Math.max(1, Math.round(w / 17.6));
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) - 0.5) * rep + 0.25 * rep);
      b.translate(0, 1.1, 0); b.rotateY(ry); b.translate(x, 0, z);
      boards.push(b);
      rail.box(w + 0.3, 0.12, 0.34, x - Math.sin(ry) * 0.12, 2.24, z - Math.cos(ry) * 0.12, 0xf3f7fa, ry);
    };
    wall(FX * 2, 0, -FZ, 0);
    wall(FX * 2, 0, FZ, Math.PI);
    wall(FZ * 2, -FX, 0, Math.PI / 2);
    wall(FZ * 2, FX, 0, -Math.PI / 2);
    const bm = new THREE.Mesh(mergeGeometries(boards), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.75 }));
    bm.receiveShadow = true;
    g.add(bm);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({ color: 0x8fa48c }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.08;
    g.add(ground);

    // stands: tiers of seating around the court, a roof with a light strip along its edge, flags
    const seats = [0x1d6fb8, 0x1a62a6];
    const S = rail, lamps = [];
    const crowdPos = [];
    const stand = (len, along, out, ry, tiers = 12, roof = true) => {
      // along: unit (x,z) along the stand; out: unit (x,z) away from the court; origin at the wall
      const at = (a, d) => [along.x * a + out.x * d + out.ox, along.z * a + out.z * d + out.oz];
      for (let t = 0; t < tiers; t++) {
        const h = 2.4 + t * 0.42, d = 1.2 + t * 0.85;
        const [x, z] = at(0, d);
        S.box(len, 0.42, 0.86, x, h - 0.21, z, seats[t % 2], ry);
        for (let k = 0; k < len / 0.55; k++) {
          const a = -len / 2 + 0.3 + k * 0.55;
          // stairs every 8 m, and an empty seat here and there
          if (Math.abs(((a + 200) % 8) - 4) < 0.5 || Math.random() < 0.12) continue;
          const [cx, cz] = at(a, d - 0.1);
          crowdPos.push([cx, h, cz, ry]);
        }
      }
      for (let a = -20; a <= 20; a += 8) {
        if (Math.abs(a) > len / 2 - 0.5) continue;
        const top = 2.4 + tiers * 0.42, D = 1.2 + tiers * 0.85, [x, z] = at(a, D / 2 + 0.35);
        S.box(0.9, 0.06, Math.hypot(D, top - 2.4) - 0.3, x, (2.4 + top) / 2 - 0.1, z, 0xdfe7ec, ry, Math.atan2(top - 2.4, D));
      }
      const D = 1.2 + tiers * 0.85, top = 2.4 + tiers * 0.42;
      const [bx, bz] = at(0, D + 0.35);
      S.box(len, top + 1.2, 0.3, bx, (top + 1.2) / 2, bz, 0xe6edf2, ry);
      if (!roof) return;
      // the roof: a white wing rising toward the court
      const [rx, rz] = at(0, D - 2.3);
      S.box(len + 1.2, 0.22, 7.4, rx, top + 3.4, rz, 0xf4f8fb, ry, -0.13);
      const [ex, ez] = at(0, D - 6.0);
      S.box(len + 1.2, 0.62, 0.16, ex, top + 3.92, ez, 0x14508c, ry);
      for (let a = -len / 2 + 2; a <= len / 2 - 1; a += 8) { const [x, z] = at(a, D); S.cyl(0.13, 0.16, 3.4, x, top + 1.7, z, 0xf4f8fb, 8); }
      for (let a = -len / 2 + 2.6; a <= len / 2 - 2; a += 4) {
        const [x, z] = at(a, D - 4.4), l = new THREE.PlaneGeometry(1.7, 0.5);
        l.rotateX(Math.PI / 2 - 0.13); l.rotateY(ry); l.translate(x, top + 3.52, z);
        lamps.push(l);
      }
      // flags on the roof's edge
      const cols = [0xffd23f, 0x1fb7a6, 0xff6f4e, 0xf4f8fb, 0x2f7fd0];
      for (let a = -len / 2 + 1, i = 0; a <= len / 2 - 0.5; a += 3.1, i++) {
        const [x, z] = at(a, D - 6.0);
        S.cyl(0.03, 0.03, 1.9, x, top + 5.1, z, 0xf4f8fb, 5);
        const f = new THREE.BufferGeometry();
        // two folds, as if in a light wind
        const X = [0, 0.45, 0.95], Z = [0, 0.13, -0.05], Y = [0, -0.04, 0.02], v = [];
        for (let q = 0; q < 2; q++) { const A = [X[q], Y[q], Z[q]], B = [X[q + 1], Y[q + 1], Z[q + 1]]; for (const [p, dy] of [[A, 0], [B, 0], [B, 0.62], [A, 0], [B, 0.62], [A, 0.62]]) v.push(p[0], p[1] + dy, p[2]); }
        f.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        f.computeVertexNormals(); f.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2));
        S.geo(f, cols[i % cols.length], x, top + 5.4, z, 0);
      }
    };
    stand(FX * 2 + 6, { x: 1, z: 0 }, { x: 0, z: -1, ox: 0, oz: -FZ - 0.4 }, 0);
    stand(FX * 2 + 6, { x: 1, z: 0 }, { x: 0, z: 1, ox: 0, oz: FZ + 0.4 }, Math.PI, 7, false);
    stand(FZ * 2, { x: 0, z: 1 }, { x: -1, z: 0, ox: -FX - 0.4, oz: 0 }, Math.PI / 2);
    stand(FZ * 2, { x: 0, z: 1 }, { x: 1, z: 0, ox: FX + 0.4, oz: 0 }, -Math.PI / 2);
    // floodlight masts at the corners
    const masts = [[-FX - 4, -FZ - 4], [FX + 4, -FZ - 4], [-FX - 4, FZ + 4], [FX + 4, FZ + 4]];
    for (const [x, z] of masts) {
      const yaw = Math.atan2(-x, -z);
      S.cyl(0.16, 0.3, 21, x, 10.5, z, 0xeef3f7, 8);
      S.box(4.4, 2.5, 0.25, x, 21.6, z, 0xdfe7ee, yaw, 0.42);
      const l = new THREE.PlaneGeometry(4.1, 2.2);
      l.translate(0, 0, 0.16); l.rotateX(0.42); l.rotateY(yaw); l.translate(x, 21.6, z);
      lamps.push(l);
    }
    g.add(S.mesh(lambert({ side: THREE.DoubleSide })));
    g.add(new THREE.Mesh(mergeGeometries(lamps), new THREE.MeshBasicMaterial({ map: lampTexture(), toneMapped: false, fog: false })));

    this.buildCrowd(g, crowdPos);

    // by the net: the umpire's chair with the umpire, a bench with a bag and a parasol for each player
    const N = new Paint(), cx = -COURT.netEndX - 1.0;
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) N.box(0.06, 2.0, 0.06, cx + x, 1.0, z, 0xf3f7fa);
    for (const y of [0.45, 0.9, 1.35]) N.box(0.05, 0.05, 0.6, cx + 0.3, y, 0, 0xf3f7fa);
    N.box(0.8, 0.1, 0.8, cx, 2.0, 0, 0x1d6fb8);
    N.box(0.08, 0.7, 0.8, cx - 0.36, 2.35, 0, 0x1d6fb8);
    N.cyl(0.19, 0.22, 0.6, cx, 2.38, 0, 0x22314a, 10);
    N.geo(new THREE.SphereGeometry(0.115, 14, 10), 0xd9a77f, cx, 2.82, 0);
    N.cyl(0.118, 0.122, 0.07, cx, 2.9, 0, 0xf6f6f2, 14);
    N.cyl(0.19, 0.19, 0.012, cx + 0.05, 2.87, 0, 0xf6f6f2, 14);
    N.box(0.1, 0.1, 0.5, cx + 0.24, 2.12, 0, 0x22314a);
    for (const s of [-1, 1]) {
      const z = s * 2.7, x = cx - 0.55, col = s > 0 ? 0x2f7fd0 : 0xe4543a;
      N.box(0.45, 0.07, 1.7, x, 0.46, z, 0xf3f7fa);
      N.box(0.07, 0.42, 1.7, x - 0.24, 0.78, z, 0xf3f7fa);
      for (const q of [-0.7, 0.7]) N.box(0.4, 0.44, 0.07, x, 0.22, z + q, 0xb9c6d0);
      N.box(0.3, 0.32, 0.75, x + 0.55, 0.16, z - 0.35, col);
      N.box(0.34, 0.42, 0.5, x + 0.05, 0.21, z + s * 1.35, 0xf3f7fa);
      N.box(0.36, 0.06, 0.52, x + 0.05, 0.45, z + s * 1.35, col);
      N.cyl(0.025, 0.025, 2.5, x - 0.42, 1.25, z, 0xf3f7fa, 6);
      for (let k = 0; k < 8; k++) N.geo(new THREE.ConeGeometry(1.25, 0.42, 1, 1, true, (k * Math.PI) / 4, Math.PI / 4), k % 2 ? 0xf3f7fa : col, x - 0.42, 2.55, z);
    }
    const near = N.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide }));
    near.castShadow = near.receiveShadow = true;
    g.add(near);

    // the city beyond, pale with distance
    const C = new Paint(), tint = [0xb9cddc, 0xa9c0d2, 0xc7d6e0, 0xd6d9d6];
    for (let i = 0; i < 58; i++) {
      const a = (i / 58) * Math.PI * 2 + (Math.random() - 0.5) * 0.05, r = 135 + Math.random() * 80;
      const h = 18 + Math.random() ** 2 * 62, w = 9 + Math.random() * 15;
      C.box(w, h, 9 + Math.random() * 14, Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r, tint[(Math.random() * 4) | 0], -a);
      if (Math.random() < 0.4) C.box(w * 0.5, 5 + Math.random() * 7, 6, Math.cos(a) * r, h + 1.5, Math.sin(a) * r, tint[(Math.random() * 4) | 0], -a);
    }
    g.add(C.mesh(lambert()));
    this.group.add(g);
  }

  /** the crowd: one mesh for the shirts, one for the heads; they jump in the vertex shader */
  buildCrowd(g, seats) {
    this.cheer = { t: { value: 0 }, k: { value: 0 } };
    const mat = () => {
      const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uT = this.cheer.t; sh.uniforms.uK = this.cheer.k;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uK;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float ph = instanceMatrix[3].x * 7.3 + instanceMatrix[3].z * 5.1;
            transformed.y += max(0.0, sin(uT * (12.0 + 4.0 * fract(ph)) + ph)) * 0.16 * uK;`);
      };
      return m;
    };
    const torso = new THREE.CylinderGeometry(0.15, 0.21, 0.52, 6, 1, true);
    torso.translate(0, 0.26, 0);
    const head = new THREE.SphereGeometry(0.115, 6, 5);
    head.translate(0, 0.66, 0);
    const n = seats.length;
    const body = new THREE.InstancedMesh(torso, mat(), n), heads = new THREE.InstancedMesh(head, mat(), n);
    heads.instanceMatrix = body.instanceMatrix;
    const m = new THREE.Matrix4(), col = new THREE.Color(), sc = new THREE.Vector3();
    const shirts = [0xf7f7f2, 0xf7f7f2, 0xeef4fa, 0xffd23f, 0xff7a5c, 0x33b8a8, 0x4d9de0, 0x2b5fa8, 0xf2a7b8, 0x8fd0f0, 0x32415e, 0xe9e2cf];
    const faces = [0xf0c19c, 0xe0a67c, 0xc98b62, 0x9c6a48, 0xf4cfae, 0x3b2d28, 0x5a3f30, 0xf7f7f2, 0xffd23f];    // skin, hair from behind, caps
    seats.forEach(([x, y, z, ry], i) => {
      const s = 0.92 + Math.random() * 0.18;
      m.makeRotationY(ry + (Math.random() - 0.5) * 0.5).scale(sc.set(s, s, s)).setPosition(x, y, z);
      body.setMatrixAt(i, m);
      body.setColorAt(i, col.setHex(shirts[(Math.random() * shirts.length) | 0]).multiplyScalar(0.86 + Math.random() * 0.14));
      heads.setColorAt(i, col.setHex(faces[(Math.random() ** 1.3 * faces.length) | 0]));
    });
    body.frustumCulled = heads.frustumCulled = false;
    this.crowd = new THREE.Group();
    this.crowd.add(body, heads);
    g.add(this.crowd);
  }

  /** cheering (0 … 1) */
  update(t, excite) {
    this.cheer.t.value = t % 600;
    this.cheer.k.value = excite;
  }
}

/** the lamp heads: rows of lit glass */
function lampTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#aebccb'; g.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) {
    const cx = 11 + x * 21.2, cy = 11 + y * 21, gr = g.createRadialGradient(cx, cy, 1, cx, cy, 10);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#fff6d8'); gr.addColorStop(1, '#d9c790');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
