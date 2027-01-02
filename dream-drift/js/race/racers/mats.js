// race/racers/mats.js — how the drivers' surfaces look: one lit material for a whole racer, in which every part has
// its own kind of surface (skin, hair, cloth, leather, metal, lacquer, glowing …). The kinds are data: the model
// script (tools/blender/racers/*.py, m.mat(...)) writes a small table into the GLB, every vertex knows its row.
//
//   kind = [rough, metal, sss, cloth, hair, glow, coat, rim]
//     sss    light creeps round the edge and turns warm there (skin, wax, petals)
//     cloth  a soft light edge, as on velvet and fleece
//     hair   two bands of shine across the strands (needs the flow direction the model script bakes per vertex)
//     coat   a clear lacquer on top (enamel, wet things) · glow  shines in its own colour · rim  how much sky light the edge catches
//
//   racerMaterials(gltf, data) → { body, far, face, glass, look } : this kart's own copies (they share their programs);
//   look = { rainbow, ghost, flash, time, fluff } uniforms, set through rig.look()
import * as THREE from 'three';

const KINDS = 14; // rows of the table
const PHYS = THREE.ShaderChunk.lights_physical_pars_fragment;
const FROM_IRR = 'vec3 irradiance = dotNL * directLight.color;';
const FROM_DIFF = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );';
// light that bleeds round the terminator, and the shine of hair, go where three.js adds up each light
const PHYS_DD = PHYS.replace(FROM_IRR, `${FROM_IRR}
  float ddNL = dot( geometryNormal, directLight.direction );
  vec3 ddWrap = vec3( 0.46, 0.20, 0.13 ) * ddK.x + vec3( 0.18 ) * ddK.y;
  vec3 ddIrr = saturate( ( ddNL + ddWrap ) / ( 1.0 + ddWrap ) ) * directLight.color;
  if ( ddK.z > 0.01 ) {
    vec3 ddH = normalize( directLight.direction + geometryViewDir );
    float t1 = dot( ddFlow, ddH ) + 0.10, t2 = dot( ddFlow, ddH ) - 0.06;
    float s1 = pow( max( 1.0 - t1 * t1, 0.0 ), 90.0 ), s2 = pow( max( 1.0 - t2 * t2, 0.0 ), 22.0 );
    ddShine += ddIrr * ddK.z * ( s1 * 0.30 * vec3( 1.0 ) + s2 * 0.22 * material.diffuseColor );
  }`).replace(FROM_DIFF, FROM_DIFF.replace('irradiance', 'ddIrr'));
export const patched = PHYS_DD !== PHYS && PHYS_DD.includes('ddIrr * BRDF_Lambert'); // (a new three.js could need new hooks: tests look at this)

const VERT_PARS = `
attribute vec4 color;
uniform vec4 ddKinds[${KINDS * 2}];
varying vec4 vKa; varying vec4 vKb; varying vec3 vFlow;
#ifdef DD_FAR
  varying vec3 vCol;
#endif
#ifdef DD_FLUFF
  uniform vec4 uFluff; varying float vBlown;
#endif
#ifdef DD_FACE
  attribute vec2 uv1; varying vec3 vFace; varying mat3 vHeadR;
#endif`;
const VERT_MAIN = `
#ifdef DD_FAR
  int kind = int( floor( color.a * 255.0 / 16.0 + 0.5 ) ); vCol = color.rgb * color.rgb; vFlow = vec3( 0.0, 1.0, 0.0 );
#else
  int kind = int( floor( color.r * 255.0 / 16.0 + 0.5 ) );
  vec3 flow0 = color.gba * 2.0 - 1.0;
  #ifdef USE_SKINNING
    flow0 = ( skinMatrix * vec4( flow0, 0.0 ) ).xyz;
  #endif
  vFlow = normalMatrix * flow0;
#endif
vKa = ddKinds[ kind * 2 ]; vKb = ddKinds[ kind * 2 + 1 ];
#ifdef DD_FACE
  #ifdef USE_SKINNING
    vHeadR = mat3( modelViewMatrix ) * mat3( skinMatrix );
  #else
    vHeadR = mat3( modelViewMatrix );
  #endif
  vHeadR[ 0 ] = normalize( vHeadR[ 0 ] ); vHeadR[ 1 ] = normalize( vHeadR[ 1 ] ); vHeadR[ 2 ] = normalize( vHeadR[ 2 ] );
  vFace = vec3( ( uv1 - 0.5 ) * 2.0, normal.z );
#endif`;

// every card its own moment: pressed flat in front and drawn out behind by the wind, off it flies, out it grows again
const VERT_FLUFF = `
#ifdef DD_FLUFF
  float fh = fract( sin( dot( floor( flow0 * 40.0 ), vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ), fw = uFluff.x, fb = smoothstep( fh * 0.45, fh * 0.45 + 0.55, uFluff.y ), fg = smoothstep( fh * 0.5, fh * 0.5 + 0.5, uFluff.z );
  transformed -= flow0 * fw * 0.055 * max( flow0.z, 0.0 ); transformed.z -= fw * ( 0.03 + 0.11 * smoothstep( 0.1, -1.0, flow0.z ) );
  transformed += flow0 * ( fw * 0.010 * sin( uFluff.w * 31.0 + fh * 40.0 ) + 0.004 * sin( uFluff.w * 2.2 + fh * 17.0 ) - 0.16 * ( 1.0 - fg ) );
  transformed += ( flow0 * ( 0.7 + 0.5 * fh ) + vec3( 0.0, 0.5 * fb, -0.6 * fb ) ) * fb; vBlown = ( 1.0 - fb ) * fg;
#endif`;

const FRAG_PARS = `
#ifdef DD_FLUFF
  varying float vBlown;
#endif
uniform vec4 ddLook;   // rainbow, ghost, flash, time
varying vec4 vKa; varying vec4 vKb; varying vec3 vFlow;
vec3 ddK; vec3 ddFlow; vec3 ddShine; vec3 ddEmit;
#ifdef DD_FAR
  varying vec3 vCol;
#endif
vec3 ddHue( float h ) { return saturate( abs( fract( h + vec3( 0.0, 0.667, 0.333 ) ) * 6.0 - 3.0 ) - 1.0 ); }`;

const FRAG_OUT = `{
  vec3 ddV = normalize( vViewPosition ); float ddNV = saturate( dot( normal, ddV ) ), ddF = 1.0 - ddNV;
  vec3 ddUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ); float ddSky = 0.5 + 0.5 * dot( normal, ddUp );
  #ifdef USE_ENVMAP
    vec3 ddAmb = getIBLIrradiance( normal ) / PI;
  #else
    vec3 ddAmb = ambientLightColor / PI;
  #endif
  // the road throws light back: where a racer has the sun behind them, their front (above all the face) does not go under in the shade
  #ifdef DD_FACE
    const float ddFill = 0.95;
  #else
    const float ddFill = 0.55;
  #endif
  outgoingLight += diffuseColor.rgb * ddAmb * ddFill * ( 0.4 + 0.6 * ddNV ) * ( 1.0 - ddSurf.y ) * smoothstep( 0.60, 0.12, dot( outgoingLight, vec3( 0.33 ) ) / max( dot( diffuseColor.rgb, vec3( 0.33 ) ), 0.04 ) );
  // the hair's second, soft band comes from the sky, so it is there in every light
  outgoingLight += ddShine;
  if ( ddK.z > 0.01 ) { float t3 = dot( ddFlow, normalize( ddV + ddUp * 0.9 ) ); outgoingLight += ddAmb * ddK.z * ( 0.35 * pow( max( 1.0 - t3 * t3, 0.0 ), 40.0 ) ) * ( 0.4 + diffuseColor.rgb ); }
  // edges catch the sky: soft for cloth, crisp for the rest
  outgoingLight += ddAmb * ( vKa.w * 0.55 * ddF * ddF * ( 0.35 + diffuseColor.rgb ) + vKb.w * ( 0.12 + 0.75 * ddSky ) * ddF * ddF * ddF * ( 0.45 + 0.55 * diffuseColor.rgb ) );
  outgoingLight += diffuseColor.rgb * vKb.y;
  #ifdef USE_ENVMAP
    if ( vKb.z > 0.01 ) { float fr = 0.04 + 0.96 * pow( ddF, 5.0 ); outgoingLight = mix( outgoingLight, getIBLRadiance( ddV, normal, 0.06 ), fr * vKb.z ); }
  #endif
  // star power, see-through, white flash
  if ( ddLook.x > 0.001 ) { vec3 rb = ddHue( ddLook.w * 0.9 + dot( vViewPosition, vec3( 0.05, 0.55, 0.05 ) ) + ddF * 0.25 ); float l = dot( outgoingLight, vec3( 0.35, 0.5, 0.15 ) ); outgoingLight = mix( outgoingLight, rb * ( 0.35 + l * 1.1 ) + rb * ddF * 1.1, ddLook.x * 0.82 ); }
  if ( ddLook.y > 0.001 ) { vec3 gh = mix( vec3( 0.45, 0.62, 1.0 ), vec3( 0.95, 0.9, 1.25 ), ddF ) * ( 0.35 + dot( outgoingLight, vec3( 0.33 ) ) ); outgoingLight = mix( outgoingLight, gh, ddLook.y * 0.75 ); diffuseColor.a *= mix( 1.0, 0.20 + 0.75 * ddF * ddF, ddLook.y ); }
  outgoingLight = mix( outgoingLight, vec3( 1.6 ), ddLook.z );
}
#include <opaque_fragment>`;

/** give a MeshStandardMaterial the racers' surface kinds. `extra` = { defines, uniforms, pars, map, normal } more GLSL (the face) */
export function ddMaterial(m, { kinds, look, defines = {}, uniforms = {}, pars = '', map = '', normal = '', key = '' }) {
  m.defines = { ...(m.defines || {}), ...defines };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { ddKinds: { value: kinds }, ddLook: look }, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_PARS).replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>' + VERT_MAIN).replace('#include <skinning_vertex>', '#include <skinning_vertex>' + VERT_FLUFF);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + FRAG_PARS)
      .replace('#include <lights_physical_pars_fragment>', PHYS_DD + pars)
      .replace('#include <map_fragment>', `#ifdef DD_FAR
          diffuseColor.rgb = vCol;
        #else
          #include <map_fragment>
        #endif
        ddK = vec3( vKa.z, vKa.w, vKb.x ); ddShine = vec3( 0.0 ); ddEmit = vec3( 0.0 ); vec2 ddSurf = vKa.xy; // rough, metal
        ${map}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ddSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = ddSurf.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}\nddFlow = normalize( vFlow - normal * dot( vFlow, normal ) + 1e-4 );`)
      .replace('#include <opaque_fragment>', `outgoingLight += ddEmit;\n${FRAG_OUT}`);
  };
  m.customProgramCacheKey = () => `dd-racer|${key}|${Object.entries(m.defines).join()}`;
  // drawn with the solid things, yet able to turn see-through without a new shader (three.js builds one when `transparent` changes a normal material)
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return m;
}

export function kindTable(rows = []) {
  const t = Array.from({ length: KINDS * 2 }, () => new THREE.Vector4(0.6, 0, 0, 0));
  rows.slice(0, KINDS).forEach((r, i) => { t[i * 2].set(r[0], r[1], r[2], r[3]); t[i * 2 + 1].set(r[4], r[5], r[6], r[7]); });
  return t;
}

export function racerMaterials(gltf, data) {
  const src = {}; gltf.scene.traverse((o) => { if (o.isMesh) src[o.name] = o.material; });
  const kinds = kindTable(data.mats), look = { value: new THREE.Vector4(0, 0, 0, 0) };
  const make = (role, defines = {}, over = {}) => {
    const s = src[role]; if (!s) return null;
    return ddMaterial(new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, ...over }), { kinds, look, defines });
  };
  const out = { kinds, look, body: make('body'), far: src.body_far && ddMaterial(new THREE.MeshStandardMaterial(), { kinds, look, defines: { DD_FAR: 1 } }), src, glass: null };
  if (src.glass) {
    // glass and water: mostly reflection, a tint, light edges
    out.glass = new THREE.MeshPhysicalMaterial({ map: src.glass.map, roughness: 0.06, metalness: 0, transparent: true, opacity: data.glass?.opacity ?? 0.22, depthWrite: false, side: THREE.FrontSide, envMapIntensity: data.glass?.env ?? 1.5 });
    out.glass.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float gF = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.5 );
        float gS = max( max( diffuseColor.r, diffuseColor.g ), diffuseColor.b ) - min( min( diffuseColor.r, diffuseColor.g ), diffuseColor.b ); // water is tinted, glass is not
        diffuseColor.a = clamp( diffuseColor.a + gS * 0.42 + gF * 0.60 + dot( totalSpecular, vec3( 0.4 ) ), 0.0, 1.0 );
        #include <opaque_fragment>`);
    };
    out.glass.customProgramCacheKey = () => 'dd-racer-glass';
  }
  out.fluff = src.fluff ? fluffMaterial(kinds, look) : null;
  return out;
}

// feathery cards (the dandelion's parasols): one picture drawn here, fine ribs that melt into a soft disc when small.
// uFluff = wind (0…1), blown off (0…1), grown back (0…1), seconds: the vertex shader moves every card along its own direction
let ribTex = null;
function ribs() {
  if (ribTex) return ribTex;
  const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), d = g.createImageData(n, n), c = (n - 1) / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - c, y - c) / c, a = Math.atan2(y - c, x - c), i = (y * n + x) * 4, k = 22, w = Math.abs(((a / 6.28319 + 1) * k + 0.12 * Math.sin(a * 5)) % 1 - 0.5) * (6.28319 / k) * r * c; // pixels from the nearest rib
    const rib = Math.max(0, 1 - Math.max(0, w - 0.55) / 1.1), len = 0.86 + 0.12 * Math.sin(Math.floor((a / 6.28319 + 1) * k + 0.5) * 12.9), end = Math.max(0, Math.min(1, (len - r) * 7));
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * end * Math.min(1, rib * (0.95 - 0.35 * r) + 0.34 * (1 - r * r) + Math.max(0, 1 - r * 7));
  }
  g.putImageData(d, 0, 0); ribTex = new THREE.CanvasTexture(cv); ribTex.colorSpace = THREE.SRGBColorSpace; ribTex.anisotropy = 4; ribTex.userData.shared = true; return ribTex;
}
function fluffMaterial(kinds, look) {
  const u = { uFluff: { value: new THREE.Vector4(0, 0, 1, 0) } };
  const m = ddMaterial(new THREE.MeshStandardMaterial({ map: ribs(), transparent: true, depthWrite: false, side: THREE.DoubleSide }), { kinds, look, uniforms: u, defines: { DD_FLUFF: 1 }, key: 'fluff', normal: 'normal = normalize( vNormal );', map: 'diffuseColor.a *= vBlown;' });
  m.userData.fluff = u.uFluff.value; return m;
}

/** 0…1 each: star-power colours, see-through, white flash */
export function setLook(M, { rainbow = 0, ghost = 0, flash = 0 } = {}, time = 0) {
  const v = M.look.value; v.set(rainbow, ghost, flash, time % 1000);
  const see = ghost > 0.02;
  for (const m of [M.body, M.far, M.face]) if (m && m.transparent !== see) m.transparent = see;
}
