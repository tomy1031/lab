// js/realms/noosOverview.js — α・Ω・Φ: three overview pictures kept from the first version of the hidden layer.
// These are free drawings of the names in ヌース理論. They have not been checked against Kohsen Handa's own texts.
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

export class Overview {
  constructor(app) {
    this.app = app;
    this.group = new THREE.Group();
    this._buildAlpha();
    this._buildOmegaNested();
    this._buildPhi();
    this.show('alpha');
  }

  show(id) {
    this.id = id;
    this.alphaGroup.visible = id === 'alpha';
    this.omegaRoot.visible = id === 'omega';
    this.phiGroup.visible = id === 'phi';
  }

  _buildAlpha() {
    this.alphaGroup = new THREE.Group();
    this.alphaGroup.position.set(0, 1.5, -2.3);
    this.group.add(this.alphaGroup);

    // Center Origin (重心 O)
    this.alphaOrigin = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    this.alphaGroup.add(this.alphaOrigin);

    // α1 (負荷: +X blue) & α2 (対化: -X amber)
    this.alphaLineGroup = new THREE.Group();
    const arrowA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.0, 14).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    arrowA.position.x = 0.5;
    const arrowB = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.0, 14).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    arrowB.position.x = -0.5;
    this.alphaLineGroup.add(arrowA, arrowB);
    this.alphaGroup.add(this.alphaLineGroup);

    // α5 & α6: Orthogonal Rotated Circles (直交による真の次元上昇!)
    this.alphaOrthoGroup = new THREE.Group();
    const ring5 = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.022, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    const ring6 = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.022, 12, 64).rotateY(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    this.alphaOrthoGroup.add(ring5, ring6);
    this.alphaGroup.add(this.alphaOrthoGroup);

    // α7-8: Breathing Inner-Space Sphere (膨張・収縮 -> 凝縮化して ψ1-2 へ!)
    this.alphaSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 28, 20),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', wireframe: true, transparent: true, opacity: 0.42 })
    );
    this.alphaGroup.add(this.alphaSphere);

    this.alphaBadge = makeBadge('α1-2 負荷と対化：相反する2つの力が引き合う', {
      w: 1.65, h: 0.22, color: '#38bdf8', bg: 'rgba(10,16,30,0.9)', border: '#38bdf8', fontSize: 28,
    });
    this.alphaBadge.position.set(0, 1.38, 0);
    this.alphaGroup.add(this.alphaBadge);
  }

  _buildOmegaNested() {
    const assets = this.app.assets;
    this.omegaRoot = new THREE.Group();
    this.omegaRoot.position.set(0, 1.48, -2.6);
    this.group.add(this.omegaRoot);

    this.omegaZoomNode = new THREE.Group();
    this.omegaRoot.add(this.omegaZoomNode);

    // Layer 1 (Town sitting directly ON the curved surface of Earth!)
    const town = new THREE.Group();
    for (const [k, x, z, sc] of [['house', -2.2, 0, 0.45], ['apple_tree', 2.0, 0.8, 0.8], ['lighthouse', 0, -2.4, 0.45], ['clock_tower', -3.6, -2.2, 0.4]]) {
      const m = assets.spawn(k);
      m.scale.setScalar(sc);
      m.position.set(x, 0, z);
      town.add(m);
    }
    this.omegaZoomNode.add(town);

    // Layer 2 (Earth literally containing the Town on its north pole!)
    const R = 24;
    this.omEarth = new THREE.Mesh(
      new THREE.SphereGeometry(R, 40, 30),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 })
    );
    this.omEarth.position.set(0, -R, 0);
    const eWire = new THREE.Mesh(
      new THREE.SphereGeometry(R + 0.3, 28, 20),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', wireframe: true, transparent: true, opacity: 0.28 })
    );
    this.omEarth.add(eWire);
    this.omegaZoomNode.add(this.omEarth);

    // Layer 3 (Solar System containing Earth!)
    const sun = new THREE.Mesh(new THREE.SphereGeometry(22, 28, 20), new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
    sun.position.set(140, -R, -60);
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(152, 1.5, 10, 96).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.5 })
    );
    orbit.position.copy(sun.position);
    this.omegaZoomNode.add(sun, orbit);

    // Layer 4 (Milky Way Galaxy containing Solar System!)
    const GN = 480;
    const gPos = new Float32Array(GN * 3);
    for (let i = 0; i < GN; i++) {
      const arm = i % 3;
      const rad = 160 + (i / GN) * 1900;
      const ang = rad * 0.003 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.5;
      gPos[i * 3] = Math.cos(ang) * rad + 140;
      gPos[i * 3 + 1] = (Math.random() - 0.5) * 160 - R;
      gPos[i * 3 + 2] = Math.sin(ang) * rad - 60;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    this.omGalaxy = new THREE.Points(gGeo, new THREE.PointsMaterial({ color: '#fef08a', size: 0.08, sizeAttenuation: false }));
    this.omegaZoomNode.add(this.omGalaxy);
  }

  _buildPhi() {
    const assets = this.app.assets;
    this.phiGroup = new THREE.Group();
    this.phiGroup.position.set(0, 1.48, -2.5);
    this.group.add(this.phiGroup);

    this.phiTorusOuter = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.42, 24, 64),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.35 })
    );
    this.phiTorusOuter.rotation.x = Math.PI / 2;
    this.phiTorusInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.26, 20, 48),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.5 })
    );
    this.phiTorusInner.rotation.x = Math.PI / 2;
    this.phiCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    this.phiGroup.add(this.phiTorusOuter, this.phiTorusInner, this.phiCore);

    this.phiBlooms = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m = i % 2 === 0 ? assets.spawn('apple') : new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      if (i % 2 === 0) m.scale.setScalar(0.35);
      this.phiGroup.add(m);
      this.phiBlooms.push({ mesh: m, a });
    }
  }

  // k: 0..1, how far the picture has unfolded
  update(dt, t, k) {
    const id = this.id;
    if (id === 'alpha') {
      this.alphaLineGroup.rotation.z = k * Math.PI * 0.5 + Math.sin(t * 1.5) * 0.08;
      const orthoVis = THREE.MathUtils.smoothstep(k, 0.22, 0.58);
      this.alphaOrthoGroup.scale.setScalar(Math.max(0.01, orthoVis));
      this.alphaOrthoGroup.visible = orthoVis > 0.02;
      this.alphaOrthoGroup.rotation.y = t * 0.7;
      this.alphaOrthoGroup.rotation.x = t * 0.4;

      const sphVis = THREE.MathUtils.smoothstep(k, 0.62, 0.95);
      const pulse = 1 + Math.sin(t * 2.8) * 0.16;
      this.alphaSphere.scale.setScalar(Math.max(0.01, sphVis * pulse));
      this.alphaSphere.visible = sphVis > 0.02;

      const lv = k < 0.35 ? 0 : k < 0.72 ? 1 : 2;
      if (lv !== this._lastAlphaLv) {
        this._lastAlphaLv = lv;
        const txts = ['α1-2 負荷と対化：相反する2つの力が引き合う', 'α5-6 直交回転：90°ひねって新しい次元が誕生！', 'α7-8 膨張・収縮：空間の器が脈打ち ψ1-2 へ凝縮'];
        this.alphaBadge.userData.updateText(txts[lv], lv === 2 ? '#fbbf24' : '#38bdf8', 'rgba(10,16,30,0.9)', lv === 2 ? '#fbbf24' : '#38bdf8');
      }
    } else if (id === 'omega') {
      // Seamless logarithmic containment zoom (Town -> Earth -> Solar System -> Galaxy)
      const sc = Math.pow(0.0014, k);
      this.omegaZoomNode.scale.setScalar(sc);
      this.omegaZoomNode.position.y = THREE.MathUtils.lerp(-1.1, 0.25, k);
      this.omEarth.rotation.y = t * 0.05;
      this.omGalaxy.rotation.y = t * 0.05;
    } else if (id === 'phi') {
      const breath = 0.5 + 0.5 * Math.sin(t * 0.9);
      this.phiTorusOuter.scale.setScalar(0.28 + breath * 1.18);
      this.phiTorusOuter.rotation.z = t * 0.35;
      this.phiTorusInner.scale.setScalar(0.35 + (1 - breath * 0.45) * 0.95);
      this.phiTorusInner.rotation.z = -t * 0.55;
      this.phiCore.scale.setScalar(0.75 + (1 - breath) * 0.9);
      for (const b of this.phiBlooms) {
        const r = 0.25 + breath * 1.65;
        const ang = b.a + t * 0.4;
        b.mesh.position.set(Math.cos(ang) * r, Math.sin(ang * 2 + t) * 0.25 * breath, Math.sin(ang) * r);
        b.mesh.scale.setScalar(Math.max(0.01, breath * 0.45));
      }
    }
  }
}
