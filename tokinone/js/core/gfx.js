// 描画の 土台：空気（遠くが かすむ）・色の うつり変わり・「時が 止まる」灰色の 波を、すべての 材質に まとめて かける
import * as T from 'three';
export const U = {
  uTime: { value: 0 }, uFogCol: { value: new T.Color('#b8cfe2') }, uFogSun: { value: new T.Color('#ffe9c4') }, uFogDen: { value: .0024 }, uSunDir: { value: new T.Vector3(.5, .7, .4).normalize() },
  uGray: { value: 0 }, uGrayIn: { value: 0 }, uWaveC: { value: new T.Vector3() }, uWaveR: { value: -10 }, uWaveCol: { value: new T.Color(0, 0, 0) }, uSat: { value: 1.06 }, uDim: { value: 1 }, uKeep: { value: 0 }, uLift: { value: new T.Color(0, 0, 0) },
  uTerm: { value: new T.Vector3(.20, .055, -.02) }, uShT: { value: new T.Vector3(-.012, .004, .040) }, uHiT: { value: new T.Vector3(.030, .016, -.012) }, uCon: { value: .30 }, tCloud: { value: null }, uCloud: { value: 0 }, uShade: { value: new T.Color('#8f86c8') }, uRim: { value: 1 }, uSnow: { value: 0 }, /* 話す 人（x,y,z）と、まわりを おさえる 強さ */ uFoc: { value: new T.Vector4(0, 0, 0, 0) },
};
/** 野原の 大きな 色むら（地面と 草の 根もとで おなじ 色に する）：x=2色の まぜ方、y=明るさ */
export const macroGLSL = `vec2 macro(vec2 w){ float a=textureLod(tCloud,w*.0105,0.).r, b=textureLod(tCloud,w*.0034+.37,0.).r, c=textureLod(tCloud,w*.047+.11,0.).r; return vec2(clamp((a*.75+b*.75+c*.22-.74)*2.6+.35,0.,1.), .86+.30*b+.10*(c-.5)); }`;
const pars = `uniform float uTime,uFogDen,uGray,uGrayIn,uWaveR,uSat,uDim,uKeep; uniform vec3 uFogCol,uFogSun,uSunDir,uWaveC,uWaveCol,uLift,uTerm,uShT,uHiT,uShade; uniform float uCon,uRim,uSnow; uniform vec4 uFoc;`;
export const airGLSL = `
/* 色づくり：影は 青むらさきへ、光は あたたかい 色へ よせて、少し めりはりを つける */
vec3 grade(vec3 c){ c=clamp(c,0.,1.); vec3 s=c*c*(3.-2.*c); c=mix(c,s,uCon); float l=dot(c,vec3(.299,.587,.114)); return c+uShT*(1.-l)*(1.-l)*smoothstep(.0,.12,l)+uHiT*l*l; }
vec3 airColor(vec3 c, vec3 wp, float fd){
  vec3 vd=(wp-cameraPosition)/max(fd,.001); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,uSat);
  float ff=1.-exp(-pow(fd*uFogDen,1.5)); ff*=1.-.45*smoothstep(10.,120.,wp.y); float sg=pow(max(dot(vd,uSunDir),0.),5.);
  c=mix(c,mix(uFogCol,uFogSun,sg*.75),clamp(ff,0.,1.)); return c; }
vec3 stopColor(vec3 c, vec3 wp){
  float w=distance(wp,uWaveC), ins=1.-smoothstep(uWaveR-3.,uWaveR,w), g=mix(uGray,uGrayIn,ins)*(1.-uKeep), l=dot(c,vec3(.299,.587,.114));
  c=grade(c); if(uFoc.w>.01){ float fo=uFoc.w*smoothstep(1.6,9.0,distance(wp,uFoc.xyz)); float fl=dot(c,vec3(.299,.587,.114)); c=mix(c,mix(vec3(fl),c,.90)*.82,fo); } c=mix(c,vec3(.80,.90,1.0)*(l*.80+.10),g); c+=uWaveCol*(exp(-abs(w-uWaveR)*.22)+.35*exp(-max(uWaveR-w,0.)*.03)*step(w,uWaveR)); return c*uDim+uLift; }`;
T.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vWPos; varying float vCl; uniform sampler2D tCloud; uniform float uCloud,uTimeC;
#endif`;
T.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vWPos=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz+cameraPosition; vFogDepth=length(mvPosition.xyz); vCl=1.-uCloud*smoothstep(.46,.66,textureLod(tCloud,vWPos.xz*.0030+vec2(uTimeC*.0032,uTimeC*.0011),0.).r);
#endif`;
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vWPos; varying float vCl; ${pars} ${airGLSL}
#endif`;
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb=stopColor(airColor(gl_FragColor.rgb,vWPos,vFogDepth),vWPos);
#endif`;
/* 手描き調の 光：明るい 面は 平らに、明暗の さかいに あたたかい 色、影は 空の 色 */
T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef USE_FOG\ndirectLight.color*=vCl;\n#endif');
T.ShaderChunk.lights_lambert_pars_fragment = T.ShaderChunk.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `
#ifdef USE_FOG
float dn=dot(geometryNormal,directLight.direction); dotNL=mix(dotNL,smoothstep(-.06,.72,dn),.72); vec3 irradiance=(dotNL+uTerm*smoothstep(-.18,.10,dn)*(1.-smoothstep(.10,.50,dn)))*directLight.color;
#else
vec3 irradiance=dotNL*directLight.color;
#endif`);
/* 人物・まものの 影：2段。影の 側は 青むらさき、はだは あたたかい 赤みへ */
T.ShaderChunk.lights_toon_pars_fragment = T.ShaderChunk.lights_toon_pars_fragment.replace('vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;', `
float dn=dot(geometryNormal,directLight.direction); float ts=smoothstep(-.05,.09,dn); vec3 shc=vec3(.40,.37,.52);
#ifdef PERSON
if(vId>.5&&vId<1.5){ ts=smoothstep(-.14,.12,dn); shc=vec3(.66,.42,.42); }
#endif
vec3 irradiance=(mix(shc,vec3(1.),ts)+vec3(.16,.02,-.02)*smoothstep(-.16,-.01,dn)*(1.-smoothstep(.02,.20,dn)))*directLight.color;`);
T.ShaderLib.toon.fragmentShader = T.ShaderLib.toon.fragmentShader.replace('#include <opaque_fragment>', `
#ifndef PERSON
{ vec3 V=normalize(vViewPosition); float nl=0.; vec3 Lc=vec3(0.);
#if NUM_DIR_LIGHTS > 0
nl=dot(normal,directionalLights[0].direction); Lc=directionalLights[0].color*RECIPROCAL_PI;
#endif
#ifdef METAL
{ vec3 r=reflect(-V,normal); float b=smoothstep(-.55,-.05,r.y)*.42+smoothstep(.18,.34,r.y)*(1.-smoothstep(.56,.80,r.y))*.80; outgoingLight=outgoingLight*(.58+b)+Lc*vec3(1.,.93,.74)*smoothstep(.90,.96,dot(r,directionalLights[0].direction))*.85; }
#endif
float rim=pow(1.-clamp(dot(normal,V),0.,1.),3.)*smoothstep(-.35,.55,nl); outgoingLight+=(diffuseColor.rgb*.7+.06)*(Lc+irradiance*.11)*rim*.85; outgoingLight*=.80; }
#endif
#include <opaque_fragment>`);
/* 雪の 日：上を むいた 面（屋根・枝・石・さく）に 雪が つもる */
T.ShaderChunk.lights_lambert_fragment = `#if defined(USE_FOG) && !defined(NOSNOW)
if(uSnow>.001){ float su=dot(normal,normalize(viewMatrix[1].xyz)); vec3 sp=vWPos*1.7; float sj=sin(sp.x*2.1+sin(sp.z*1.7)*1.4)*sin(sp.z*2.3+sin(sp.y*1.9+sp.x))*.10; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.96),uSnow*smoothstep(.30,.44,su+sj)); }
#endif
` + T.ShaderChunk.lights_lambert_fragment;
export const bind = (sh) => { Object.assign(sh.uniforms, U); };
T.Material.prototype.onBeforeCompile = function (sh) { bind(sh); if (this.userData.keep) sh.uniforms.uKeep = this.userData.keep; };
/** 時が 止まっても 色を 失わない（鈴を もつ 人・敵） */
export const keep = (m, v = 1) => { m.userData.keep = { value: v }; return m; };
export const airPars = pars;
export function patch(m, key, fn) { m.onBeforeCompile = (sh) => { bind(sh); fn(sh); }; m.customProgramCacheKey = () => key; return m; }

{ const S = 128, d = new Uint8Array(S * S), h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, n = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = (p, q) => h(((p % m) + m) % m + m * 7, ((q % m) + m) % m); return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = .5; for (let o = 0, m = 4; o < 4; o++, m *= 2, a *= .5) v += n(x / S * m, y / S * m, m) * a; d[y * S + x] = v / .9375 * 255; } const t = U.tCloud.value = new T.DataTexture(d, S, S, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uTimeC = U.uTime; }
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
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.camera.near = 1; s.shadow.camera.far = 260; s.shadow.bias = -.0010; s.shadow.normalBias = .55; this.shadowSize(46); this.shAt = new T.Vector3(1e9, 0, 0);
    const fit = () => { if (r.xr.isPresenting) return; r.setSize(innerWidth, innerHeight); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }; addEventListener('resize', fit); fit(); this.fit = fit;
  }
  shadowSize(w) { const c = this.sun.shadow.camera; c.left = c.bottom = -w; c.right = c.top = w; c.updateProjectionMatrix(); this.sw = w; }
  /** 影は 動かない ものだけ。歩いて はなれた ときだけ 描きなおす */
  follow(p, force) { if (!force && p.distanceTo(this.shAt) < 7) return; this.shAt.copy(p); const d = U.uSunDir.value, s = this.sun; s.target.position.copy(p); s.position.copy(p).addScaledVector(this.lightDir || d, 130); s.target.updateMatrixWorld(); s.updateMatrixWorld(); this.renderer.shadowMap.needsUpdate = true; }
}
