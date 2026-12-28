// tools/stage.mjs — runs the real app in Node with a real WebGL2 (headless-gl + SwiftShader), no browser.
// It fakes only the page around it (DOM, fetch, the clock); three.js, the shaders and all scenes are the shipped ones.
//   const s = await openStage({ realm: 0 });  await s.run(2);  s.shot('out.png');
// VR is driven by feeding head and hand poses straight into XRInput (there is no headset or WebXR session here).
import './three-hook.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import createGL from 'gl';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf']) if (fs.existsSync(f)) GlobalFonts.registerFromPath(f, 'Noto Sans JP');

class El {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.style = {}; this.dataset = {}; this.children = []; this._cls = new Set(); this._ev = {};
    this.textContent = ''; this.value = '0'; this.disabled = false; this._html = '';
    this.classList = {
      add: (...c) => c.forEach((x) => this._cls.add(x)), remove: (...c) => c.forEach((x) => this._cls.delete(x)),
      toggle: (c, f) => { const on = f === undefined ? !this._cls.has(c) : !!f; if (on) this._cls.add(c); else this._cls.delete(c); return on; },
      contains: (c) => this._cls.has(c),
    };
  }
  set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this._cls].join(' '); }
  set innerHTML(v) { this._html = v; this.children = []; }
  get innerHTML() { return this._html; }
  appendChild(c) { this.children.push(c); return c; }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.children = c; }
  setAttribute(k, v) { this[k] = v; }
  removeAttribute(k) { delete this[k]; }
  addEventListener(t, f) { (this._ev[t] ||= []).push(f); }
  removeEventListener() {}
  dispatch(t, e = {}) { (this._ev[t] || []).forEach((f) => f({ preventDefault() {}, target: this, ...e })); if (t === 'click') this.onclick?.(e); }
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: innerWidth, height: innerHeight, right: innerWidth, bottom: innerHeight }; }
  focus() {} blur() {}
}

export async function openStage({ width = 960, height = 540, query = '' } = {}) {
  const errors = [];
  const g = globalThis;
  g.window = g; g.self = g;
  g.innerWidth = width; g.innerHeight = height; g.devicePixelRatio = 1;
  g.location = new URL('http://local/' + query);
  const winEv = {};
  g.addEventListener = (t, f) => { (winEv[t] ||= []).push(f); };
  g.removeEventListener = () => {};
  const store = new Map();
  g.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const els = new Map();
  let gl = null;
  const mkCanvas = () => {
    const c = createCanvas(300, 150);
    const el = new El('canvas');
    const get2d = c.getContext.bind(c);
    // a DOM-looking canvas: 2D goes to the real canvas library, webgl2 to headless-gl
    const proxy = new Proxy(c, {
      get(t, k) {
        if (k === 'getContext') return (type, attr) => {
          if (type === '2d') return get2d('2d');
          if (type === 'webgl2') { gl ||= createGL(width, height, { antialias: true, preserveDrawingBuffer: true, stencil: false, ...attr }, { contextType: 'webgl2' }); return gl; }
          return null;
        };
        if (k in t) { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }
        const v = el[k];
        return typeof v === 'function' ? v.bind(el) : v;
      },
      set(t, k, v) { if (k === 'width' || k === 'height') t[k] = v; else el[k] = v; return true; },
    });
    return proxy;
  };
  const create = (tag) => (tag === 'canvas' ? mkCanvas() : new El(tag));
  const ids = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  ids.forEach((id) => els.set(id, new El()));
  g.document = {
    getElementById: (id) => els.get(id) ?? null, createElement: create, createElementNS: (_n, t) => create(t),
    querySelectorAll: () => [], querySelector: () => null, body: new El('body'), documentElement: new El('html'),
    addEventListener: () => {}, hidden: false, activeElement: null, fonts: { ready: Promise.resolve() },
  };
  Object.defineProperty(g, 'navigator', { value: { userAgent: 'node' }, configurable: true });
  g.requestAnimationFrame = () => 0; g.cancelAnimationFrame = () => {};
  g.ProgressEvent ??= class { constructor(t, i) { Object.assign(this, { type: t }, i); } };
  g.Image ??= class {};
  const realFetch = g.fetch;
  g.fetch = async (req) => {
    const url = typeof req === 'string' ? req : req.url;
    const p = path.join(root, decodeURIComponent(new URL(url, 'http://local/').pathname));
    if (!fs.existsSync(p)) return new Response('', { status: 404 });
    return new Response(fs.readFileSync(p), { status: 200 });
  };
  const RealRequest = g.Request;
  g.Request = class extends RealRequest { constructor(u, o) { super(new URL(u, 'http://local/'), o); } };
  let now = 1000;
  const realNow = performance.now.bind(performance);
  performance.now = () => now;
  const warn = console.warn, err = console.error;
  console.error = (...a) => { errors.push(a.map(String).join(' ')); err(...a); };
  console.warn = (...a) => { const t = a.map(String).join(' '); if (/shader|Failed|WebGLProgram/i.test(t)) errors.push(t); warn(...a); };

  await import('../js/main.js');
  const app = g.__MATRIX_COSMOS__;
  for (let i = 0; i < 400 && !app.ready; i++) await new Promise((r) => setTimeout(r, 25));
  if (!app.ready) throw new Error('the app did not finish loading');
  app.startDesktop(app.realmIndex);

  const stage = {
    app, gl, errors, els, width, height,
    // advance the app by seconds; each = called before every frame with (time since start, frame index)
    async run(sec, each, fps = 60) {
      const n = Math.max(1, Math.round(sec * fps));
      for (let i = 0; i < n; i++) {
        now += 1000 / fps;
        each?.(i / fps, i);
        const draw = i === n - 1 || stage.drawAll;
        const r = app.renderer.render;
        if (!draw) app.renderer.render = function (s, c) { if (this.getRenderTarget()) r.call(this, s, c); }; // skip the screen, keep pictures taken for effects
        try { app._frame(stage.vr ? {} : null); } catch (e) { errors.push(e.stack || String(e)); throw e; } finally { app.renderer.render = r; }
        if (i % 30 === 0) await null;
      }
    },
    key(code, down = true) {
      const e = { code, key: code.replace(/^Key/, '').toLowerCase(), repeat: false, preventDefault() {}, target: { tagName: 'BODY' } };
      (winEv[down ? 'keydown' : 'keyup'] || []).forEach((f) => f(e));
    },
    // a hand (or controller) in VR: feed the pose that updateXR would read from the headset
    enterVR() {
      stage.vr = true; app.xrActive = true; app.started = true;
      app.renderer.xr.getReferenceSpace = () => ({});
      stage.head = { x: 0, y: 1.6, z: 0, yaw: 0, pitch: 0 };
      stage.hands = { L: null, R: null };
      const input = app.input;
      input.updateXR = (_f, _r, dt, t) => {
        const H = stage.head;
        input.head.set(H.x, H.y, H.z);
        input.headQuat.setFromEuler(new app.world.rotation.constructor(H.pitch, H.yaw, 0, 'YXZ'));
        for (const side of ['L', 'R']) {
          const h = input[side]; const s = stage.hands[side];
          h.triggerDown = h.triggerUp = h.gripDown = false;
          if (!s) { h.valid = false; h.group.visible = false; continue; }
          h.prevPos.copy(h.pos); h.pos.set(s.x, s.y, s.z);
          if (!h.valid) h.prevPos.copy(h.pos);
          h.vel.copy(h.pos).sub(h.prevPos).divideScalar(Math.max(dt, 1e-3));
          h.quat.setFromEuler(new app.world.rotation.constructor(s.pitch || 0, s.yaw || 0, s.roll || 0, 'YXZ'));
          h.ray.origin.copy(h.pos); h.ray.direction.set(0, 0, -1).applyQuaternion(h.quat);
          h.triggerDown = !!s.trigger && !h.trigger; h.triggerUp = !s.trigger && h.trigger; h.trigger = !!s.trigger;
          h.gripDown = !!s.grip && !h.grip; h.grip = !!s.grip;
          h.prevButtons = h.buttons; h.buttons = s.buttons || [];
          h.axes = s.axes || [0, 0]; h.valid = true; h.group.visible = true;
          h.group.position.copy(h.pos); h.group.quaternion.copy(h.quat);
        }
        app.camera.position.copy(input.head); app.camera.quaternion.copy(input.headQuat); app.camera.updateMatrixWorld();
      };
      app.switchRealm(app.realmIndex, false);
    },
    ui() { return app.current.getUIState(); },
    act(id) { app._handleUIAction(id); },
    shot(file, { caption = true } = {}) {
      app.renderer.render(app.scene, app.camera);
      const px = new Uint8Array(width * height * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const c = createCanvas(width, height); const x = c.getContext('2d');
      const im = x.createImageData(width, height);
      for (let y = 0; y < height; y++) im.data.set(px.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
      for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      x.putImageData(im, 0, 0);
      if (caption && !stage.vr) {
        const u = stage.ui();
        x.font = '15px "Noto Sans JP"'; x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 0, width, 24); x.fillStyle = '#fff';
        x.fillText(String(u.headline || '').replace(/\n/g, ' / '), 8, 17);
      }
      fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
      fs.writeFileSync(file, c.toBuffer('image/png'));
    },
    close() { performance.now = realNow; g.fetch = realFetch; },
  };
  return stage;
}
