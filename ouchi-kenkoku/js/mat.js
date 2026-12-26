// mat.js — ぬいぐるみの 質感と、歩いている あいだ 景色を 消す「うすめる」を 全部の 材質に 入れる。
import * as THREE from 'three';

/** 国 全体の 見え方（1 = 見える、0 = 消える）。安全の ために 速く 動くと 下げる。 */
export const FADE = { value: 1 };
export const TIME = { value: 0 };
const DITHER = `float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715))));}\n`;

/** 縁が ふわっと 明るい、色つき 頂点の 材質 */
export function plush({ color = 0xffffff, rim = 0.42, rimColor = '#fff3ea', vertexColors = false, emissive = 0, side = THREE.FrontSide, fade = true, rough = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, vertexColors, emissive, side });
  const rc = new THREE.Color(rimColor);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFade: fade ? FADE : { value: 1 }, uRim: { value: rim }, uRimC: { value: rc } });
    s.fragmentShader = 'uniform float uFade,uRim;uniform vec3 uRimC;\n' + DITHER + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(uFade<.995&&ign(gl_FragCoord.xy)>=uFade)discard;')
      .replace('#include <opaque_fragment>', `float rimF=pow(1.-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),2.4);
        outgoingLight+=uRimC*diffuseColor.rgb*rimF*uRim;\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'plush' + (fade ? 1 : 0);
  return m;
}

/** 毛の 層。shell=true の 材質は shellGeometry と 組にする。 */
export function furMaterial({ length = 0.05, density = 62, shell = true } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const u = { uLen: { value: length }, uDen: { value: density }, uTime: TIME, uFade: { value: 1 } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute float aFur;attribute float aShell;uniform float uLen,uTime;varying vec3 vRest;varying float vH,vF;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRest=position;vF=aFur;
        ${shell ? `vH=aShell;vec3 sway=vec3(sin(uTime*1.7+position.y*7.),0.,cos(uTime*1.3+position.x*6.))*.1;
        vec3 fd=normalize(objectNormal+vec3(0.,-.34,0.)*aShell+sway*aShell);transformed+=fd*(aShell*uLen*aFur);` : 'vH=0.;'}`);
    s.fragmentShader = 'uniform float uDen,uFade;varying vec3 vRest;varying float vH,vF;\nvec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}\n' + DITHER + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if(uFade<.995&&ign(gl_FragCoord.xy)>=uFade)discard;
        ${shell ? `if(vF<.08)discard;vec3 g=vRest*uDen,c=floor(g),r=h33(c);float dd=length(g-c-.5-(r-.5)*.45);
        if(dd>(.8-.62*vH)*(.62+.5*r.x)||r.y<vH*.55-.12)discard;` : ''}`)
      .replace('#include <opaque_fragment>', `float nv=clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.);
        outgoingLight*=mix(.80,1.07,vH);outgoingLight+=diffuseColor.rgb*vec3(1.,.93,.88)*pow(1.-nv,2.2)*.34;\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fur' + (shell ? 1 : 0);
  return m;
}

let blobTex = null; const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export function blobMat(color = '#4a3550', opacity = .34) {
  if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c); }
  return new THREE.MeshBasicMaterial({ color, alphaMap: null, map: blobTex, transparent: true, opacity, depthWrite: false });
}
export { blobGeo };
