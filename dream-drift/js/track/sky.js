// track/sky.js — the sky, the light and the air of every course
//
// - LOOKS: one entry per course id: colours of the sky, sun, clouds, stars, haze, lights, exposure, colour grade,
//   glow. A course can change any of it with `theme.look = { … }` (same shape, merged over the entry here).
// - SKY_GLSL: the colour of the clear sky in any direction. The dome draws it, the haze that swallows distant things
//   takes its colour from it (so hills fade into exactly the sky behind them, warmer towards the sun), and
//   tools/sky lights its clouds with it.
// - The clouds are painted by tools/sky (a slow ray-marcher) into assets/sky/<course>.webp: the upper half of the
//   picture is their light, the lower half how much of the sky they hide.
import * as THREE from 'three';
import { shareUniform } from '../engine/post.js';

// ---------------------------------------------------------------------------------------------
// Every colour is what you want to see on screen; a number behind it (['#fff', 2.5]) multiplies its light.
//
// sun     dir (towards it), color, size (radius in degrees), disc (brightness), halo [strength, tightness] close glow
// sky     zenith, mid, horizon (away from the sun), horizonSun (below the sun), ground (below the horizon),
//         rise (how fast horizon turns into mid), top (how late mid turns into zenith), side (how narrow the sun side is),
//         glow (wide glow round the sun), glowPower
// clouds  { gain, drift (degrees per minute), tint, floor (lowest elevation in the picture) } — file assets/sky/<id>.webp; recipe for tools/sky in its recipes.js
// stars, aurora { amount, low, high colours }, water (the surface seen from below), space (the whole sphere is painted)
// air     near / far (metres: haze starts, haze has swallowed everything), power, max (most that far things fade before `far`),
//         mist: { y, fall (metres), density, patches, color } ground mist
// light   key: [colour, strength], fill: [sky colour, ground colour, strength], env (light from the sky picture), bounce (colour of the ground
//         in reflections), minElevation (degrees; a rising sun would cast endless shadows), shadow (darkness 0…1)
// picture exposure, white, saturation, vibrance, contrast, shadows / lights (tints), lift, bloom {strength, radius, threshold, sky}, vignette,
//         vignetteColor, shafts { color, strength }
export const LOOKS = {
  candy: {
    sun: { dir: [0.62, 0.66, 0.42], color: ['#fff0cf', 1], size: 1.5, disc: 8, halo: [0.5, 260] },
    sky: { zenith: '#3f8ff0', mid: '#8fcdff', horizon: '#ffd9ea', horizonSun: '#ffecd0', ground: '#ffd6e6', rise: 5.5, top: 0.9, side: 2.2, glow: ['#fff0d8', 0.4], glowPower: 7 },
    clouds: { gain: 1.25, drift: 0.8 },
    air: { near: 70, far: 980, power: 1.25, max: 0.86 },
    light: { key: ['#fff0d6', 3.3], fill: ['#cfe4ff', '#ffc2dc', 0.5], env: 0.95, bounce: '#e9a9c6' },
    picture: { exposure: 0.92, saturation: 1.1, vibrance: 0.12, contrast: 1.08, shadows: '#efe6fa', lights: '#fff8ee', bloom: { strength: 0.45, radius: 0.6, threshold: 1.25, sky: 0.12 }, vignette: 0.28, vignetteColor: '#b48ac4', shafts: { color: '#fff0d0', strength: 0.0 } },
  },
  forest: {
    sun: { dir: [0.34, 0.4, -0.85], color: ['#dfeaff', 1], size: 2.3, disc: 3.2, halo: [0.55, 90], moon: 1 },
    sky: { zenith: '#0a0f38', mid: '#16306a', horizon: '#1d5872', horizonSun: '#3b7a9e', ground: '#0c2a3a', rise: 3.4, top: 0.75, side: 2.2, glow: ['#7fb6ff', 0.22], glowPower: 9 },
    clouds: { gain: 1, drift: 0.9 },
    stars: 1, aurora: { amount: 1, low: '#2dffa0', high: '#a65cff' },
    air: { near: 25, far: 460, power: 1.1, max: 0.9, mist: { y: 0, fall: 5, density: 0.006, patches: 0.7, color: ['#3f86a0', 0.8] } },
    light: { key: ['#a9c4ff', 2.5], fill: ['#6f8dff', '#1f5a4c', 1.5], env: 1.5, bounce: '#123c3a' },
    picture: { exposure: 1.12, saturation: 1.12, vibrance: 0.1, contrast: 1.05, shadows: '#b9c8ff', lights: '#f4f8ff', bloom: { strength: 0.75, radius: 0.75, threshold: 0.95, sky: 0.2 }, vignette: 0.45, vignetteColor: '#1c2458', shafts: { color: '#9fc4ff', strength: 0.32 } },
  },
  coral: {
    sun: { dir: [0.22, 0.95, -0.2], color: ['#e6fdff', 1], size: 5, disc: 0, halo: [0.9, 30] },
    sky: { zenith: '#5fd8ee', mid: '#1f9dc4', horizon: '#0f7299', horizonSun: '#1384ab', ground: '#07405f', rise: 1.6, top: 1.5, side: 1.5, glow: ['#9ff4ff', 0.5], glowPower: 10 },
    water: 1,
    air: { near: 6, far: 300, power: 0.95, max: 0.95 },
    light: { key: ['#fff8ea', 3.0], fill: ['#a8dcec', '#6a8a7c', 1.3], env: 0.8, bounce: '#4f8a86' },
    picture: { exposure: 1.08, white: '#fff6ec', saturation: 1.1, vibrance: 0.1, contrast: 1.06, shadows: '#d2e6f8', lights: '#fff8e6', bloom: { strength: 0.55, radius: 0.75, threshold: 1.05, sky: 0.2 }, vignette: 0.45, vignetteColor: '#0d4a72', shafts: { color: '#8feaff', strength: 0.35 } },
  },
  galaxy: {
    sun: { dir: [-0.62, 0.42, -0.66], color: ['#ffe9bd', 1], size: 1.7, disc: 10, halo: [0.9, 200] },
    sky: { zenith: '#050318', mid: '#080525', horizon: '#120b40', horizonSun: '#2c1a54', ground: '#040216', rise: 3, top: 1, side: 2.4, glow: ['#ff9d6a', 0.12], glowPower: 14 },
    clouds: { gain: 1.3, drift: 0 }, stars: 1.7, space: 1,
    air: { near: 320, far: 1300, power: 1.4, max: 0.7 },
    light: { key: ['#fff0d6', 3.0], fill: ['#8f86ff', '#5a2c8c', 1.2], env: 1.6, bounce: '#2a1a5e' },
    picture: { exposure: 1.08, saturation: 1.1, vibrance: 0.08, contrast: 1.06, shadows: '#c4b8ff', lights: '#fff8ee', bloom: { strength: 0.7, radius: 0.75, threshold: 1.05, sky: 0.25 }, vignette: 0.42, vignetteColor: '#25155c', shafts: { color: '#ffdca0', strength: 0.18 } },
  },
  angkor: {
    // the sun has just come up behind the temple: due east (+x), a hand to the north (-z)
    sun: { dir: [0.972, 0.15, -0.18], color: ['#ffd08a', 1], size: 1.5, disc: 9, halo: [1.0, 120] },
    sky: { zenith: '#4472ac', mid: '#a4b2cc', horizon: '#e8b89f', horizonSun: '#ffb263', ground: '#b98f80', rise: 3.1, top: 0.85, side: 2.4, glow: ['#ff9f58', 0.5], glowPower: 9 },
    clouds: { gain: 1.2, drift: 0.5 },
    air: { near: 35, far: 760, power: 1.05, max: 0.9, mist: { y: -1, fall: 3.2, density: 0.008, patches: 0.8, color: ['#ffc7a6', 0.85] } },
    light: { key: ['#ffb67c', 4.4], fill: ['#b2bede', '#c9947c', 1.15], env: 1.25, bounce: '#7d5a4c', minElevation: 13 },
    picture: { exposure: 1.02, saturation: 1.08, vibrance: 0.05, contrast: 1.07, shadows: '#d8dcf0', lights: '#fff0dc', bloom: { strength: 0.5, radius: 0.7, threshold: 1.2, sky: 0.25 }, vignette: 0.38, vignetteColor: '#6a4a68', shafts: { color: '#ffb070', strength: 0.42 } },
  },
  phnompenh: {
    // late sun over the city, in the west (-x), a little to the south
    sun: { dir: [-0.93, 0.235, 0.28], color: ['#ffdc9c', 1], size: 1.5, disc: 10, halo: [0.9, 130] },
    sky: { zenith: '#3670c4', mid: '#8fb4dc', horizon: '#f3bd97', horizonSun: '#ffbe6c', ground: '#dba27c', rise: 4.4, top: 0.8, side: 2.2, glow: ['#ffab58', 0.5], glowPower: 8 },
    clouds: { gain: 1.25, drift: 0.7 },
    air: { near: 50, far: 900, power: 1.15, max: 0.88 },
    light: { key: ['#ffcf94', 4.3], fill: ['#a9c4f2', '#d79a72', 0.7], env: 1.05, bounce: '#9a7458', minElevation: 15 },
    picture: { exposure: 0.98, saturation: 1.12, vibrance: 0.1, contrast: 1.08, shadows: '#d6daf6', lights: '#fff1da', bloom: { strength: 0.45, radius: 0.65, threshold: 1.25, sky: 0.2 }, vignette: 0.34, vignetteColor: '#6d4a72', shafts: { color: '#ffc27a', strength: 0.32 } },
  },
  bokor: {
    // bright morning on the plateau, 1000 m up: sun over the gulf in the south-east, clouds below
    sun: { dir: [0.66, 0.5, 0.56], color: ['#fff4d8', 1], size: 1.4, disc: 10, halo: [0.6, 200] },
    sky: { zenith: '#2468c4', mid: '#7db7ec', horizon: '#dbeaf5', horizonSun: '#fff1d6', ground: '#c3d6e4', rise: 5.5, top: 0.8, side: 2, glow: ['#fff0cc', 0.4], glowPower: 7 },
    clouds: { gain: 1.25, drift: 0.8, floor: -40 },
    air: { near: 45, far: 640, power: 1.15, max: 0.88, mist: { y: 4, fall: 7, density: 0.005, patches: 0.95, color: ['#eef5fb', 0.95] } },
    light: { key: ['#fff0d2', 3.5], fill: ['#c9defa', '#7f9468', 0.6], env: 1.0, bounce: '#77896a' },
    picture: { exposure: 0.92, saturation: 1.1, vibrance: 0.14, contrast: 1.09, shadows: '#dfe8fa', lights: '#fff7e8', bloom: { strength: 0.4, radius: 0.6, threshold: 1.3, sky: 0.12 }, vignette: 0.28, vignetteColor: '#56749c', shafts: { color: '#fff0cf', strength: 0.2 } },
  },
  battambang: {
    // rainy-season noon: deep blue, towers of white cloud, everything crisp and green
    sun: { dir: [-0.5, 0.8, -0.42], color: ['#fff8e2', 1], size: 1.4, disc: 12, halo: [0.6, 260] },
    sky: { zenith: '#2a72cc', mid: '#6cb4ee', horizon: '#d3e8f0', horizonSun: '#f0f2e6', ground: '#c2dbe0', rise: 4.2, top: 0.8, side: 1.8, glow: ['#fff4d8', 0.35], glowPower: 6 },
    clouds: { gain: 1.3, drift: 0.8 },
    air: { near: 90, far: 1000, power: 1.2, max: 0.84 },
    light: { key: ['#fff3da', 3.9], fill: ['#c4defc', '#9fae5c', 0.5], env: 0.95, bounce: '#8a9a55' },
    picture: { exposure: 0.92, saturation: 1.14, vibrance: 0.12, contrast: 1.1, shadows: '#e6ebf8', lights: '#fffaec', bloom: { strength: 0.4, radius: 0.6, threshold: 1.3, sky: 0.12 }, vignette: 0.26, vignetteColor: '#40689c', shafts: { color: '#fff4d4', strength: 0 } },
  },
};
const BASE = LOOKS.battambang;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function mergeLook(a, b) {
  const out = { ...a };
  for (const k in b || {}) out[k] = isObj(b[k]) && isObj(a?.[k]) ? mergeLook(a[k], b[k]) : b[k];
  return out;
}
/** the finished look of a course: the entry above (or one made from the old theme fields), with theme.look on top */
export function lookOf(course) {
  const th = course.theme || {};
  let look = LOOKS[course.id];
  if (!look) { // a course nobody has painted a sky for: derive one from sky / fog / hemi / sun
    const s = th.sky || {}, sun = th.sun || {};
    look = mergeLook({ ...BASE, clouds: null }, {
      sun: { dir: s.sunDir || sun.dir || BASE.sun.dir, color: [s.sunColor || '#fff6e0', 1] },
      sky: { zenith: s.top || BASE.sky.zenith, mid: s.horizon || BASE.sky.mid, horizon: th.fog?.color || s.horizon || BASE.sky.horizon, horizonSun: th.fog?.color || BASE.sky.horizonSun, ground: s.bottom || BASE.sky.ground },
      stars: s.stars || 0,
      air: { near: (th.fog?.near ?? 100) * 0.5, far: th.fog?.far ?? 900 },
      light: { key: [sun.color || '#ffffff', (sun.intensity ?? 2.4) * 1.3], fill: [th.hemi?.sky || '#cfe0ff', th.hemi?.ground || '#8a8a70', (th.hemi?.intensity ?? 1) * 0.6] },
    });
  }
  return th.look ? mergeLook(look, th.look) : look;
}
/** the picture a course's sky needs (preload it with the course's other files) */
export const skyFile = (course) => (lookOf(course).clouds ? `sky/${course.id}.webp` : null);

// ---------------------------------------------------------------------------------------------
// the air, shared by the dome and by every material that has fog
//  [0] horizon rgb, on/off      [1] horizon under the sun rgb, side   [2] mid rgb, rise      [3] zenith rgb, top
//  [4] sun direction, glowPower [5] glow rgb, -                       [6] ground rgb, -
//  [7] near, 1/(far - near), power, max    [8] mist y, 1/fall, density, patches    [9] mist rgb, time
const air = shareUniform('ddAir', new Float32Array(40));

export const SKY_GLSL = /* glsl */`
uniform vec4 ddAir[10];
vec3 ddSky(vec3 d) {
  float s = dot(d, ddAir[4].xyz) * 0.5 + 0.5, e = max(d.y, 0.0);
  float up = 1.0 - exp(-e * ddAir[2].w);
  vec3 c = mix(ddAir[0].rgb, ddAir[1].rgb, pow(s, ddAir[1].w * 2.0));
  c = mix(c, ddAir[2].rgb, up);
  c = mix(c, ddAir[3].rgb, pow(e, ddAir[3].w));
  c += ddAir[5].rgb * pow(s, ddAir[4].w * 2.0);
  return mix(c, ddAir[6].rgb, 1.0 - exp(min(d.y, 0.0) * 5.0));
}`;

const FOG_GLSL = /* glsl */`
// v = from the camera to the surface, in world space
vec4 ddHaze(vec3 v, float camY) {
  float D = length(v);
  vec3 d = v / max(D, 1e-3);
  float x = max(D - ddAir[7].x, 0.0) * ddAir[7].y;
  float f = (1.0 - exp(-3.2 * pow(x, ddAir[7].z))) * ddAir[7].w;
  f = max(f, smoothstep(0.8, 1.05, x));
  vec3 c = ddSky(d);
  if (ddAir[8].z > 0.0) { // mist: thins out with height; the integral along the view ray
    float k = ddAir[8].y, dy = v.y * k, a = clamp((camY - ddAir[8].x) * k, -3.0, 60.0);
    float m = ddAir[8].z * D * exp(-a) * (abs(dy) < 1e-3 ? 1.0 : (1.0 - exp(-clamp(dy, -12.0, 60.0))) / dy);
    vec2 q = (v.xz + cameraPosition.xz) * 0.018 + ddAir[9].w * vec2(0.021, 0.013);
    m *= 1.0 + ddAir[8].w * sin(q.x + 1.7 * sin(q.y * 0.9)) * sin(q.y * 1.3 + 1.3 * sin(q.x * 0.7));
    m = 1.0 - exp(-m);
    float g = f + m * (1.0 - f);
    c = mix(c, ddAir[9].rgb + ddAir[5].rgb * pow(dot(d, ddAir[4].xyz) * 0.5 + 0.5, 16.0) * 0.7, m * (1.0 - f) / max(g, 1e-3));
    f = g;
  }
  return vec4(c, f);
}`;
{
  const S = THREE.ShaderChunk;
  S.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vFogRay;\n#endif';
  S.fog_vertex = '#ifdef USE_FOG\n\tvFogRay = mvPosition.xyz * mat3( viewMatrix );\n#endif'; // = rotated back into the world
  S.fog_pars_fragment = `#ifdef USE_FOG
	uniform vec3 fogColor;
	uniform float fogNear;
	uniform float fogFar;
	varying vec3 vFogRay;
	${SKY_GLSL}
	${FOG_GLSL}
#endif`;
  S.fog_fragment = `#ifdef USE_FOG
	vec4 ddH = ddAir[0].w > 0.0 ? ddHaze( vFogRay, cameraPosition.y ) : vec4( fogColor, smoothstep( fogNear, fogFar, length( vFogRay ) ) );
	#ifdef DD_ADDITIVE
		gl_FragColor.rgb *= 1.0 - ddH.a;
	#else
		gl_FragColor.rgb = mix( gl_FragColor.rgb, ddH.rgb, ddH.a );
	#endif
#endif`;
}

const _c = new THREE.Color();
/** '#rrggbb' or ['#rrggbb', strength] → linear [r, g, b] */
export function light(v, k = 1) {
  const [c, m] = Array.isArray(v) && typeof v[0] === 'string' ? v : [v, 1];
  _c.set(c);
  return [_c.r * m * k, _c.g * m * k, _c.b * m * k];
}
export const sunDirOf = (look) => new THREE.Vector3(...look.sun.dir).normalize();

/** hand a look's sky and air to the shaders (one course is on screen at a time) */
export function setAir(look) {
  const s = look.sky, a = look.air, m = a.mist, d = sunDirOf(look);
  air.set([
    ...light(s.horizon), 1, ...light(s.horizonSun), s.side ?? 2, ...light(s.mid), s.rise ?? 4, ...light(s.zenith), s.top ?? 0.8,
    d.x, d.y, d.z, s.glowPower ?? 8, ...light(s.glow ?? ['#ffffff', 0]), 0, ...light(s.ground), 0,
    a.near, 1 / Math.max(1, a.far - a.near), a.power ?? 1.2, a.max ?? 0.9,
    m?.y ?? 0, 1 / (m?.fall ?? 5), m?.density ?? 0, m?.patches ?? 0, ...light(m?.color ?? s.horizon), 0,
  ]);
}
export function setAirTime(t) { air[39] = t % 3600; }

// ---------------------------------------------------------------------------------------------
// the dome
const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position, 1.0)).xyww; // always at the far end
}`;

const FRAG = /* glsl */`
uniform sampler2D clouds, grain;
uniform vec4 uSun;      // rgb of the disc, cos of its radius
uniform vec3 uHalo;     // strength, tightness, moon
uniform vec4 uCloud;    // gain, drift (turns), lowest elevation (radians), loaded 0…1
uniform vec3 uTint, uAurLow, uAurHigh, uBounce;
uniform float uStars, uAurora, uWater, uAlpha, uEnv, time;
varying vec3 vDir;
${SKY_GLSL}
const float PI2_ = 6.28318530718;
float h13(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// one star per cell of a grid laid over the sphere; round, at least two pixels wide, so it never sparkles when the camera moves
vec3 starLayer(vec3 d, float n, float share, float size) {
  vec3 p = d * n, c = floor(p), h = h33(c);
  if (h.x > share) return vec3(0.0);
  vec3 s = normalize(c + 0.3 + 0.4 * h33(c + 7.0));
  float r = length(d - s) / size, tw = 0.8 + 0.2 * sin(time * (0.8 + h.y * 1.8) + h.z * 60.0);
  float b = pow(h.y, 4.0);
  return mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.84, 0.66), h.z) * (exp(-r * r * 3.0) * (0.12 + b) + exp(-r * 1.5) * 0.2 * b) * tw;
}
#ifdef AURORA
// curtains of light: walk up through the layers of the high air; each curtain is a ridge line in a drifting noise
vec3 aurora(vec3 d) {
  vec3 sum = vec3(0.0);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < AURORA; i++) {
    float h = (float(i) + j) / float(AURORA);
    vec2 q = d.xz * (1.0 + h * 0.9) / (d.y + 0.07);
    vec2 w = texture2D(grain, q * 0.021 + time * vec2(0.0009, 0.0004)).rg - 0.5;
    float n = texture2D(grain, q * 0.027 + w * 0.12 + vec2(0.0, time * 0.0012)).b - 0.5;
    float ray = texture2D(grain, vec2((q.x - q.y * 0.6) * 0.21 + w.x, time * 0.003)).r;
    float e = exp(-n * n * 1500.0) + 0.25 * exp(-n * n * 120.0);
    sum += mix(uAurLow, uAurHigh, smoothstep(0.05, 0.7, h)) * e * (0.25 + 1.5 * ray * ray) * exp(-h * 2.2);
  }
  return sum * (2.4 / float(AURORA)) * smoothstep(0.03, 0.2, d.y) * smoothstep(0.95, 0.5, d.y);
}
#endif
#ifdef WATER
// the surface from below: a bright window straight up, crossed by moving nets of light
float net(vec2 p) {
  vec2 a = texture2D(grain, p * 0.05 + time * 0.004).rg - 0.5;
  float n = texture2D(grain, p * 0.09 + a * 0.22 - time * vec2(0.006, 0.003)).b, m = texture2D(grain, p * 0.17 - a * 0.2 + time * vec2(0.003, 0.007)).r;
  return exp(-abs(n - 0.5) * 26.0) + 0.6 * exp(-abs(m - 0.5) * 22.0);
}
#endif
void main() {
  vec3 d = normalize(vDir), sun = ddAir[4].xyz;
  vec3 col = ddSky(d);
  float sd = dot(d, sun);
  float open = 1.0;
  #ifdef CLOUDS
    vec2 uv = vec2(atan(d.z, d.x) / PI2_ + 0.5 + uCloud.y, clamp((asin(clamp(d.y, -1.0, 1.0)) - uCloud.z) / (1.57079632 - uCloud.z), 0.0, 1.0));
    float v = 0.5 * clamp(uv.y, 0.0015, 0.9985);
    vec3 cl = texture2D(clouds, vec2(uv.x, 0.5 + v)).rgb * uCloud.x * uTint * uCloud.w;
    float ca = texture2D(clouds, vec2(uv.x, v)).g * uCloud.w; // stored so that the sRGB decoding gives it back linear
    open = 1.0 - ca;
  #endif
  #ifdef STARS
    float lum = max(col.r, max(col.g, col.b));
    vec3 st = starLayer(d, 64.0, 0.16, 0.0022) * 0.8 + starLayer(d.zxy, 24.0, 0.09, 0.0034) * 2.2;
    col += st * uStars * smoothstep(-0.02, 0.22, d.y + STARS) * smoothstep(0.75, 0.1, lum);
  #endif
  #ifdef AURORA
    if (d.y > 0.0) col += aurora(d) * uAurora;
  #endif
  #ifdef WATER
    if (d.y > 0.08) {
      vec2 q = d.xz / d.y;
      float far = exp(-dot(q, q) * 0.09);
      col += vec3(0.55, 0.95, 1.0) * net(q * 3.0) * far * smoothstep(0.08, 0.5, d.y) * 0.75 * uWater;
    }
  #endif
  // sun: a disc with a soft edge and a tight halo; the moon has a shaded face instead
  float disc = smoothstep(uSun.w - 0.00006, uSun.w + 0.00004, sd);
  vec3 face = uSun.rgb;
  if (uHalo.z > 0.5) {
    vec3 r = normalize(cross(sun, vec3(0.0, 1.0, 0.0))), u = cross(r, sun);
    vec2 q = vec2(dot(d, r), dot(d, u)) / sqrt(max(1.0 - uSun.w * uSun.w, 1e-6));
    float maria = texture2D(grain, q * 0.09 + 0.31).b * 0.7 + texture2D(grain, q * 0.21 + 0.7).r * 0.3;
    face *= (0.62 + 0.38 * smoothstep(0.36, 0.6, maria)) * (0.72 + 0.28 * sqrt(max(1.0 - dot(q, q), 0.0)));
  }
  vec3 halo = uSun.rgb / max(max(uSun.r, max(uSun.g, uSun.b)), 1e-3) * (uHalo.x * exp((sd - 1.0) * uHalo.y * 10.0) + uHalo.x * 0.35 * exp((sd - 1.0) * uHalo.y));
  col = mix(col, face, disc) + halo;
  #ifdef CLOUDS
    col = col * open + cl + halo * (1.0 - open) * 0.35; // light creeps through thin edges
  #endif
  if (uEnv > 0.5) {
    // as a light source: a hotter sun, and the ground instead of haze below the horizon
    col += uSun.rgb * smoothstep(0.9945, 0.999, sd) * 2.2 * open;
    col = mix(col, uBounce, smoothstep(0.03, -0.06, d.y));
  }
  gl_FragColor = vec4(col, uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * DITHER;
}`;

// a small tiling noise (three independent channels, smooth), for auroras, water light and the face of the moon
let grainTex = null;
function grain() {
  if (grainTex) return grainTex;
  const N = 128, data = new Uint8Array(N * N * 4);
  let s = 7;
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let c = 0; c < 3; c++) {
    const acc = new Float32Array(N * N);
    let amp = 1, tot = 0;
    for (let f = 4; f <= 32; f *= 2, amp *= 0.5) {
      const g = Float32Array.from({ length: f * f }, rnd);
      tot += amp;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = (x / N) * f, v = (y / N) * f, i = Math.floor(u), j = Math.floor(v);
        let a = u - i, b = v - j; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10);
        const i1 = (i + 1) % f, j1 = (j + 1) % f;
        acc[y * N + x] += amp * ((g[j * f + i] * (1 - a) + g[j * f + i1] * a) * (1 - b) + (g[j1 * f + i] * (1 - a) + g[j1 * f + i1] * a) * b);
      }
    }
    for (let i = 0; i < N * N; i++) data[i * 4 + c] = Math.round(Math.min(1, Math.max(0, (acc[i] / tot - 0.5) * 1.5 + 0.5)) * 255);
  }
  for (let i = 0; i < N * N; i++) data[i * 4 + 3] = 255;
  grainTex = new THREE.DataTexture(data, N, N);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.minFilter = THREE.LinearMipmapLinearFilter; grainTex.magFilter = THREE.LinearFilter; grainTex.generateMipmaps = true;
  grainTex.userData.shared = true;
  grainTex.needsUpdate = true;
  return grainTex;
}

/** lowest elevation (degrees) a course's cloud picture shows; tools/sky paints with the same number */
export const cloudFloor = (look) => (look.space ? -90 : look.clouds?.floor ?? -8);

let domeGeo = null;
/**
 * The sky dome of a look (see lookOf). picture: the cloud picture (an image), or null when it is not there yet.
 * mesh.userData: update(dt, t) · setClouds(image) · envMaterial() · output(toCanvas)
 */
export function makeSky(look, picture = null, { quality = 'high' } = {}) {
  const defines = { DITHER: (1 / 255).toFixed(6) };
  if (look.clouds) defines.CLOUDS = 1;
  if (look.stars) defines.STARS = look.space ? '2.0' : '0.0';
  if (look.aurora) defines.AURORA = quality === 'high' ? 14 : quality === 'mid' ? 10 : 7;
  if (look.water) defines.WATER = 1;
  const S = look.sun, sunRgb = light(S.color, S.disc ?? 8);
  const uniforms = {
    clouds: { value: null }, grain: { value: grain() },
    uSun: { value: new THREE.Vector4(...sunRgb, (S.disc ?? 8) > 0 ? Math.cos((S.size ?? 1.5) * Math.PI / 180) : 2) },
    uHalo: { value: new THREE.Vector3(S.halo?.[0] ?? 0.5, S.halo?.[1] ?? 200, S.moon ? 1 : 0) },
    uCloud: { value: new THREE.Vector4(look.clouds?.gain ?? 1, 0, cloudFloor(look) * Math.PI / 180, 0) },
    uTint: { value: new THREE.Vector3(...light(look.clouds?.tint ?? '#ffffff')) },
    uAurLow: { value: new THREE.Vector3(...light(look.aurora?.low ?? '#000000')) }, uAurHigh: { value: new THREE.Vector3(...light(look.aurora?.high ?? '#000000')) },
    uBounce: { value: new THREE.Vector3(...light(look.light.bounce ?? '#808080')) },
    uStars: { value: look.stars ?? 0 }, uAurora: { value: look.aurora?.amount ?? 0 }, uWater: { value: look.water ?? 0 },
    uAlpha: { value: 1 }, uEnv: { value: 0 }, time: { value: 0 },
  };
  if (!((S.disc ?? 8) > 0)) uniforms.uSun.value.set(...light(S.color), 2);
  // side: the dome is seen from inside. drawn after everything solid: only the pixels that really show sky are shaded
  const mat = new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
  mat.userData.linearOut = true; // already works in linear light (engine/util.js)
  domeGeo ||= Object.assign(new THREE.IcosahedronGeometry(1000, 4), { userData: { shared: true } });
  const mesh = new THREE.Mesh(domeGeo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 50;
  mesh.name = 'sky';
  let tex = null;
  const drift = (look.clouds?.drift ?? 0) / 360 / 60;
  Object.assign(mesh.userData, {
    ready: !look.clouds,
    update(dt, t) {
      uniforms.time.value = t % 7200;
      uniforms.uCloud.value.y = (t * drift) % 1;
      if (tex && uniforms.uCloud.value.w < 1) uniforms.uCloud.value.w = Math.min(1, uniforms.uCloud.value.w + dt * 2); // a late picture fades in
    },
    setClouds(image, fade = false) {
      if (!image || !look.clouds) return;
      tex?.dispose();
      tex = new THREE.Texture(image);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; // no smaller copies: they would show the seam behind you
      tex.needsUpdate = true;
      uniforms.clouds.value = tex;
      uniforms.uCloud.value.w = fade ? 0 : 1;
      mesh.userData.ready = true;
    },
    // the picture is still raw when post-processing follows; its alpha marks the open sky (light shafts, glow)
    output(direct) { uniforms.uAlpha.value = direct ? 1 : 0; },
    // the same sky as a light source, for the environment map
    envMaterial() {
      const m = mat.clone();
      m.uniforms.clouds.value = uniforms.clouds.value; m.uniforms.grain.value = uniforms.grain.value; // textures are shared, not copied
      m.uniforms.uEnv.value = 1; m.uniforms.uCloud.value.w = tex ? 1 : 0; m.toneMapped = false;
      m.userData.linearOut = true;
      return m;
    },
  });
  mat.addEventListener('dispose', () => tex?.dispose());
  if (picture) mesh.userData.setClouds(picture);
  return mesh;
}
