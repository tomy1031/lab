// track/gate.js — the start / finish gate over the road.
import * as THREE from 'three';
import { glow, textTexture } from './props.js';


// start gate: two pillars and a banner across the road at the start line
export function startGate(track, { pillar = '#ffffff', accent = '#ff4fa8', banner = '#2a1b5e', text = 'DREAM DRIFT', lights = '#ffd93b', height = 9, glowK = 2.5 } = {}) {
  const g = new THREE.Group();
  const W = track.wallD(0) + 1.4;
  const pm = new THREE.MeshStandardMaterial({ color: pillar, roughness: 0.4, metalness: 0.1 });
  const am = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, height, 16), pm);
    p.position.set(s * W, height / 2, 0); p.castShadow = true; g.add(p);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), am);
    cap.position.set(s * W, height + 0.6, 0); g.add(cap);
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.18, 8, 20), am);
      ring.rotation.x = Math.PI / 2; ring.position.set(s * W, 1 + i * (height / 4), 0); g.add(ring);
    }
  }
  const tex = textTexture(text, { bg: banner, border: ['#ffffff', '#111111'] });
  const bm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 });
  const ban = new THREE.Mesh(new THREE.BoxGeometry(W * 2, 3.2, 0.5), [pm, pm, pm, pm, bm, bm]);
  ban.position.set(0, height - 1.2, 0); ban.castShadow = true;
  g.add(ban);
  const lm = glow(lights, glowK);
  for (let i = 0; i < 5; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), lm);
    l.position.set((i - 2) * (W * 0.38), height + 0.75, 0); g.add(l);
  }
  track.placeOn(g, 0, 0, 0);
  g.name = 'gate';
  return g;
}
