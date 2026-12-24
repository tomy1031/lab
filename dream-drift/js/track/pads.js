// track/pads.js — what the boost pads and the jump ramps look like. race/race.js decides where they are and what they do.
//   buildBoostPad(track, prog, d, course) → { object, update(dt) }
//   buildJumpRamp(track, prog, course)    → { object, update(dt) }
// rampLift(ds): height of the ramp above the road at ds metres past its foot, so the kart physics can follow it.
import * as THREE from 'three';
import { canvasTexture, hsl, mod } from '../engine/util.js';

export const PAD_W = 4.2, PAD_L = 6;      // boost pad: width and length in metres
export const RAMP_L = 3.2, RAMP_H = 0;    // jump ramp: length and height at its lip in metres
export const rampLift = (ds) => (ds <= 0 || ds >= RAMP_L ? 0 : RAMP_H * (ds / RAMP_L) ** 1.6);

export function buildBoostPad(tr, prog, d) {
  const arrow = canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#ff9d1c'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#fff36b';
    for (let y = -1; y < 2; y++) {
      const o = y * s / 2;
      ctx.beginPath(); ctx.moveTo(s * 0.15, o + s * 0.7); ctx.lineTo(s * 0.5, o + s * 0.35); ctx.lineTo(s * 0.85, o + s * 0.7);
      ctx.lineTo(s * 0.85, o + s * 0.9); ctx.lineTo(s * 0.5, o + s * 0.55); ctx.lineTo(s * 0.15, o + s * 0.9); ctx.fill();
    }
  });
  arrow.repeat.set(1, 1.5);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(PAD_W, PAD_L), new THREE.MeshBasicMaterial({ map: arrow, color: new THREE.Color(1.6, 1.4, 1.2), toneMapped: false }));
  m.geometry.rotateX(-Math.PI / 2);
  tr.placeOn(m, prog, d, 0.07);
  return { object: m, update: (dt) => { arrow.offset.y -= dt * 1.6; } };
}

export function buildJumpRamp(tr, prog) {
  const g = new THREE.Group();
  const chev = canvasTexture(128, (ctx, s) => {
    for (let i = 0; i < 8; i++) { ctx.fillStyle = hsl(i / 8, 0.9, 0.6).getStyle(); ctx.fillRect(0, (i * s) / 8, s, s / 8); }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.moveTo(s * 0.1, s * 0.75); ctx.lineTo(s * 0.5, s * 0.3); ctx.lineTo(s * 0.9, s * 0.75); ctx.lineTo(s * 0.9, s * 0.92); ctx.lineTo(s * 0.5, s * 0.47); ctx.lineTo(s * 0.1, s * 0.92); ctx.fill();
  });
  const w = tr.HW[Math.floor(mod(prog, tr.N))] * 2;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, RAMP_L), new THREE.MeshBasicMaterial({ map: chev, color: new THREE.Color(1.3, 1.3, 1.3), toneMapped: false }));
  m.geometry.rotateX(-Math.PI / 2);
  tr.placeOn(m, prog, 0, 0.08);
  g.add(m);
  // little lit posts on both sides
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff36b').multiplyScalar(2), toneMapped: false }));
    tr.placeOn(post, prog, s * (w / 2 + 0.6), 1.1);
    g.add(post);
  }
  return { object: g, update: (dt) => { chev.offset.y -= dt * 1.2; } };
}
