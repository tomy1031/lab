// js/world/guidance.js — 3D Glowing Objective Sky Beacon + Progressive Rainbow Bridge Light Arches!
// Guides first-time players visually to every single task (resident, workbench, plot, farm, bridge, island).
import * as THREE from 'three';
import { SKY_BRIDGES } from './bridges.js';

export class GuidanceSystem {
  constructor(scene) {
    this.scene = scene;
    this._t = 0;
    this.targetPos = null;
    this.visible = true;

    // 1. Objective Sky Beacon (soft golden light pillar + floating star crystal + pulsing ground halo)
    this.beaconGroup = new THREE.Group();
    this.beaconGroup.visible = false;

    const beamGeo = new THREE.CylinderGeometry(0.18, 0.42, 16, 14, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FFE87A',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.beam = new THREE.Mesh(beamGeo, beamMat);
    this.beam.position.y = 8.4;

    const starGeo = new THREE.OctahedronGeometry(0.36, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: '#FFF49E',
      emissive: '#FFC93C',
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });
    this.star = new THREE.Mesh(starGeo, starMat);
    this.star.position.y = 2.75;

    const haloGeo = new THREE.TorusGeometry(0.56, 0.055, 8, 28);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#9BE5FF',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.halo = new THREE.Mesh(haloGeo, haloMat);
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 2.75;

    const ringGeo = new THREE.RingGeometry(0.62, 0.88, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FFE26A',
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.groundRing = new THREE.Mesh(ringGeo, ringMat);
    this.groundRing.rotation.x = -Math.PI / 2;
    this.groundRing.position.y = 0.08;

    this.beaconGroup.add(this.beam, this.star, this.halo, this.groundRing);
    scene.add(this.beaconGroup);

    // 2. Shimmering Rainbow Light Arches for each unlocked Sky Bridge!
    this.bridgeGroup = new THREE.Group();
    scene.add(this.bridgeGroup);
    this._bridgeMeshes = new Map();
    this._buildBridgeArches();
  }

  _buildBridgeArches() {
    const rainbowCols = ['#FFA8CE', '#FFE084', '#A4F0D0', '#96D8FF', '#CBB8FF'];
    for (const br of SKY_BRIDGES) {
      const g = new THREE.Group();
      const midX = (br.from.x + br.to.x) * 0.5 + 0.5;
      const midY = (br.from.y + br.to.y) * 0.5 + 0.6;
      const midZ = (br.from.z + br.to.z) * 0.5 + 0.5;
      const dx = br.to.x - br.from.x;
      const dz = br.to.z - br.from.z;
      const dist = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);

      // Unlocked shimmering pastel arch + floating lantern posts at both ends
      const openGroup = new THREE.Group();
      openGroup.position.set(midX, midY, midZ);
      openGroup.rotation.y = yaw;

      const archRadius = Math.max(2.6, Math.min(6.2, dist * 0.42));
      rainbowCols.forEach((hex, idx) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(archRadius - idx * 0.14, 0.075, 8, 28, Math.PI),
          new THREE.MeshBasicMaterial({
            color: hex,
            transparent: true,
            opacity: 0.52,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        arc.rotation.y = Math.PI / 2;
        openGroup.add(arc);
      });

      // Glowing star orbs at start & end of the bridge
      const orbGeo = new THREE.SphereGeometry(0.24, 12, 10);
      const orbMat = new THREE.MeshBasicMaterial({ color: br.color || '#FFF0A0' });
      for (const end of [br.from, br.to]) {
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(end.x + 0.5, end.y + 1.55, end.z + 0.5);
        g.add(orb);
      }

      openGroup.visible = false;
      g.visible = false;
      g.add(openGroup);
      this.bridgeGroup.add(g);
      this._bridgeMeshes.set(br.toIsland, { root: g, openGroup });
    }
  }

  syncBridges(unlockedIslandIds) {
    const unlocked = new Set(unlockedIslandIds || ['village']);
    for (const [islandId, entry] of this._bridgeMeshes.entries()) {
      const open = unlocked.has(islandId);
      entry.root.visible = open;
      entry.openGroup.visible = open;
    }
  }

  setTarget(pos) {
    if (!pos) {
      this.targetPos = null;
      this.beaconGroup.visible = false;
      return;
    }
    this.targetPos = new THREE.Vector3(pos.x, pos.y, pos.z);
    this.beaconGroup.visible = this.visible;
  }

  /** Compute compass direction arrow and distance relative to player position & look yaw. */
  getCompassInfo(playerPos, cameraForward) {
    if (!this.targetPos || !playerPos) return null;
    const dx = this.targetPos.x - playerPos.x;
    const dz = this.targetPos.z - playerPos.z;
    const dist = Math.hypot(dx, dz);

    let arrow = '↑';
    if (cameraForward && dist > 1.2) {
      const fx = cameraForward.x;
      const fz = cameraForward.z;
      const fLen = Math.hypot(fx, fz) || 1;
      const nfx = fx / fLen;
      const nfz = fz / fLen;
      const ndx = dx / dist;
      const ndz = dz / dist;
      // Signed angle from camera forward to target in XZ plane (positive = right, negative = left)
      const dot = nfx * ndx + nfz * ndz;
      const cross = nfx * ndz - nfz * ndx;
      const angle = Math.atan2(cross, dot); // 0 = straight ahead, +PI/2 = right, -PI/2 = left
      const deg = (angle * 180) / Math.PI;
      if (deg >= -22.5 && deg < 22.5) arrow = '↑';
      else if (deg >= 22.5 && deg < 67.5) arrow = '↗';
      else if (deg >= 67.5 && deg < 112.5) arrow = '→';
      else if (deg >= 112.5 && deg < 157.5) arrow = '↘';
      else if (deg >= -67.5 && deg < -22.5) arrow = '↖';
      else if (deg >= -112.5 && deg < -67.5) arrow = '←';
      else if (deg >= -157.5 && deg < -112.5) arrow = '↙';
      else arrow = '↓';
    }
    return { dist: Math.round(dist), arrow };
  }

  update(dt) {
    this._t += dt;
    if (this.targetPos && this.beaconGroup.visible) {
      this.beaconGroup.position.lerp(this.targetPos, Math.min(1, dt * 8));
      this.star.rotation.y = this._t * 1.9;
      this.star.position.y = 2.75 + Math.sin(this._t * 3.1) * 0.24;
      this.halo.position.y = this.star.position.y;
      this.halo.rotation.z = this._t * 1.4;
      const pulse = 0.85 + 0.25 * Math.sin(this._t * 3.6);
      this.groundRing.scale.setScalar(pulse);
      this.beam.material.opacity = 0.18 + 0.08 * Math.sin(this._t * 2.4);
    }
  }
}
