// js/race/camera.js — Smooth Gran Turismo chase / hood / cockpit / showroom camera & VR rig comfort stabilizer
import * as THREE from 'three';
import { clamp } from '../engine/gesture-math.js';

export const CAMERA_MODES = ['chase', 'cockpit', 'hood'];

export class CameraRig {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.modeIndex = 0; // 0 = chase, 1 = cockpit, 2 = hood
    this.showroomAngle = 2.45; // Hero front-3/4 angle showing sculpted nose, LED DRLs & door livery

    // VR seat rig: sits in the driver's cockpit and stabilizes horizon to prevent motion sickness
    this.vrRig = new THREE.Group();
    this.vrRig.name = 'VRRig';
    this.vrSpace = new THREE.Group();
    this.vrRig.add(this.vrSpace);
    this.scene.add(this.vrRig);

    this._pos = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this._offPos = new THREE.Vector3();
    this._offLook = new THREE.Vector3();
    this._v = new THREE.Vector3();
    this._inited = false;
  }

  get mode() {
    return CAMERA_MODES[this.modeIndex];
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    return this.mode;
  }

  setVRMode(presenting) {
    if (presenting) {
      if (this.camera.parent !== this.vrSpace) {
        this.vrSpace.add(this.camera);
        this.camera.position.set(0, 0, 0);
        this.camera.rotation.set(0, 0, 0);
      }
    } else {
      if (this.camera.parent === this.vrSpace) {
        this.vrSpace.remove(this.camera);
        this.scene.add(this.camera);
      }
    }
  }

  // Recenter VR seated head offset
  recenterVR() {
    this.vrSpace.position.set(0, 0, 0);
    this.vrSpace.rotation.set(0, 0, 0);
  }

  // Update camera in GT Showroom menu mode (orbiting gracefully around the selected car on track)
  updateShowroom(dt, targetCarPos, targetForward, presenting = false) {
    this.showroomAngle += dt * 0.24;
    if (presenting) {
      // In VR menu, place user inside the driver's seat looking at the floating GT holo-panel
      this.vrRig.position.copy(targetCarPos).add(new THREE.Vector3(0, 1.06, 0));
      const yaw = Math.atan2(-targetForward.x, -targetForward.z);
      this.vrRig.rotation.set(0, yaw, 0);
      return;
    }
    const r = 7.4;
    const cx = targetCarPos.x + Math.sin(this.showroomAngle) * r;
    const cz = targetCarPos.z + Math.cos(this.showroomAngle) * r;
    const cy = targetCarPos.y + 1.3 + Math.sin(this.showroomAngle * 0.7) * 0.25;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(targetCarPos.x, targetCarPos.y - 0.1, targetCarPos.z); // the menu covers the lower part of the screen
    this.camera.fov = 44;
    this.camera.updateProjectionMatrix();
    this._inited = false;
  }

  // Rattle for the flat-screen views only; in VR the wheel shakes, never your view
  shake(car, amount) {
    if (!amount) return;
    this.camera.position.addScaledVector(car.upDir, (Math.random() - 0.5) * 0.05 * amount)
      .addScaledVector(car.rightDir, (Math.random() - 0.5) * 0.03 * amount);
  }

  // Update camera during race (supports VR cockpit & desktop chase / cockpit / hood)
  updateRace(dt, car, presenting = false, rattle = 0) {
    if (!car) return;

    if (presenting) {
      // VR Cockpit: sit inside car at driver eye level, horizon-leveled roll for high comfort
      this.vrRig.position.copy(car.worldPos)
        .addScaledVector(car.upDir, 1.12)
        .addScaledVector(car.forwardDir, -0.12);
      const yaw = Math.atan2(-car.forwardDir.x, -car.forwardDir.z);
      const pitch = Math.asin(clamp(car.forwardDir.y, -0.45, 0.45)) * 0.55;
      this.vrRig.rotation.set(pitch, yaw, 0, 'YXZ');
      return;
    }

    const mode = this.mode;
    const speedRatio = clamp(Math.abs(car.speed) / car.spec.topSpeed, 0, 1.3);

    if (mode === 'cockpit') {
      this._pos.copy(car.worldPos)
        .addScaledVector(car.upDir, 1.12)
        .addScaledVector(car.forwardDir, -0.10);
      this._look.copy(this._pos)
        .addScaledVector(car.forwardDir, 24)
        .addScaledVector(car.upDir, -0.8)
        .addScaledVector(car.rightDir, car.steerAngle * 2.4);
      this.camera.position.copy(this._pos);
      this.camera.up.copy(car.upDir);
      this.camera.lookAt(this._look);
      this.camera.fov = 66 + speedRatio * 10 + (car.boosting ? 7 : 0);
      this.camera.updateProjectionMatrix();
      this.shake(car, rattle * 0.35);
      return;
    }

    if (mode === 'hood') {
      this._pos.copy(car.worldPos)
        .addScaledVector(car.upDir, 1.02)
        .addScaledVector(car.forwardDir, 1.35);
      this._look.copy(this._pos).addScaledVector(car.forwardDir, 30);
      this.camera.position.copy(this._pos);
      this.camera.up.copy(car.upDir);
      this.camera.lookAt(this._look);
      this.camera.fov = 66 + speedRatio * 14 + (car.boosting ? 8 : 0);
      this.camera.updateProjectionMatrix();
      this.shake(car, rattle * 0.7);
      return;
    }

    // Chase camera: sits low and close, drops back and opens up with speed, leans in under braking
    const dist = 5.7 + speedRatio * 1.0 + (car.boosting ? 0.65 : 0) - car.braking * 0.55;
    const height = 2.05 - speedRatio * 0.14;
    this._pos.copy(car.worldPos)
      .addScaledVector(car.forwardDir, -dist)
      .addScaledVector(car.upDir, height)
      .addScaledVector(car.rightDir, -car.steerAngle * 0.95);

    this._look.copy(car.worldPos)
      .addScaledVector(car.forwardDir, 10.5)
      .addScaledVector(car.rightDir, car.steerAngle * 0.8)
      .addScaledVector(car.upDir, 0.95);

    // Smoothed in the car's own frame, so speed never leaves the camera behind
    if (!this._inited) {
      this._offPos.copy(this._pos).sub(car.worldPos);
      this._offLook.copy(this._look).sub(car.worldPos);
      this._inited = true;
    } else {
      this._offPos.lerp(this._v.copy(this._pos).sub(car.worldPos), 1 - Math.exp(-7 * dt));
      this._offLook.lerp(this._v.copy(this._look).sub(car.worldPos), 1 - Math.exp(-11 * dt));
    }

    this.camera.position.copy(car.worldPos).add(this._offPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._v.copy(car.worldPos).add(this._offLook));
    this.camera.fov = 58 + speedRatio * 20 + (car.boosting ? 8 : 0);
    this.camera.updateProjectionMatrix();
    this.shake(car, rattle);
  }
}
