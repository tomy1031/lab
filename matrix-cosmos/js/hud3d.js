// js/hud3d.js — Minimalist frosted architectural glass VR console & clean diegetic world labels
// Automatically adapts between Light Construct (pearl/graphite) and Dark Cosmos (obsidian/ice) and reveals hidden realms only when unlocked.
import * as THREE from 'three';

const FONT = '"Inter", "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", system-ui, sans-serif';
const MONO = '"JetBrains Mono", "SFMono-Regular", Consolas, monospace';

export function makeHoloLabel(
  text,
  { w = 0.85, h = 0.2, color = '#0f172a', bg = 'rgba(255,255,255,0.84)', border = 'rgba(15,23,42,0.18)', fontSize = 36 } = {}
) {
  const cw = Math.round(w * 900);
  const ch = Math.round(h * 900);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(256, cw);
  canvas.height = Math.max(96, ch);
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (txt, col = color, bgOverride = bg, borderOverride = border) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (bgOverride) {
      ctx.fillStyle = bgOverride;
      ctx.beginPath();
      ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, 18);
      ctx.fill();
      ctx.strokeStyle = borderOverride || col;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.font = `700 ${fontSize}px ${FONT}`;
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = String(txt).split('\n');
    const lh = fontSize * 1.28;
    const y0 = canvas.height / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, y0 + i * lh));
    tex.needsUpdate = true;
  };
  draw(text, color, bg, border);

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  mesh.userData.updateText = draw;
  return mesh;
}

export class HoloDock {
  constructor(app) {
    this.app = app;
    this.W = 1320;
    this.H = 400;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d');

    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;

    this.widthM = 1.18;
    this.heightM = (this.widthM * this.H) / this.W;

    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.widthM, this.heightM),
      new THREE.MeshBasicMaterial({
        map: this.tex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      })
    );
    // Serene low waist-height floating architectural console
    this.mesh.position.set(0, 0.86, -1.06);
    this.mesh.rotation.x = -0.56;
    this.mesh.renderOrder = 25;
    this.mesh.visible = false;

    this.buttons = [];
    this.hoverId = null;
    this.hiddenByUser = false;
    this._inv = new THREE.Matrix4();
    this._sliderRect = null;
    this._lastStateKey = '';
  }

  rayHit(ray) {
    if (!this.mesh.visible) return null;
    this.mesh.updateWorldMatrix(true, false);
    this._inv.copy(this.mesh.matrixWorld).invert();
    const o = ray.origin.clone().applyMatrix4(this._inv);
    const d = ray.direction.clone().transformDirection(this._inv);
    if (Math.abs(d.z) < 1e-6) return null;
    const t = -o.z / d.z;
    if (t < 0 || t > 4.5) return null;
    const lx = o.x + d.x * t;
    const ly = o.y + d.y * t;
    if (Math.abs(lx) > this.widthM * 0.5 || Math.abs(ly) > this.heightM * 0.5) return null;

    const cx = (lx / this.widthM + 0.5) * this.W;
    const cy = (0.5 - ly / this.heightM) * this.H;
    const wp = new THREE.Vector3(lx, ly, 0).applyMatrix4(this.mesh.matrixWorld);
    const dist = wp.distanceTo(ray.origin);

    let sliderVal = null;
    if (this._sliderRect) {
      const sr = this._sliderRect;
      if (cx >= sr.x - 14 && cx <= sr.x + sr.w + 14 && cy >= sr.y - 16 && cy <= sr.y + sr.h + 16) {
        sliderVal = THREE.MathUtils.clamp((cx - sr.x) / sr.w, 0, 1);
      }
    }
    const btn = this.buttons.find((b) => cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h);
    return { dist, point: wp, button: btn ? btn.id : null, sliderVal };
  }

  draw(state) {
    const c = this.ctx;
    const W = this.W;
    const H = this.H;
    const dark = state.dark > 0.5;
    this.buttons = [];
    this._sliderRect = null;
    c.clearRect(0, 0, W, H);

    // Frosted glass card
    c.fillStyle = dark ? 'rgba(9, 14, 26, 0.86)' : 'rgba(255, 255, 255, 0.88)';
    c.beginPath();
    c.roundRect(8, 8, W - 16, H - 16, 24);
    c.fill();
    c.strokeStyle = dark ? 'rgba(148, 197, 255, 0.28)' : 'rgba(15, 23, 42, 0.14)';
    c.lineWidth = 2.5;
    c.stroke();

    const ink = dark ? '#f1f5f9' : '#0f172a';
    const muted = dark ? '#94a3b8' : '#475569';
    const accent = dark ? '#38bdf8' : '#0284c7';
    const secretCol = dark ? '#f59e0b' : '#b45309';

    // Row 1: Visible Realm Tabs (5 normal, or 7 when secret debug layer is unlocked!)
    const visibleRealms = state.visibleRealms;
    const padX = 28;
    const gap = 10;
    const tabW = (W - padX * 2 - gap * (visibleRealms.length - 1)) / visibleRealms.length;
    const tabY = 24;
    const tabH = 58;
    visibleRealms.forEach((r, i) => {
      const x = padX + i * (tabW + gap);
      const id = `realm:${r.globalIdx}`;
      const active = r.globalIdx === state.realmIndex;
      const hover = this.hoverId === id;
      const isSecret = !!r.secret;

      c.beginPath();
      c.roundRect(x, tabY, tabW, tabH, 12);
      if (active) {
        c.fillStyle = isSecret ? secretCol : accent;
      } else if (hover) {
        c.fillStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)';
      } else {
        c.fillStyle = isSecret
          ? (dark ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.12)')
          : (dark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)');
      }
      c.fill();
      c.strokeStyle = active
        ? (isSecret ? secretCol : accent)
        : isSecret
          ? 'rgba(217, 119, 6, 0.5)'
          : (dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)');
      c.lineWidth = active ? 2.5 : 1.5;
      c.stroke();

      c.fillStyle = active ? '#ffffff' : isSecret ? secretCol : ink;
      c.font = `700 ${visibleRealms.length > 5 ? 19 : 22}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(r.shortLabel, x + tabW / 2, tabY + tabH / 2 + 1);
      this.buttons.push({ id, x, y: tabY, w: tabW, h: tabH });
    });

    // Row 2: Live Perception Telemetry + Poetic Insight
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = accent;
    c.font = `700 22px ${MONO}`;
    c.fillText(state.telemetry || '', padX + 4, 116);

    c.fillStyle = ink;
    c.font = `600 25px ${FONT}`;
    c.fillText(state.insight || '', padX + 4, 160);

    // Row 3: Primary Continuous Experience Slider
    if (state.slider) {
      const sy = 204;
      const sh = 50;
      c.fillStyle = muted;
      c.font = `700 21px ${FONT}`;
      c.textAlign = 'left';
      c.fillText(state.slider.label, padX + 4, sy + sh / 2);

      const barX = 310;
      const barW = W - barX - 200;
      const barY = sy + 16;
      const barH = 18;
      this._sliderRect = { x: barX, y: barY, w: barW, h: barH };

      c.fillStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.10)';
      c.beginPath();
      c.roundRect(barX, barY, barW, barH, 9);
      c.fill();

      const fillW = Math.max(12, barW * state.slider.value);
      const grad = c.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.65, '#38bdf8');
      grad.addColorStop(1, '#d97706');
      c.fillStyle = grad;
      c.beginPath();
      c.roundRect(barX, barY, fillW, barH, 9);
      c.fill();

      const kx = barX + barW * state.slider.value;
      c.beginPath();
      c.arc(kx, barY + barH / 2, 16, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 3.5;
      c.stroke();

      c.fillStyle = ink;
      c.font = `800 23px ${MONO}`;
      c.textAlign = 'right';
      c.fillText(state.slider.readout, W - padX - 4, sy + sh / 2);
    }

    // Row 4: Realm Actions + System Controls + subtle hidden v2.0 tap-sigil
    const actions = [
      ...(state.actions || []),
      { id: 'sys:recenter', label: '正面補正' },
      { id: 'sys:mute', label: state.muted ? '音 OFF' : '音 ON' },
      { id: 'sys:hide', label: 'B/Y 隠す' },
    ];
    const ay = 292;
    const ah = 62;
    const rightReserve = 86;
    const aw = (W - padX * 2 - rightReserve - gap * (actions.length - 1)) / actions.length;
    actions.forEach((a, i) => {
      const x = padX + i * (aw + gap);
      const hover = this.hoverId === a.id;
      c.beginPath();
      c.roundRect(x, ay, aw, ah, 12);
      if (a.hot) {
        c.fillStyle = a.active ? '#dc2626' : (dark ? 'rgba(220,38,38,0.28)' : 'rgba(220,38,38,0.12)');
      } else if (a.active) {
        c.fillStyle = dark ? 'rgba(56,189,248,0.24)' : 'rgba(2,132,199,0.14)';
      } else if (hover) {
        c.fillStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.08)';
      } else {
        c.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
      }
      c.fill();
      c.strokeStyle = a.hot ? '#dc2626' : a.active ? accent : (dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)');
      c.lineWidth = a.hot || a.active ? 2.2 : 1.5;
      c.stroke();

      c.fillStyle = a.hot && a.active ? '#ffffff' : a.hot ? (dark ? '#fecaca' : '#b91c1c') : ink;
      c.font = `700 21px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(a.label, x + aw / 2, ay + ah / 2 + 1);
      this.buttons.push({ id: a.id, x, y: ay, w: aw, h: ah });
    });

    // Subtle unobtrusive version sigil on bottom-right (tap 5 times in VR to unlock hidden realms!)
    const sx = W - padX - 72;
    c.fillStyle = state.secretUnlocked ? secretCol : muted;
    c.globalAlpha = state.secretUnlocked ? 0.9 : 0.45;
    c.font = `700 18px ${MONO}`;
    c.textAlign = 'center';
    c.fillText(state.secretUnlocked ? '◆ v2' : 'v2.0', sx + 36, ay + ah / 2);
    c.globalAlpha = 1;
    this.buttons.push({ id: 'sys:secret_tap', x: sx, y: ay, w: 72, h: ah });

    this.tex.needsUpdate = true;
  }

  update(state) {
    this.mesh.visible = this.app.xrActive && !this.hiddenByUser;
    if (!this.mesh.visible) return;
    const key = JSON.stringify([
      state.realmIndex,
      state.secretUnlocked,
      state.dark > 0.5,
      state.telemetry,
      state.insight,
      state.slider?.value?.toFixed(3),
      state.slider?.readout,
      state.actions?.map((a) => `${a.id}:${a.active}:${a.label}`),
      state.muted,
      this.hoverId,
    ]);
    if (key !== this._lastStateKey) {
      this._lastStateKey = key;
      this.draw(state);
    }
  }
}
