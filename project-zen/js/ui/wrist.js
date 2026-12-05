// js/ui/wrist.js — 数珠: the player's ki as 5 beads on the left wrist. A lost bead cracks and is mended in gold
// (it stays, darker). The cord turns from washi white to vermilion as the stance wears down. Without vibration the
// beads also blink once per grain of time.
import * as THREE from 'three';
import { COLORS } from '../config.js';

export class Beads {
  constructor() {
    this.group = new THREE.Group();
    this.beads = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 16, 12), new THREE.MeshStandardMaterial({ color: 0x120e0c, roughness: 0.25, emissive: 0x000000 }));
      const a = -1.1 + i * 0.55;                // a half ring around the back of the wrist
      m.position.set(Math.sin(a) * 0.037, Math.cos(a) * 0.03 + 0.004, 0);
      this.group.add(m);
      this.beads.push({ m, cracked: false, pulse: 0 });
    }
    this.cord = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0025, 4, 24, Math.PI * 1.2), new THREE.MeshBasicMaterial({ color: 0x8a7f70 }));
    this.cord.rotation.z = Math.PI / 2 - 0.6;
    this.group.add(this.cord);
    this.flashI = 0;
  }
  attach(node) { if (this.group.parent !== node) node.add(this.group); }
  // a grain of time (no vibration): the next bead glows faintly
  grain() { this.flashI = (this.flashI + 1) % 5; this.beads[this.flashI].pulse = 0.6; }
  hit() { for (const b of this.beads) b.pulse = 1; }
  update(dt, ki, posture) {
    this.beads.forEach((b, i) => {
      b.cracked = i >= ki;
      b.pulse = Math.max(0, b.pulse - dt * 4);
      const col = b.cracked ? new THREE.Color(0x3a2a14) : new THREE.Color(0x120e0c);
      b.m.material.color.copy(col);
      const em = new THREE.Color(COLORS.gold).multiplyScalar((b.cracked ? 0.5 : 0) + b.pulse * 1.4);
      b.m.material.emissive.copy(em);
    });
    const k = Math.max(0, Math.min(1, 1 - posture / 100));
    this.cord.material.color.copy(new THREE.Color(0x8a7f70).lerp(new THREE.Color(COLORS.shu).multiplyScalar(1.5), k));
  }
}
