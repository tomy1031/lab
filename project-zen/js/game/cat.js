// js/game/cat.js — 南泉斬猫 (無門関 第十四則): the monks of two halls quarrelled over a cat. "Say one word and it is saved." Nobody
// spoke, and he cut it in two. Here you may turn back to before that. A cat of white porcelain, sitting on a stone at your side.
import * as THREE from 'three';
import { lit } from '../gfx/materials.js';
import { weld } from '../gfx/onedraw.js';
import { Wreck, prepare } from '../enemy/shards.js';

const V = () => new THREE.Vector3(), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let white = null, ink = null, bell = null, stone = null;
const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

export class Cat {
  constructor(scene, x, z, tall = 0.74) {
    white ||= lit(0xf6f7fb, { roughness: 0.22, env: 1.1, facet: true }); ink ||= lit(0x25315a, { roughness: 0.4, facet: true }); bell ||= lit(0xe6b23c, { roughness: 0.3, metalness: 0.6, facet: true }); stone ||= lit(0x8f98ad, { roughness: 0.9, env: 0.35, facet: true });
    this.scene = scene; this.alive = true; this.at = -1; this.wreck = null; this.look = 0; const g = this.g = new THREE.Group(); g.position.set(x, tall, z); scene.add(g);
    this.base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, tall, 7).translate(0, -tall / 2, 0), stone); this.base.position.copy(g.position); this.base.rotation.y = 0.4; scene.add(this.base);
    const body = this.body = new THREE.Group(), head = this.head = new THREE.Group(); g.add(body, head); head.position.set(0, 0.3, 0.045); const put = (to, m, geo, p, r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); to.add(o); return o; };
    // sitting: a pear, two front legs, the tail laid around
    const pear = [[0.001, 0], [0.105, 0.004], [0.128, 0.05], [0.118, 0.11], [0.09, 0.18], [0.062, 0.245], [0.05, 0.28], [0.001, 0.29]].map((q) => new THREE.Vector2(...q));
    put(body, white, new THREE.LatheGeometry(pear, 9).scale(0.92, 1, 1.12), [0, 0, -0.02]); for (const s of [-1, 1]) { put(body, white, new THREE.CylinderGeometry(0.021, 0.026, 0.17, 6), [s * 0.036, 0.085, 0.108], [-0.1, 0, 0]); put(body, white, ball(0.03).scale(0.85, 0.6, 1.25), [s * 0.036, 0.016, 0.125]); }
    put(body, white, new THREE.TorusGeometry(0.135, 0.021, 5, 12, 2.5).rotateX(Math.PI / 2), [0.01, 0.024, 0.0], [0, -0.5, 0]);
    put(head, white, ball(0.077, 1).scale(1.08, 0.94, 0.98), [0, 0.03, 0]); put(head, white, ball(0.036, 1).scale(1.15, 0.72, 0.8), [0, 0.008, 0.062]); for (const s of [-1, 1]) { put(head, white, new THREE.ConeGeometry(0.031, 0.062, 4), [s * 0.047, 0.108, -0.004], [0, 0.78, s * -0.3]); put(head, ink, ball(0.0105, 0).scale(0.7, 1.35, 0.6), [s * 0.031, 0.043, 0.069]); }
    put(head, ink, ball(0.007, 0), [0, 0.021, 0.092]); put(body, ink, new THREE.TorusGeometry(0.056, 0.0075, 5, 14).rotateX(Math.PI / 2), [0, 0.272, 0.0], [0.25, 0, 0]); this.tag = put(body, bell, ball(0.0155, 1), [0, 0.248, 0.062]);
    const bits = [body, head].flatMap((r) => r.children.filter((o) => o.material === white).map((o) => [r, o.clone()])); weld(body, 'catbody'); weld(head, 'cathead'); this.white = bits.map(([r, o]) => { o.visible = false; r.add(o); return o; }); prepare(this.white, 'cat');
    g.rotation.y = Math.atan2(-x, -z); this.yaw = g.rotation.y; g.updateMatrixWorld(true); this.a = V().set(x, tall + 0.04, z); this.b = V().set(x, tall + 0.34, z); this.eye = V().set(x, tall + 0.24, z);
  }
  // it looks at whatever comes, and else at you
  update(gdt, who) { const t = V().subVectors(who, this.g.position), a = Math.atan2(t.x, t.z) - this.yaw; this.look += (clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.3, 1.3) - this.look) * (1 - Math.exp(-gdt * 5)); this.head.rotation.y = this.look; this.wreck?.update(gdt, true); }
  smash(dir, at, now) { if (!this.alive) return false; this.alive = false; this.at = now; this.g.updateMatrixWorld(true); this.wreck = new Wreck(this.scene, white, this.white, dir.clone().normalize(), { at, of: 'cat', power: 0.7 }); this.g.visible = false; return true; }
  // back: true in the step in which it is whole again
  unwind(g, now) { if (this.alive) return false; this.wreck.unwind(g, 1); if (now > this.at) return false; this.wreck.remove(); this.wreck = null; this.alive = true; this.g.visible = true; return true; }
  forward() { this.wreck?.rewound(); }
  remove() { this.wreck?.remove(); this.scene.remove(this.g, this.base); }
}
