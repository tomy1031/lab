// fx/fx.js — every particle and flash of a race: what a kart gives off while it drives (sparks, flames, dust), one-shot
// bursts (hits, boxes, landings) and what the item shots leave behind.
//   kart(k, dt)              once per frame and kart
//   burst(kind, pos, opts)   a one-shot effect
//   update(dt, camera)       once per frame, after everything else
//   setView(px, fov)         the size of the picture, so sprites keep their size
import * as THREE from 'three';
import { hsl } from '../engine/util.js';
import { Particles } from '../engine/particles.js';

export const FX_ASSETS = []; // files under assets/ the effects need before a race is built

const DRIFT_COLORS = [new THREE.Color('#ffffff'), new THREE.Color('#4fb8ff'), new THREE.Color('#ffa31f'), new THREE.Color('#ff4fe6')];
const FLAME = [new THREE.Color('#fff2a8'), new THREE.Color('#ffb72e'), new THREE.Color('#ff5a1f')];
const _w = new THREE.Vector3(), _c = new THREE.Color();

export class RaceFX {
  constructor({ race, group, track, dust, quality = 'high' }) {
    this.race = race; this.track = track; this.quality = quality;
    this.dust = dust;
    this.group = new THREE.Group(); this.group.name = 'fx';
    group.add(this.group);
    this.parts = { add: new Particles(2600, { additive: true }), soft: new Particles(1400, { additive: false }) };
    this.group.add(this.parts.add.points, this.parts.soft.points);
  }

  setQuality(q) { this.quality = q; }
  setView(px, fov) { this.parts.add.setScale(px, fov); this.parts.soft.setScale(px, fov); }

  // continuous effects of one kart: drift sparks, boost flames, dust, comet sparkle, bumps and spins
  kart(k, dt) {
    const parts = this.parts, dust = this.dust;
    k.fxT = (k.fxT || 0) + dt;
    if (k.fxT < 1 / 50) return;
    const step = k.fxT; k.fxT = 0;
    const root = k.rig.root;
    // particles inherit most of the kart's velocity so they trail just behind it instead of shooting
    // backwards into the chase camera
    const vx = k.vel.x, vz = k.vel.z;
    if (k.drift.active && !k.air) {
      const c = DRIFT_COLORS[k.drift.level];
      for (const wpos of k.rig.rearWheels) {
        _w.copy(wpos); _w.x *= 1.05; root.localToWorld(_w);
        const n = k.drift.level ? 2 : 1;
        for (let i = 0; i < n; i++) parts.add.emit(_w.x, _w.y + 0.1, _w.z, vx * 0.75 + (Math.random() - 0.5) * 2.5, 1 + Math.random() * 2, vz * 0.75 + (Math.random() - 0.5) * 2.5, c,
          k.drift.level ? 0.3 : 0.2, 0.22, { gravity: 16, drag: 0.5 });
      }
    }
    if (k.boost > 0 || k.comet > 0) {
      for (const e of k.rig.exhausts) {
        _w.copy(e); root.localToWorld(_w);
        for (let i = 0; i < 2; i++) {
          const c = FLAME[(Math.random() * 3) | 0];
          parts.add.emit(_w.x, _w.y, _w.z, vx * 0.72 + (Math.random() - 0.5) * 2, 0.6 + Math.random(), vz * 0.72 + (Math.random() - 0.5) * 2, c, 0.6, 0.17, { drag: 0.6, grow: -0.6 });
        }
      }
    }
    if (k.comet > 0) {
      const c = hsl(Math.random(), 1, 0.65);
      parts.add.emit(k.pos.x + (Math.random() - 0.5) * 2, k.pos.y + 0.5 + Math.random() * 1.5, k.pos.z + (Math.random() - 0.5) * 2, vx * 0.7, 1, vz * 0.7, c, 0.45, 0.6, { drag: 0.3 });
    }
    if (k.offroad && Math.abs(k.speed) > 4 && dust) {
      for (const wpos of k.rig.rearWheels) {
        _w.copy(wpos); root.localToWorld(_w);
        parts.soft.emit(_w.x, _w.y + 0.2, _w.z, vx * 0.45 + (Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, vz * 0.45 + (Math.random() - 0.5) * 2, dust, 0.7, 0.45, { drag: 0.6, grow: 1.0, alpha: 0.35 });
      }
    }
    if (k.wallFx > 0) {
      k.wallFx -= step;
      // (moving on with the kart, like every other kart particle, so the chase camera never drives through them)
      for (let i = 0; i < 5; i++) parts.add.emit(k.pos.x, k.pos.y + 0.6, k.pos.z, vx * 0.85 + (Math.random() - 0.5) * 9, 2 + Math.random() * 5, vz * 0.85 + (Math.random() - 0.5) * 9, FLAME[(Math.random() * 2) | 0], 0.3, 0.3, { gravity: 20 });
    }
    if (k.bumpFx > 0) {
      k.bumpFx -= step;
      const cx = k.pos.x + k.bumpNx * 0.95, cz = k.pos.z + k.bumpNz * 0.95, bvx = k.bumpVx ?? vx, bvz = k.bumpVz ?? vz;
      for (let i = 0; i < 5; i++) {
        const sp = 3 + Math.random() * 5;
        parts.add.emit(cx, k.pos.y + 0.55, cz, bvx * 0.85 + k.bumpNz * sp * (Math.random() < 0.5 ? 1 : -1) + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 4,
          bvz * 0.85 - k.bumpNx * sp * (Math.random() < 0.5 ? 1 : -1) + (Math.random() - 0.5) * 3, FLAME[(Math.random() * 2) | 0], 0.28, 0.28, { gravity: 20 });
      }
    }
    if (k.spin > 0) {
      const c = hsl(0.14, 1, 0.7);
      const a = performance.now() / 120;
      parts.add.emit(k.pos.x + Math.cos(a) * 0.9, k.pos.y + 2.6, k.pos.z + Math.sin(a) * 0.9, 0, 0.3, 0, c, 0.5, 0.35);
    }
  }

  // a one-shot effect at pos (a Vector3). opts: { dir, color, scale, kart }
  burst(kind, pos, opts = {}) {
    const P = this.parts.add;
    const n = kind === 'box' ? 18 : 14;
    for (let i = 0; i < n; i++) {
      const c = opts.color ? _c.set(opts.color) : kind === 'box' ? hsl(Math.random(), 0.9, 0.7) : kind === 'pudding' ? new THREE.Color('#ffd36b') : kind === 'homing' ? new THREE.Color(2, 2, 0.6) : new THREE.Color(0.6, 1.4, 2);
      P.emit(pos.x, pos.y, pos.z, (Math.random() - 0.5) * 10, Math.random() * 7, (Math.random() - 0.5) * 10, c, 0.5, 0.6, { gravity: 12, drag: 1 });
    }
  }

  update(dt) { this.parts.add.update(dt); this.parts.soft.update(dt); }
}
