// js/planet.js — what every planet shares. A planet is a group whose origin is its centre, sitting at
// (0, -R, 0): you always stand upright on its top and WALKING TURNS THE PLANET under your feet (the camera
// never tilts or turns by itself). Things are laid out on a flat "map" in metres around the landing point
// (x right, z toward you; -z is ahead when you land) and wrapped onto the sphere.
import * as THREE from 'three';
import { starMaterial, MergeBuilder, actor, ready, gradeColor } from './models.js';
import { Board } from './ui.js';
import { paint, glowSprite, lightPillar, Motes, burst as burstFx, flowerGeometry, cloudTexture, TAU } from './fx.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

// cheap smooth 3D noise for the ground
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  let r = 0;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
    r += hash3(ix + a, iy + b, iz + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return r;
}

export class Planet {
  constructor(app, { id, name, sub, R, grade, color, groundColor, walk = 2.2 }) {
    this.app = app;
    this.id = id; this.name = name; this.sub = sub; this.R = R; this.grade = grade; this.color = color;
    this.walkSpeed = walk;
    this.group = new THREE.Group();
    this.group.position.set(0, -R, 0);
    this.mat = starMaterial();
    this.u = this.mat.userData.u;
    this.builder = new MergeBuilder(this.mat);
    this.bumps = [];      // { dir, r (m), h (m), flat }  — hills and platforms
    this.colliders = [];  // { dir, r (m) }
    this.npcs = [];
    this.actors = [];
    this.updaters = [];
    this.clear = false;
    this.t = 0;
    this.groundColor = groundColor || ((c) => c.set('#6a8a4a'));
    this.hillAmp = 0.35;
  }
  // ---------- the map ----------
  // (x, z) metres from the landing point → unit direction on the sphere
  dir(x, z) {
    const d = Math.hypot(x, z);
    if (d < 1e-6) return UP.clone();
    const a = d / this.R;
    return new THREE.Vector3((x / d) * Math.sin(a), Math.cos(a), (z / d) * Math.sin(a));
  }
  // ground height above R at a direction
  height(d) {
    let h = this.hillAmp * (noise3(d.x * 2.2 + 3, d.y * 2.2, d.z * 2.2) - 0.5) * 2 + this.baseHeight(d);
    for (const b of this.bumps) {
      const dist = d.angleTo(b.dir) * this.R;
      if (dist < b.r) h = b.flat ? Math.max(h, b.h) : h + b.h * (0.5 + 0.5 * Math.cos((Math.PI * dist) / b.r));
    }
    return h;
  }
  baseHeight() { return 0; }
  surface(d, lift = 0) { return d.clone().multiplyScalar(this.R + this.height(d) + lift); }
  // the matrix that stands an object upright at a map point, turned by yaw (0 = its +z faces the map's +z)
  frame(x, z, yaw = 0, scale = 1, lift = 0) {
    const d = typeof x === 'object' ? x : this.dir(x, z);
    const yw = typeof x === 'object' ? z : yaw;
    const sc = typeof x === 'object' ? yaw : scale;
    const p = this.surface(d, typeof x === 'object' ? scale : lift);
    _q.setFromUnitVectors(UP, d);
    const q = _q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, yw));
    return new THREE.Matrix4().compose(p, q, new THREE.Vector3(sc, sc, sc));
  }
  // yaw so that something at (x, z) faces the point (tx, tz)
  faceYaw(x, z, tx, tz) { return Math.atan2(tx - x, tz - z); }
  placeObj(obj, x, z, yaw = 0, scale = 1, lift = 0) {
    this.frame(x, z, yaw, scale, lift).decompose(obj.position, obj.quaternion, obj.scale);
    this.group.add(obj);
    return obj;
  }
  // a Polyfork model baked into the planet's one mesh (keep: names of moving parts to return)
  add(name, x, z, yaw = 0, scale = 1, opts = {}) {
    const m = this.frame(x, z, yaw, scale, opts.lift || 0);
    const r = this.builder.add(name, m, { grade: opts.grade ?? this.grade, glowIdx: opts.glowIdx ?? 0, keep: opts.keep, parent: this.group, extraGlow: opts.extraGlow });
    if (opts.collide) this.colliders.push({ dir: this.dir(x, z), r: opts.collide });
    return r.kept;
  }
  // a model as its own mesh (things you pick up or that move as a whole); keep: moving parts
  standalone(name, { grade, glowIdx = 0, keep, material } = {}) {
    const g = new THREE.Group();
    const b = new MergeBuilder(material || this.mat);
    const r = b.add(name, new THREE.Matrix4(), { grade: grade ?? this.grade, glowIdx, keep, parent: g });
    g.add(b.build());
    g.userData.kept = r.kept;
    return g;
  }
  person(name, x, z, yaw = 0, { scale = 1.1, clip = 'Idle', lines, title, talk = 3, grade } = {}) {
    const a = actor(name, { grade: grade ?? this.grade, material: this.mat, key: this.id });
    if (!a) return null;
    this.placeObj(a.root, x, z, yaw, scale);
    if (clip !== 'Idle') a.play(clip);
    this.actors.push(a);
    if (lines) {
      const npc = { actor: a, x, z, lines, title, talk, i: 0, timer: 0, shown: false, board: new Board(768, 360, 1.45), head: a.height * scale + 0.55 };
      npc.board.mesh.visible = false;
      this.group.add(npc.board.mesh);
      this.npcs.push(npc);
      this.colliders.push({ dir: this.dir(x, z), r: 0.45 });
      return npc;
    }
    return a;
  }
  // ---------- the ground ----------
  buildGround(detail = 40, opts = {}) {
    const g = new THREE.SphereGeometry(1, detail * 2, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).normalize();
      _v.multiplyScalar(this.R + this.height(_v) + (opts.sink || 0));
      p.setXYZ(i, _v.x, _v.y, _v.z);
    }
    g.computeVertexNormals();
    const c = new THREE.Color();
    paint(g, (col, i) => {
      _v.fromBufferAttribute(p, i);
      const d = _v.clone().normalize();
      this.groundColor(col, d, _v.length() - this.R);
      gradeColor(col, opts.grade);
    });
    this.builder.addGeometry(g);
  }
  // a burst of sparks at a planet-local point
  burst(localPos, color, opts) {
    const f = burstFx(this.group, localPos, color, opts);
    const u = (dt) => { if (!f(dt)) this.updaters.splice(this.updaters.indexOf(u), 1); };
    this.updaters.push(u);
  }
  // planet-local "up" at a local point
  upAt(local) { return local.clone().normalize(); }
  // world position → planet-local
  toLocal(w, out = new THREE.Vector3()) { return out.copy(w).sub(this.group.position).applyQuaternion(_q.copy(this.group.quaternion).invert()); }
  // tufts of grass all over (one instanced draw); they sway with u.uWind
  grass(n, colorFn, opts = {}) {
    const blade = new THREE.BufferGeometry();
    const v = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI, c = Math.cos(a) * 0.06, s = Math.sin(a) * 0.06;
      v.push(-c, 0, -s, c, 0, s, 0, 1, 0, c, 0, s, -c, 0, -s, 0, 1, 0); // both windings, so the normal can stay "up"
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(v.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mesh = this.scatter(blade, n, colorFn, { vertexColors: false, ...opts });
    this.grassMesh = mesh;
    return mesh;
  }
  // little flowers everywhere (instanced, painted petals tinted per instance)
  flowers(n, colorFn, opts = {}) {
    const g = paint(flowerGeometry(), (c, i, geo) => (geo.attributes.position.getY(i) > 0.19 ? c.setRGB(1, 1, 1) : c.setRGB(0.32, 0.6, 0.26)));
    return this.scatter(g, n, colorFn, { vertexColors: true, height: 1, spread: 0.35, ...opts });
  }
  // scatter instances of a geometry over the sphere (one draw call); they sway with u.uWind
  scatter(geo, n, colorFn, { height = 0.45, avoid = [], seed = 5, where, vertexColors = false, spread = 0.8, widen = 1.4 } = {}) {
    const mat = starMaterial({ vertexColors, sway: true });
    const mu = mat.userData.u;
    for (const k of ['uDesat', 'uDesatTint', 'uRevive', 'uPlanetInv', 'uTime', 'uWind', 'uWaterR']) mu[k] = this.u[k];
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    let i = 0;
    for (let tries = 0; i < n && tries < n * 6; tries++) {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
      const d = new THREE.Vector3(Math.cos(a) * r, z, Math.sin(a) * r);
      if (where && !where(d, rnd)) continue;
      if (avoid.some((o) => d.angleTo(o.dir) * this.R < o.r)) continue;
      const q = new THREE.Quaternion().setFromUnitVectors(UP, d).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 6.3));
      const sc = height * (1 - spread / 2 + rnd() * spread);
      m.compose(d.clone().multiplyScalar(this.R + this.height(d) - 0.03), q, new THREE.Vector3(sc * widen, sc, sc * widen));
      mesh.setMatrixAt(i, m);
      colorFn(c, d, rnd);
      mesh.setColorAt(i, c);
      i++;
    }
    mesh.count = i;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }
  // a glowing shell of air: a bright rim at the horizon (and around the planet seen from space)
  atmosphere(color, { height = 7, strength = 1 } = {}) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * position); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 5.0) * uStrength; gl_FragColor = vec4(uColor * a, a); }',
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(this.R + height, 64, 32), m);
    shell.renderOrder = 2;
    this.group.add(shell);
    this.atmo = shell;
    return shell;
  }
  // a sea of soft clouds floating around (and below) the planet
  cloudSea(n, { inner = 26, outer = 70, colors = ['#ffd2c8', '#ffe8d0', '#e8c8ff'], size = [14, 30], below = 0.35, seed = 9, opacity = 0.75 } = {}) {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), color: new THREE.Color(colors[i % colors.length]), transparent: true, opacity: opacity * (0.6 + rnd() * 0.4), depthWrite: false, fog: false }));
      const z = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(Math.max(0, 1 - z * z)); void below;
      const d = new THREE.Vector3(Math.cos(a) * r, z, Math.sin(a) * r);
      sp.position.copy(d).multiplyScalar(inner + rnd() * (outer - inner));
      const w = size[0] + rnd() * (size[1] - size[0]);
      sp.scale.set(w, w * 0.5, 1);
      sp.renderOrder = -6;
      g.add(sp);
    }
    this.group.add(g);
    this.clouds = g;
    return g;
  }
  // ---------- finishing ----------
  async load(names) { await ready(names); }
  finish() {
    this.mesh = this.builder.build();
    this.group.add(this.mesh);
    this.builder = null;
  }
  // set the planet so the landing point is on top and you face -z of the map
  orient(yaw = 0) {
    this.group.quaternion.setFromAxisAngle(UP, yaw);
  }
  // ---------- walking: turn the planet under you ----------
  // v: world-space horizontal step (m)
  roll(vx, vz) {
    const len = Math.hypot(vx, vz);
    if (len < 1e-7) return;
    // the surface under you must move by -v: rotate about (v × up)... a = cross(up, v̂), angle = -len / R
    _v.set(vx / len, 0, vz / len);
    _w.crossVectors(UP, _v).normalize();
    _q.setFromAxisAngle(_w, -len / (this.R + this.height(this.playerDir())));
    this.group.quaternion.premultiply(_q).normalize();
  }
  // your direction on the planet (from the point under the given world x, z)
  playerDir(x = 0, z = 0) {
    _q.copy(this.group.quaternion).invert();
    return new THREE.Vector3(x, this.R, z).normalize().applyQuaternion(_q);
  }
  // world position of a planet-local point
  toWorld(p, out = new THREE.Vector3()) { return out.copy(p).applyQuaternion(this.group.quaternion).add(this.group.position); }
  mapToWorld(x, z, lift = 0, out) { return this.toWorld(this.surface(this.dir(x, z), lift), out); }
  // horizontal distance (m, over the surface) between you and a map point
  distTo(x, z, px = 0, pz = 0) { return this.playerDir(px, pz).angleTo(typeof x === 'object' ? x : this.dir(x, z)) * this.R; }
  // push out of colliders: returns a world-space push vector to roll by
  collide(px = 0, pz = 0, rad = 0.3) {
    const d = this.playerDir(px, pz);
    let ox = 0, oz = 0;
    for (const c of this.colliders) {
      const dist = d.angleTo(c.dir) * this.R;
      const need = c.r + rad;
      if (dist < need) {
        this.toWorld(c.dir.clone().multiplyScalar(this.R), _v);
        let dx = px - _v.x, dz = pz - _v.z;
        const l = Math.hypot(dx, dz) || 1;
        if (l < 1e-3) { dx = 1; dz = 0; }
        ox += (dx / l) * (need - dist);
        oz += (dz / l) * (need - dist);
      }
    }
    return [ox, oz];
  }
  // ---------- people talking ----------
  say(npc, lines) { if (!npc) return; npc.lines = lines; npc.i = 0; npc.timer = 0; npc.shown = false; npc.done = false; npc.board.key = ''; }
  updateNPCs(dt, ctx) {
    const head = ctx.headWorld;
    for (const npc of this.npcs) {
      const d = this.distTo(npc.x, npc.z, head.x, head.z);
      const near = d < npc.talk && npc.lines && npc.lines.length;
      if (near) {
        if (!npc.shown) { npc.shown = true; npc.timer = 0; if (npc.i >= npc.lines.length) npc.i = npc.lines.length - 1; this.app.audio.pou(); }
        npc.timer += dt;
        const adv = ctx.advance && ctx.advanceTarget === npc;
        if ((npc.timer > 4.2 || adv) && npc.i < npc.lines.length - 1) { npc.i++; npc.timer = 0; this.app.audio.tick(); npc.onLine?.(npc.i); }
        if (npc.i === npc.lines.length - 1 && !npc.done && npc.timer > 1) { npc.done = true; npc.onDone?.(); }
        const line = npc.lines[npc.i];
        npc.board.bubble(npc.title, line);
        // above the head, facing you
        npc.board.mesh.visible = true;
        this.mapToWorld(npc.x, npc.z, npc.head, _v);
        npc.board.mesh.position.copy(_v).sub(this.group.position).applyQuaternion(_q.copy(this.group.quaternion).invert());
        _m.lookAt(head, _v, UP);
        npc.board.mesh.quaternion.setFromRotationMatrix(_m).premultiply(_q);
      } else if (npc.shown) {
        npc.shown = false;
        npc.board.mesh.visible = false;
      }
    }
  }
  // the NPC whose bubble is open (for trigger / click to advance)
  talking() { return this.npcs.find((n) => n.shown); }
  // ---------- per frame ----------
  baseUpdate(dt, ctx) {
    this.t += dt;
    this.u.uTime.value = this.t;
    this.u.uPlanetInv.value.copy(this.group.matrixWorld).invert();
    for (const a of this.actors) a.mixer.update(dt);
    for (const f of this.updaters) f(dt, ctx);
    this.updateNPCs(dt, ctx);
  }
  // a takeoff spot: a soft beam you stand in
  takeoff(x, z, color = 0xbfe4ff, r = 1.6) {
    this.takeoffAt = { dir: this.dir(x, z), x, z, r };
    const beam = lightPillar(color, 0.9, 7);
    this.placeObj(beam, x, z);
    const motes = new Motes(40, color, { spread: 0.9, height: 6, speed: 1.2, size: 0.14 });
    this.placeObj(motes.points, x, z);
    this.updaters.push((dt) => { motes.update(dt); beam.material.uniforms.uTime.value += dt; });
    this.takeoffBeam = beam;
    this.takeoffMotes = motes.points;
    return beam;
  }
  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { m.map?.dispose?.(); m.dispose(); } }
    });
    this.group.removeFromParent();
  }
  // things a planet may override
  update() {}
  status() { return {}; }
}

export { glowSprite };

// ---------- interaction helpers (shared by the planets) ----------
// VR grab: a hand closes (grip or trigger) within r of pos → st.hand holds it until it opens
export function grabTrack(ctx, pos, r, st) {
  const ev = { down: false, up: false, hand: st.hand || null };
  if (st.hand) {
    if (!st.hand.grab || !ctx.vr) { ev.up = true; st.hand.held = null; st.hand = null; }
  } else {
    for (const h of ctx.hands) {
      if (h.grabDown && !h.held && h.pos.distanceTo(pos) < r) { st.hand = h; h.held = st; ev.down = true; ev.hand = h; ctx.rumble(h, 0.4, 40); break; }
    }
  }
  return ev;
}
// PC / phone: hold the pointer on a target for `need` seconds → true once
export function pcHold(ctx, pos, r, st, need = 0.8) {
  if (!ctx.pointer) { st.t = 0; return false; }
  const on = ctx.pick([{ pos, r }]) === 0;
  if (on) ctx.app.crossOn = true;
  if (on && ctx.pointer.held) {
    st.t = (st.t || 0) + ctx.dt;
    ctx.app.holdProgress = Math.max(ctx.app.holdProgress || 0, st.t / need);
    if (st.t >= need) { st.t = 0; return true; }
  } else st.t = 0;
  return false;
}
// PC / phone: a click on a target
export function pcClick(ctx, pos, r) {
  if (!ctx.pointer) return false;
  const on = ctx.pick([{ pos, r }]) === 0;
  if (on) ctx.app.crossOn = true;
  return on && ctx.pointer.down;
}
