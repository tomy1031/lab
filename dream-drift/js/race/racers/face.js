// race/racers/face.js — faces that act. Eyes, brows and mouth are drawn by the shader straight onto the sculpted head,
// in the head's own metres, so they stay crisp at any distance, blend from one mood to the next and look where they
// want; the mouth is a real hollow (teeth in front, tongue in the middle, dark behind: they shift against each other
// when the head turns). A robot's face is a small picture tube that is redrawn while it plays.
//
//   makeFace(srcMaterial, data, common) → { mat, set(expr), update(dt, { gaze, blink, … }) }
//   data.face.kind: 'eyes' (drawn on the head) or 'screen' (a picture tube). All sizes in metres from the head bone.
import * as THREE from 'three';
import { clamp, damp } from '../../engine/util.js';
import { ddMaterial } from './mats.js';

// the moods. 0–7 are the ones the rest of the game knows
export const EXPR = { normal: 0, blink: 1, happy: 2, hurt: 3, focus: 4, surprised: 5, sad: 6, wink: 7, laugh: 8, grin: 9, dizzy: 10, angry: 11, sleepy: 12, smug: 13, joy: 14 };
const NAMES = Object.keys(EXPR);

// what a mood is made of (1 = as wide as the model says):
//  tl tr  upper lid, left and right eye: 1 wide open … −0.45 shut      b  lower lid: 1 down … −0.4 pushed up (a smile)
//  cut    a straight upper lid at this height (in eye heights; 2 = none)   slant  > 0: outer end up (fierce), < 0: outer end down (sad)
//  bl br  brow height   bt  brow tilt (> 0 fierce)   m  corners of the mouth up / down   ot ob  mouth open above / below its line
//  w  mouth width   te  upper teeth   gr  clenched teeth   wo  wobbling lips   tg  tongue   sk  mouth pulled to one side
//  bu  blush   ts  tears   dz  swirling eyes   cv  eyes squeezed to > <   ps  pupil size
const BASE = { tl: 0.94, tr: 0.94, b: 1, cut: 2, slant: 0, bl: 0, br: 0, bt: 0, m: 0.6, ot: 0, ob: 0, w: 1, te: 0, gr: 0, wo: 0, tg: 0, sk: 0, bu: 0, ts: 0, dz: 0, cv: 0, ps: 1 };
const MOODS = {
  normal: {},
  blink: { tl: -0.3, tr: -0.3 },
  happy: { tl: 0.42, tr: 0.42, b: -0.40, bl: 0.35, br: 0.35, m: 0.9, ot: 0.10, ob: 0.95, w: 1.15, te: 1, tg: 1, bu: 0.8 },
  hurt: { cv: 1, bl: -0.1, br: -0.1, bt: -0.7, m: -0.2, ot: 0.30, ob: 0.42, w: 0.95, gr: 1, wo: 1, bu: 0.2 },
  focus: { tl: 0.9, tr: 0.9, b: 0.8, cut: 0.50, slant: 0.30, bl: -0.35, br: -0.35, bt: 0.8, m: 0.55, ot: 0.05, ob: 0.26, w: 1.05, gr: 1, sk: 0.35, ps: 0.9 },
  surprised: { tl: 1.12, tr: 1.12, b: 1.1, bl: 0.9, br: 0.9, bt: -0.25, m: 0, ot: 0.45, ob: 0.72, w: 0.55, tg: 0.5, ps: 0.68 },
  sad: { tl: 0.85, tr: 0.85, b: 0.85, cut: 0.62, slant: -0.34, bl: 0.05, br: 0.05, bt: -0.95, m: -0.85, wo: 0.35, w: 0.8, ts: 1, ps: 1.12 },
  wink: { tl: 0.35, tr: 1, b: 0.9, bl: -0.1, br: 0.45, m: 1, ot: 0.05, ob: 0.55, w: 1.05, te: 1, tg: 1, sk: 0.3, bu: 0.5 },
  laugh: { tl: 0.36, tr: 0.36, b: -0.36, bl: 0.6, br: 0.6, m: 0.85, ot: 0.16, ob: 1.35, w: 1.2, te: 1, tg: 1, bu: 1 },
  grin: { tl: 0.9, tr: 0.9, b: 0.72, cut: 0.72, slant: 0.14, bl: 0.1, br: 0.45, bt: 0.35, m: 1.15, ot: 0.02, ob: 0.52, w: 1.2, te: 1, gr: 0.0, tg: 0.4, sk: 0.25, bu: 0.3 },
  joy: { tl: 0.42, tr: 0.42, b: -0.36, bl: 0.5, br: 0.5, bt: -0.9, m: 0.85, ot: 0.10, ob: 1.0, w: 1.1, te: 1, tg: 1, bu: 1, ts: 1, wo: 0.2 },
  dizzy: { dz: 1, bl: 0.3, br: 0.1, bt: -0.6, m: -0.1, ot: 0.16, ob: 0.4, w: 0.75, wo: 1, tg: 1 },
  angry: { tl: 0.95, tr: 0.95, b: 0.75, cut: 0.42, slant: 0.42, bl: -0.5, br: -0.5, bt: 1.15, m: -0.55, ot: 0.18, ob: 0.62, w: 1.0, te: 1, tg: 0.6, ps: 0.75 },
  sleepy: { tl: 0.7, tr: 0.7, b: 0.95, cut: 0.12, slant: -0.10, bl: 0.1, br: 0.1, bt: -0.35, m: 0.2, w: 0.6 },
  smug: { tl: 0.9, tr: 0.9, b: 0.6, cut: 0.34, slant: 0.03, bl: 0.1, br: 0.75, bt: 0.1, m: 0.95, sk: 0.7, w: 0.95 },
};
const KEYS = Object.keys(BASE);

const PARS = `
varying vec3 vFace; varying mat3 vHeadR;
uniform vec4 fEye, fEye2, fLidL, fLidR, fGaze, fBrow, fBrowS, fMouth, fM1, fM2, fMisc, fTeeth;
uniform vec3 fIris, fIris2, fRing, fPupil, fWhite, fLine, fLid, fBrowC, fMLine, fMIn, fTongue, fToothC;
uniform vec4 fOwn; // own light of the eyes, catch-light strength, spare, spare
vec3 fN; // extra tilt of the surface, face axes
float fSeg( vec2 p, vec2 a, vec2 b ) { vec2 d = b - a; return length( p - a - d * clamp( dot( p - a, d ) / dot( d, d ), 0.0, 1.0 ) ); }
void ddFace( inout vec3 col, inout float rough, inout vec3 emit, inout vec3 k, vec3 V ) {
  fN = vec3( 0.0 );
  float front = smoothstep( 0.05, 0.22, vFace.z ); if ( front <= 0.0 ) return;
  vec2 P = vFace.xy; float aa = max( length( fwidth( P ) ) * 0.75, 1e-5 ), t = fMisc.z;
  vec2 par = V.xy / max( V.z, 0.35 ); vec3 skin = col;
  // ------------------------------------------------ mouth
  { float W = fMouth.y * fM1.w; vec2 q = vec2( P.x - fMouth.x - fTeeth.w * W * 0.35, P.y - fMouth.z );
    if ( abs( q.x ) < W * 1.6 && abs( q.y ) < W * 2.4 ) {
      float u = q.x / W, uu = min( u * u, 1.0 ), kk = sqrt( max( 1.0 - uu, 0.0 ) );
      float base = fM1.x * W * 0.62 * ( min( u * u, 1.3 ) - 0.42 ) + fTeeth.w * W * 0.16 * u + sin( q.x * 420.0 * 0.05 / fMouth.y + t * 26.0 ) * fM2.z * W * 0.085 * ( 1.0 - uu );
      float U = base + kk * fM1.y * W, L = base - pow( kk, 0.82 ) * fM1.z * W, gapO = ( fM1.y + fM1.z );
      float slope = fM1.x * 1.24 * u - u / max( kk, 0.25 ) * ( q.y > base ? fM1.y : -fM1.z );
      float n = inversesqrt( 1.0 + slope * slope ), d = min( U - q.y, q.y - L ) * n; if ( abs( u ) > 1.0 ) d = -length( vec2( ( abs( u ) - 1.0 ) * W, q.y - base ) );
      float open = smoothstep( 0.02, 0.10, gapO ), lw = fMouth.w, inM = smoothstep( -aa, aa, d ) * open;
      // inside: dark at the back, tongue, teeth; each at its own depth
      vec2 qb = q + par * 0.030, qt = q + par * 0.016, qd = q + par * 0.006;
      vec3 c = mix( fMIn * 0.30, fMIn, smoothstep( 0.0, W * 0.5, U - qb.y ) * 0.85 );
      vec2 tc = ( qt - vec2( 0.0, -fM1.z * W * 0.86 ) ) / vec2( W * 0.62, max( fM1.z, 0.2 ) * W * 0.50 ); float tl = 1.0 - dot( tc, tc );
      vec3 tCol = fTongue * ( 0.72 + 0.28 * smoothstep( 0.0, 0.7, tl ) ) * ( 1.0 - 0.18 * smoothstep( 0.08, 0.0, abs( tc.x ) ) * step( tc.y, 0.75 ) );
      c = mix( c, tCol, smoothstep( 0.0, 0.10, tl ) * fM2.w );
      float ud = qd.x / W, kd = sqrt( max( 1.0 - ud * ud, 0.0 ) ), th = W * 0.34 * fTeeth.x, Ud = base + kd * fM1.y * W;
      float tooth = smoothstep( -aa, aa, ( qd.y - ( Ud - th * ( 0.35 + 0.65 * kd ) ) ) ) * smoothstep( 1.0, 0.94, abs( ud ) ), clench = fM2.y;
      float cell = abs( fract( ud * 1.65 + 0.5 ) - 0.5 ) / 1.65 * W; // between two teeth
      vec3 tCol2 = fToothC * ( 0.80 + 0.20 * smoothstep( 0.0, th, Ud - qd.y ) );
      float mid = abs( qd.y - ( base - ( fM1.z - fM1.y ) * 0.42 * kd * W ) ) * n;
      float gapN = fTeeth.y * W, gapM = smoothstep( gapN * 0.5 + aa, gapN * 0.5 - aa, abs( qd.x ) );
      float full = max( fM2.x * tooth, clench ); float seam = max( smoothstep( lw * 0.22 + aa, lw * 0.22 - aa, cell ) * 0.45 * clench, clench * smoothstep( lw * 0.45 + aa, lw * 0.45 - aa, mid ) );
      c = mix( c, mix( tCol2, fMIn * 0.8, seam ), full ); c = mix( c, fMIn * 0.42, gapM * full * step( 0.001, gapN ) );
      c *= 0.55 + 0.45 * smoothstep( 0.0, lw * 2.4, d );
      col = mix( col, c, inM * front ); rough = mix( rough, 0.30, inM * front ); k *= 1.0 - inM; emit += c * inM * front * 0.05;
      // the line of the lips, rounder at the corners; the lower lip throws a small shade and catches a little light
      float dl = abs( u ) > 1.0 ? length( vec2( ( abs( u ) - 1.0 ) * W, q.y - base ) ) : mix( abs( q.y - base ) * inversesqrt( 1.0 + fM1.x * fM1.x * 1.5 * uu ), abs( d ), open );
      float lowr = smoothstep( 0.2, -0.6, ( q.y - base ) / max( fM1.z * W, 1e-4 ) ) * open;
      float lwv = lw * ( ( 0.70 + 0.45 * ( 1.0 - uu ) ) * ( 1.0 - open ) + ( 0.62 - 0.22 * lowr ) * open ), ln = smoothstep( lwv * 0.5 + aa, lwv * 0.5 - aa, dl ) * ( 1.0 - 0.35 * lowr );
      float dim = length( ( vec2( abs( q.x ), q.y ) - vec2( W * 1.16, base + W * 0.06 ) ) / ( W * vec2( 0.20, 0.30 ) ) ); col = mix( col, skin * vec3( 0.90, 0.72, 0.70 ), smoothstep( 1.0, 0.1, dim ) * smoothstep( 0.4, 1.0, fM1.x * 0.7 + gapO * 0.6 ) * 0.45 * front );
      col = mix( col, fMLine, ln * front * 0.92 );
      float below = L - q.y; col = mix( col, skin * vec3( 0.86, 0.72, 0.74 ), smoothstep( lw * 3.2, 0.0, below ) * step( 0.0, below ) * ( 1.0 - ln ) * kk * front * 0.55 );
    } }
  // ------------------------------------------------ eyes (both halves of the face at once: x counts outwards)
  { float sd = P.x >= 0.0 ? 1.0 : -1.0; vec4 L = sd > 0.0 ? fLidL : fLidR; vec2 R = fEye.zw; vec2 p = vec2( abs( P.x ) - fEye.x, P.y - fEye.y );
    float ca = cos( fEye2.y ), sa = sin( fEye2.y ); p = vec2( ca * p.x + sa * p.y, -sa * p.x + ca * p.y );
    if ( abs( p.x ) < R.x * 1.9 && abs( p.y ) < R.y * 1.9 ) {
      float nx = p.x / R.x, x2 = min( nx * nx, 1.0 ), kk = sqrt( max( 1.0 - x2 * ( 0.72 + 0.28 * x2 ), 0.0 ) ), sh = R.y * kk, lw = R.x * 0.17;
      float T = sh * L.x, cut = L.z * R.y + L.w * p.x, B = -sh * L.y, sl = -nx / max( kk, 0.22 ) * R.y / R.x; float hard = step( cut, T ); T = min( T, cut );
      float sT = mix( sl * L.x, L.w, hard ), sB = -sl * L.y;
      float dT = ( T - p.y ) * inversesqrt( 1.0 + sT * sT ), dB = ( p.y - B ) * inversesqrt( 1.0 + sB * sB ), over = abs( nx ) - 1.0;
      float d = min( dT, dB ); if ( over > 0.0 ) d = -over * R.x; float e0 = 1.0 - length( p / R );
      float sq = fMisc.w, inE = smoothstep( -aa, aa, d ) * step( 0.004, T - B ) * ( 1.0 - sq );
      // the lid: skin that rolls over the ball
      float sock = smoothstep( -0.02, 0.10, e0 ) * front; vec3 lid = mix( fLid, skin, 0.35 + 0.55 * smoothstep( 0.0, R.y * 0.8, abs( p.y - T ) ) );
      col = mix( col, lid, sock * ( 1.0 - inE ) * 0.9 ); fN.y += sock * ( 1.0 - inE ) * clamp( p.y / R.y, -1.0, 1.0 ) * 0.35;
      // the ball
      float sg = fGaze.x * sd; vec2 c0 = vec2( sg * R.x * 0.30 - R.x * 0.05, fGaze.y * R.y * 0.24 - R.y * 0.03 ); vec2 po = vec2( par.x * sd, par.y ) * -0.006;
      vec2 q = ( p - c0 - po ) / ( R * fEye2.x ); float r = length( q ), ia = aa / ( R.x * fEye2.x );
      vec3 white = fWhite * mix( vec3( 0.62, 0.56, 0.76 ), vec3( 1.0 ), smoothstep( 0.0, R.y * 0.55, T - p.y ) ) * mix( vec3( 0.86, 0.80, 0.90 ), vec3( 1.0 ), smoothstep( -0.05, 0.45, e0 ) );
      float ang = atan( q.y, q.x ), pu = 0.46 * fGaze.z * fEye2.w; vec3 ir = mix( fIris, fRing, smoothstep( -0.30, 0.85, q.y ) * 0.80 );
      ir = mix( ir, fIris2, smoothstep( 0.05, -0.80, q.y + q.x * q.x * 0.35 ) * smoothstep( 1.02, 0.55, r ) ); ir = mix( ir, fRing * 0.8, smoothstep( 0.80, 1.0, r ) * 0.85 );
      ir = mix( ir, fPupil, smoothstep( pu + ia + 0.05, pu - ia - 0.01, r ) );
      vec3 c = mix( white, ir, smoothstep( 1.0 + ia, 1.0 - ia, r ) );
      if ( fGaze.w > 0.01 ) { float s = fract( ang / 6.2832 * sd + r * 1.35 - t * 1.6 ); c = mix( c, mix( white, fRing, smoothstep( 0.30, 0.38, s ) * smoothstep( 0.80, 0.72, s ) * smoothstep( 1.25, 1.05, r ) ), fGaze.w ); }
      vec2 qh = ( vec2( q.x * sd, q.y ) - vec2( 0.30, 0.42 ) ) * mat2( 0.94, -0.34, 0.34, 0.94 ), q2 = vec2( q.x * sd, q.y ) + vec2( 0.34, 0.48 );
      float hl = smoothstep( 1.08 + 3.0 * ia, 0.92 - 3.0 * ia, length( qh / vec2( 0.34, 0.27 ) ) ) + smoothstep( 1.1 + 6.0 * ia, 0.9 - 6.0 * ia, length( q2 / vec2( 0.15, 0.12 ) ) ) * 0.75; hl *= fOwn.y * ( 1.0 - fGaze.w );
      c = mix( c, vec3( 1.0 ), clamp( hl, 0.0, 1.0 ) ); float m = inE * front;
      col = mix( col, c, m ); rough = mix( rough, 0.13, m ); k *= 1.0 - m; emit += ( c * ( 0.10 + fOwn.x ) + hl * 0.55 ) * m;
      fN.xy += m * vec2( clamp( nx, -1.0, 1.0 ) * sd * 0.55, clamp( p.y / R.y, -1.0, 1.0 ) * 0.45 );
      // the lash line, heavier outside, with a flick; a finer line below
      float wv = lw * ( 0.55 + 0.62 * smoothstep( -0.9, 0.95, nx ) ) * ( 0.55 + 0.45 * fEye2.z ), dl = over > 0.0 ? length( vec2( over * R.x, p.y - T ) ) : abs( dT );
      float ln = smoothstep( wv * 0.5 + aa, wv * 0.5 - aa, dl );
      if ( fEye2.z > 0.05 ) { vec2 c1 = vec2( R.x * 0.80, min( R.y * 0.50 * L.x, L.z * R.y + L.w * R.x * 0.8 ) ), wd = R * vec2( 0.62, 0.22 ) * fEye2.z; float h = clamp( dot( p - c1, wd ) / dot( wd, wd ), 0.0, 1.0 );
        float wg = length( p - c1 - wd * h - vec2( 0.0, R.y * 0.14 * h * h ) ) - lw * 0.62 * ( 1.0 - h * 0.92 ); ln = max( ln, smoothstep( aa, -aa, wg ) ); }
      ln = max( ln, 0.45 * smoothstep( lw * 0.20 + aa, lw * 0.20 - aa, over > 0.0 ? 1.0 : abs( dB ) ) * smoothstep( -0.4, 0.6, nx ) * step( 0.2, L.y ) );
      ln *= 1.0 - sq;
      if ( sq > 0.01 ) { vec2 v = vec2( -R.x * 0.72, 0.0 ); float ch = min( fSeg( p, vec2( R.x * 0.85, R.y * 0.52 ), v ), fSeg( p, vec2( R.x * 0.85, -R.y * 0.52 ), v ) ); ln = max( ln, smoothstep( lw * 0.62 + aa, lw * 0.62 - aa, ch ) * sq ); }
      col = mix( col, fLine, ln * front ); rough = mix( rough, 0.45, ln * front ); k *= 1.0 - ln * front;
      // the fold above the lid
      float cr = abs( length( ( p - vec2( 0.0, R.y * 0.02 ) ) / ( R * vec2( 1.10, 1.20 ) ) ) - 1.0 ) * R.x; col = mix( col, col * vec3( 0.90, 0.74, 0.74 ), smoothstep( lw * 0.30 + aa * 1.5, 0.0, cr ) * step( 0.25 * R.y, p.y ) * smoothstep( 1.0, 0.5, abs( nx ) ) * front * 0.7 * ( 1.0 - ln ) );
      // tears gather below
      if ( fMisc.y > 0.01 ) { float td = fract( t * 0.7 + sd * 0.23 ); vec2 q3 = p - vec2( R.x * 0.45, -R.y * ( 0.95 + td * 1.3 ) ); float dr = length( vec2( q3.x, q3.y * ( q3.y > 0.0 ? 0.55 : 1.0 ) ) ) - R.x * 0.20 * ( 1.0 - td * 0.35 );
        float dm = smoothstep( aa, -aa, dr ) * fMisc.y * smoothstep( 1.0, 0.85, td ) * front; col = mix( col, vec3( 0.55, 0.85, 1.0 ), dm * 0.75 ); rough = mix( rough, 0.05, dm ); fN.xy += dm * q3 / R.x * 2.2; k *= 1.0 - dm; }
    }
    // ---------------------------------------------- brows
    vec2 bs = sd > 0.0 ? fBrowS.xy : fBrowS.zw; vec2 b = vec2( abs( P.x ) - fEye.x, P.y - fEye.y - fBrow.x - bs.x * R.y * 0.42 ); float bt = bs.y * 0.42 + 0.02; b = vec2( b.x * cos( bt ) + b.y * sin( bt ), -b.x * sin( bt ) + b.y * cos( bt ) );
    float bx = clamp( b.x / fBrow.y, -1.0, 1.0 ), by = b.y - ( 1.0 - bx * bx ) * fBrow.y * 0.20, bw = fBrow.z * mix( 1.0, 1.0 - fBrow.w, smoothstep( -0.6, 1.0, bx ) );
    float bd = length( vec2( max( abs( b.x ) - fBrow.y, 0.0 ), by ) ) - bw * 0.5 * smoothstep( 1.25, 0.8, abs( b.x ) / fBrow.y ), bm = smoothstep( aa, -aa, bd ) * front * step( 0.001, fBrow.z );
    col = mix( col, fBrowC * ( 0.85 + 0.3 * smoothstep( -bw, bw, by ) ), bm ); rough = mix( rough, 0.7, bm ); fN.y += bm * clamp( by / bw, -1.0, 1.0 ) * 0.5; k *= 1.0 - bm * 0.7;
  }
  col = mix( col, col * vec3( 1.0, 0.62, 0.62 ) + vec3( 0.06, 0.0, 0.0 ), fMisc.x * 0.55 * front * exp( -dot( ( vec2( abs( P.x ), P.y ) - vec2( fEye.x * 1.42, fEye.y - fEye.w * 1.12 ) ) / vec2( 0.05, 0.032 ), ( vec2( abs( P.x ), P.y ) - vec2( fEye.x * 1.42, fEye.y - fEye.w * 1.12 ) ) / vec2( 0.05, 0.032 ) ) ) );
}`;
const VIEWDIR = 'vec3 ddFV = normalize( normalize( vViewPosition ) * vHeadR );'; // to the camera, in the face's axes
const MAP = `${VIEWDIR} ddFace( diffuseColor.rgb, ddSurf.x, ddEmit, ddK, ddFV );`;
const NORMAL = 'normal = normalize( normal + vHeadR * fN );';

const C = (v) => new THREE.Color(v);

export function makeFace(src, data, common) {
  const f = data.face || {}; if (!src || f.kind === 'none') return null;
  return f.kind === 'screen' ? new ScreenFace(src, data, common) : new DrawnFace(src, data, common);
}

class DrawnFace {
  constructor(src, data, common) {
    const f = data.face, e = f.eye || {}, b = f.brow || {}, M = f.mouth || {}, v4 = (a = 0, b2 = 0, c = 0, d = 0) => ({ value: new THREE.Vector4(a, b2, c, d) }), col = (v) => ({ value: C(v) });
    this.f = f;
    this.u = {
      fEye: v4(e.x, e.y, e.rx, e.ry), fEye2: v4(e.size ?? 0.8, e.turn ?? 0, e.lash ?? 0, e.pup ?? 1), fLidL: v4(1, 1, 2, 0), fLidR: v4(1, 1, 2, 0), fGaze: v4(0, 0, 1, 0),
      fBrow: v4(b.y ?? 0.1, b.len ?? 0.05, b.w ?? 0, b.taper ?? 0.4), fBrowS: v4(), fMouth: v4(M.x ?? 0, M.w ?? 0.07, M.y ?? 0.1, M.line_w ?? (M.w ?? 0.07) * 0.13), fM1: v4(0, 0, 0, 1), fM2: v4(), fMisc: v4(), fTeeth: v4(M.tooth ?? 1, M.gap ?? 0, 0, 0),
      fIris: col(e.iris ?? '#7a4a20'), fIris2: col(e.iris2 ?? '#d8a060'), fRing: col(e.ring ?? '#2a1408'), fPupil: col(e.pupil ?? '#140a10'), fWhite: col(e.white ?? '#ffffff'), fLine: col(e.line ?? '#2a1430'), fLid: col(f.lid ?? f.skin ?? '#ffc8a8'),
      fBrowC: col(b.color ?? '#5a3020'), fMLine: col(M.line ?? '#7a2030'), fMIn: col(M.inside ?? '#7a1830'), fTongue: col(M.tongue ?? '#ff7a88'), fToothC: col(M.teeth ?? '#ffffff'), fOwn: v4(e.glow ?? 0, e.shine ?? 1, 0, 0),
    };
    this.mat = ddMaterial(new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap }), { ...common, uniforms: this.u, defines: { DD_FACE: 1 }, pars: PARS, map: MAP, normal: NORMAL, key: 'drawn' });
    // each racer may bend the shared moods: face.moods = { normal: { m: 1.1 }, … }
    this.moods = NAMES.map((n) => ({ ...BASE, ...(f.moods?.all || {}), ...MOODS[n], ...(f.moods?.[n] || {}) }));
    this.cur = { ...this.moods[0] }; this.want = 0; this.gx = 0; this.gy = 0; this.t = Math.random() * 10; this.write(1, 1);
  }
  set(e) { this.want = this.moods[e] ? e : 0; }
  /** gaze −1…1 (x: the racer's left), shut 0…1: how far a blink has closed the eyes; quick: moods snap (a picture, a hit) */
  update(dt, { gx = 0, gy = 0, shut = 0, quick = false } = {}) {
    const c = this.cur, w = this.moods[this.want]; this.t += dt;
    for (const k of KEYS) c[k] = quick ? w[k] : damp(c[k], w[k], k === 'cv' || k === 'dz' ? 30 : 17, dt);
    this.gx = quick ? gx : damp(this.gx, gx, 20, dt); this.gy = quick ? gy : damp(this.gy, gy, 20, dt);
    this.write(1 - shut);
  }
  write(open) {
    const c = this.cur, u = this.u, lid = (t) => -0.3 + (t + 0.3) * open, ob = c.b > 0 ? 0.3 + (c.b - 0.3) * open : c.b;
    u.fLidL.value.set(lid(c.tl), ob, c.cut, c.slant); u.fLidR.value.set(lid(c.tr), ob, c.cut, c.slant);
    u.fGaze.value.set(clamp(this.gx, -1.2, 1.2), clamp(this.gy, -1.2, 1.2), c.ps, c.dz); u.fBrowS.value.set(c.bl, c.bt, c.br, c.bt);
    u.fM1.value.set(c.m, c.ot, c.ob, c.w); u.fM2.value.set(c.te, c.gr, c.wo, c.tg); u.fTeeth.value.w = c.sk;
    u.fMisc.value.set(c.bu, c.ts, this.t % 1000, c.cv > 0.5 ? 1 : 0);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// a picture tube: a small canvas, shown as glowing dots under curved glass
const SW = 96, SH = 72;
const SCREEN_PARS = `
varying vec3 vFace; varying mat3 vHeadR; uniform sampler2D sPic; uniform vec4 sBox, sFx; uniform vec3 sDark; vec3 fN;
void ddFace( inout vec3 col, inout float rough, inout vec3 emit, inout vec3 k, vec3 V ) {
  fN = vec3( 0.0 ); vec2 s = ( vFace.xy - sBox.xy ) / sBox.zw + V.xy / max( V.z, 0.4 ) * -0.035; s *= 1.0 + 0.05 * dot( s, s ); vec2 uv = vec2( 0.5 - s.x * 0.5, 0.5 + s.y * 0.5 );
  uv.x += sFx.y * 0.05 * ( step( 0.93, fract( uv.y * 3.1 + sFx.x * 2.3 ) ) - 0.5 * step( 0.96, fract( uv.y * 7.7 - sFx.x * 3.7 ) ) );
  vec2 px = uv * vec2( ${SW}.0, ${SH}.0 ); vec2 fw = fwidth( px ); float fine = clamp( 1.0 - max( fw.x, fw.y ) * 1.35, 0.0, 1.0 );
  vec2 c = abs( fract( px ) - 0.5 ); float dot_ = mix( 0.72, 1.12 * smoothstep( 0.52, 0.34, max( c.x, c.y ) ) , fine );
  vec2 sm = ( floor( px ) + 0.5 ) / vec2( ${SW}.0, ${SH}.0 ); vec3 pic = texture2D( sPic, mix( uv, sm, fine ) ).rgb; pic *= pic;
  float in_ = smoothstep( 1.02, 0.97, max( abs( s.x ), abs( s.y ) ) ), roll = 0.90 + 0.10 * sin( uv.y * 9.0 - sFx.x * 5.0 ), vig = 1.0 - 0.45 * dot( s * s, s * s );
  col = mix( col, sDark, in_ ); rough = mix( rough, 0.10, in_ );
  emit += ( pic * dot_ * 1.55 * roll + sDark * 0.9 * ( 0.7 + 0.3 * roll ) ) * vig * in_ * sFx.z;
}`;
class ScreenFace {
  constructor(src, data, common) {
    const s = data.face.screen; this.f = data.face;
    const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; this.ctx = cv.getContext('2d', { willReadFrequently: false });
    this.tex = new THREE.CanvasTexture(cv); this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false; this.tex.colorSpace = THREE.NoColorSpace; // (squared in the shader)
    this.u = { sPic: { value: this.tex }, sBox: { value: new THREE.Vector4(s.x || 0, s.y, s.w, s.h) }, sFx: { value: new THREE.Vector4(0, 0, 1, 0) }, sDark: { value: C(s.dark || '#0c2a3a') } };
    this.mat = ddMaterial(new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap }), { ...common, uniforms: this.u, defines: { DD_FACE: 1 }, pars: SCREEN_PARS, map: MAP, normal: '', key: 'screen' });
    this.want = 0; this.t = Math.random() * 10; this.next = 0; this.since = 0; this.gx = this.gy = 0; this.st = {}; this.draw({});
  }
  set(e) { if (e !== this.want) { this.want = e; this.since = 0; this.next = 0; } }
  update(dt, st = {}) {
    this.t += dt; this.since += dt; this.gx = damp(this.gx, st.gx || 0, 12, dt); this.gy = damp(this.gy, st.gy || 0, 12, dt); this.st = st;
    const bad = this.want === EXPR.hurt || this.want === EXPR.dizzy; const v = this.u.sFx.value;
    v.x = this.t % 100; v.y = damp(v.y, bad ? 1 : this.since < 0.12 ? 0.5 : 0, 14, dt); v.z = 1;
    if (this.t >= this.next || st.quick) { this.next = this.t + 0.055; this.draw(st); }
  }
  draw(st) {
    const g = this.ctx, e = this.want, t = this.t, C1 = this.f.led || '#5ff4ff', C2 = '#ff6ac8', C3 = '#ffe45c', W = SW, H = SH, gx = Math.round(-this.gx * 7), gy = Math.round(-this.gy * 5), E = EXPR;
    this.tex.needsUpdate = true; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
    const rr = (c, x, y, w, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r); g.fill(); };
    const L = 27, R = 69, Y = 30, my = 54, arrow = st.arrow || 0; // arrow −1 / 1: a corner is coming (left / right on the picture)
    if (e === E.hurt) { // the picture falls apart: test bars, noise, then a sorry message
      if (this.since < 0.32) { const bars = ['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f']; bars.forEach((c, i) => { g.fillStyle = c; g.fillRect((i * W) / 7, 0, W / 7 + 1, H); }); g.fillStyle = '#000'; g.fillRect(0, H * 0.7, W, 6); }
      else { for (const x of [L, R]) { line('#ff5a4a', 5, [x - 9, Y - 9], [x + 9, Y + 9]); line('#ff5a4a', 5, [x + 9, Y - 9], [x - 9, Y + 9]); } const n = []; for (let i = 0; i < 9; i++) n.push([28 + i * 5, my + (i % 2 ? 4 : -4) * (0.6 + 0.4 * Math.sin(t * 40 + i))]); line('#ff5a4a', 3.4, ...n); }
      for (let i = 0; i < 60; i++) { g.fillStyle = Math.random() < 0.5 ? '#fff' : '#38a'; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 7, 1); } return;
    }
    if (e === E.dizzy) { for (const x of [L, R]) { g.strokeStyle = C3; g.lineWidth = 2.6; g.beginPath(); for (let i = 0; i < 34; i++) { const a = i * 0.42 - t * 9, r = i * 0.38; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, Y + Math.sin(a) * r); } g.stroke(); } line(C3, 3, [38, my], [43, my - 3], [48, my + 2], [53, my - 3], [58, my]); return; }
    if (st.boost && e !== E.laugh && e !== E.happy) { g.globalAlpha = 0.5; for (let i = 0; i < 9; i++) { const y = 4 + ((i * 29) % 66), x = W - ((t * 190 + i * 37) % (W + 30)); g.fillStyle = i % 3 ? C1 : C3; g.fillRect(x, y, 14 + (i % 4) * 5, 1.6); } g.globalAlpha = 1; }
    if (arrow && e === E.focus) { // three arrows running into the corner
      for (let i = 0; i < 3; i++) { const on = (Math.floor(t * 9) % 3) === (arrow > 0 ? i : 2 - i), x = 22 + i * 26, d = arrow * 9; line(on ? C3 : '#a86a10', 7, [x - d, 18], [x + d, 36], [x - d, 54]); } return;
    }
    const party = e === E.laugh || (st.win && e === E.happy);
    if (party) { for (let i = 0; i < 26; i++) { const x = (i * 37 + Math.sin(t * 2 + i) * 5) % W, y = (t * (22 + (i % 5) * 7) + i * 23) % (H + 6) - 3; g.fillStyle = [C1, C2, C3, '#8dff6a', '#fff'][i % 5]; g.fillRect(x, y, 3, i % 2 ? 2 : 4); } }
    for (const [x0, s] of [[L, -1], [R, 1]]) { // s: −1 the eye on the left of the picture
      const x = x0 + gx, y = Y + gy, wink = e === E.wink && s < 0;
      if (st.shut > 0.5 && (e === E.normal || e === E.focus || e === E.sad || e === E.smug)) rr(C1, x, y + 2, 20, 4, 2);
      else if (party) { g.fillStyle = C3; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.6283 - 1.571 + Math.sin(t * 5) * 0.3, r = i % 2 ? 5 : 12; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
      else if (e === E.happy || wink) line(C1, 5.5, [x - 10, y + 5], [x, y - 6], [x + 10, y + 5]);
      else if (e === E.surprised) { g.strokeStyle = C1; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); rr('#fff', x, y, 5, 5, 2.5); }
      else if (e === E.focus || e === E.angry || e === E.grin) { g.fillStyle = e === E.angry ? '#ff6a4a' : C1; g.beginPath(); g.moveTo(x - 9, y - (s < 0 ? 12 : 3)); g.lineTo(x + 9, y - (s < 0 ? 3 : 12)); g.lineTo(x + 8, y + 11); g.lineTo(x - 8, y + 11); g.fill(); }
      else if (e === E.sad) { g.fillStyle = C1; g.beginPath(); g.moveTo(x - 9, y - (s < 0 ? 1 : 9)); g.lineTo(x + 9, y - (s < 0 ? 9 : 1)); g.lineTo(x + 8, y + 11); g.lineTo(x - 8, y + 11); g.fill(); const d = (t * 1.1 + (s < 0 ? 0 : 0.5)) % 1; rr('#7ab8ff', x + s * 4, y + 15 + d * 20, 5, 7, 2.5); }
      else if (e === E.smug || e === E.sleepy) { rr(C1, x, y + 4, 18, 11, 3); }
      else { rr(C1, x, y, 16, 25, 6); rr('#eaffff', x + 3, y - 6, 5, 6, 2); }
    }
    g.fillStyle = C1;
    if (party || e === E.happy) { g.beginPath(); g.moveTo(33, my - 5); g.lineTo(63, my - 5); g.quadraticCurveTo(62, my + 11, 48, my + 11); g.quadraticCurveTo(34, my + 11, 33, my - 5); g.fill(); g.fillStyle = C2; g.fillRect(41, my + 5, 14, 4); }
    else if (e === E.surprised) { g.strokeStyle = C1; g.lineWidth = 4; g.beginPath(); g.arc(48, my, 6, 0, 7); g.stroke(); }
    else if (e === E.sad) line(C1, 4, [38, my + 5], [43, my], [53, my], [58, my + 5]);
    else if (e === E.angry) line('#ff6a4a', 4, [36, my + 4], [42, my - 2], [48, my + 4], [54, my - 2], [60, my + 4]);
    else if (e === E.focus) line(C1, 4, [38, my], [58, my]);
    else if (e === E.wink || e === E.smug || e === E.grin) line(C1, 4, [38, my], [46, my + 4], [56, my + 2], [60, my - 5]);
    else { const talk = st.talk ? Math.abs(Math.sin(t * 13)) * 6 : 0; if (talk > 1) rr(C1, 48, my, 16, 3 + talk, 3); else line(C1, 4, [37, my - 3], [43, my + 3], [53, my + 3], [59, my - 3]); }
    if (st.text) { g.fillStyle = C3; g.font = '900 15px ui-monospace, monospace'; g.textAlign = 'center'; g.save(); g.scale(-1, 1); g.fillText(st.text, -48, 13); g.restore(); } // (the shader shows the picture as he sees it: mirrored)
  }
  dispose() { this.tex.dispose(); }
}
