// 描画の 土台：空気（遠くが かすむ）・色の うつり変わり・「時が 止まる」灰色の 波を、すべての 材質に まとめて かける
import * as T from 'three';
export const U = {
  uTime: { value: 0 }, uFogCol: { value: new T.Color('#b8cfe2') }, uFogSun: { value: new T.Color('#ffe9c4') }, uFogDen: { value: .0024 }, uSunDir: { value: new T.Vector3(.5, .7, .4).normalize() },
  uGray: { value: 0 }, uGrayIn: { value: 0 }, uWaveC: { value: new T.Vector3() }, uWaveR: { value: -10 }, uWaveCol: { value: new T.Color(0, 0, 0) }, uSat: { value: 1.06 }, uDim: { value: 1 }, uKeep: { value: 0 }, uLift: { value: new T.Color(0, 0, 0) },
};
const pars = `uniform float uTime,uFogDen,uGray,uGrayIn,uWaveR,uSat,uDim,uKeep; uniform vec3 uFogCol,uFogSun,uSunDir,uWaveC,uWaveCol,uLift;`;
export const airGLSL = `
vec3 airColor(vec3 c, vec3 wp, float fd){
  vec3 vd=(wp-cameraPosition)/max(fd,.001); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,uSat);
  float ff=1.-exp(-pow(fd*uFogDen,1.5)); ff*=1.-.45*smoothstep(10.,120.,wp.y); float sg=pow(max(dot(vd,uSunDir),0.),5.);
  c=mix(c,mix(uFogCol,uFogSun,sg*.75),clamp(ff,0.,1.)); return c; }
vec3 stopColor(vec3 c, vec3 wp){
  float w=distance(wp,uWaveC), ins=1.-smoothstep(uWaveR-3.,uWaveR,w), g=mix(uGray,uGrayIn,ins)*(1.-uKeep), l=dot(c,vec3(.299,.587,.114));
  c=mix(c,vec3(.80,.90,1.0)*(l*.80+.10),g); c+=uWaveCol*(exp(-abs(w-uWaveR)*.22)+.35*exp(-max(uWaveR-w,0.)*.03)*step(w,uWaveR)); return c*uDim+uLift; }`;
T.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vWPos;
#endif`;
T.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vWPos=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz+cameraPosition; vFogDepth=length(mvPosition.xyz);
#endif`;
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vWPos; ${pars} ${airGLSL}
#endif`;
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb=stopColor(airColor(gl_FragColor.rgb,vWPos,vFogDepth),vWPos);
#endif`;
export const bind = (sh) => { Object.assign(sh.uniforms, U); };
T.Material.prototype.onBeforeCompile = function (sh) { bind(sh); if (this.userData.keep) sh.uniforms.uKeep = this.userData.keep; };
/** 時が 止まっても 色を 失わない（鈴を もつ 人・敵） */
export const keep = (m, v = 1) => { m.userData.keep = { value: v }; return m; };
export const airPars = pars;
export function patch(m, key, fn) { m.onBeforeCompile = (sh) => { bind(sh); fn(sh); }; m.customProgramCacheKey = () => key; return m; }

const loader = new T.TextureLoader(); const cache = new Map(); export const base = new URL('../../assets/', import.meta.url).href;
export const load = { done: 0, total: 0 };
const track = (p) => { load.total++; return p.finally(() => { load.done++; }); };
export function tex(path, { srgb = true, repeat = false, aniso = 4, flipY = false } = {}) {
  if (cache.has(path)) return cache.get(path);
  const t = new T.Texture(); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = aniso; t.flipY = flipY; t.name = path;
  t.ready = track(loader.loadAsync(base + path).then((x) => { t.image = x.image; t.needsUpdate = true; return t; })); cache.set(path, t); return t;
}
export const json = (p) => track(fetch(base + p).then((r) => r.json()));
export const bin = (p) => track(fetch(base + p).then((r) => r.arrayBuffer()));
let info; export async function initTex() { info = await json('tex/tex.json'); }
export const texInfo = () => info;
const mats = new Map(); const tmp = new T.Color();
/** 建物の 材質：絵の 平均の 色を 割って から 好きな 色を かける。だから どの 素材でも 世界の 色が そろう */
export function surf(name, color, size = 2, o = {}) {
  const k = name + color + size + JSON.stringify(o); if (mats.has(k)) return mats.get(k);
  const i = info[name], t = tex(`tex/${name}.webp`, { repeat: true }), c = tmp.set(color).clone(); const mixk = o.keep ?? .25; ['r', 'g', 'b'].forEach((q, n) => { const lum = i.avg[0] * .3 + i.avg[1] * .6 + i.avg[2] * .1; c[q] = Math.min(4, c[q] / (i.avg[n] * (1 - mixk) + lum * mixk)); });
  const m = new T.MeshLambertMaterial({ map: t, color: c, vertexColors: true, side: o.double ? T.DoubleSide : T.FrontSide }); if (i.n && !o.flat) { m.normalMap = tex(`tex/${name}_n.webp`, { srgb: false, repeat: true }); m.normalScale.setScalar(o.bump ?? 1); }
  m.userData.uv = 1 / size; m.name = name; mats.set(k, m); return m;
}
let grad; export function ramp() {
  if (grad) return grad; const d = new Uint8Array([96, 118, 176, 236, 255, 255, 255, 255]); grad = new T.DataTexture(d, 8, 1, T.RedFormat); grad.minFilter = grad.magFilter = T.LinearFilter; grad.needsUpdate = true; return grad;
}
export class Stage {
  constructor(el) {
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); el.append(r.domElement); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1; r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.scene = new T.Scene(); this.scene.fog = new T.Fog(0xffffff, 1, 1000); this.camera = new T.PerspectiveCamera(70, 1, .05, 1400);
    this.sun = new T.DirectionalLight('#fff', 2.4); this.hemi = new T.HemisphereLight('#cfe2ff', '#8d8468', 1.5); this.scene.add(this.sun, this.sun.target, this.hemi);
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.camera.near = 1; s.shadow.camera.far = 260; s.shadow.bias = -.0006; s.shadow.normalBias = .35; this.shadowSize(46); this.shAt = new T.Vector3(1e9, 0, 0);
    const fit = () => { if (r.xr.isPresenting) return; r.setSize(innerWidth, innerHeight); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit(); this.fit = fit;
  }
  shadowSize(w) { const c = this.sun.shadow.camera; c.left = c.bottom = -w; c.right = c.top = w; c.updateProjectionMatrix(); this.sw = w; }
  /** 影は 動かない ものだけ。歩いて はなれた ときだけ 描きなおす */
  follow(p, force) { if (!force && p.distanceTo(this.shAt) < 7) return; this.shAt.copy(p); const d = U.uSunDir.value, s = this.sun; s.target.position.copy(p); s.position.copy(p).addScaledVector(this.lightDir || d, 130); s.target.updateMatrixWorld(); s.updateMatrixWorld(); this.renderer.shadowMap.needsUpdate = true; }
}
