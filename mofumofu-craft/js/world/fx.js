// js/world/fx.js — Small moving things that used to be a mesh each: smoke and foam puffs, warm lamp glows,
// soft ground shadows, waterfalls and the bursts when something is placed or picked. One draw call per kind.
import * as THREE from 'three';

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const softBall = (ctx, s, stops) => {
  const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2 - 1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
};

/** Camera-facing dots. add({ x, y, z, size, color, alpha, kind, phase }) — kind 0 still, 1 rising smoke, 2 bobbing foam. */
export class Dots {
  constructor(scene, { capacity = 256, additive = false, map, order = 4 }) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
    const attr = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4); g.setAttribute(k, a); return a; };
    this.pos = attr('iPos'); this.col = attr('iCol'); this.anim = attr('iAnim');
    g.instanceCount = 0;
    this.capacity = capacity;
    this.time = { value: 0 };
    this.gain = { value: 1 };
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uMap: { value: map } },
      transparent: true, depthWrite: false, fog: !additive,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `
        attribute vec4 iPos; attribute vec4 iCol; attribute vec4 iAnim;
        uniform float uT; varying vec2 vUv; varying vec4 vCol;
        #include <fog_pars_vertex>
        void main() {
          vUv = uv; vCol = iCol;
          vec3 c = iPos.xyz; float s = iPos.w;
          if ( iAnim.x > 1.5 ) { s *= 0.85 + 0.3 * sin( uT * 3.8 + iAnim.y ); c.y += sin( uT * 2.4 + iAnim.y * 1.7 ) * 0.2; }
          else if ( iAnim.x > 0.5 ) {
            float k = mod( uT * 0.45 + iAnim.y, 2.4 );
            c.y += k * 0.85; c.x += sin( uT * 0.6 + iAnim.y * 3.0 ) * 0.1 * k; s *= 0.55 + k * 0.42;
            vCol.a *= min( 1.0, k * 4.0 ) * ( 1.0 - k / 2.4 );
          }
          vec4 mvPosition = modelViewMatrix * vec4( c, 1.0 );
          mvPosition.xy += position.xy * s;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform float uGain; varying vec2 vUv; varying vec4 vCol;
        #include <common>
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = texture2D( uMap, vUv ) * vCol; gl_FragColor.a *= uGain;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    m.uniforms.uT = this.time; m.uniforms.uGain = this.gain;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.geo = g;
    scene.add(this.mesh);
    this._c = new THREE.Color();
  }

  clear() { this.geo.instanceCount = 0; return this; }

  add({ x, y, z, size, color = '#FFFFFF', alpha = 1, kind = 0, phase = 0 }) {
    const i = this.geo.instanceCount;
    if (i >= this.capacity) return;
    this.pos.setXYZW(i, x, y, z, size);
    this._c.set(color);
    this.col.setXYZW(i, this._c.r, this._c.g, this._c.b, alpha);
    this.anim.setXYZW(i, kind, phase, 0, 0);
    this.geo.instanceCount = i + 1;
    this.pos.needsUpdate = this.col.needsUpdate = this.anim.needsUpdate = true;
  }
}

export const puffTexture = () => canvasTexture(64, (c, s) => softBall(c, s, [[0, 'rgba(255,255,255,1)'], [0.55, 'rgba(250,252,255,0.92)'], [0.82, 'rgba(238,244,255,0.45)'], [1, 'rgba(235,242,255,0)']]));

/** Round soft shadows on the ground, under trees, residents and animals. */
export class GroundShadows {
  constructor(scene, capacity = 96) {
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    const map = canvasTexture(64, (c, s) => softBall(c, s, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]));
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#584878', map, transparent: true, opacity: 0.34, depthWrite: false }), capacity);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  add(x, y, z, r) { const i = this.mesh.count++; this.move(i, x, y, z, r); return i; }

  move(i, x, y, z, r) {
    const m = this.mesh.instanceMatrix.array, o = i * 16;
    m.fill(0, o, o + 16);
    m[o] = m[o + 5] = m[o + 10] = r; m[o + 12] = x; m[o + 13] = y + 0.03; m[o + 14] = z; m[o + 15] = 1;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function shapeGeometry(kind) {
  if (kind === 'puff') return new THREE.SphereGeometry(0.11, 7, 5);
  const s = new THREE.Shape();
  if (kind === 'heart') {
    s.moveTo(0, -0.13);
    s.bezierCurveTo(-0.2, 0.0, -0.15, 0.14, -0.07, 0.14);
    s.bezierCurveTo(-0.02, 0.14, 0, 0.1, 0, 0.07);
    s.bezierCurveTo(0, 0.1, 0.02, 0.14, 0.07, 0.14);
    s.bezierCurveTo(0.15, 0.14, 0.2, 0.0, 0, -0.13);
  } else {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.065 : 0.15, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 5 });
  g.center();
  return g;
}

/** Bits that fly off when you place, pick, pat or finish something. */
export class Sparks {
  constructor(scene, capacity = 120) {
    this.kinds = {};
    this.capacity = capacity;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler(); this._c = new THREE.Color();
    for (const kind of ['puff', 'heart', 'star']) {
      const mesh = new THREE.InstancedMesh(shapeGeometry(kind), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), capacity);
      mesh.setColorAt(0, this._c);
      mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
      scene.add(mesh);
      this.kinds[kind] = { mesh, list: [], pool: [] };
    }
  }

  burst(x, y, z, color, count, kind) {
    const k = this.kinds[kind] || this.kinds.puff, heart = kind === 'heart';
    this._c.set(color);
    for (let i = 0; i < count && k.list.length < this.capacity; i++) {
      const a = Math.random() * Math.PI * 2, spd = heart ? 0.6 + Math.random() * 0.5 : 1.1 + Math.random() * 1.8;
      const p = k.pool.pop() || {};
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * spd; p.vz = Math.sin(a) * spd;
      p.vy = heart ? 1.5 + Math.random() * 0.7 : 1.4 + Math.random() * 1.8;
      p.g = heart ? -0.4 : 4.2; p.t = 0; p.life = 0.55 + Math.random() * 0.35 + (heart ? 0.3 : 0); p.spin = Math.random() * 6.28;
      p.r = this._c.r; p.gr = this._c.g; p.b = this._c.b;
      k.list.push(p);
    }
  }

  update(dt, eye) {
    for (const name in this.kinds) {
      const k = this.kinds[name], L = k.list;
      if (!L.length) { if (k.mesh.visible) k.mesh.visible = false; continue; }
      let n = 0;
      for (let i = 0; i < L.length; i++) {
        const p = L[i];
        p.t += dt;
        if (p.t >= p.life) { k.pool.push(p); continue; }
        p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const s = Math.max(0.05, 1 - p.t / p.life);
        const yaw = eye ? Math.atan2(eye.x - p.x, eye.z - p.z) : 0;
        this._q.setFromEuler(this._e.set(0, yaw, name === 'star' ? p.spin + p.t * 4 : Math.sin(p.spin + p.t * 5) * 0.25, 'YXZ'));
        this._m.compose(this._p.set(p.x, p.y, p.z), this._q, this._s.setScalar(name === 'puff' ? s : s * 1.15));
        k.mesh.setMatrixAt(n, this._m);
        k.mesh.setColorAt(n, this._c.setRGB(p.r, p.gr, p.b));
        L[n++] = p;
      }
      L.length = n;
      k.mesh.count = n;
      k.mesh.visible = n > 0;
      k.mesh.instanceMatrix.needsUpdate = true;
      k.mesh.instanceColor.needsUpdate = true;
    }
  }
}

/** Every waterfall of the world: a pond at the lip and a curtain that really runs down. */
export function buildWaterfalls(scene, falls, dots, time) {
  const pos = [], uv = [], kind = [], index = [];
  for (const { x, y, z, height } of falls) {
    const cols = 6, rows = 9;
    const o = pos.length / 3;
    for (let r = 0; r <= rows; r++) {
      // Out over the rim, then straight down.
      const t = r / rows, d = t * (height + 1.2);
      const fall = Math.max(0, d - 1.1), lip = Math.min(1, d / 1.1);
      const py = y + 0.62 - fall * 1.0 - lip * lip * 0.12, pz = z - 0.75 + Math.sin(lip * Math.PI * 0.5) * 1.0;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols - 0.5, w = 1.15 + Math.min(1, fall * 0.4) * 0.85 + t * 0.25;
        pos.push(x + u * 2 * w * 0.95, py - Math.abs(u) * 0.1, pz + (0.25 - u * u) * 1.1 * Math.min(1, fall));
        uv.push(u + 0.5, d); kind.push(0, x * 0.37 + z);
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = o + r * (cols + 1) + c; index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2); }
    const p = pos.length / 3;
    pos.push(x, y + 0.63, z - 0.85); uv.push(0, 0); kind.push(1, x);
    for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI * 2; pos.push(x + Math.cos(a) * 1.5, y + 0.63, z - 0.85 + Math.sin(a) * 1.5); uv.push(1, i / 18); kind.push(1, x); if (i) index.push(p, p + i + 1, p + i); }
    for (let i = 0; i < 9; i++) {
      const top = i < 3;
      dots.add({ x: x + ((i % 3) - 1) * 0.62, y: top ? y + 0.42 : y - height + 0.5 + (i > 5 ? 0.55 : 0), z: z + (top ? 0.18 : 0.45), size: (top ? 0.75 : 1.7) + (i % 3) * 0.25, alpha: top ? 0.75 : 0.85, kind: 2, phase: i * 1.1 + x * 0.5 });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 2));
  g.setIndex(index);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec2 aKind; varying vec2 vUv; varying vec2 vK;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv; vK = aKind;
        vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uT; varying vec2 vUv; varying vec2 vK;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 deep = vec3( 0.20, 0.66, 0.95 ), light = vec3( 0.86, 0.97, 1.0 );
        if ( vK.x < 0.5 ) {
          float f = vUv.y * 0.85 - uT * 2.6;
          float a = sin( vUv.x * 34.0 + sin( f * 1.1 + vK.y ) * 1.4 ) * 0.5 + 0.5;
          float b = sin( vUv.x * 13.0 - vK.y + sin( f * 0.6 ) * 2.0 ) * sin( f * 1.9 + vUv.x * 9.0 ) * 0.5 + 0.5;
          float s = smoothstep( 0.45, 1.0, a * 0.55 + b * 0.6 );
          float edge = smoothstep( 0.0, 0.16, vUv.x ) * smoothstep( 1.0, 0.84, vUv.x );
          gl_FragColor = vec4( mix( deep, light, 0.28 + s * 0.72 ), ( 0.62 + s * 0.33 ) * edge );
        } else {
          float w = sin( vUv.x * 16.0 - uT * 3.0 + vK.y ) * 0.5 + 0.5;
          gl_FragColor = vec4( mix( deep, light, 0.3 + w * w * 0.45 ), 0.85 * smoothstep( 1.0, 0.86, vUv.x ) );
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.uniforms.uT = time;
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

/** What goes on at the friends' buildings once they stand: steam over the foot bath, sugar sparkles, the lighthouse beam. */
export class BuiltLife {
  constructor(scene, map) {
    this.dots = new Dots(scene, { capacity: 24, map, order: 6 });
    const cone = new THREE.CylinderGeometry(1.7, 0.14, 24, 20, 1, true);
    cone.translate(0, 12.3, 0);
    cone.rotateZ(-Math.PI / 2 + 0.05);
    // Dense in the middle, nothing at its rim, so it reads as light and not as a paper cone.
    const mat = new THREE.ShaderMaterial({
      uniforms: { uGain: { value: 0.5 } }, transparent: true, depthWrite: false,
      vertexShader: `
        varying vec3 vN; varying vec3 vP; varying float vX;
        void main() { vX = position.x / 24.3; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `
        uniform float uGain; varying vec3 vN; varying vec3 vP; varying float vX;
        #include <common>
        void main() {
          float f = abs( dot( normalize( vN ), normalize( vP ) ) );
          gl_FragColor = vec4( 1.0, 0.90, 0.55, uGain * f * f * pow( max( 0.0, 1.0 - vX ), 1.3 ) );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.beam = new THREE.Group();
    this.beam.add(new THREE.Mesh(cone, mat));
    this.beam.visible = false;
    scene.add(this.beam);
    this._shown = '';
  }

  show(list) {
    const key = list.map((b) => b.id).join();
    if (key === this._shown) return;
    this._shown = key;
    this.dots.clear();
    this.beam.visible = false;
    for (const { id, origin: { x, y, z }, w, d } of list) {
      if (id === 'q2_4_hotspring') for (let i = 0; i < 9; i++) this.dots.add({ x: x + 1.15 + (i % 5) * 0.42, y: y + 1.0, z: z + 1.2 + (i % 3) * 0.3, size: 0.95, alpha: 0.75, kind: 1, phase: i * 0.27 });
      else if (id === 'q3_2_bakery') for (let i = 0; i < 9; i++) { const a = i * 2.4; this.dots.add({ x: x + w / 2 + Math.cos(a) * 1.9, y: y + 0.7 + (i % 5) * 0.75, z: z + d / 2 + Math.sin(a) * 1.9, size: 0.17, color: ['#FFE27A', '#FF9EC7', '#FFFFFF'][i % 3], kind: 2, phase: i * 1.3 }); }
      else { this.beam.position.set(x + w / 2, y + 4.5, z + d / 2); this.beam.visible = true; }
    }
  }

  update(dt, t) {
    this.dots.time.value = t;
    this.dots.mesh.visible = this.dots.geo.instanceCount > 0;
    if (!this.beam.visible) return;
    this.beam.rotation.y -= dt * 0.4;
  }
}
