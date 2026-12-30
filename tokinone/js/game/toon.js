// 人物の 材質：2段の 影・ふちの 光・金属の 光・ゆれる 髪と 布・手描きの 線（輪郭）
import * as T from 'three'; import { U, bind } from '../core/gfx.js';
const VS = (sh, line) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute float aM; varying float vId; uniform float uTime; uniform vec3 uDrag; uniform float uLineW;`).replace('#include <skinning_vertex>', `#include <skinning_vertex>
{ float mb=floor(aM*255.+.5); vId=mod(mb,8.); float sw=floor(mb/8.)/31.; if(sw>.01){ float ph=position.y*5.+position.x*3.; transformed+=sw*vec3(sin(uTime*1.7+ph)*.016+sin(uTime*3.9+ph*2.)*.005,0.,cos(uTime*1.35+ph)*.014)+sw*sw*uDrag; } }${line ? `
{ vec4 mp=modelViewMatrix*vec4(transformed,1.); float dz=length(mp.xyz); float ok=vId<3.5?1.:0.; transformed+=normalize(objectNormal)*clamp(dz*.00135,.0010,.0052)*uLineW*ok; }` : ''}`); };
const own = (m, sh) => { bind(sh); if (m.userData.keep) sh.uniforms.uKeep = m.userData.keep; sh.uniforms.uDark = m.userData.dark ??= { value: 0 }; sh.uniforms.uDrag = m.userData.drag ??= { value: [0, 0, 0] }; sh.uniforms.uLineW = U.uLineW ??= { value: 1 }; };
export class PersonMaterial extends T.MeshToonMaterial {
  constructor(o) { super(o); this.defines = { ...this.defines, PERSON: 1 }; }
  onBeforeCompile(sh) { own(this, sh); VS(sh, 0); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vId; uniform float uDark;').replace('#include <opaque_fragment>', `
{ vec3 V=normalize(vViewPosition); float ndv=clamp(dot(normal,V),0.,1.); vec3 Ld=vec3(0.,1.,0.), Lc=vec3(0.);
#if NUM_DIR_LIGHTS > 0
Ld=directionalLights[0].direction; Lc=directionalLights[0].color*RECIPROCAL_PI;
#endif
vec3 amb=irradiance*RECIPROCAL_PI; int id=int(vId+.5); float nl=dot(normal,Ld);
if(id==4||id==5){ outgoingLight=diffuseColor.rgb*(amb+Lc*.92)*(id==4?1.02:.9); }
else if(id==3){ vec3 r=reflect(-V,normal); float b=smoothstep(-.30,.05,r.y)*.40+smoothstep(.30,.42,r.y)*(1.-smoothstep(.62,.80,r.y))*.75; float sp=smoothstep(.93,.965,dot(r,Ld)); outgoingLight=outgoingLight*(.62+b)+Lc*sp*.9; }
else if(id==2){ float h=max(dot(normal,normalize(Ld+V)),0.); outgoingLight+=diffuseColor.rgb*Lc*smoothstep(.80,.97,h)*.30; }
float rim=pow(1.-ndv,3.)*smoothstep(-.35,.55,nl)*(id==4||id==5?0.:1.); outgoingLight+=(diffuseColor.rgb*.75+.06)*(Lc+amb*.35)*rim*uRim*.95; outgoingLight*=.72;
if(uDark>.001){ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); vec3 k=mix(vec3(.050,.032,.120),vec3(.27,.21,.50),l)*(.42+.68*smoothstep(-.05,.10,nl)); if(id==3) k+=vec3(.20,.22,.42)*smoothstep(.2,.45,reflect(-V,normal).y); k+=vec3(.46,.28,1.)*pow(1.-ndv,2.6)*.90; if(id==4) k=vec3(1.,.56,.20)*1.25; if(id==5) k*=.5; outgoingLight=mix(outgoingLight,k+totalEmissiveRadiance,uDark); } }
#include <opaque_fragment>`); }
  customProgramCacheKey() { return 'person2'; }
}
export class LineMaterial extends T.MeshBasicMaterial {
  constructor(o) { super(o); this.side = T.BackSide; }
  onBeforeCompile(sh) { own(this, sh); VS(sh, 1); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vId;').replace('#include <opaque_fragment>', `{ if(vId>3.5) discard; vec3 k=diffuseColor.rgb; float l=dot(k,vec3(.3,.6,.1)); outgoingLight=(vId>.5&&vId<1.5)?vec3(.30,.10,.07):mix(vec3(l),k,1.25)*mix(.16,.30,l)+vec3(.012,.006,.012); }\n#include <opaque_fragment>`); }
  customProgramCacheKey() { return 'personline'; }
}
/** まものや 相棒にも 手描きの 線を つける（面を 少し ふくらませて うらがえす） */
const inks = new Map();
function inkMat(c, map, vc) { const k = c.getHexString() + (map ? map.uuid : '') + vc; if (inks.has(k)) return inks.get(k); const m = new T.MeshBasicMaterial({ color: c, map: map || null, vertexColors: vc, side: T.BackSide }); m.onBeforeCompile = (sh) => { bind(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec4 mp=modelViewMatrix*vec4(transformed,1.); float sc=length(modelMatrix[0].xyz); transformed+=normalize(normal)*clamp(length(mp.xyz)*.0016,.0016,.012)/sc; }`); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); outgoingLight=mix(vec3(l),diffuseColor.rgb,1.2)*mix(.14,.26,l)+vec3(.012,.006,.014); }\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'ink'; inks.set(k, m); return m; }
export function ink(root) { const L = []; root.traverse((m) => { if (!m.isMesh || m.isSkinnedMesh || m.userData.ink || Array.isArray(m.material)) return; const t = m.material; if (t.transparent || !(t.isMeshToonMaterial || t.isMeshLambertMaterial) || t.alphaTest || !m.geometry.attributes.normal) return; L.push(m); }); const out = []; for (const m of L) { const q = new T.Mesh(m.geometry, inkMat(m.material.color, m.material.map, !!m.material.vertexColors)); q.userData.ink = 1; q.renderOrder = -1; m.add(q); out.push(q); } return out; }
