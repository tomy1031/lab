// js/hud3d.js — Ultra-clean, minimal-wording VR dock & succinct 3D floating badges (ZERO physics jargon)
import * as THREE from 'three';
import { MARK } from './kit.js';

const FONT = '"Inter", "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", system-ui, sans-serif';
const MONO = '"JetBrains Mono", "SFMono-Regular", Consolas, monospace';

// Minimal succinct badge (for clear everyday counters like "あなた: 5秒" or "街: 50年", never long paragraphs!)
export function makeBadge(
  text,
  { w = 0.72, h = 0.18, color = '#0f172a', bg = 'rgba(255,255,255,0.95)', border = 'rgba(15,23,42,0.22)', fontSize = 44 } = {}
) {
  const cw = Math.max(320, Math.round(w * 960));
  const ch = Math.max(112, Math.round(h * 960));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const draw = (txt, col = color, bgCol = bg, borderCol = border) => {
    ctx.clearRect(0, 0, cw, ch);
    if (bgCol) {
      ctx.fillStyle = bgCol;
      ctx.beginPath();
      ctx.roundRect(6, 6, cw - 12, ch - 12, 28);
      ctx.fill();
      ctx.strokeStyle = borderCol || col;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    const effSize = Math.min(Math.round(ch * 0.52), Math.round(fontSize * 1.72));
    ctx.font = `800 ${effSize}px ${FONT}`;
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = String(txt).split('\n');
    const lh = effSize * 1.2;
    const y0 = ch / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, i) => ctx.fillText(line, cw / 2, y0 + i * lh, cw - 48));
    tex.needsUpdate = true;
  };
  draw(text, color, bg, border);

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  );
  mesh.renderOrder = 10;
  mesh.userData.updateText = draw;
  return mesh;
}

// Keep alias so any helper works seamlessly
export const makeHoloLabel = makeBadge;

export class HoloDock {
  constructor(app) {
    this.app = app;
    this.W = 1280;
    this.H = 560;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d');

    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;

    this.widthM = 1.24;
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
    this.mesh.position.set(0, 0.8, -1.04);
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
      if (cx >= sr.x - 16 && cx <= sr.x + sr.w + 16 && cy >= sr.y - 18 && cy <= sr.y + sr.h + 18) {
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

    c.fillStyle = dark ? 'rgba(10, 16, 28, 0.9)' : 'rgba(255, 255, 255, 0.92)';
    c.beginPath();
    c.roundRect(8, 8, W - 16, H - 16, 26);
    c.fill();
    c.strokeStyle = dark ? 'rgba(148, 197, 255, 0.28)' : 'rgba(15, 23, 42, 0.14)';
    c.lineWidth = 2.5;
    c.stroke();

    const ink = dark ? '#f8fafc' : '#0f172a';
    const muted = dark ? '#94a3b8' : '#475569';
    const accent = dark ? '#38bdf8' : '#0284c7';
    const secretCol = dark ? '#f59e0b' : '#b45309';

    // Row 1: Realm Tabs
    const visibleRealms = state.visibleRealms;
    const padX = 26;
    const gap = 10;
    const tabW = (W - padX * 2 - gap * (visibleRealms.length - 1)) / visibleRealms.length;
    const tabY = 20;
    const tabH = 52;
    visibleRealms.forEach((r, i) => {
      const x = padX + i * (tabW + gap);
      const id = `realm:${r.globalIdx}`;
      const active = r.globalIdx === state.realmIndex;
      const hover = this.hoverId === id;
      const isSecret = !!r.secret;

      c.beginPath();
      c.roundRect(x, tabY, tabW, tabH, 12);
      c.fillStyle = active
        ? (isSecret ? secretCol : accent)
        : hover
          ? (dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)')
          : isSecret
            ? (dark ? 'rgba(245,158,11,0.14)' : 'rgba(245,158,11,0.12)')
            : (dark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)');
      c.fill();

      c.fillStyle = active ? '#ffffff' : isSecret ? secretCol : ink;
      c.font = `700 ${visibleRealms.length > 5 ? 18 : 21}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(r.shortLabel, x + tabW / 2, tabY + tabH / 2 + 1, tabW - 12);
      this.buttons.push({ id, x, y: tabY, w: tabW, h: tabH });
    });

    // Row 1.5: Optional Sub-Screen Tabs (for finely-divided Noos / Harding / Physics screens)
    const hasSub = !!(state.subTabs && state.subTabs.length);
    if (hasSub) {
      const subY = 82;
      const subH = 44;
      const subGap = 8;
      const subW = (W - padX * 2 - subGap * (state.subTabs.length - 1)) / state.subTabs.length;
      state.subTabs.forEach((st, i) => {
        const x = padX + i * (subW + subGap);
        const hover = this.hoverId === st.id;
        c.beginPath();
        c.roundRect(x, subY, subW, subH, 10);
        c.fillStyle = st.active
          ? (state.realmIndex >= 5 ? secretCol : (dark ? accent : '#0f172a'))
          : hover
            ? (dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.09)')
            : (dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.045)');
        c.fill();
        c.fillStyle = st.active ? (dark && state.realmIndex < 5 ? '#020617' : '#ffffff') : ink;
        c.font = `800 ${state.subTabs.length > 5 ? 16 : 19}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(st.label, x + subW / 2, subY + subH / 2 + 1, subW - 10);
        this.buttons.push({ id: st.id, x, y: subY, w: subW, h: subH });
      });
    }

    // Row 2: what to do now, then what it shows (or the longer explanation when it is open)
    const top = hasSub ? 138 : 84;
    if (state.detailOpen && state.detail) {
      const mk = MARK[state.detail.mark];
      c.font = `800 21px ${FONT}`;
      const mw = c.measureText(mk.label).width + 28;
      c.fillStyle = mk.color; c.beginPath(); c.roundRect(padX, top, mw, 34, 8); c.fill();
      c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(mk.label, padX + 14, top + 18);
      this._wrap(state.detail.text, padX, top + 60, W - padX * 2, state.slider ? 210 : 280, 24, ink, 'left');
    } else {
      if (state.task) {
        c.fillStyle = '#f97316'; c.beginPath(); c.roundRect(padX, top, W - padX * 2, 52, 12); c.fill();
        c.fillStyle = '#1c0a00'; c.font = `800 27px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(state.task, W / 2, top + 27, W - padX * 2 - 24);
      }
      this._wrap(state.headline || '', W / 2, top + 88, W - padX * 2 - 10, state.slider ? 170 : 240, 31, ink, 'center');
    }

    // Row 3: Tactile Slider
    if (state.slider) {
      const sy = 390;
      const sh = 50;
      c.fillStyle = muted;
      c.font = `700 22px ${FONT}`;
      c.textAlign = 'left';
      c.fillText(state.slider.label, padX + 4, sy + sh / 2);

      const barX = 280;
      const barW = W - barX - 220;
      const barY = sy + 16;
      const barH = 18;
      this._sliderRect = { x: barX, y: barY, w: barW, h: barH };

      c.fillStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)';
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
      c.font = `800 23px ${FONT}`;
      c.textAlign = 'right';
      c.fillText(state.slider.readout, W - padX - 4, sy + sh / 2);
    }

    // Row 4: Action Buttons + hidden v3 sigil
    const actions = [
      ...(state.actions || []),
      ...(state.detail ? [{ id: 'sys:detail', label: state.detailOpen ? 'とじる' : 'くわしく', active: !!state.detailOpen }] : []),
      { id: 'sys:recenter', label: '正面' },
      { id: 'sys:hide', label: '隠す' },
    ];
    const ay = 464;
    const ah = 68;
    const rightReserve = 82;
    const aw = (W - padX * 2 - rightReserve - gap * (actions.length - 1)) / actions.length;
    actions.forEach((a, i) => {
      const x = padX + i * (aw + gap);
      const hover = this.hoverId === a.id;
      c.beginPath();
      c.roundRect(x, ay, aw, ah, 12);
      if (a.hot) {
        c.fillStyle = a.active ? '#dc2626' : (dark ? 'rgba(220,38,38,0.28)' : 'rgba(220,38,38,0.12)');
      } else if (a.active) {
        c.fillStyle = dark ? 'rgba(56,189,248,0.25)' : 'rgba(2,132,199,0.14)';
      } else if (hover) {
        c.fillStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.08)';
      } else {
        c.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
      }
      c.fill();
      c.strokeStyle = a.hot ? '#dc2626' : a.active ? accent : (dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)');
      c.lineWidth = a.hot || a.active ? 2.5 : 1.5;
      c.stroke();

      c.fillStyle = a.hot && a.active ? '#ffffff' : a.hot ? (dark ? '#fecaca' : '#b91c1c') : ink;
      c.font = `700 20px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(a.label, x + aw / 2, ay + ah / 2 + 1, aw - 12);
      this.buttons.push({ id: a.id, x, y: ay, w: aw, h: ah });
    });

    const sx = W - padX - 70;
    c.fillStyle = state.secretUnlocked ? secretCol : muted;
    c.globalAlpha = state.secretUnlocked ? 0.9 : 0.4;
    c.font = `700 18px ${MONO}`;
    c.textAlign = 'center';
    c.fillText(state.secretUnlocked ? '◆ v7' : 'v7', sx + 35, ay + ah / 2);
    c.globalAlpha = 1;
    this.buttons.push({ id: 'sys:secret_tap', x: sx, y: ay, w: 70, h: ah });

    this.tex.needsUpdate = true;
  }

  // Japanese text has no spaces, so break anywhere that keeps 、。 off the start of a line; shrink until it fits the box
  _wrap(str, x, y, w, h, px, color, align) {
    const c = this.ctx;
    c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
    for (let size = px; ; size -= 2) {
      c.font = `800 ${size}px ${FONT}`;
      const lines = [];
      for (const para of String(str).split('\n')) {
        let cur = '';
        for (const ch of para) {
          if (c.measureText(cur + ch).width > w && !'、。）」！？'.includes(ch)) { lines.push(cur); cur = ch; } else cur += ch;
        }
        lines.push(cur);
      }
      const lh = size * 1.42;
      if (lines.length * lh <= h || size <= 16) {
        const y0 = align === 'center' ? y + Math.max(0, (Math.min(h, px * 1.42 * 3) - lines.length * lh) / 2) : y;
        lines.forEach((l, i) => c.fillText(l, x, y0 + lh * (i + 0.4)));
        return;
      }
    }
  }

  update(state) {
    this.mesh.visible = this.app.xrActive && !this.hiddenByUser;
    if (!this.mesh.visible) return;
    // scenes with something on a table in front of you put the dock to your left
    const side = this.app.current.dockSide || false; // true = beside the table, 'far' = further round, clear of a wide table
    if (side !== this._side) {
      this._side = side;
      this.mesh.rotation.order = 'YXZ';
      if (side === 'far') { this.mesh.position.set(-0.86, 0.98, -0.5); this.mesh.rotation.set(-0.42, 0.98, 0); this.mesh.scale.setScalar(0.82); }
      else if (side) { this.mesh.position.set(-0.74, 0.98, -0.66); this.mesh.rotation.set(-0.42, 0.84, 0); this.mesh.scale.setScalar(0.82); }
      else { this.mesh.position.set(0, 0.8, -1.04); this.mesh.rotation.set(-0.56, 0, 0); this.mesh.scale.setScalar(1); }
    }
    const key = JSON.stringify([
      state.realmIndex,
      state.secretUnlocked,
      state.dark > 0.5,
      state.headline,
      state.task,
      state.detailOpen && state.detail?.text,
      state.slider?.value?.toFixed(3),
      state.slider?.readout,
      state.subTabs?.map((t) => `${t.id}:${t.active}`),
      state.actions?.map((a) => `${a.id}:${a.active}:${a.label}`),
      this.hoverId,
    ]);
    if (key !== this._lastStateKey) {
      this._lastStateKey = key;
      this.draw(state);
    }
  }
}
