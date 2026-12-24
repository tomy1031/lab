// js/game/self.js — your own shadow. It is cast by the same body they have (同じ掌を持つ者), standing under your head, reaching where
// your hands are; what you hold is in it too. Nothing of the body is drawn but its shadow.
import * as THREE from 'three';
import { Vessel, DIM } from '../enemy/rig.js';

const V = () => new THREE.Vector3(), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export class Self {
  constructor(scene) { this.rig = new Vessel(scene); this.rig.skin.visible = false; this.rig.shadow.material.userData.u.uGround.value = 0.002; this.yaw = Math.PI; this.tall = 1.6; }
  // tall: how high your eyes are when you stand
  update(head, hands, tall, dt, on) {
    const r = this.rig, g = r.group; g.visible = on; if (!on) return; const e = 1 - Math.exp(-dt * 6);
    if (Math.hypot(head.fwd.x, head.fwd.z) > 0.2) { const d = Math.atan2(head.fwd.x, head.fwd.z) - this.yaw; this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * e; }   // the body follows the eyes a little later
    const s = clamp(tall / (DIM.headY - 0.02), 0.75, 1.2); g.position.set(head.pos.x, 0, head.pos.z); g.rotation.y = this.yaw; g.scale.setScalar(s); g.updateMatrixWorld(true);
    r.crouch = clamp((DIM.headY - 0.02 - head.pos.y / s) / 0.24, 0, 3.4); r.headLook.set(0, head.fwd.y, 1);
    hands.forEach((h, i) => { const t = r.handTarget[i ? 'L' : 'R'], q = h.tracked ? r.toLocal(h.disp) : V().set(i ? -0.2 : 0.2, 0.92, 0.1); t.lerp(q, h.tracked ? 1 : e); });   // facing +Z, your left is on the side the figure calls right
    r.pose(dt);
  }
}
