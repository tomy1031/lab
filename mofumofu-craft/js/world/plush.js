// js/world/plush.js — One plush material for the whole world, and a baker that melts many small meshes into one.
// Every fluffy / wood / stone texture sits in a texture array, and colour, glow, roughness and velvet rim travel in the
// vertices. So a whole island of scenery, a resident or a placed lantern is a single draw call with its look unchanged.
import * as THREE from 'three';
import { createBlockTextures, drawWatchFace } from './textures.js';

const SIZE = 256;
const ALBEDO = [
  'white', 'plush', 'plush_two_tone', 'plush_pink_top', 'plush_cream_bottom', 'grass', 'grassTop',
  'wood', 'stone', 'cloud', 'flower', 'bridge', 'crystal', 'star', 'farm', 'awning', 'watch',
];
const NORMALS = ['plushNormal', 'grassNormal', 'woodNormal', 'stoneNormal'];
const FUR = new Set(['plush', 'cloud', 'stone', 'plush_two_tone']);

const RIM_FRAG = `
  vec3 rimN = plushN;
  float rimF = 1.0 - clamp( abs( dot( rimN, geometryViewDir ) ), 0.0, 1.0 );
  rimF *= rimF;
  outgoingLight += mix( vec3( 1.0, 0.94, 0.965 ), diffuseColor.rgb, 0.3 ) * rimF * max( vPm.w, 0.0 )
    * ( 0.72 + 0.30 * clamp( rimN.y * 0.5 + 0.5, 0.25, 1.0 ) );
  #include <opaque_fragment>
`;

// The dark card behind a pillow: it reaches the neighbour's seam, runs on under a wall that stands on it, or stops
// short of an outer corner. Drawn the same way into the shadow map, so the sun cannot shine through the seams.
const SEAM_VERT = `
            vec2 faceUv = uv;
            if ( aBack.x != 0.0 ) {
              vec4 ed = floor( aFace.w / vec4( 1.0, 4.0, 16.0, 64.0 ) ); ed -= floor( ed / 4.0 ) * 4.0;
              vec2 e2 = vec2( aBack.x < 0.0 ? ed.y : ed.w, aBack.y > 0.0 ? ed.x : ed.z );
              transformed.xy = aBack * ( 0.43 + step( 0.5, e2 ) * 0.07 + step( 1.5, e2 ) * 0.22 );
              faceUv = 0.5 + transformed.xy * 1.101;
            }`;

function arrayTexture(canvases, srgb) {
  const data = new Uint8Array(SIZE * SIZE * 4 * canvases.length);
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = SIZE;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  canvases.forEach((c, layer) => {
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (typeof c === 'string') { ctx.fillStyle = c; ctx.fillRect(0, 0, SIZE, SIZE); } else ctx.drawImage(c, 0, 0, SIZE, SIZE);
    const px = ctx.getImageData(0, 0, SIZE, SIZE).data;
    for (let y = 0; y < SIZE; y++) { // bottom row first, like three's flipY
      data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), (layer * SIZE + y) * SIZE * 4);
    }
  });
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, canvases.length);
  t.format = THREE.RGBAFormat;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Per-layer numbers of a block face: [normal layer, normal strength, roughness, velvet rim], glow colour. */
export const FACE_LOOK = {
  plush: [0, 0.55, 0.92, 0.34], plush_two_tone: [0, 0.58, 0.92, 0.34], plush_pink_top: [0, 0.62, 0.92, 0.36],
  plush_cream_bottom: [0, 0, 0.92, 0], grass: [0, 0.55, 0.9, 0.28], grassTop: [1, 0.62, 0.88, 0.28],
  wood: [2, 0.5, 0.8, 0], stone: [3, 0.45, 0.92, 0.2], cloud: [0, 0.55, 0.92, 0.34], flower: [0, 0.55, 0.92, 0.34],
  bridge: [0, 0.55, 0.92, 0.34], farm: [0, 0.55, 0.92, 0.34], white: [0, 0, 0.92, 0],
  crystal: [0, 0, 0.18, 0.2, '#38B8E8', 0.52], star: [0, 0, 0.3, 0.1, '#FFD65A', 0.72], spring: [0, 0.2, 0.3, 0.2, '#38B8E8', 0.12],
};

export class PlushKit {
  constructor() {
    this.textures = createBlockTextures();
    this.textures.watch = new THREE.CanvasTexture(drawWatchFace());
    this.layer = new Map();
    const tex = (k) => (k === 'white' ? '#FFFFFF' : this.textures[k].image);
    ALBEDO.forEach((k, i) => { if (k !== 'white') this.layer.set(this.textures[k], i); });
    this.layerOf = (key) => ALBEDO.indexOf(key);
    this.normalLayer = new Map(NORMALS.map((k, i) => [this.textures[k], i + 1]));
    this.normalLayer.set(this.textures.plushBump, 1);
    this.uniforms = {
      uAlb: { value: arrayTexture(ALBEDO.map(tex), true) },
      uNrm: { value: arrayTexture(NORMALS.map(tex), false) },
    };
    this.material = this._material(false);
    this.faceMaterial = this._material(true);
    this.faceDepth = new THREE.MeshDepthMaterial();
    this.faceDepth.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFace; attribute vec2 aBack;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SEAM_VERT}`);
    };
    this.faceDepth.customProgramCacheKey = () => 'mofu_face_depth';
  }

  _material(face) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    if (face) {
      m.vertexColors = false; // colour comes per instance
      m.defines = { ...m.defines, FACE: 1 };
      const names = [...ALBEDO, 'spring'];
      const look = new Array(names.length).fill(0).map((_, i) => new THREE.Vector4(...(FACE_LOOK[names[i]] || FACE_LOOK.white).slice(0, 4)));
      const glow = names.map((n) => { const f = FACE_LOOK[n]; return f?.[4] ? new THREE.Color(f[4]).multiplyScalar(f[5]) : new THREE.Color(0, 0, 0); });
      this.lookOf = (key) => names.indexOf(key);
      this.faceUniforms = { uLook: { value: look }, uGlow: { value: glow } };
      this._lookCount = names.length;
    }
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms, face ? this.faceUniforms : null);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec2 vPuv; varying vec4 vPm; varying vec4 vPe;
          #ifdef FACE
            attribute vec4 aFace; // albedo layer, look, quarter turns of the picture, what meets its 4 edges
            attribute vec2 aBack; // corner of the seam behind the pillow, 0 on the pillow itself
            uniform vec4 uLook[${this._lookCount || 1}]; uniform vec3 uGlow[${this._lookCount || 1}];
            varying vec3 vPt;
          #else
            attribute vec4 aMat; attribute vec4 aEmis; // [albedo layer, normal layer, roughness, rim], [glow / 2, normal strength]
          #endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef FACE
            ${SEAM_VERT}
          #endif`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>
          #ifdef FACE
            float ta = aFace.z * 1.5707963; float tc = cos( ta ), ts = sin( ta );
            vPuv = mat2( tc, ts, -ts, tc ) * ( faceUv - 0.5 ) + 0.5;
            int li = int( aFace.y + 0.5 ); vec4 lk = uLook[ li ];
            vPm = vec4( aFace.x, lk.x, lk.z, aBack.x != 0.0 ? -1.0 : lk.w ); vPe = vec4( uGlow[ li ], lk.y );
            vPt = normalMatrix * ( mat3( instanceMatrix ) * vec3( tc, -ts, 0.0 ) );
          #else
            vPuv = uv; vPm = vec4( aMat.xy, aMat.zw / 255.0 ); vPe = vec4( aEmis.rgb * 2.0, aEmis.a );
          #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2DArray uAlb; uniform sampler2DArray uNrm;
          varying vec2 vPuv; varying vec4 vPm; varying vec4 vPe;
          vec3 plushN;
          #ifdef FACE
            varying vec3 vPt;
          #endif`)
        .replace('#include <map_fragment>', `
          diffuseColor.rgb *= texture( uAlb, vec3( vPuv, floor( vPm.x + 0.5 ) ) ).rgb;
          #ifdef FACE
            // The seam between two pillows is dark. Far blocks are flat squares a little wider than the picture: paint it on.
            vec2 seam = abs( vPuv - 0.5 );
            diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.60, 0.63, 0.68 ), vPm.w < 0.0 ? 1.0 : smoothstep( 0.487, 0.525, max( seam.x, seam.y ) ) );
          #endif`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPm.z;')
        .replace('#include <normal_fragment_maps>', `
          vec3 mapN = texture( uNrm, vec3( vPuv, max( 0.0, floor( vPm.y + 0.5 ) - NRM0 ) ) ).xyz * 2.0 - 1.0;
          #ifdef FACE
            vec3 pT = normalize( vPt ), pB = cross( normal, pT );
            vec2 puff = clamp( vPuv * 2.0 - 1.0, -1.0, 1.0 ); puff *= 0.12 + 0.30 * puff * puff * puff * puff;
            plushN = normalize( normal + pT * puff.x + pB * puff.y );
            normal = normalize( plushN + ( pT * mapN.x + pB * mapN.y ) * vPe.a );
          #else
            plushN = normal;
            if ( vPe.a > 0.01 ) {
              vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition );
              vec2 s0 = dFdx( vPuv ), s1 = dFdy( vPuv );
              vec3 q1p = cross( q1, normal ), q0p = cross( normal, q0 );
              vec3 tT = q1p * s0.x + q0p * s1.x, tB = q1p * s0.y + q0p * s1.y;
              float det = max( dot( tT, tT ), dot( tB, tB ) );
              float inv = det == 0.0 ? 0.0 : inversesqrt( det );
              normal = normalize( normal + ( tT * mapN.x + tB * mapN.y ) * inv * vPe.a );
            }
          #endif`.replace('NRM0', face ? '0.0' : '1.0'))
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vPe.rgb;')
        .replace('#include <opaque_fragment>', RIM_FRAG);
    };
    m.customProgramCacheKey = () => (face ? 'mofu_face' : 'mofu_baked');
    return m;
  }

  /** What a builder's material means for the baked vertices. */
  _read(mat) {
    if (mat.userData.baked) return mat.userData.baked;
    const lit = mat.isMeshStandardMaterial || mat.isMeshLambertMaterial;
    const nmap = lit ? (mat.normalMap || mat.bumpMap) : null;
    const col = mat.color.clone();
    const em = new THREE.Color(0, 0, 0);
    if (lit) em.copy(mat.emissive).multiplyScalar(mat.emissiveIntensity);
    else { em.copy(col); col.setRGB(0, 0, 0); } // unlit paint glows in its own colour
    const u8 = (v, k = 255) => Math.max(0, Math.min(255, Math.round(v * k)));
    const nrm = nmap ? (mat.normalMap ? mat.normalScale.x : 0.32) : 0;
    const map = mat.map ? this.layer.get(mat.map) : 0;
    if (map === undefined) return null;
    return (mat.userData.baked = {
      color: [u8(col.r), u8(col.g), u8(col.b), 255],
      emis: [u8(em.r, 127.5), u8(em.g, 127.5), u8(em.b, 127.5), u8(nrm)],
      mat: [map, nmap ? this.normalLayer.get(nmap) || 1 : 1, u8(lit ? (mat.roughness ?? 1) : 1), u8(mat.userData.rim || 0)],
      fur: FUR.has(ALBEDO[map]) && map > 0,
    });
  }

  /**
   * Collect the opaque meshes under `root` (positions relative to it, or in the world) into `out`.
   * `skip(mesh)` leaves a mesh out; see-through ones are left out too and come back in the returned list.
   */
  collect(root, { out = [], world = false, low = false, skip = null, matrix = null } = {}) {
    root.updateMatrixWorld(true);
    const inv = world ? new THREE.Matrix4() : new THREE.Matrix4().copy(root.matrixWorld).invert();
    if (matrix) inv.premultiply(matrix);
    const left = [];
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) { if (o.isSprite || o.isLine) left.push(o); return; }
      if (skip?.(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.some((m) => (m.transparent && !m.userData.solid) || !this._read(m))) { left.push(o); return; }
      const geo = low ? lowGeometry(o.geometry) : o.geometry;
      const m4 = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      if (mats.length > 1 && geo.groups.length) {
        for (const g of geo.groups) out.push({ geo, m4, look: this._read(mats[g.materialIndex]), start: g.start, count: g.count });
      } else out.push({ geo, m4, look: this._read(mats[0]), start: 0, count: Infinity });
    });
    out.left = (out.left || []).concat(left);
    return out;
  }

  /** Melt collected parts into one geometry. */
  weld(parts) {
    let nv = 0, ni = 0;
    for (const p of parts) {
      const idx = p.geo.index;
      p.n = Math.min(p.count, idx ? idx.count : p.geo.attributes.position.count);
      ni += p.n;
      nv += p.count === Infinity ? p.geo.attributes.position.count : p.n;
    }
    const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), uv = new Float32Array(nv * 2);
    const col = new Uint8Array(nv * 4), emi = new Uint8Array(nv * 4), mat = new Uint8Array(nv * 4);
    const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), rep = [1, 1];
    let vo = 0, io = 0;
    for (const p of parts) {
      const { geo, m4, look } = p, a = geo.attributes, idx = geo.index;
      nm.getNormalMatrix(m4);
      const flip = m4.determinant() < 0;
      const tile = look.fur ? furTiling(geo, m4) : null;
      const put = (src, dst) => {
        v.fromBufferAttribute(a.position, src).applyMatrix4(m4);
        n.fromBufferAttribute(a.normal, src);
        if (tile) tile(n, rep); else rep[0] = rep[1] = 1;
        n.applyMatrix3(nm).normalize();
        pos[dst * 3] = v.x; pos[dst * 3 + 1] = v.y; pos[dst * 3 + 2] = v.z;
        nrm[dst * 4] = Math.round(n.x * 127); nrm[dst * 4 + 1] = Math.round(n.y * 127); nrm[dst * 4 + 2] = Math.round(n.z * 127);
        uv[dst * 2] = a.uv ? a.uv.getX(src) * rep[0] : 0; uv[dst * 2 + 1] = a.uv ? a.uv.getY(src) * rep[1] : 0;
        col.set(look.color, dst * 4); emi.set(look.emis, dst * 4); mat.set(look.mat, dst * 4);
      };
      if (p.count === Infinity) {
        const count = a.position.count;
        for (let i = 0; i < count; i++) put(i, vo + i);
        for (let i = 0; i < p.n; i++) index[io + i] = vo + (idx ? idx.getX(i) : i);
        vo += count;
      } else {
        for (let i = 0; i < p.n; i++) { put(idx ? idx.getX(p.start + i) : p.start + i, vo + i); index[io + i] = vo + i; }
        vo += p.n;
      }
      if (flip) for (let i = 0; i < p.n; i += 3) { const t = index[io + i]; index[io + i] = index[io + i + 1]; index[io + i + 1] = t; }
      io += p.n;
    }
    return this._geometry(pos, nrm, uv, col, emi, mat, index);
  }

  /** Put already baked pieces ({ geo, x, y, z, turn }: a quarter turn at a time) side by side in one geometry. */
  join(items) {
    let nv = 0, ni = 0;
    for (const it of items) { nv += it.geo.attributes.position.count; ni += it.geo.index.count; }
    const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 4), uv = new Float32Array(nv * 2);
    const col = new Uint8Array(nv * 4), emi = new Uint8Array(nv * 4), mat = new Uint8Array(nv * 4);
    const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const { geo, x, y, z, turn = 0 } of items) {
      const a = geo.attributes, p = a.position.array, n = a.normal.array, c = [1, 0, -1, 0][turn & 3], s = [0, 1, 0, -1][turn & 3];
      const count = a.position.count;
      for (let i = 0; i < count; i++) {
        const o = (vo + i) * 3, q = (vo + i) * 4;
        pos[o] = x + c * p[i * 3] + s * p[i * 3 + 2]; pos[o + 1] = y + p[i * 3 + 1]; pos[o + 2] = z - s * p[i * 3] + c * p[i * 3 + 2];
        nrm[q] = c * n[i * 4] + s * n[i * 4 + 2]; nrm[q + 1] = n[i * 4 + 1]; nrm[q + 2] = c * n[i * 4 + 2] - s * n[i * 4];
      }
      uv.set(a.uv.array, vo * 2); col.set(a.color.array, vo * 4); emi.set(a.aEmis.array, vo * 4); mat.set(a.aMat.array, vo * 4);
      const idx = geo.index.array;
      for (let i = 0; i < idx.length; i++) index[io + i] = vo + idx[i];
      vo += count; io += idx.length;
    }
    return this._geometry(pos, nrm, uv, col, emi, mat, index);
  }

  _geometry(pos, nrm, uv, col, emi, mat, index) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('aEmis', new THREE.BufferAttribute(emi, 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeBoundingSphere();
    return g;
  }

  /** One mesh in place of everything opaque under `root`; what could not be melted hangs below it as before. */
  bake(root, opts = {}) {
    const parts = this.collect(root, opts);
    const mesh = new THREE.Mesh(parts.length ? this.weld(parts) : new THREE.BufferGeometry(), this.material);
    mesh.castShadow = opts.cast ?? true;
    mesh.name = root.name;
    mesh.receiveShadow = true;
    if (!opts.world && !opts.matrix) { mesh.position.copy(root.position); mesh.quaternion.copy(root.quaternion); mesh.scale.copy(root.scale); }
    mesh.userData.left = parts.left;
    return mesh;
  }
}

let kit = null;
export function plushKit() { return (kit ||= new PlushKit()); }

/** Fur, cloud and stone pictures are drawn for one metre: repeat them on big parts instead of stretching them. */
function furTiling(geo, m4) {
  const e = m4.elements;
  const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]);
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox, X = (b.max.x - b.min.x) * sx, Y = (b.max.y - b.min.y) * sy, Z = (b.max.z - b.min.z) * sz;
  const r = (d) => Math.max(1, Math.round(d / 1.15));
  if (geo.type === 'BoxGeometry') {
    const rx = r(X), ry = r(Y), rz = r(Z);
    if (rx * ry * rz === 1) return null;
    return (n, out) => {
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      if (ay >= ax && ay >= az) { out[0] = rx; out[1] = rz; } else if (ax >= az) { out[0] = rz; out[1] = ry; } else { out[0] = rx; out[1] = ry; }
    };
  }
  if (geo.type === 'TorusGeometry') {
    const p = geo.parameters, ru = r(p.radius * p.arc * sx), rv = r(p.tube * 6.28 * sx);
    return ru * rv === 1 ? null : (n, out) => { out[0] = ru; out[1] = rv; };
  }
  const ru = r(Math.max(X, Z) * 2.6), rv = r(geo.type === 'SphereGeometry' ? Y * 1.4 : Y);
  return ru * rv === 1 ? null : (n, out) => { out[0] = ru; out[1] = rv; };
}

const _low = new Map();
/** A coarser twin of a round shape, for islands far away. */
function lowGeometry(g) {
  let l = _low.get(g.uuid);
  if (l) return l;
  const p = g.parameters || {}, half = (v, min) => Math.max(min, Math.round(v * 0.62));
  if (g.userData.low) l = g.userData.low;
  else if (g.type === 'SphereGeometry') l = new THREE.SphereGeometry(p.radius, half(p.widthSegments, 6), half(p.heightSegments, 4), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  else if (g.type === 'CylinderGeometry') l = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, half(p.radialSegments, 5), 1, p.openEnded, p.thetaStart, p.thetaLength);
  else if (g.type === 'ConeGeometry') l = new THREE.ConeGeometry(p.radius, p.height, p.radialSegments <= 6 ? p.radialSegments : half(p.radialSegments, 6), 1, p.openEnded, p.thetaStart, p.thetaLength);
  else if (g.type === 'TorusGeometry') l = new THREE.TorusGeometry(p.radius, p.tube, 4, half(p.tubularSegments, 8), p.arc);
  else l = g;
  _low.set(g.uuid, l);
  return l;
}
