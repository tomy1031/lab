// js/main.js — COSMOS CONSTRUCT v3 — Thought-Free Embodied Physics & Perception VR
import * as THREE from 'three';
import { ConstructEnvironment } from './matrixEnv.js';
import { ConstructAudio } from './audio.js';
import { AssetLibrary } from './assets.js';
import { XRInput } from './xrInput.js';
import { HoloDock } from './hud3d.js';
import { LightspeedRealm } from './realms/lightspeed.js';
import { QuantumRealm } from './realms/quantum.js';
import { GravityRealm } from './realms/gravity.js';
import { DimensionsRealm } from './realms/dimensions.js';
import { StringsRealm } from './realms/strings.js';
import { NoosRealm } from './realms/noos.js';
import { HeadlessRealm } from './realms/headless.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

class ConstructCosmosApp {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: params.has('shot'),
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    if (this.renderer.xr.setFoveation) this.renderer.xr.setFoveation(0.35);
    $('stage').appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.03, 150);
    this.scene.add(this.camera);

    this.world = new THREE.Group();
    this.scene.add(this.world);

    this.env = new ConstructEnvironment(this.scene);
    this.audio = new ConstructAudio();
    this.assets = new AssetLibrary();
    this.input = new XRInput(this);
    this.dock = new HoloDock(this);
    this.world.add(this.dock.mesh);

    this.realms = [];
    this.ready = false;
    this.secretUnlocked = params.has('debug');
    this._secretSigilTaps = 0;
    this._secretSigilTimer = 0;
    this._keyBuffer = '';

    this.realmIndex = 0;
    this.current = null;
    this.xrActive = false;
    this.started = false;
    this.hudHidden = false;
    this.vrSupported = false;
    this.lastHudHit = false;
    this.realmConsumesDrag = false;
    this._recenterFrames = 0;
    this._domAcc = 0;
    this._lastActionsKey = '';

    this.camPos = new THREE.Vector3(0, 1.56, 0.55);
    this.clock = new THREE.Clock();
    this.t = 0;

    window.__MATRIX_COSMOS__ = this;
    this._boot();
  }

  async _boot() {
    const bar = $('load-fill');
    await this.assets.loadAll((p) => {
      if (bar) bar.style.width = `${Math.round(p * 100)}%`;
    });
    $('boot-loader')?.classList.add('hidden');

    this.realms = [
      new LightspeedRealm(this),
      new QuantumRealm(this),
      new GravityRealm(this),
      new DimensionsRealm(this),
      new StringsRealm(this),
      new NoosRealm(this),
      new HeadlessRealm(this),
    ];
    this.realms.forEach((r, idx) => {
      r.globalIdx = idx;
      r.group.visible = false;
      this.world.add(r.group);
    });

    this.ready = true;
    this._initDOM();
    const initialRealm = Math.max(0, Math.min(this.realms.length - 1, Number(params.get('realm')) || 0));
    if (initialRealm >= 5) this.secretUnlocked = true;
    this._rebuildRealmButtons();
    this.switchRealm(initialRealm, false);

    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('keydown', (e) => this._onKeyDown(e));

    if (params.has('pc')) this.startDesktop(initialRealm);
    this.renderer.setAnimationLoop((time, frame) => this._frame(frame));
  }

  getVisibleRealms() {
    return this.secretUnlocked ? this.realms : this.realms.filter((r) => !r.secret);
  }

  toggleSecretLayer(forceState = null) {
    this.audio.ensure();
    this.secretUnlocked = forceState != null ? !!forceState : !this.secretUnlocked;
    this._rebuildRealmButtons();
    if (!this.secretUnlocked && this.current?.secret) this.switchRealm(0, true);
    this.audio.chime(this.secretUnlocked ? 784 : 392, this.secretUnlocked);
    this._toast(
      this.secretUnlocked
        ? '◆ 隠し領域 解放 — S1 ヌース観察子(α・ψ・Ω・Φ) / S2 頭がない(5実験)'
        : '隠し領域を閉じました'
    );
  }

  _registerSecretTap() {
    const now = performance.now();
    if (now - this._secretSigilTimer > 2400) this._secretSigilTaps = 0;
    this._secretSigilTimer = now;
    this._secretSigilTaps++;
    this.audio.click(540 + this._secretSigilTaps * 90);
    if (this._secretSigilTaps >= 5) {
      this._secretSigilTaps = 0;
      this.toggleSecretLayer();
    }
  }

  _onResize() {
    if (this.renderer.xr.isPresenting) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  switchRealm(index, withEffect = true) {
    if (!this.ready) return;
    if (index < 0 || index >= this.realms.length) index = 0;
    if (this.realms[index].secret && !this.secretUnlocked) index = 0;

    if (this.current) {
      this.current.exit();
      this.current.group.visible = false;
    }
    this.realmIndex = index;
    this.current = this.realms[index];
    this.current.group.visible = true;
    this.current.enter();

    this.camPos.set(0, 1.56, 0.55);
    this.input.yaw = 0;
    this.input.pitch = -0.04;

    if (withEffect) {
      this.env.triggerTransition();
      this.audio.realmShift();
    }
    this._syncRealmTabs();
    this._syncDOMHUD(true);
  }

  cycleRealm(delta) {
    const list = this.getVisibleRealms();
    const curPos = Math.max(0, list.findIndex((r) => r.globalIdx === this.realmIndex));
    const next = list[(curPos + delta + list.length) % list.length];
    this.switchRealm(next.globalIdx, true);
  }

  async enterVR(realmIdx = this.realmIndex) {
    if (!navigator.xr) return;
    this.audio.ensure();
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'hand-tracking'],
      });
      await this.renderer.xr.setSession(session);
      this.xrActive = true;
      this.started = true;
      this.input.bindSession(session);
      this._recenterFrames = 4;
      $('start-screen').classList.add('hidden');
      $('hud').classList.add('hidden');
      this.dock.hiddenByUser = false;
      this.switchRealm(realmIdx, true);

      session.addEventListener('end', () => {
        this.xrActive = false;
        this.world.position.set(0, 0, 0);
        this.world.rotation.set(0, 0, 0);
        this.dock.mesh.visible = false;
        this._onResize();
        $('hud').classList.toggle('hidden', !this.started);
      });
    } catch (err) {
      this._toast('VR を開始できませんでした: ' + (err?.message || err));
    }
  }

  recenter() {
    const h = this.input.head;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.input.headQuat);
    this.world.position.set(h.x, THREE.MathUtils.clamp(h.y - 1.56, -0.7, 0.4), h.z);
    this.world.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
    this.audio.click(880);
  }

  startDesktop(realmIdx = this.realmIndex) {
    this.audio.ensure();
    this.started = true;
    $('start-screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this.switchRealm(realmIdx, true);
  }

  showStartScreen() {
    this.started = false;
    $('start-screen').classList.remove('hidden');
    $('hud').classList.add('hidden');
  }

  _handleUIAction(id) {
    if (id.startsWith('realm:')) { this.switchRealm(Number(id.slice(6)), true); return; }
    if (id === 'sys:recenter') { this.recenter(); return; }
    if (id === 'sys:mute') {
      this.audio.setMuted(!this.audio.muted);
      $('btn-mute').textContent = this.audio.muted ? '音 OFF' : '音 ON';
      return;
    }
    if (id === 'sys:hide') { this.dock.hiddenByUser = true; this.audio.click(380); return; }
    if (id === 'sys:secret_tap') { this._registerSecretTap(); return; }
    this.current?.onAction(id);
    this._syncDOMHUD(true);
  }

  _onKeyDown(e) {
    if (this.xrActive) return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;

    if (e.shiftKey && e.code === 'KeyD') {
      e.preventDefault();
      this.toggleSecretLayer();
      return;
    }
    if (e.key && e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
      this._keyBuffer = (this._keyBuffer + e.key.toLowerCase()).slice(-6);
      if (this._keyBuffer.endsWith('noos') || this._keyBuffer.endsWith('head')) {
        this._keyBuffer = '';
        this.toggleSecretLayer(true);
        return;
      }
    }

    if (!this.started) return;
    if (e.target && e.target.tagName === 'BUTTON' && e.code === 'Space') return;
    if (/^Digit[1-7]$/.test(e.code)) {
      const idx = Number(e.code.slice(5)) - 1;
      if (idx < 5 || this.secretUnlocked) this.switchRealm(idx, true);
    } else if (e.code === 'Space') {
      e.preventDefault();
      const state = this.current.getUIState();
      const hot = state.actions?.find((a) => a.hot) || state.actions?.[0];
      if (hot) this._handleUIAction(hot.id);
    } else if (e.code === 'KeyH') {
      this.hudHidden = !this.hudHidden;
      $('hud').classList.toggle('minimal', this.hudHidden);
    } else if (e.code === 'Escape') {
      this.showStartScreen();
    }
  }

  _updateDesktopCamera(dt) {
    const k = this.input.keys;
    if (k.has('ArrowLeft')) this.input.yaw -= dt * 1.4;
    if (k.has('ArrowRight')) this.input.yaw += dt * 1.4;

    const fwd = new THREE.Vector3(-Math.sin(this.input.yaw), 0, -Math.cos(this.input.yaw));
    const right = new THREE.Vector3(Math.cos(this.input.yaw), 0, -Math.sin(this.input.yaw));
    const spd = 2.2 * dt;
    if (k.has('KeyW')) this.camPos.addScaledVector(fwd, spd);
    if (k.has('KeyS')) this.camPos.addScaledVector(fwd, -spd);
    if (k.has('KeyA')) this.camPos.addScaledVector(right, -spd);
    if (k.has('KeyD')) this.camPos.addScaledVector(right, spd);
    if (k.has('KeyE')) this.camPos.y += spd;
    if (k.has('KeyQ')) this.camPos.y -= spd;

    if (this.input.wheelDelta) this.camPos.addScaledVector(fwd, -this.input.wheelDelta * 0.25);
    this.camPos.y = THREE.MathUtils.clamp(this.camPos.y, 0.45, 4.5);

    if (!this.started) {
      const idleYaw = Math.sin(this.t * 0.18) * 0.12;
      this.camera.position.set(Math.sin(this.t * 0.15) * 0.2, 1.62, 0.85);
      this.camera.rotation.set(-0.04, idleYaw, 0, 'YXZ');
    } else {
      this.camera.position.copy(this.camPos);
      this.camera.rotation.set(this.input.pitch, -this.input.yaw, 0, 'YXZ');
    }
    this.camera.updateMatrixWorld();
  }

  _updateDesktopClicks() {
    if (!this.started || this.xrActive) return;
    if (this.input.mouseJustDown && !this.input.mouseDragging) {
      const r = this.current;
      if (r.id === 'quantum') {
        if (this.input.mouseRay.distanceToPoint(new THREE.Vector3(-1.12, 0.4, -1.55)) < 0.7) {
          r.toggleChests();
        }
      } else if (r.id === 'gravity') {
        r.launchBoat();
      } else if (r.id === 'strings') {
        if (this.input.mouseRay.distanceToPoint(new THREE.Vector3(0, 1.45, -1.45)) < 0.55) {
          r.playSong((r.songIdx + 1) % 4 || 1);
        }
      }
    }
  }

  _updateVRDockInteraction() {
    this.lastHudHit = false;
    let hovered = null;
    for (const h of [this.input.L, this.input.R]) {
      if (!h.valid) continue;
      if (h.buttonDown(5)) {
        this.dock.hiddenByUser = !this.dock.hiddenByUser;
        this.audio.click(this.dock.hiddenByUser ? 360 : 720);
      }
      if (h.buttonDown(4) && !(this.input.L.grip && this.input.R.grip)) {
        this.cycleRealm(h.side === 'R' ? 1 : -1);
        h.haptic(0.32, 22);
      }

      const hit = this.dock.rayHit(h.ray);
      if (hit) {
        this.lastHudHit = true;
        this.input.setLaserVisual(h, hit.dist);
        if (hit.button) hovered = hit.button;
        if (hit.sliderVal != null && (h.trigger || h.grip)) {
          this.current.setSlider(hit.sliderVal);
          h.haptic(0.07, 8);
        } else if (hit.button && h.triggerDown) {
          this._handleUIAction(hit.button);
          h.haptic(0.38, 25);
        }
      } else {
        this.input.setLaserVisual(h, null);
      }
    }
    this.dock.hoverId = hovered;
  }

  _frame(xrFrame) {
    if (!this.ready) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t += dt;

    if (this.xrActive && xrFrame) {
      const ref = this.renderer.xr.getReferenceSpace();
      this.input.updateXR(xrFrame, ref, dt, this.t);
      if (this._recenterFrames > 0 && this.input.head.y > 0.3 && --this._recenterFrames === 0) this.recenter();
      this._updateVRDockInteraction();
    } else {
      this._updateDesktopCamera(dt);
      this.input.updateDesktop(this.camera);
      this._updateDesktopClicks();
    }

    this.world.updateMatrixWorld(true);
    this.current.update(dt, this.t, this.input);
    this.env.update(dt);

    const uiState = {
      ...this.current.getUIState(),
      realmIndex: this.realmIndex,
      visibleRealms: this.getVisibleRealms(),
      secretUnlocked: this.secretUnlocked,
      dark: this.env.state.dark,
      muted: this.audio.muted,
    };

    document.body.classList.toggle('dark-mode', this.env.state.dark > 0.5);

    if (this.xrActive) {
      this.dock.update(uiState);
    } else if (this.started) {
      this._domAcc += dt;
      if (this._domAcc > 0.08) {
        this._domAcc = 0;
        this._syncDOMHUD(false, uiState);
      }
    }

    this.input.endFrame();
    this.renderer.render(this.scene, this.camera);
  }

  _rebuildRealmButtons() {
    const startGrid = $('start-realms');
    const tabBar = $('realm-tabs');
    startGrid.innerHTML = '';
    tabBar.innerHTML = '';

    const visible = this.getVisibleRealms();
    tabBar.style.gridTemplateColumns = `repeat(${visible.length}, minmax(0, 1fr))`;

    visible.forEach((r) => {
      const chip = document.createElement('button');
      chip.className = 'realm-chip' + (r.secret ? ' secret' : '');
      const num = r.secret ? r.shortLabel.slice(0, 2) : `0${r.globalIdx + 1}`;
      const name = r.shortLabel.slice(3);
      chip.innerHTML = `<span class="num">${num}</span><span class="name">${name}</span>`;
      chip.onclick = () => {
        if (this.vrSupported) this.enterVR(r.globalIdx);
        else this.startDesktop(r.globalIdx);
      };
      startGrid.appendChild(chip);

      const tab = document.createElement('button');
      tab.className = 'tab-btn' + (r.secret ? ' secret' : '');
      tab.dataset.idx = String(r.globalIdx);
      tab.textContent = r.shortLabel;
      tab.onclick = () => this.switchRealm(r.globalIdx, true);
      tabBar.appendChild(tab);
    });
    this._syncRealmTabs();
  }

  _initDOM() {
    $('btn-vr').onclick = () => this.enterVR(this.realmIndex);
    $('btn-vr-top').onclick = () => this.enterVR(this.realmIndex);
    $('btn-pc').onclick = () => this.startDesktop(this.realmIndex);
    $('btn-menu').onclick = () => this.showStartScreen();
    $('btn-mute').onclick = () => this._handleUIAction('sys:mute');
    $('btn-hide-hud').onclick = () => {
      this.hudHidden = !this.hudHidden;
      $('hud').classList.toggle('minimal', this.hudHidden);
      $('btn-hide-hud').textContent = this.hudHidden ? '表示' : '最小化';
    };

    $('ver-sigil')?.addEventListener('click', () => this._registerSecretTap());
    $('hud-ver')?.addEventListener('click', () => this._registerSecretTap());

    const slider = $('param-slider');
    slider.addEventListener('input', () => {
      this.audio.ensure();
      this.current.setSlider(Number(slider.value));
      this._syncDOMHUD(false);
    });

    const status = $('vr-status');
    if (navigator.xr && navigator.xr.isSessionSupported) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((ok) => {
          this.vrSupported = ok;
          $('btn-vr').disabled = !ok;
          $('btn-vr-top').classList.toggle('hidden', !ok);
          status.textContent = ok
            ? '● VR ヘッドセット準備完了 — そのまま入れます'
            : '○ PC・スマホでもそのまま 3D で体験できます（Quest ブラウザなら VR）';
        })
        .catch(() => { status.textContent = '○ PC・スマホ 3D モードで体験できます'; });
    } else {
      status.textContent = '○ PC・スマホでもそのまま体験できます（Quest ブラウザなら VR）';
    }

    if (window.MATRIX_COSMOS_BUILD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  _syncRealmTabs() {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.idx) === this.realmIndex);
    });
  }

  _syncDOMHUD(forceActions = false, cachedState = null) {
    if (!this.current) return;
    const st = cachedState || this.current.getUIState();
    $('headline-text').textContent = st.headline || '';

    if (st.slider) {
      $('slider-label').textContent = st.slider.label;
      $('slider-readout').textContent = st.slider.readout;
      const sl = $('param-slider');
      if (document.activeElement !== sl) sl.value = String(st.slider.value);
    }

    const subTabsKey = JSON.stringify(st.subTabs || null);
    if (forceActions || subTabsKey !== this._lastSubTabsKey) {
      this._lastSubTabsKey = subTabsKey;
      const subBox = $('realm-subtabs');
      if (subBox) {
        if (st.subTabs && st.subTabs.length) {
          subBox.classList.remove('hidden');
          subBox.innerHTML = '';
          st.subTabs.forEach((t) => {
            const btn = document.createElement('button');
            btn.className = 'subtab-btn' + (this.current.secret ? ' secret' : '') + (t.active ? ' active' : '');
            btn.textContent = t.label;
            btn.onclick = () => this._handleUIAction(t.id);
            subBox.appendChild(btn);
          });
        } else {
          subBox.classList.add('hidden');
          subBox.innerHTML = '';
        }
      }
    }

    const actionsKey = JSON.stringify(st.actions);
    if (forceActions || actionsKey !== this._lastActionsKey) {
      this._lastActionsKey = actionsKey;
      const box = $('realm-actions');
      box.innerHTML = '';
      (st.actions || []).forEach((a) => {
        const btn = document.createElement('button');
        btn.className = 'act-btn' + (a.hot ? ' hot' : '') + (a.active ? ' active' : '');
        btn.textContent = a.label;
        btn.onclick = () => this._handleUIAction(a.id);
        box.appendChild(btn);
      });
    }
  }

  _toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 3800);
  }
}

new ConstructCosmosApp();
