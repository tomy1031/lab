// ceo.js — 松井社長, who gives NexMax its orders. He talks from a dialog box in the HUD (with his face),
// and when he hands out a big order he also rises like a giant from behind the horizon in front of the
// player, chest up, with the city standing in front of him, so the order reads in VR as well as on screen.
// Art: the navy-suit character from the ai-company project's illustrated sprites (jp-0).
import * as THREE from 'three';

const BELT = 0.36;            // the part of the picture (from the feet) that stays below the horizon
const ASPECT = 238 / 518;
const TALL = { screen: 0.2, vr: 0.38 }, LIFT = { screen: 0.02, vr: 0.07 }; // how far he reaches above his belt, and the belt above the horizon (rad)
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => 1 - (1 - clamp01(x)) ** 3;
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _o = new THREE.Vector3();

export class Ceo {
  constructor({ scene, box, text, face = 'img/ceo_face.webp', stand = 'img/ceo_stand.webp' }) {
    this.scene = scene;
    this.box = box;
    this.textEl = text;
    this.faceUrl = face;
    this.full = '';
    this.shown = 0;   // characters typed so far
    this.hold = 0;    // seconds left on screen after typing finishes
    this.sky = 0;     // seconds left for the sky figure
    this.skyT = 0;

    const tex = new THREE.TextureLoader().load(stand);
    tex.colorSpace = THREE.SRGBColorSpace;
    // Drawn right after the sky and before everything else (opaque pass, low renderOrder, no depth), so the
    // ground, the sea and the city all stand in front of him.
    const behind = { transparent: false, depthWrite: false, depthTest: false, fog: false, opacity: 0 };
    this.mat = new THREE.SpriteMaterial({ map: tex, ...behind, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.figure = new THREE.Sprite(this.mat);
    this.figure.center.set(0.5, BELT);
    this.figure.renderOrder = -0.4;
    this.figure.visible = false;
    // soft halo behind him
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,240,190,0.9)'); grd.addColorStop(0.5, 'rgba(255,210,120,0.35)'); grd.addColorStop(1, 'rgba(255,200,100,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const htex = new THREE.CanvasTexture(c); htex.colorSpace = THREE.SRGBColorSpace;
    this.haloMat = new THREE.SpriteMaterial({ map: htex, ...behind, blending: THREE.AdditiveBlending });
    this.halo = new THREE.Sprite(this.haloMat);
    this.halo.renderOrder = -0.5;
    this.halo.visible = false;
    scene.add(this.halo, this.figure);
    this._p = new THREE.Vector3();
    this.dir = new THREE.Vector3(); // where he stands: a level direction from the player
    this.side = 0;                  // … this far to the right of straight ahead (rad)
    this.presence = 0;              // 0 … 1: how far he has risen (the screen camera looks up a little)
  }

  // Say a line in the dialog box (typed out). opts.sky: also appear in the sky for a big order.
  say(line, { hold = 4.5, sky = false } = {}) {
    if (!line) return;
    this.full = line;
    this.shown = 0;
    this.hold = hold;
    this.textEl.textContent = '';
    this.box.classList.remove('hidden', 'leave');
    this.box.classList.remove('pop'); void this.box.offsetWidth; this.box.classList.add('pop');
    if (sky) { this.sky = 6.5; this.skyT = 0; this.dir.set(0, 0, 0); }
  }

  // what he is saying right now (for the VR panel), or null
  current() {
    return this.full && (this.shown < this.full.length || this.hold > 0)
      ? { name: '松井社長', text: this.full, face: this.faceUrl } : null;
  }

  // ball: { pos, r, heading, up }; view: { eye, unit, aspect, far, vr, planetR, blocked(dirs, out) → how high things reach there }
  update(dt, ball, view) {
    if (this.full) {
      if (this.shown < this.full.length) {
        this.shown = Math.min(this.full.length, this.shown + dt * 28);
        this.textEl.textContent = this.full.slice(0, Math.ceil(this.shown));
      } else if (this.hold > 0) {
        this.hold -= dt;
        if (this.hold <= 0) { this.box.classList.add('leave'); this.full = ''; }
      }
    }
    if (this.sky <= 0 || !ball) { this.figure.visible = this.halo.visible = false; this.presence = 0; return; }
    this.sky -= dt; this.skyT += dt;
    _u.copy(ball.up);
    _f.copy(ball.heading).addScaledVector(_u, -ball.heading.dot(_u)).normalize();
    if (this.dir.lengthSq() < 0.5) this.side = this._place(view);
    _r.copy(_f).applyAxisAngle(_u, -this.side);
    if (this.dir.lengthSq() < 0.5) this.dir.copy(_r);
    // he stays put while you turn, then drifts back in front of you
    this.dir.lerp(_r, 1 - Math.exp(-dt * 1.6)).addScaledVector(_u, -this.dir.dot(_u)).normalize();
    this.presence = Math.min(ease(this.skyT / 1.1), ease(this.sky / 0.9));
    // the horizon as seen from the eye: level on the flat stages, lower on the planet (once the planet is a
    // ball far below, he stands in the sky behind it, still in view)
    const h = view.planetR ? view.eye.length() : 0;
    const dip = h > view.planetR ? Math.min(Math.acos(view.planetR / h), view.vr ? 0.3 : 0.1) : 0;
    const D = Math.min(ball.r * 150, view.far * 0.6), up = view.vr ? TALL.vr : TALL.screen, lift = view.vr ? LIFT.vr : LIFT.screen;
    const H = (D * 2 * Math.tan(up / 2)) / (1 - BELT) / Math.cos(up); // height that spans `up` above the belt
    const rise = (1 - this.presence) * -1.05 * (1 - BELT) * H + this.presence * D * lift + Math.sin(this.skyT * 2.1) * H * 0.006;
    _r.crossVectors(this.dir, _u);
    _o.copy(this.dir).multiplyScalar(Math.cos(dip)).addScaledVector(_u, -Math.sin(dip)); // toward the horizon below him
    this._p.copy(view.eye).addScaledVector(_o, D).addScaledVector(_u, rise);
    this.figure.position.copy(this._p);
    const k = 1 / view.unit; // three sizes sprites in view units, which are headset metres in VR
    this.figure.scale.set(H * ASPECT * k, H * k, 1);
    this.halo.position.copy(this._p).addScaledVector(_u, H * 0.36);
    this.halo.scale.setScalar(H * 1.5 * k);
    this.mat.opacity = 1; this.haloMat.opacity = this.presence * 0.75;
    this.figure.visible = this.halo.visible = true;
  }

  // Stand where nothing tall hides his face, a little to one side of the ball.
  _place(view) {
    const at = view.vr ? [0.3, -0.3, 0.45, -0.45, 0.16, -0.16] : view.aspect > 1.2 ? [0.08, -0.08, 0.17, -0.17, 0.28] : [0.05, -0.05, 0.12, -0.12];
    const cost = view.blocked(at.map((a) => _f.clone().applyAxisAngle(_u, -a)), []);
    let best = 0;
    for (let i = 0; i < at.length; i++) if (cost[i] + Math.abs(at[i]) * 0.05 < cost[best] + Math.abs(at[best]) * 0.05 - 0.02) best = i;
    return at[best];
  }
}
