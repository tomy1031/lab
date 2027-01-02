// js/entities/residents.js — 9 original plush 3D residents (with 3D multi-shell fur, catchlight eyes,
// held props & bilingual JA/EN speech bubbles) + 6 ambient fluffy farm animals (3 sheep, 1 pastel cow, 2 baby chicks!).
import * as THREE from 'three';
import { RESIDENTS_DATA } from '../core/constants.js';
import { L } from '../core/i18n.js';
import { applyPlushFresnel } from '../world/textures.js';

const DETAIL = 13, DETAIL_OUT = 16; // metres: residents further away use their coarser twin

function makeSpeechSprite(text, name) {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 172;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(255, 250, 246, 0.95)';
  ctx.strokeStyle = '#8ED0F9';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(12, 12, 536, 134, 32);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FF9AC0';
  ctx.beginPath();
  ctx.roundRect(30, 22, 236, 32, 16);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 18px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 148, 38);

  // Word/char wrap up to 2 clean lines (handles both JA and EN cleanly!)
  ctx.fillStyle = '#4B3E59';
  ctx.font = 'bold 21px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  const maxWidth = 492;
  let line1 = '';
  let line2 = '';
  const isLatin = /^[\x00-\x7F\s.,!?'"~-]+$/.test(text);
  if (isLatin) {
    const words = text.split(' ');
    for (const w of words) {
      const test = line1 ? `${line1} ${w}` : w;
      if (!line2 && ctx.measureText(test).width <= maxWidth) line1 = test;
      else line2 = line2 ? `${line2} ${w}` : w;
    }
  } else {
    for (const ch of text) {
      if (!line2 && ctx.measureText(line1 + ch).width <= maxWidth) line1 += ch;
      else line2 += ch;
    }
  }
  ctx.fillText(line1, 32, 82);
  if (line2) ctx.fillText(line2.slice(0, 46), 32, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.85, 0.88, 1);
  return sp;
}

export class ResidentManager {
  constructor(scene, worldRenderer) {
    this.scene = scene;
    this.worldRenderer = worldRenderer;
    this.kit = worldRenderer.kit;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.residents = [];
    this.ambientAnimals = [];
    this._t = 0;

    for (const data of RESIDENTS_DATA) {
      this.residents.push(this._spawnResident(data));
    }
    this._spawnAmbientAnimals();
  }

  // Clean, smooth, silky-velvet plush shader (zero gritty felt noise or speckled fur dots!)
  _plushMat(color) {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.82,
      metalness: 0.0,
    });
    return applyPlushFresnel(m, '#FFF9FC', 2.35, 0.36);
  }

  _addCuteFace(parent, eyeY, eyeZ, isBeak = false) {
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#382940', roughness: 0.12, metalness: 0.08 });
    const glintMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const cheekMat = new THREE.MeshBasicMaterial({ color: '#FFAFCD' });

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), eyeMat);
      eye.position.set(side * 0.138, eyeY, eyeZ);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), glintMat);
      glint.position.set(side * 0.138 + 0.017, eyeY + 0.019, eyeZ + 0.045);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), cheekMat);
      cheek.scale.set(1.25, 0.65, 0.32);
      cheek.position.set(side * 0.22, eyeY - 0.072, eyeZ - 0.008);
      parent.add(eye, glint, cheek);
    }

    if (!isBeak) {
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), eyeMat);
      nose.scale.set(1.2, 0.85, 0.8);
      nose.position.set(0, eyeY - 0.06, eyeZ + 0.09);
      parent.add(nose);
    }
  }

  _spawnResident(data) {
    const g = new THREE.Group();
    g.position.set(data.home.x, data.home.y, data.home.z);

    const primary = this._plushMat(data.primaryColor);
    const accent = this._plushMat(data.accentColor);
    const outfit = this._plushMat(data.outfitColor);
    const woodMat = new THREE.MeshStandardMaterial({ color: '#C69060', roughness: 0.8 });

    const bodyGroup = new THREE.Group();
    g.add(bodyGroup);

    const furParts = [];

    if (data.species === 'bear') {
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.44, 22, 16), primary);
      torso.scale.set(1.0, 1.05, 0.96); torso.position.y = 0.48;
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.44, 18, 1, false, -0.95, 1.9), outfit);
      apron.position.set(0, 0.46, 0.15);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.24), new THREE.MeshStandardMaterial({ color: '#9D7B5E', roughness: 0.85 }));
      pack.position.set(0, 0.54, -0.38);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18), primary);
      head.position.y = 1.06;
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), accent);
      snout.scale.set(1.2, 0.88, 0.85); snout.position.set(0, 0.98, 0.34);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), primary); ear.position.set(s * 0.29, 1.38, 0);
        const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), accent); earIn.position.set(s * 0.29, 1.38, 0.08);
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), primary); paw.position.set(s * 0.44, 0.58, 0.14);
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), primary); foot.scale.set(0.95, 0.72, 1.25); foot.position.set(s * 0.2, 0.11, 0.08);
        bodyGroup.add(ear, earIn, paw, foot);
      }
      const hStick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.34, 6), woodMat);
      hStick.position.set(0.48, 0.72, 0.24); hStick.rotation.x = 0.35;
      const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.2), new THREE.MeshStandardMaterial({ color: '#9ED6FF', roughness: 0.45 }));
      hHead.position.set(0.48, 0.86, 0.3);
      bodyGroup.add(torso, apron, pack, head, snout, hStick, hHead);
      this._addCuteFace(bodyGroup, 1.08, 0.35, false);
    } else if (data.species === 'sheep') {
      const woolPuffs = [
        [0, 0.52, 0, 0.46], [-0.28, 0.58, 0.1, 0.3], [0.28, 0.58, 0.1, 0.3],
        [0, 0.58, -0.26, 0.32], [0, 1.38, 0, 0.28], [-0.18, 1.32, 0.08, 0.2], [0.18, 1.32, 0.08, 0.2],
      ];
      woolPuffs.forEach(([px, py, pz, r], idx) => {
        const p = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), primary);
        p.position.set(px, py, pz);
        bodyGroup.add(p);
        if (idx === 0 || idx === 4) furParts.push([p, data.primaryColor]);
      });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), this._plushMat('#FFEBD9'));
      head.position.set(0, 1.02, 0.08);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 8, 18), outfit);
      scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.8;
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), accent);
      flower.position.set(0.2, 1.42, 0.2);
      const earL = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), accent); earL.scale.set(1.35, 0.65, 0.65); earL.position.set(-0.36, 1.06, 0.05);
      const earR = earL.clone(); earR.position.x = 0.36;
      const canMat = new THREE.MeshStandardMaterial({ color: '#7BC4F6', roughness: 0.45 });
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10), canMat);
      can.position.set(0.46, 0.5, 0.24);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 6), canMat);
      spout.rotation.x = 1.05; spout.position.set(0.46, 0.56, 0.4);
      bodyGroup.add(head, scarf, flower, earL, earR, can, spout);
      this._addCuteFace(bodyGroup, 1.04, 0.4, false);
    } else if (data.species === 'chick') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), primary);
      body.scale.set(1.04, 1.08, 1.02); body.position.y = 0.45;
      furParts.push([body, data.primaryColor]);
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), primary); tuft.position.set(0, 0.88, 0.02);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.17, 6), new THREE.MeshStandardMaterial({ color: '#FF9E52', roughness: 0.6 }));
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.54, 0.4);
      const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), primary); wingL.scale.set(0.58, 1.12, 0.92); wingL.position.set(-0.38, 0.45, 0);
      const wingR = wingL.clone(); wingR.position.x = 0.38;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.13, 12), outfit); cap.position.set(0, 0.84, 0);
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.12), outfit); bag.position.set(0.3, 0.36, 0.16);
      const letter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.04), new THREE.MeshStandardMaterial({ color: '#FFFFFF' }));
      letter.position.set(-0.34, 0.46, 0.24); letter.rotation.y = 0.35;
      bodyGroup.add(body, tuft, beak, wingL, wingR, cap, bag, letter);
      this._addCuteFace(bodyGroup, 0.59, 0.36, true);
    } else if (data.species === 'bunny') {
      // ミミ — Fluffy Lop-Ear Plush Bunny Baker carrying a pastel plush block!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), primary); torso.position.y = 0.44;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), primary); head.scale.set(1.12, 0.94, 0.98); head.position.y = 1.0;
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.38, 12, 1, false, -0.95, 1.9), outfit); apron.position.set(0, 0.42, 0.14);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), primary); tail.position.set(0, 0.28, -0.4);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), primary);
        ear.scale.set(0.85, 1.85, 0.65);
        ear.position.set(s * 0.48, 0.92, -0.02);
        ear.rotation.z = s * 0.55;
        furParts.push([ear, data.primaryColor]);
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), primary); paw.position.set(s * 0.28, 0.5, 0.34);
        bodyGroup.add(ear, paw);
      }
      // Cute pastel block carried in paws (matching image_4.png!)
      const heldCube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.34), this._plushMat('#9BD8FF'));
      heldCube.position.set(0, 0.54, 0.44);
      bodyGroup.add(torso, head, apron, tail, heldCube);
      this._addCuteFace(bodyGroup, 1.01, 0.38, false);
    } else if (data.species === 'alpaca') {
      // モコ — Tall Fluffy Alpaca Tailor with lavender ribbon scarf!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), primary); torso.scale.set(0.95, 1.0, 1.25); torso.position.y = 0.5;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.72, 10), primary); neck.position.set(0, 0.98, 0.18);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), primary); head.position.set(0, 1.4, 0.24);
      const topFluff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), accent); topFluff.position.set(0, 1.66, 0.22);
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 8, 16), outfit); scarf.rotation.x = Math.PI / 2; scarf.position.set(0, 1.08, 0.2);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), primary); ear.position.set(s * 0.16, 1.72, 0.18);
        bodyGroup.add(ear);
      }
      bodyGroup.add(torso, neck, head, topFluff, scarf);
      this._addCuteFace(bodyGroup, 1.42, 0.54, false);
    } else if (data.species === 'owl') {
      // ポポ — Plump Lavender Plush Owl Stargazer with golden star-wizard hat!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), primary); body.scale.set(1.04, 1.15, 0.96); body.position.y = 0.56;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), accent); belly.position.set(0, 0.52, 0.25);
      furParts.push([body, data.primaryColor]);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#FFD466' }));
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.72, 0.44);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.06, 14), outfit); brim.position.y = 1.06;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 10), new THREE.MeshStandardMaterial({ color: '#7A74C8', roughness: 0.7 }));
      cone.position.y = 1.35; cone.rotation.z = -0.15;
      bodyGroup.add(body, belly, beak, brim, cone);
      this._addCuteFace(bodyGroup, 0.8, 0.4, true);
    } else if (data.species === 'puppy') {
      // チャイ — Warm Caramel Puppy Miller with floppy ears & sky neckerchief!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), primary); torso.position.y = 0.44;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), primary); head.position.y = 0.98;
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), accent); snout.position.set(0, 0.9, 0.34);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.08, 8, 16), outfit); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.72;
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), primary); tail.scale.set(0.7, 1.3, 0.7); tail.position.set(0, 0.45, -0.44); tail.rotation.x = -0.6;
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshStandardMaterial({ color: '#B8845A', roughness: 0.88 }));
        ear.scale.set(0.75, 1.45, 0.65); ear.position.set(s * 0.36, 0.95, 0.02); ear.rotation.z = s * 0.25;
        bodyGroup.add(ear);
      }
      bodyGroup.add(torso, head, snout, scarf, tail);
      this._addCuteFace(bodyGroup, 1.0, 0.34, false);
    } else if (data.species === 'cat') {
      // ルナ — Snowy Plush Cat Castle Guide with golden crown & pastel cape!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), primary); torso.position.y = 0.44;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), primary); head.position.y = 0.98;
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      const cape = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.56, 10, 1, true, 1.2, 3.8), outfit); cape.position.set(0, 0.5, -0.08);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#FFE26A', emissive: '#FFCA45', emissiveIntensity: 0.55, roughness: 0.25 }));
      crown.position.y = 1.42;
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 6), primary); ear.position.set(s * 0.22, 1.32, 0); ear.rotation.z = -s * 0.18;
        const earIn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 6), accent); earIn.position.set(s * 0.22, 1.31, 0.06); earIn.rotation.z = -s * 0.18;
        bodyGroup.add(ear, earIn);
      }
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.58, 8), primary);
      tail.position.set(0, 0.46, -0.44); tail.rotation.x = -0.7;
      bodyGroup.add(torso, head, cape, crown, tail);
      this._addCuteFace(bodyGroup, 0.99, 0.34, false);
    } else if (data.species === 'squirrel') {
      // モモ — Fluffy Peach-Orchard Squirrel with giant curling plush tail!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), primary); torso.position.y = 0.44;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), accent); belly.position.set(0, 0.44, 0.2);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 14, 12), primary); head.position.y = 0.98;
      const tail1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), primary); tail1.scale.set(0.85, 1.35, 0.95); tail1.position.set(0, 0.56, -0.46);
      const tail2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), accent); tail2.position.set(0, 0.92, -0.52);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.075, 8, 16), outfit); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.72;
      furParts.push([torso, data.primaryColor], [head, data.primaryColor], [tail1, data.primaryColor]);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), primary); ear.scale.set(0.8, 1.35, 0.6); ear.position.set(s * 0.24, 1.34, 0);
        bodyGroup.add(ear);
      }
      const peach = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), this._plushMat('#FFB09E')); peach.position.set(0.32, 0.54, 0.3);
      bodyGroup.add(torso, belly, head, tail1, tail2, scarf, peach);
      this._addCuteFace(bodyGroup, 0.99, 0.34, false);
    } else if (data.species === 'capybara') {
      // ユズ — Chill Spa Capybara with a fresh golden yuzu perched on its head!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), primary); torso.scale.set(1.06, 0.96, 1.18); torso.position.y = 0.46;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), primary); head.scale.set(1.0, 0.92, 1.18); head.position.set(0, 0.98, 0.12);
      const towel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.36), outfit); towel.position.set(0, 1.34, 0.08);
      const yuzu = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: '#FFE054', roughness: 0.45 })); yuzu.position.set(0, 1.48, 0.08);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshStandardMaterial({ color: '#7ED25A' })); leaf.scale.set(1.8, 0.5, 0.8); leaf.position.set(0.1, 1.58, 0.08);
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), primary); ear.position.set(s * 0.28, 1.24, -0.04);
        bodyGroup.add(ear);
      }
      bodyGroup.add(torso, head, towel, yuzu, leaf);
      this._addCuteFace(bodyGroup, 1.0, 0.52, false);
    } else if (data.species === 'bird') {
      // リリ — Sky-Blue Songbird Musician with musical crest & golden bow!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), primary); body.scale.set(1.02, 1.12, 1.0); body.position.y = 0.48;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), accent); belly.position.set(0, 0.44, 0.22);
      furParts.push([body, data.primaryColor]);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), new THREE.MeshStandardMaterial({ color: '#FFB85C', roughness: 0.5 }));
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.62, 0.42);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), outfit); crest.position.set(0, 1.0, -0.02); crest.rotation.x = -0.25;
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), outfit); bow.position.set(0, 0.28, 0.36);
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), primary); wing.scale.set(0.55, 1.15, 0.95); wing.position.set(s * 0.41, 0.5, 0);
        bodyGroup.add(wing);
      }
      bodyGroup.add(body, belly, beak, crest, bow);
      this._addCuteFace(bodyGroup, 0.66, 0.38, true);
    } else if (data.species === 'penguin') {
      // ソラ — Plump Penguin Airship Captain with aviator cap & rosy scarf!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), primary); body.scale.set(1.0, 1.18, 0.96); body.position.y = 0.54;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), accent); belly.scale.set(0.92, 1.08, 0.72); belly.position.set(0, 0.5, 0.22);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), primary); head.position.y = 1.08;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.16, 12), new THREE.MeshStandardMaterial({ color: '#FFF4E6', roughness: 0.6 })); cap.position.y = 1.42;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 6), new THREE.MeshStandardMaterial({ color: '#FFA44F', roughness: 0.5 }));
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.02, 0.38);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 8, 16), outfit); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.84;
      furParts.push([body, data.primaryColor], [head, data.primaryColor]);
      for (const s of [-1, 1]) {
        const flipper = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), primary); flipper.scale.set(0.48, 1.4, 0.85); flipper.position.set(s * 0.44, 0.56, 0.02); flipper.rotation.z = s * 0.22;
        bodyGroup.add(flipper);
      }
      bodyGroup.add(body, belly, head, cap, beak, scarf);
      this._addCuteFace(bodyGroup, 1.1, 0.32, true);
    } else if (data.species === 'kitten') {
      // ミルク — Pastel Kitten Patissier with tall white chef toque & frosting apron!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), primary); torso.position.y = 0.44;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), primary); head.position.y = 0.98;
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.38, 12, 1, false, -0.95, 1.9), outfit); apron.position.set(0, 0.44, 0.14);
      const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.2, 12), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 })); hatBase.position.y = 1.38;
      const hatPuff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 })); hatPuff.position.y = 1.56;
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 6), primary); ear.position.set(s * 0.24, 1.32, 0); ear.rotation.z = -s * 0.22;
        const earIn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.15, 6), accent); earIn.position.set(s * 0.24, 1.31, 0.06); earIn.rotation.z = -s * 0.22;
        bodyGroup.add(ear, earIn);
      }
      bodyGroup.add(torso, head, apron, hatBase, hatPuff);
      this._addCuteFace(bodyGroup, 1.0, 0.35, false);
    } else if (data.species === 'polarbear') {
      // ハク — Gentle Snowy Polar Bear Librarian with round glasses & storybook!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), primary); torso.scale.set(1.02, 1.08, 0.98); torso.position.y = 0.5;
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.46, 12, 1, false, -1.0, 2.0), outfit); vest.position.set(0, 0.48, 0.12);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.41, 14, 12), primary); head.position.y = 1.1;
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), accent); snout.scale.set(1.18, 0.85, 0.85); snout.position.set(0, 1.02, 0.36);
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.08), new THREE.MeshStandardMaterial({ color: '#FF9EC4', roughness: 0.65 })); book.position.set(0.4, 0.64, 0.32); book.rotation.y = -0.35;
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), primary); ear.position.set(s * 0.29, 1.42, 0);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 14), new THREE.MeshStandardMaterial({ color: '#D8A852', roughness: 0.3 })); rim.position.set(s * 0.135, 1.12, 0.41);
        bodyGroup.add(ear, rim);
      }
      bodyGroup.add(torso, vest, head, snout, book);
      this._addCuteFace(bodyGroup, 1.12, 0.36, false);
    } else if (data.species === 'hedgehog') {
      // トト — Round Plush Hedgehog Toymaker with soft cocoa quill hood & golden wrench!
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.41, 14, 12), accent); torso.position.y = 0.45;
      const quills = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), primary); quills.position.set(0, 0.66, -0.18);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 14, 12), accent); head.position.set(0, 0.96, 0.08);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), primary); cap.position.set(0, 1.02, -0.02); cap.rotation.x = -0.35;
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.08, 8, 16), outfit); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.72;
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12), new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.35 })); gear.position.set(0.42, 0.58, 0.25);
      furParts.push([quills, data.primaryColor], [torso, data.accentColor]);
      bodyGroup.add(torso, quills, head, cap, scarf, gear);
      this._addCuteFace(bodyGroup, 0.98, 0.42, false);
    } else {
      // コンタ — Fluffy Fox Explorer with goggles & crystal pickaxe
      const torso = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), primary); torso.position.y = 0.46;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), accent); belly.position.set(0, 0.44, 0.21);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 14, 12), primary); head.position.y = 1.02;
      furParts.push([torso, data.primaryColor], [head, data.primaryColor]);
      const earL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.35, 7), primary); earL.position.set(-0.23, 1.4, 0); earL.rotation.z = 0.22;
      const earR = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.35, 7), primary); earR.position.set(0.23, 1.4, 0); earR.rotation.z = -0.22;
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), primary); tail.scale.set(0.85, 0.9, 1.75); tail.position.set(0, 0.36, -0.45);
      const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), accent); tailTip.position.set(0, 0.38, -0.78);
      const goggles = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 18), new THREE.MeshStandardMaterial({ color: '#C69060', roughness: 0.6 }));
      goggles.rotation.x = Math.PI / 2; goggles.position.set(0, 1.2, 0.04);
      const lensMat = new THREE.MeshStandardMaterial({ color: '#9BE8FF', emissive: '#58C4FF', emissiveIntensity: 0.35, roughness: 0.15 });
      const lL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), lensMat); lL.rotation.x = Math.PI / 2; lL.position.set(-0.11, 1.22, 0.32);
      const lR = lL.clone(); lR.position.x = 0.11;
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.08, 8, 18), outfit); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.74;
      const pStick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.5, 6), woodMat);
      pStick.position.set(0.45, 0.66, 0.24); pStick.rotation.x = 0.3;
      const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.1), new THREE.MeshStandardMaterial({ color: '#8AEFFF', emissive: '#38B8FF', emissiveIntensity: 0.45 }));
      pHead.position.set(0.45, 0.88, 0.31);
      bodyGroup.add(torso, belly, head, earL, earR, tail, tailTip, goggles, lL, lR, scarf, pStick, pHead);
      this._addCuteFace(bodyGroup, 1.03, 0.34, false);
    }

    // The whole body is one mesh now; it still breathes, bounces and turns as before.
    const body = this.kit.bake(bodyGroup);
    const full = body.geometry, low = this.kit.weld(this.kit.collect(bodyGroup, { low: true }));
    g.remove(bodyGroup);
    g.add(body);
    this.worldRenderer.groundShadows.add(data.home.x, data.home.y, data.home.z, 0.72);
    this.group.add(g);

    return {
      data,
      group: g,
      bodyGroup: body,
      full,
      low,
      speechSprite: null,
      speechTimer: 0,
      happyBounce: 0,
      greetIdx: 0,
    };
  }

  /** Spawn 14 adorable ambient plush animals across the 16 floating sky islands! */
  _spawnAmbientAnimals() {
    const herd = (g, spots, r, hop = false) => {
      const mesh = new THREE.InstancedMesh(this.kit.weld(this.kit.collect(g)), this.kit.material, spots.length);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      spots.forEach((s, i) => this.ambientAnimals.push({ mesh, i, x: s.x, y: s.y, z: s.z, r, shadow: this.worldRenderer.groundShadows.add(s.x, s.y, s.z, r), phase: s.phase, hop }));
    };
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#382940', roughness: 0.3 }), cheekMat = new THREE.MeshStandardMaterial({ color: '#FFB6CE', roughness: 0.9 });
    const eyes = (g, x, y, z, r) => {
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), eyeMat); e.position.set(s * x, y, z);
        const c = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 8, 6), cheekMat); c.scale.z = 0.4; c.position.set(s * x * 1.45, y - r * 1.9, z - r * 0.6);
        g.add(e, c);
      }
    };
    const woolMat = this._plushMat('#FFF9F4');
    const faceMat = this._plushMat('#FFEBD9');
    const legMat = new THREE.MeshStandardMaterial({ color: '#D6B094', roughness: 0.85 });

    // 7 Fluffy Grazing Sheep across Village, Meadow, Windmill, Orchard, Rainbow & Sanctuary
    const sheepSpots = [
      { x: 6.8, y: 1.0, z: 7.2, phase: 0 },
      { x: 8.6, y: 1.0, z: 1.8, phase: 2.3 },
      { x: -16.0, y: 3.0, z: 19.5, phase: 4.1 },
      { x: 22.0, y: 1.0, z: -4.2, phase: 1.5 },
      { x: 43.2, y: 2.0, z: -5.2, phase: 3.6 },
      { x: -5.5, y: 10.0, z: -51.5, phase: 0.8 },
      { x: -2.2, y: 10.0, z: -51.0, phase: 5.0 },
    ];
    {
      const g = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), woolMat); b1.scale.set(1.05, 0.92, 1.25); b1.position.y = 0.46;
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), woolMat); b2.position.set(-0.2, 0.5, 0.1);
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), woolMat); b3.position.set(0.2, 0.5, -0.1);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), faceMat); head.position.set(0, 0.58, 0.42);
      for (const [lx, lz] of [[-0.16, -0.2], [0.16, -0.2], [-0.16, 0.2], [0.16, 0.2]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.26, 8), legMat); leg.position.set(lx, 0.13, lz); g.add(leg);
      }
      g.add(b1, b2, b3, head);
      eyes(g, 0.095, 0.62, 0.61, 0.033);
      herd(g, sheepSpots, 0.66);
    }

    // 2 Cute Pastel Spotted Cows (Starter Village Farm & Windmill Hill)
    const cowSpots = [
      { x: 3.2, y: 1.0, z: 4.6, phase: 1.2 },
      { x: -19.5, y: 3.0, z: 16.5, phase: 3.9 },
    ];
    {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), woolMat); body.scale.set(0.95, 0.92, 1.38); body.position.y = 0.54;
      const spotMat = new THREE.MeshStandardMaterial({ color: '#9E858C', roughness: 0.85 });
      const sp1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), spotMat); sp1.position.set(0.32, 0.58, 0.08);
      const sp2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), spotMat); sp2.position.set(-0.3, 0.52, -0.2);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), woolMat); head.position.set(0, 0.72, 0.62);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this._plushMat('#FFD4E2')); snout.scale.set(1.25, 0.8, 0.75); snout.position.set(0, 0.64, 0.86);
      const hornMat = new THREE.MeshStandardMaterial({ color: '#FFE08A', roughness: 0.6 });
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 8), hornMat); horn.position.set(side * 0.16, 0.98, 0.58); horn.rotation.z = -side * 0.25;
        g.add(horn);
      }
      for (const [lx, lz] of [[-0.22, -0.28], [0.22, -0.28], [-0.22, 0.28], [0.22, 0.28]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.3, 8), spotMat); leg.position.set(lx, 0.15, lz); g.add(leg);
      }
      g.add(body, sp1, sp2, head, snout);
      eyes(g, 0.13, 0.79, 0.85, 0.036);
      herd(g, cowSpots, 0.82);
    }

    // 5 Hopping Baby Chicks across Village, Meadow, Music Isle, Bakery & Library!
    const chickMat = this._plushMat('#FFE46B');
    const chickSpots = [
      { x: -1.4, y: 1.0, z: 5.5, phase: 0.6 },
      { x: 22.8, y: 1.0, z: 0.8, phase: 3.1 },
      { x: -1.5, y: 4.0, z: 32.2, phase: 1.9 },
      { x: -35.8, y: 5.0, z: -26.5, phase: 4.4 },
      { x: 40.5, y: 4.0, z: 19.5, phase: 2.7 },
    ];
    {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), chickMat); b.position.y = 0.24;
      const bk = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 6), new THREE.MeshStandardMaterial({ color: '#FF9E52' }));
      bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.26, 0.24);
      g.add(b, bk);
      eyes(g, 0.085, 0.3, 0.195, 0.025);
      herd(g, chickSpots, 0.32, true);
    }
  }

  raycast(origin, dir, maxDist = 7.5) {
    const l = Math.hypot(dir.x, dir.y, dir.z) || 1, dx = dir.x / l, dy = dir.y / l, dz = dir.z / l;
    let hit = null, bestDist = maxDist;
    for (const r of this.residents) {
      const p = r.group.position, ox = p.x - origin.x, oy = p.y + 0.78 - origin.y, oz = p.z - origin.z;
      const tca = ox * dx + oy * dy + oz * dz;
      if (tca < 0.1 || tca > bestDist) continue;
      if (ox * ox + oy * oy + oz * oz - tca * tca <= 0.76 * 0.76) { bestDist = tca; hit = r; }
    }
    return hit && { resident: hit, dist: bestDist };
  }

  interact(resident, lang = 'ja', customLine = null) {
    const lines = lang === 'en' && resident.data.greetingsEn ? resident.data.greetingsEn : resident.data.greetings;
    const line = customLine || lines[resident.greetIdx % lines.length];
    resident.greetIdx += 1;
    resident.happyBounce = 1.0;

    if (resident.speechSprite) {
      resident.group.remove(resident.speechSprite);
      resident.speechSprite.material.map.dispose();
      resident.speechSprite.material.dispose();
    }
    const rName = L(resident.data, 'name', lang);
    const rRole = L(resident.data, 'role', lang);
    const sp = makeSpeechSprite(line, `${rName} (${rRole})`);
    sp.position.set(0, resident.data.species === 'chick' ? 1.6 : resident.data.species === 'alpaca' ? 2.45 : 2.2, 0);
    resident.group.add(sp);
    resident.speechSprite = sp;
    resident.speechTimer = 6.5;

    if (this.worldRenderer) {
      const p = resident.group.position;
      this.worldRenderer.spawnBurst(p.x, p.y + 1.3, p.z, '#FF9EC7', 8, 'heart');
    }
    return { id: resident.data.id, name: rName, role: rRole, line };
  }

  /** Top of a resident's head, for the story bubble that hangs over it. */
  headOf(id) {
    const r = this.residents.find((x) => x.data.id === id);
    if (!r) return null;
    const v = this._head || (this._head = new THREE.Vector3());
    return v.copy(r.group.position).setY(r.group.position.y + (r.data.species === 'chick' ? 1.05 : r.data.species === 'alpaca' ? 1.95 : 1.6));
  }

  /** Drop the little greeting bubble: this friend is about to tell a longer story. */
  hush(id) {
    const r = this.residents.find((x) => x.data.id === id);
    if (r?.speechSprite) r.speechTimer = 0.01;
  }

  _makeNameBadge(label, isQuestTarget = false) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 72;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 72);
    ctx.fillStyle = isQuestTarget ? 'rgba(255, 245, 206, 0.96)' : 'rgba(255, 250, 246, 0.88)';
    ctx.strokeStyle = isQuestTarget ? '#F6B83B' : '#9AD4FA';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 44, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isQuestTarget ? '#7C4800' : '#433556';
    ctx.font = 'bold 22px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isQuestTarget ? `★ ${label} !` : label, 128, 37);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
    sp.scale.set(isQuestTarget ? 0.92 : 0.76, isQuestTarget ? 0.26 : 0.22, 1);
    return sp;
  }

  setActiveQuestResident(residentId, lang = 'ja') {
    this._activeQuestResidentId = residentId || null;
    this._badgeLang = lang;
    for (const r of this.residents) {
      if (r.nameBadge) {
        r.group.remove(r.nameBadge);
        r.nameBadge.material.map.dispose();
        r.nameBadge.material.dispose();
        r.nameBadge = null;
      }
      const isTarget = r.data.id === this._activeQuestResidentId;
      const sp = this._makeNameBadge(L(r.data, 'name', lang), isTarget);
      const baseY = r.data.species === 'chick' ? 1.25 : r.data.species === 'alpaca' ? 2.05 : 1.78;
      sp.position.set(0, baseY, 0);
      sp.userData.baseY = baseY;
      sp.userData.isTarget = isTarget;
      r.group.add(sp);
      r.nameBadge = sp;
    }
  }

  update(dt, playerPos) {
    this._t += dt;
    for (let i = 0; i < this.residents.length; i++) {
      const r = this.residents[i];
      const breath = Math.sin(this._t * 2.4 + i * 1.4) * 0.032;
      r.bodyGroup.scale.set(1 - breath * 0.5, 1 + breath, 1 - breath * 0.5);

      if (r.happyBounce > 0) {
        r.happyBounce = Math.max(0, r.happyBounce - dt * 1.8);
        r.bodyGroup.position.y = Math.abs(Math.sin(r.happyBounce * Math.PI * 2)) * 0.45;
      } else {
        r.bodyGroup.position.y = 0;
      }

      let dist = 99;
      if (playerPos) {
        const dx = playerPos.x - r.group.position.x;
        const dz = playerPos.z - r.group.position.z;
        dist = Math.hypot(dx, dz);
        const geo = dist < (r.bodyGroup.geometry === r.full ? DETAIL_OUT : DETAIL) ? r.full : r.low;
        if (geo !== r.bodyGroup.geometry) r.bodyGroup.geometry = geo;
        if (dist < 11) {
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - r.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          r.group.rotation.y += diff * Math.min(1, dt * 4.0);
        }
      }

      if (r.nameBadge) {
        const isTarget = !!r.nameBadge.userData.isTarget;
        const show = !r.speechSprite && (isTarget ? dist < 34 : dist < 12);
        r.nameBadge.visible = show && this.talking !== r.data.id;
        if (show) {
          const bob = isTarget ? Math.sin(this._t * 4.2) * 0.1 : 0;
          r.nameBadge.position.y = r.nameBadge.userData.baseY + bob;
        }
      }

      if (r.speechTimer > 0) {
        r.speechTimer -= dt;
        if (r.speechSprite) r.speechSprite.material.opacity = Math.min(1, r.speechTimer * 1.5);
        if (r.speechTimer <= 0 && r.speechSprite) {
          r.group.remove(r.speechSprite);
          r.speechSprite.material.map.dispose();
          r.speechSprite.material.dispose();
          r.speechSprite = null;
        }
      }
    }

    const m = this._m || (this._m = new THREE.Matrix4());
    for (const s of this.ambientAnimals) {
      const a = this._t * (s.hop ? 0.65 : 0.35) + s.phase;
      const x = s.x + Math.sin(a) * 0.85, z = s.z + Math.cos(a * 0.8) * 0.65;
      const y = s.y + (s.hop ? Math.abs(Math.sin(this._t * 5.0 + s.phase)) * 0.14 : 0);
      s.mesh.setMatrixAt(s.i, m.makeRotationY(Math.atan2(Math.cos(a) * 0.85, -Math.sin(a * 0.8) * 0.65)).setPosition(x, y, z));
      s.mesh.instanceMatrix.needsUpdate = true;
      this.worldRenderer.groundShadows.move(s.shadow, x, s.y, z, s.r);
    }
  }
}
