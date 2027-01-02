// engine/post.js — how a rendered frame becomes the picture you see.
//
// 1. The tone curve and the colour grade. One piece of GLSL (GRADE_GLSL) is used by the last post-processing pass
//    (quality high / mid) and, as three.js' "custom tone mapping", by every material when there is no
//    post-processing (low / vr), so the colours are the same everywhere.
// 2. A soft, noise-free shadow filter, and a second shadow map for far-away scenery (see track/world.js).
// 3. The passes: contact shadows, bloom (a chain of small pictures), light shafts and the final picture (rush of speed, knocks,
//    sharpening, vignette, grade, tone curve, dither). A race frame costs one full-size pass plus small ones.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// ---------------------------------------------------------------------------------------------
// uniforms every material shares. three.js copies the uniforms of its built-in materials, but a typed array is
// copied by reference: writing into the array reaches all of them at once.
const shared = {};
export function shareUniform(name, array) {
  shared[name] = { value: array };
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms && !lib.uniforms[name]) lib.uniforms[name] = { value: array };
  return array;
}
// materials written by hand (ShaderMaterial) get them here; additive ones also learn that they add light, so that
// haze dims them instead of adding its own colour on top
THREE.Material.prototype.onBeforeCompile = function (sh) {
  for (const k in shared) if (!sh.uniforms[k]) sh.uniforms[k] = shared[k];
  if (this.blending === THREE.AdditiveBlending) sh.fragmentShader = '#define DD_ADDITIVE\n' + sh.fragmentShader;
};
THREE.Material.prototype.customProgramCacheKey = function () {
  return (this.blending === THREE.AdditiveBlending ? 'add|' : '') + this.onBeforeCompile.toString();
};

// ---------------------------------------------------------------------------------------------
// grade: [0] gain rgb (white balance × exposure), saturation   [1] shadow tint rgb, contrast
//        [2] highlight tint rgb, vibrance                      [3] lift rgb, on/off
const grade = shareUniform('ddGrade', new Float32Array([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1]));

export const GRADE_GLSL = /* glsl */`
uniform vec4 ddGrade[4];
// a film-like curve: straight in the middle (paint keeps its colour), a soft toe for deep blacks, a long shoulder so
// that bright things turn gently to white instead of being cut off
vec3 ddCurve(vec3 x) {
  const float M = 0.20, S0 = 0.52, C2 = 2.0833;
  vec3 toe = M * pow(x / M, vec3(1.28));
  vec3 sho = 1.0 - (1.0 - S0) * exp(-C2 * (x - S0));
  vec3 w0 = 1.0 - smoothstep(vec3(0.0), vec3(M), x), w2 = step(vec3(S0), x);
  return toe * w0 + x * (1.0 - w0) * (1.0 - w2) + sho * w2;
}
vec3 ddPicture(vec3 c) {
  c = max(c, vec3(0.0));
  if (ddGrade[3].w > 0.5) {
    c *= ddGrade[0].rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    // cool or warm shadows against the opposite in the lights
    c *= mix(ddGrade[1].rgb, ddGrade[2].rgb, smoothstep(0.02, 0.7, l));
    // contrast turns around middle grey, so the exposure stays put
    c = 0.18 * pow(c / 0.18 + 1e-5, vec3(ddGrade[1].w));
    l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
    float sat = ddGrade[0].w + ddGrade[2].w * (1.0 - (mx - mn) / (mx + 1e-4)); // vibrance helps the pale colours most
    c = max(mix(vec3(l), c, sat), vec3(0.0)) + ddGrade[3].rgb;
  }
  // half per channel (hot colours burn through yellow to white like fire does), half by the brightest channel (keeps the hue)
  float p = max(c.r, max(c.g, c.b)) + 1e-5;
  vec3 a = ddCurve(c), b = c * (ddCurve(vec3(p)).x / p);
  return clamp(mix(b, a, 0.62), 0.0, 1.0);
}`;

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `${GRADE_GLSL}\nvec3 CustomToneMapping( vec3 color ) { return ddPicture( color * toneMappingExposure ); }`);

const _c = new THREE.Color();
const rgb = (v, d = 1) => (v === undefined ? [d, d, d] : Array.isArray(v) ? v : (_c.set(v), [_c.r, _c.g, _c.b]));
// tints are colours: only their hue counts, not how dark they are
const tint = (v) => { const [r, g, b] = rgb(v), l = 0.2126 * r + 0.7152 * g + 0.0722 * b; return l > 0 ? [r / l, g / l, b / l] : [1, 1, 1]; };

/** g: { exposure, white, saturation, vibrance, contrast, shadows, lights, lift } — see track/sky.js for the meaning */
export function setGrade(g = {}) {
  const w = tint(g.white), s = tint(g.shadows), h = tint(g.lights), l = rgb(g.lift, 0), e = g.exposure ?? 1;
  grade.set([w[0] * e, w[1] * e, w[2] * e, g.saturation ?? 1, ...s, g.contrast ?? 1, ...h, g.vibrance ?? 0, ...l, 1]);
}

// ---------------------------------------------------------------------------------------------
// Shadows. three's own filter turns five samples by a random angle per pixel, which shows as grain; this is the
// tent filter of I. Castaño ("Shadow mapping summary", The Witness): 9 hardware-filtered samples, 5×5 texels, perfectly smooth.
{
  const S = THREE.ShaderChunk;
  const from = S.shadowmap_pars_fragment.indexOf('bool inFrustum'); // the first one is the PCF version
  const to = S.shadowmap_pars_fragment.indexOf('return mix( 1.0, shadow, shadowIntensity );', from);
  S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.slice(0, from) + /* glsl */`
			if ( all( greaterThan( shadowCoord.xy, vec2( 0.002 ) ) ) && all( lessThan( shadowCoord.xy, vec2( 0.998 ) ) ) && shadowCoord.z <= 1.0 ) {
				vec2 uv = shadowCoord.xy * shadowMapSize, base = floor( uv + 0.5 ), st = uv + 0.5 - base;
				base = ( base - 0.5 ) / shadowMapSize;
				vec2 w0 = 4.0 - 3.0 * st, w2 = 1.0 + 3.0 * st;
				vec2 o0 = ( ( 3.0 - 2.0 * st ) / w0 - 2.0 ) / shadowMapSize, o1 = ( ( 3.0 + st ) / 7.0 ) / shadowMapSize, o2 = ( st / w2 + 2.0 ) / shadowMapSize;
				float z = shadowCoord.z;
				shadow = ( w0.x * w0.y * texture( shadowMap, vec3( base + vec2( o0.x, o0.y ), z ) )
					+ 7.0 * w0.y * texture( shadowMap, vec3( base + vec2( o1.x, o0.y ), z ) )
					+ w2.x * w0.y * texture( shadowMap, vec3( base + vec2( o2.x, o0.y ), z ) )
					+ w0.x * 7.0 * texture( shadowMap, vec3( base + vec2( o0.x, o1.y ), z ) )
					+ 49.0 * texture( shadowMap, vec3( base + vec2( o1.x, o1.y ), z ) )
					+ w2.x * 7.0 * texture( shadowMap, vec3( base + vec2( o2.x, o1.y ), z ) )
					+ w0.x * w2.y * texture( shadowMap, vec3( base + vec2( o0.x, o2.y ), z ) )
					+ 7.0 * w2.y * texture( shadowMap, vec3( base + vec2( o1.x, o2.y ), z ) )
					+ w2.x * w2.y * texture( shadowMap, vec3( base + vec2( o2.x, o2.y ), z ) ) ) / 144.0;
			}
			` + S.shadowmap_pars_fragment.slice(to);

  // Two directional lights that cast shadows = one sun with two maps: the first lies close round the camera, the second
  // covers the scenery far around (it has no light of its own). Where the near map ends the far one takes over.
  const L = S.lights_fragment_begin, a = L.indexOf('directionalLight = directionalLights[ i ];');
  const b = L.indexOf('#pragma unroll_loop_end', a);
  const get = (i) => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowIntensity, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`;
  S.lights_fragment_begin = L.slice(0, a) + /* glsl */`
		#if ! ( defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 1 )
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 0
		if ( receiveShadow ) {
			vec2 ddE = abs( vDirectionalShadowCoord[ 0 ].xy - 0.5 );
			float ddFar = smoothstep( 0.42, 0.495, max( ddE.x, ddE.y ) );
			float ddS = ddFar < 1.0 ? ${get(0)} : 1.0;
			if ( ddFar > 0.0 ) {
				vec2 ddE2 = abs( vDirectionalShadowCoord[ 1 ].xy - 0.5 );
				ddS = mix( ddS, mix( ${get(1)}, 1.0, smoothstep( 0.42, 0.495, max( ddE2.x, ddE2.y ) ) ), ddFar );
			}
			directLight.color *= ddS;
		}
		#elif defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directLight.color *= receiveShadow ? ${get(' i ')} : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif
	}
	` + L.slice(b);
}

// ---------------------------------------------------------------------------------------------
// the passes
const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, fog: false, toneMapped: false, ...extra });

// 13 samples in five overlapping boxes (J. Jimenez, "Next generation post processing in Call of Duty"): no flicker, no blocks
const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 px; uniform vec4 uCut; varying vec2 vUv;
vec4 S(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * px); }
#ifdef FIRST
  // only what is brighter than the threshold glows, with a soft knee; the sky (alpha 0) glows less than lamps and sparks
  vec3 cut(vec4 c) {
    float b = max(c.r, max(c.g, c.b)), k = clamp(b - uCut.x + uCut.y, 0.0, 2.0 * uCut.y);
    float g = max(k * k / (4.0 * uCut.y + 1e-4), b - uCut.x) / max(b, 1e-4);
    return min(c.rgb * g * mix(uCut.z, 1.0, clamp(c.a, 0.0, 1.0)), vec3(uCut.w));
  }
  // each box is weighted by its brightness (Karis), so a single hot pixel cannot make the whole glow jump
  vec4 box(vec4 a, vec4 b, vec4 c, vec4 d) { vec3 r = (cut(a) + cut(b) + cut(c) + cut(d)) * 0.25; float w = 1.0 / (1.0 + max(r.r, max(r.g, r.b))); return vec4(r * w, w); }
#endif
void main() {
  vec4 a = S(-2.0, -2.0), b = S(0.0, -2.0), c = S(2.0, -2.0), d = S(-2.0, 0.0), e = S(0.0, 0.0), f = S(2.0, 0.0), g = S(-2.0, 2.0), h = S(0.0, 2.0), i = S(2.0, 2.0);
  vec4 j = S(-1.0, -1.0), k = S(1.0, -1.0), l = S(-1.0, 1.0), m = S(1.0, 1.0);
  #ifdef FIRST
    vec4 r = box(j, k, l, m) * 0.5 + (box(a, b, d, e) + box(b, c, e, f) + box(d, e, g, h) + box(e, f, h, i)) * 0.125;
    // alpha: how much open sky is here, for the light shafts
    gl_FragColor = vec4(r.rgb / max(r.a, 1e-4), 1.0 - clamp((j.a + k.a + l.a + m.a) * 0.25, 0.0, 1.0));
  #else
    gl_FragColor = vec4(((a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (e + j + k + l + m) * 0.125).rgb, 1.0);
  #endif
}`;
const UP = /* glsl */`
uniform sampler2D tSrc; uniform vec2 px; uniform float amt; varying vec2 vUv;
vec3 S(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * px).rgb; }
void main() {
  vec3 c = S(0.0, 0.0) * 4.0 + (S(-1.0, 0.0) + S(1.0, 0.0) + S(0.0, -1.0) + S(0.0, 1.0)) * 2.0 + S(-1.0, -1.0) + S(1.0, -1.0) + S(-1.0, 1.0) + S(1.0, 1.0);
  gl_FragColor = vec4(c * (amt / 16.0), 1.0);
}`;
// light shafts: the open sky round the sun, smeared away from the sun; run twice, so 10 samples look like 100
const SHAFT = /* glsl */`
uniform sampler2D tSrc; uniform vec2 sun; uniform float aspect, stride; varying vec2 vUv;
void main() {
  vec2 dv = (sun - vUv) * stride, p = vUv;
  float s = 0.0;
  for (int i = 0; i < 10; i++) {
    #ifdef FIRST
      vec2 q = (p - sun) * vec2(aspect, 1.0);
      s += texture2D(tSrc, clamp(p, 0.0, 1.0)).a * exp(-dot(q, q) * 7.0);
    #else
      s += texture2D(tSrc, p).r;
    #endif
    p += dv;
  }
  gl_FragColor = vec4(vec3(s * 0.1), 1.0);
}`;

// contact shadows: how much of the space round a point is filled by things close by, read from the depth of the frame at
// half size. 4×4 pixels share twelve directions; the second pass averages exactly such a block, so no grain is left.
const AO = /* glsl */`
uniform sampler2D tDepth; uniform vec2 px; uniform vec4 uProj; uniform float radius; varying vec2 vUv; // uProj: 1/P00, 1/P11, near, far
float Z(vec2 uv) { float d = texture2D(tDepth, uv).r; return uProj.z * uProj.w / (uProj.w - d * (uProj.w - uProj.z)); }
vec3 P(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uProj.xy * z, -z); }
// always the middle of a pixel of the big picture: between two pixels, rounding would pick one or the other in stripes
vec2 snap(vec2 uv) { return (floor(uv / px + 0.25) + 0.5) * px; }
void main() {
  vec2 o = snap(vUv);
  float z = Z(o);
  if (z > 130.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
  vec3 p = P(o, z);
  // the surface's direction from the neighbours, on each axis the one that lies closer (keeps silhouettes clean)
  vec2 ex = vec2(px.x, 0.0), ey = vec2(0.0, px.y);
  vec3 l = p - P(o - ex, Z(o - ex)), r = P(o + ex, Z(o + ex)) - p, b = p - P(o - ey, Z(o - ey)), t = P(o + ey, Z(o + ey)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  vec2 c = mod(floor(gl_FragCoord.xy), 4.0);
  float phi = (c.x * 4.0 + c.y) * 0.3927 * 2.39996, start = fract((c.x + c.y * 4.0) * 0.61803);
  float R = min(radius / (z * uProj.y * 2.0), 0.16), sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = (float(i) + start) / 12.0, th = float(i) * 2.39996 + phi;
    vec2 q = snap(o + vec2(cos(th) * uProj.y / uProj.x, sin(th)) * R * a);
    vec3 v = P(q, Z(q)) - p;
    float d2 = dot(v, v), nv = dot(v, n) - 0.012 * z * 0.25 - 0.02;
    float f = max(1.0 - d2 / (radius * radius), 0.0);
    sum += f * f * max(nv, 0.0) / (sqrt(d2) + 0.05);
  }
  float ao = max(0.0, 1.0 - sum * (4.2 / 12.0));
  gl_FragColor = vec4(mix(ao, 1.0, smoothstep(70.0, 130.0, z)), z, 0.0, 1.0);
}`;
const AOBLUR = /* glsl */`
uniform sampler2D tSrc; uniform vec2 px; varying vec2 vUv;
void main() {
  vec2 m = texture2D(tSrc, vUv).rg; float s = 0.0, w = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec2 t = texture2D(tSrc, vUv + (vec2(x, y) + 0.5) * px).rg;
    float k = 1.0 / (1.0 + abs(t.y - m.y) / (0.02 * m.y + 0.05) * 2.0);
    s += t.x * k; w += k;
  }
  gl_FragColor = vec4(s / w, m.y, 0.0, 1.0);
}`;

const FINAL = /* glsl */`
uniform sampler2D tScene, tBloom, tShaft, tAO;
uniform vec2 px, sun;
uniform vec4 uFeel;   // speed, hit, dark, time
uniform vec4 uLens;   // bloom, sharpen, vignette, aspect
uniform vec3 uShaft, uVig, uRush;
varying vec2 vUv;
${GRADE_GLSL}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float speed = uFeel.x, hit = uFeel.y, dark = uFeel.z, time = uFeel.w;
  // the point you drive to stays sharp: it lies a little above the middle of the screen
  vec2 c = vUv - vec2(0.5, 0.54);
  float r = length(c * vec2(uLens.w, 1.0) / vec2(max(uLens.w, 1.0), 1.0) * 1.35);
  float rush = speed * smoothstep(0.24, 0.92, r) * 0.085 + hit * smoothstep(0.1, 0.9, r) * 0.05;
  vec3 col;
  if (rush > 0.0006) {
    // smear towards the middle; red ends a little before blue, which draws thin rainbow edges
    float j = ign(gl_FragCoord.xy) - 0.5;
    vec3 sum = vec3(0.0), wsum = vec3(0.0);
    for (int i = 0; i < 9; i++) {
      float t = (float(i) + 0.5 + j) / 9.0;
      vec3 w = vec3(1.0 - t * 0.85, 1.0 - abs(t - 0.45) * 0.9, 0.15 + t * 0.85);
      sum += min(texture2D(tScene, vUv - c * rush * t).rgb, vec3(6.0)) * w; wsum += w;
    }
    col = sum / wsum;
  } else {
    col = texture2D(tScene, vUv).rgb;
    // sharpen (after the picture was scaled to the screen), never past what the neighbours already show: no halos
    vec3 n = texture2D(tScene, vUv + vec2(0.0, px.y)).rgb, s = texture2D(tScene, vUv - vec2(0.0, px.y)).rgb;
    vec3 e = texture2D(tScene, vUv + vec2(px.x, 0.0)).rgb, w = texture2D(tScene, vUv - vec2(px.x, 0.0)).rgb;
    vec3 lo = min(col, min(min(n, s), min(e, w))), hi = max(col, max(max(n, s), max(e, w)));
    col = clamp(col + (col - (n + s + e + w) * 0.25) * uLens.y * min(vec3(1.0), 1.0 / (hi + 0.35)), lo, hi);
  }
  #ifdef CONTACT
    { // lamps and sparks stay clean; the dark keeps a little of the surface's own colour
      float ao = texture2D(tAO, vUv).r, l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      ao = mix(ao, 1.0, smoothstep(0.7, 1.8, l));
      col *= mix(vec3(ao), vec3(1.0), clamp(col / (l + 0.05) * 0.22 * (1.0 - ao), 0.0, 1.0));
    }
  #endif
  col += texture2D(tBloom, vUv).rgb * uLens.x * (1.0 + speed * 0.35);
  #ifdef SHAFTS
    col += uShaft * texture2D(tShaft, vUv).r;
  #endif
  // rush of speed: long soft streaks of light that fly out over the rim
  if (speed > 0.01) {
    float a = atan(c.y, c.x * uLens.w), far = smoothstep(0.46, 1.1, r);
    // wide, soft bands with a breath of colour …
    float b1 = 0.5 + 0.5 * sin(a * 17.0 + 3.0 * sin(a * 5.0 + time * 1.9) - time * 1.3), b2 = 0.5 + 0.5 * sin(a * 29.0 - 2.0 * sin(a * 7.0 - time * 1.4) + time * 0.9);
    col += uRush * (0.75 + 0.25 * cos(vec3(0.0, 2.1, 4.2) + a * 2.0 + r * 5.0)) * b1 * b2 * b2 * far * far * speed * 0.42;
    // … and a few long needles of light
    float s = a * 9.0, id = floor(s), f = abs(fract(s) - 0.5) * 2.0, n = h1(id), n2 = h1(id + 71.0);
    float z = fract(n2 + time * (0.9 + n * 0.8) - 0.55 / (r + 0.25));
    col += uRush * smoothstep(1.0, 0.0, f * 7.0 * max(0.35, 1.3 - r)) * smoothstep(0.0, 0.5, z) * smoothstep(1.0, 0.55, z) * step(0.55, n) * far * speed * 0.55;
  }
  // a knock: the rim flashes warm and the colours pale for a moment
  if (hit > 0.004) {
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(col, vec3(l), hit * 0.35);
    col += vec3(1.0, 0.32, 0.18) * hit * smoothstep(0.35, 1.1, r) * 0.45;
  }
  float v = smoothstep(0.45, 1.35, r);
  col *= mix(vec3(1.0), uVig, v * uLens.z);
  if (dark > 0.004) col *= mix(1.0, mix(0.55, 0.05, smoothstep(0.15, 0.75, r)), dark); // lights out: you still see your kart
  col = ddPicture(col);
  gl_FragColor = linearToOutputTexel(vec4(col, 1.0));
  gl_FragColor.rgb += (ign(gl_FragCoord.xy) - 0.5) / 255.0 * 1.4; // hides the steps in a smooth sky
}`;

const DEFAULT_BLOOM = { strength: 0.5, radius: 0.6, threshold: 1.1, knee: 0.35, sky: 0.35, max: 9 };

/** The post-processing chain. q: { samples, levels, shafts, ao, sharpen } */
export class Post {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    // plain WebGL 2 cannot always draw into 16-bit pictures; 8 bits still work, highlights are just cut earlier
    const ext = renderer.extensions;
    this.type = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const o = { type: this.type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: q.samples, resolveDepthBuffer: !!q.ao });
    if (q.ao) {
      this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      const a = { ...o, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.aoA = new THREE.WebGLRenderTarget(4, 4, a); this.aoB = new THREE.WebGLRenderTarget(4, 4, a);
    }
    this.mips = Array.from({ length: q.levels }, () => new THREE.WebGLRenderTarget(4, 4, o));
    this.shaftA = q.shafts ? new THREE.WebGLRenderTarget(4, 4, o) : null;
    this.shaftB = q.shafts ? new THREE.WebGLRenderTarget(4, 4, o) : null;
    const tex = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
    this.first = pass({ tSrc: tex(), px: v2(), uCut: { value: new THREE.Vector4() } }, DOWN, { defines: { FIRST: 1 } });
    this.down = pass({ tSrc: tex(), px: v2(), uCut: { value: new THREE.Vector4() } }, DOWN);
    this.up = pass({ tSrc: tex(), px: v2(), amt: { value: 1 } }, UP, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.sun = new THREE.Vector2();
    this.shaft1 = pass({ tSrc: tex(), sun: { value: this.sun }, aspect: { value: 1 }, stride: { value: 0.09 } }, SHAFT, { defines: { FIRST: 1 } });
    this.shaft2 = pass({ tSrc: tex(), sun: { value: this.sun }, aspect: { value: 1 }, stride: { value: 0.009 } }, SHAFT);
    if (q.ao) {
      this.aoPass = pass({ tDepth: tex(), px: v2(), uProj: { value: new THREE.Vector4() }, radius: { value: 1.1 } }, AO);
      this.aoBlur = pass({ tSrc: tex(), px: v2() }, AOBLUR);
    }
    const base = q.ao ? { CONTACT: 1 } : {};
    const finalUniforms = () => ({
      tScene: tex(), tBloom: tex(), tShaft: tex(), tAO: tex(), px: v2(), sun: { value: this.sun }, uFeel: { value: new THREE.Vector4() }, uLens: { value: new THREE.Vector4(0, 0, 0, 1) },
      uShaft: { value: new THREE.Color(0, 0, 0) }, uVig: { value: new THREE.Color(0.5, 0.5, 0.55) }, uRush: { value: new THREE.Color(1, 1, 1) },
    });
    this.final = pass(finalUniforms(), FINAL, { defines: { ...base } });
    this.finalShafts = q.shafts ? pass(finalUniforms(), FINAL, { defines: { ...base, SHAFTS: 1 } }) : null;
    this.quad = new FullScreenQuad(this.final);
    this.bloom = { ...DEFAULT_BLOOM };
    this.look = {};
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this._v = new THREE.Vector3();
  }

  /** look: { bloom, vignette, vignetteColor, shafts: { color, strength } , rush } · sunDir: towards the sun */
  setLook(look = {}, sunDir = null) {
    this.look = look;
    this.bloom = { ...DEFAULT_BLOOM, ...(look.bloom || {}) };
    if (sunDir) this.sunDir.copy(sunDir);
  }

  setSize(w, h) {
    this.w = w; this.h = h;
    this.scene.setSize(w, h);
    let x = w, y = h;
    for (const m of this.mips) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); m.setSize(x, y); }
    if (this.aoA) { const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); this.aoA.setSize(a, b); this.aoB.setSize(a, b); }
    if (this.shaftA) { const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); this.shaftA.setSize(a, b); this.shaftB.setSize(a, b); }
  }

  draw(mat, target, clear = false) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    if (clear) this.r.clear(true, false, false);
    this.quad.render(this.r);
  }

  render(scene, camera, feel) {
    const r = this.r, B = this.bloom, mips = this.mips, auto = r.autoClear;
    r.setRenderTarget(this.scene);
    r.autoClear = true;
    r.render(scene, camera);
    r.autoClear = false;

    if (this.aoPass) {
      const e = camera.projectionMatrix.elements, u = this.aoPass.uniforms;
      u.tDepth.value = this.scene.depthTexture; u.px.value.set(1 / this.w, 1 / this.h);
      u.uProj.value.set(1 / e[0], 1 / e[5], camera.near, camera.far);
      this.draw(this.aoPass, this.aoA);
      this.aoBlur.uniforms.tSrc.value = this.aoA.texture; this.aoBlur.uniforms.px.value.set(1 / this.aoA.width, 1 / this.aoA.height);
      this.draw(this.aoBlur, this.aoB);
    }

    // glow: halve the picture again and again, then add the halves back up
    this.first.uniforms.tSrc.value = this.scene.texture;
    this.first.uniforms.px.value.set(1 / this.w, 1 / this.h);
    this.first.uniforms.uCut.value.set(B.threshold, B.knee, B.sky, B.max);
    this.draw(this.first, mips[0]);
    for (let i = 1; i < mips.length; i++) {
      const s = mips[i - 1];
      this.down.uniforms.tSrc.value = s.texture; this.down.uniforms.px.value.set(1 / s.width, 1 / s.height);
      this.draw(this.down, mips[i]);
    }

    // light shafts, when the sun is in front of the camera and not far outside the picture
    let shafts = 0;
    if (this.shaftA && this.look.shafts?.strength > 0) {
      const v = this._v.copy(this.sunDir).transformDirection(camera.matrixWorldInverse);
      if (v.z < -0.15) {
        v.applyMatrix4(camera.projectionMatrix);
        this.sun.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
        const off = Math.max(Math.abs(v.x), Math.abs(v.y));
        shafts = this.look.shafts.strength * (1 - THREE.MathUtils.smoothstep(off, 1.0, 1.9));
      }
      if (shafts > 0.004) {
        this.shaft1.uniforms.tSrc.value = mips[0].texture; this.shaft1.uniforms.aspect.value = this.w / this.h;
        this.draw(this.shaft1, this.shaftA);
        this.shaft2.uniforms.tSrc.value = this.shaftA.texture;
        this.draw(this.shaft2, this.shaftB);
      }
    }
    for (let i = mips.length - 1; i > 0; i--) {
      const s = mips[i];
      this.up.uniforms.tSrc.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height);
      this.up.uniforms.amt.value = 0.55 + B.radius * 0.9; // a wider radius = more of the big, soft glow
      this.draw(this.up, mips[i - 1]);
    }

    const mat = shafts > 0.004 ? this.finalShafts : this.final, u = mat.uniforms, L = this.look;
    u.tScene.value = this.scene.texture; u.tBloom.value = mips[0].texture;
    if (this.aoB) u.tAO.value = this.aoB.texture;
    u.px.value.set(1 / this.w, 1 / this.h);
    u.uFeel.value.set(feel.speed || 0, feel.hit || 0, feel.dark || 0, (feel.time || 0) % 600);
    u.uLens.value.set(B.strength / mips.length, this.q.sharpen, L.vignette ?? 0.35, this.w / this.h);
    if (L.vignetteColor) u.uVig.value.set(L.vignetteColor);
    u.uRush.value.set(L.rush ?? '#ffffff');
    if (shafts > 0.004) { u.tShaft.value = this.shaftB.texture; u.uShaft.value.set(L.shafts.color).multiplyScalar(shafts); }
    this.draw(mat, null);
    r.autoClear = auto;
  }

  dispose() {
    this.scene.depthTexture?.dispose();
    for (const t of [this.scene, ...this.mips, this.shaftA, this.shaftB, this.aoA, this.aoB]) t?.dispose();
    for (const m of [this.first, this.down, this.up, this.shaft1, this.shaft2, this.final, this.finalShafts, this.aoPass, this.aoBlur]) m?.dispose();
    this.quad.dispose();
  }
}
