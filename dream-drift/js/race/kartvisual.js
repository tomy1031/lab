// race/kartvisual.js — how a kart moves on screen: standing on the road, the drift angle, spins and tricks, the
// body rocking when it is hit, wheels and steering, the driver leaning, and the status effects around it.
import * as THREE from 'three';
import { clamp, damp, hsl, linearOut } from '../engine/util.js';
import { buildKart, animateDriver } from './characters.js';
import { TUNE } from './tune.js';

const _f = new THREE.Vector3(), _x = new THREE.Vector3(), _n = new THREE.Vector3(), _mat = new THREE.Matrix4();
const UPV = new THREE.Vector3(0, 1, 0);

export class KartVisual {
  constructor(k) {
    this.k = k;
    this.rig = buildKart(k.char, { noWheel: k.vrSeat });
    this.visYaw = 0; this.lean = 0; this.spinAngle = 0; this.trickAngle = 0;
    this.shieldMesh = null; this.cometMesh = null; this.safeMesh = null;
  }

  sync(dt, track) {
    const k = this.k, rig = this.rig, L = k.loc;
    rig.root.position.copy(k.pos);
    if (L.ux !== undefined) {
      _n.set(L.ux, L.uy, L.uz);
      if (k.air) _n.lerp(UPV, 0.5);
      if (dt > 0) k.normal.lerp(_n, 1 - Math.exp(-12 * dt)).normalize(); else k.normal.copy(_n);
    }
    _f.set(Math.sin(k.heading), 0, Math.cos(k.heading));
    _f.addScaledVector(k.normal, -_f.dot(k.normal)).normalize();
    _x.crossVectors(k.normal, _f).normalize();
    _mat.makeBasis(_x, k.normal, _f);
    rig.root.quaternion.setFromRotationMatrix(_mat);
    if (dt <= 0) return;

    const dTarget = k.drift.active && !k.vrSeat ? -k.drift.dir * TUNE.driftAngle : 0;
    this.visYaw = damp(this.visYaw, dTarget, 8, dt);
    if (k.spin > 0 && !k.vrSeat) this.spinAngle += dt * 13; else this.spinAngle = damp(this.spinAngle, Math.round(this.spinAngle / (Math.PI * 2)) * Math.PI * 2, 10, dt);
    // a knock from a kart or a wall: the body rocks and twists for a moment (a damped wobble, never a blink)
    k.joltT += dt;
    const jw = k.vrSeat ? 0 : k.jolt * Math.exp(-6 * k.joltT) * Math.sin(k.joltT * 26) * k.joltSide;
    if (k.joltT < 0.05 && !k.vrSeat) k.squash = Math.max(k.squash, 0.14 * k.jolt);
    rig.visual.rotation.y = this.visYaw + this.spinAngle + jw * 0.16;
    if (k.trick && k.air && !k.vrSeat) this.trickAngle += dt * 14; else this.trickAngle = damp(this.trickAngle, Math.round(this.trickAngle / (Math.PI * 2)) * Math.PI * 2, 12, dt);
    rig.visual.rotation.z = this.trickAngle - k.steer * 0.04 * clamp(k.speed / 10, 0, 1) + jw * 0.2;
    this.lean = damp(this.lean, k.steer * 0.28 + (k.drift.active ? k.drift.dir * 0.12 : 0), 8, dt);
    rig.driver.rotation.z = this.lean;
    rig.driver.rotation.x = damp(rig.driver.rotation.x, k.boost > 0 ? -0.12 : 0, 6, dt);
    if (rig.anim && rig.driver.visible) animateDriver(rig, k, dt);
    k.squash = damp(k.squash, 0, 9, dt);
    rig.visual.scale.set(1 + k.squash * 0.5, 1 - k.squash, 1 + k.squash * 0.3);
    const spinRate = (k.speed * dt) / 0.42;
    for (const w of rig.wheels) w.rotation.x += spinRate;
    for (const p of rig.pivots) p.rotation.y = damp(p.rotation.y, -k.steer * 0.45, 12, dt);
    // blob shadow stays on the ground while airborne
    const h = Math.max(0, k.pos.y - (L.y ?? k.pos.y));
    rig.blob.position.y = -h + 0.06;
    const bs = 1 / (1 + h * 0.25);
    rig.blob.scale.set(bs, 1, bs);
    // invulnerable after a hit or a respawn: a soft glow that fades out (switching the kart on and off flickers)
    k.blinkOn = true;
    rig.visual.visible = !k.camHide;
    const safe = k.invuln > 0 && k.spin <= 0 && k.shield <= 0 && k.comet <= 0;
    if (safe && !this.safeMesh) { this.safeMesh = makeComet(rig.root); this.safeMesh.material.color.set('#bfefff'); }
    if (this.safeMesh) {
      this.safeMesh.visible = safe && !k.vrSeat;
      if (safe) this.safeMesh.material.opacity = Math.min(1, k.invuln / 0.6) * (0.16 + 0.06 * Math.sin(performance.now() / 160));
    }

    // shield bubble / comet aura
    if (k.shield > 0 && !this.shieldMesh) this.shieldMesh = makeShield(rig.root);
    if (this.shieldMesh) {
      this.shieldMesh.visible = k.shield > 0;
      if (k.shield > 0) { this.shieldMesh.rotation.y += dt; this.shieldMesh.material.uniforms.t.value += dt; }
    }
    if (k.comet > 0 && !this.cometMesh) this.cometMesh = makeComet(rig.root);
    if (this.cometMesh) {
      this.cometMesh.visible = k.comet > 0;
      if (k.comet > 0) this.cometMesh.material.color.copy(hsl(performance.now() / 600, 1, 0.6)).multiplyScalar(1.6);
    }
  }
}

function makeShield(root) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float t; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); float bands = 0.5 + 0.5*sin(vP.y*6.0 + t*4.0);
        vec3 c = mix(vec3(0.3,0.9,1.0), vec3(0.8,0.5,1.0), bands);
        gl_FragColor = vec4(c * 1.6, f * 0.85 + 0.06); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  linearOut(mat);
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.75, 24, 16), mat);
  m.position.y = 1.0; m.scale.set(1, 0.85, 1.15);
  root.add(m);
  return m;
}
function makeComet(root) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.position.y = 0.9; m.scale.set(1, 0.8, 1.3);
  root.add(m);
  return m;
}
