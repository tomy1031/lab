// js/xr/wristMenu.js — 3D world-space VR Wrist Menu (CanvasTexture + laser pointer raycast).
// Mirrors the concept art: left category rail (建築/クラフト/道具/むら) + large pastel cards + action bar.
import * as THREE from 'three';
import { ITEMS, RECIPES, DYE_COLORS, ISLANDS } from '../core/constants.js';
import { canCraft, craftRecipe } from '../systems/crafting.js';

const W = 1024;
const H = 640;

export class VRWristMenu {
  constructor(state, audio, callbacks) {
    this.state = state;
    this.audio = audio;
    this.cb = callbacks; // { onUndo, onTeleportIsland, onToggleTime, onSave }

    this.visible = false;
    this.tab = 'build'; // 'build' | 'craft' | 'tools' | 'village'
    this.page = 0;
    this.hoveredId = null;
    this.hitZones = []; // { id, x, y, w, h, action }

    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    this.group = new THREE.Group();
    this.group.visible = false;

    const geo = new THREE.PlaneGeometry(0.68, 0.425);
    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.group.add(this.mesh);

    this.redraw();
  }

  toggle(force = null) {
    this.visible = force === null ? !this.visible : !!force;
    this.group.visible = this.visible;
    if (this.visible) this.redraw();
    if (this.audio) this.audio.playUiClick();
  }

  /** Anchor floating menu comfortably in front of the off-hand wrist, facing the head camera. */
  followWrist(handWorldPos, headWorldPos) {
    if (!this.visible) return;
    const target = handWorldPos.clone();
    target.y += 0.22;
    this.group.position.lerp(target, 0.22);
    this.group.lookAt(headWorldPos);
  }

  /** Raycast laser against the 3D panel; returns { hitPoint, hitZone } or null. */
  raycast(rayOrigin, rayDir) {
    if (!this.visible) return null;
    const raycaster = new THREE.Raycaster(rayOrigin, rayDir, 0.05, 4.0);
    const hits = raycaster.intersectObject(this.mesh, false);
    if (hits.length === 0) {
      if (this.hoveredId !== null) {
        this.hoveredId = null;
        this.redraw();
      }
      return null;
    }
    const uv = hits[0].uv;
    const cx = uv.x * W;
    const cy = (1 - uv.y) * H;
    let found = null;
    for (const z of this.hitZones) {
      if (cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h) {
        found = z;
        break;
      }
    }
    const nextHover = found ? found.id : null;
    if (nextHover !== this.hoveredId) {
      this.hoveredId = nextHover;
      this.redraw();
    }
    return { hitPoint: hits[0].point, zone: found };
  }

  click(zone) {
    if (!zone || !zone.action) return false;
    zone.action();
    this.redraw();
    return true;
  }

  _addBtn(id, x, y, w, h, action) {
    this.hitZones.push({ id, x, y, w, h, action });
  }

  redraw() {
    const ctx = this.ctx;
    this.hitZones.length = 0;
    ctx.clearRect(0, 0, W, H);

    // Outer frosted pastel glass panel
    ctx.fillStyle = 'rgba(34, 48, 86, 0.86)';
    ctx.strokeStyle = 'rgba(176, 232, 255, 0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(10, 10, W - 20, H - 20, 36);
    ctx.fill();
    ctx.stroke();

    // Left Tab Rail (4 categories matching proposal §05)
    const tabs = [
      { id: 'build', label: '🧱 建築' },
      { id: 'craft', label: '🔨 クラフト' },
      { id: 'tools', label: '🎨 道具・色' },
      { id: 'village', label: '☁️ むら・設定' },
    ];
    tabs.forEach((t, i) => {
      const bx = 28;
      const by = 40 + i * 116;
      const bw = 186;
      const bh = 96;
      const active = this.tab === t.id;
      const hover = this.hoveredId === `tab_${t.id}`;
      ctx.fillStyle = active ? '#73B8EC' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)';
      ctx.strokeStyle = active ? '#FFF9F4' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, bx + bw / 2, by + bh / 2);
      this._addBtn(`tab_${t.id}`, bx, by, bw, bh, () => {
        this.tab = t.id;
        this.page = 0;
        if (this.audio) this.audio.playUiClick();
      });
    });

    // Close button
    {
      const bx = 28; const by = 524; const bw = 186; const bh = 74;
      ctx.fillStyle = this.hoveredId === 'close' ? '#FF9AC0' : 'rgba(255,190,215,0.35)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('✕ とじる', bx + bw / 2, by + bh / 2);
      this._addBtn('close', bx, by, bw, bh, () => this.toggle(false));
    }

    // Main Content Area (x: 236..996, y: 34..512)
    if (this.tab === 'build') this._drawBuildTab(ctx);
    else if (this.tab === 'craft') this._drawCraftTab(ctx);
    else if (this.tab === 'tools') this._drawToolsTab(ctx);
    else this._drawVillageTab(ctx);

    // Bottom Quick Action Strip
    const actions = [
      { id: 'act_rot', label: `↻ 回転 (${this.state.rotation * 90}°)`, fn: () => { this.state.rotate90(); if (this.audio) this.audio.playUiClick(); } },
      { id: 'act_line', label: this.state.lineMode ? '📏 連続: ON' : '📏 連続: OFF', fn: () => { this.state.toggleLineMode(); if (this.audio) this.audio.playUiClick(); } },
      { id: 'act_undo', label: '↶ やり直す', fn: () => this.cb?.onUndo?.() },
      { id: 'act_time', label: '🌤 空をかえる', fn: () => this.cb?.onToggleTime?.() },
    ];
    actions.forEach((a, i) => {
      const bx = 236 + i * 190;
      const by = 528;
      const bw = 178;
      const bh = 68;
      ctx.fillStyle = this.hoveredId === a.id ? '#FFD7E5' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill();
      ctx.fillStyle = this.hoveredId === a.id ? '#3B2B4A' : '#FFFFFF';
      ctx.font = 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.label, bx + bw / 2, by + bh / 2);
      this._addBtn(a.id, bx, by, bw, bh, a.fn);
    });

    this.texture.needsUpdate = true;
  }

  _drawBuildTab(ctx) {
    const placeables = Object.values(ITEMS).filter((it) => it.kind === 'block' || it.kind === 'prop');
    const perPage = 12;
    const totalPages = Math.max(1, Math.ceil(placeables.length / perPage));
    this.page = ((this.page % totalPages) + totalPages) % totalPages;
    const slice = placeables.slice(this.page * perPage, this.page * perPage + perPage);

    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`建築ブロック・家具 (${this.page + 1}/${totalPages})`, 244, 62);

    this._drawPager(ctx, totalPages);

    slice.forEach((it, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const bx = 240 + col * 188;
      const by = 92 + row * 134;
      const bw = 176;
      const bh = 122;
      const sel = this.state.getSelectedItemId() === it.id;
      const hov = this.hoveredId === `item_${it.id}`;
      const cnt = this.state.getCount(it.id);

      ctx.fillStyle = sel ? 'rgba(115,184,236,0.65)' : hov ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.11)';
      ctx.strokeStyle = sel ? '#FFF9F4' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = sel ? 4 : 2;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      // Color swatch dot
      ctx.fillStyle = it.color || '#FFF';
      ctx.beginPath(); ctx.arc(bx + 36, by + 40, 18, 0, Math.PI * 2); ctx.fill();
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(it.icon, bx + bw / 2 + 12, by + 44);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(it.name, bx + bw / 2, by + 84);

      ctx.fillStyle = cnt > 0 ? '#B8F6FF' : '#FFB0C6';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(this.state.settings.creative ? '∞' : `所持: ${cnt}`, bx + bw / 2, by + 108);

      this._addBtn(`item_${it.id}`, bx, by, bw, bh, () => {
        this.state.assignHotbar(this.state.hotbarIndex, it.id);
        if (this.audio) this.audio.playUiClick();
      });
    });
  }

  _drawCraftTab(ctx) {
    const perPage = 6;
    const totalPages = Math.max(1, Math.ceil(RECIPES.length / perPage));
    this.page = ((this.page % totalPages) + totalPages) % totalPages;
    const slice = RECIPES.slice(this.page * perPage, this.page * perPage + perPage);

    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`クラフトレシピ (${this.page + 1}/${totalPages})`, 244, 62);
    this._drawPager(ctx, totalPages);

    slice.forEach((r, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 240 + col * 376;
      const by = 92 + row * 134;
      const bw = 362;
      const bh = 122;
      const ok = canCraft(this.state, r);
      const hov = this.hoveredId === `rec_${r.id}`;
      const outItem = ITEMS[r.out];

      ctx.fillStyle = hov ? 'rgba(255,215,229,0.32)' : 'rgba(255,255,255,0.11)';
      ctx.strokeStyle = ok ? '#9EDB74' : 'rgba(255,180,196,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText(`${outItem.icon} ${outItem.name} ×${r.count}`, bx + 18, by + 36);

      const mats = Object.entries(r.in)
        .map(([k, n]) => `${ITEMS[k]?.icon || ''}${ITEMS[k]?.name || k} ${this.state.getCount(k)}/${n}`)
        .join('  ');
      ctx.fillStyle = '#DCEEFF';
      ctx.font = '18px sans-serif';
      ctx.fillText(mats, bx + 18, by + 72);

      // Status pill
      ctx.fillStyle = ok ? '#87D65B' : 'rgba(255,150,175,0.45)';
      ctx.beginPath(); ctx.roundRect(bx + 18, by + 88, 128, 26, 12); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ok ? '✓ つくる' : '✕ たらない', bx + 82, by + 101);

      this._addBtn(`rec_${r.id}`, bx, by, bw, bh, () => {
        if (ok) {
          craftRecipe(this.state, r.id, this.audio);
          this.state.assignHotbar(this.state.hotbarIndex, r.out);
        }
      });
    });
  }

  _drawToolsTab(ctx) {
    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('どうぐ・畑の種・色かえパレット', 244, 62);

    const tools = ['axe', 'pickaxe', 'watering_can', 'dye_brush', 'seed'];
    tools.forEach((id, idx) => {
      const it = ITEMS[id];
      const bx = 240 + idx * 150;
      const by = 96;
      const bw = 138;
      const bh = 132;
      const sel = this.state.getSelectedItemId() === id;
      ctx.fillStyle = sel ? 'rgba(115,184,236,0.7)' : 'rgba(255,255,255,0.12)';
      ctx.strokeStyle = sel ? '#FFFFFF' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '38px sans-serif';
      ctx.fillText(it.icon, bx + bw / 2, by + 48);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(it.name, bx + bw / 2, by + 98);

      this._addBtn(`tool_${id}`, bx, by, bw, bh, () => {
        this.state.assignHotbar(this.state.hotbarIndex, id);
        if (this.audio) this.audio.playUiClick();
      });
    });

    // Dye colors
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('色かえブラシの色（えらんでブロックをクリック）', 244, 272);

    DYE_COLORS.forEach((d, i) => {
      const bx = 240 + i * 124;
      const by = 296;
      const bw = 114;
      const bh = 98;
      const sel = this.state.dyeIndex === i;
      ctx.fillStyle = d.hex;
      ctx.strokeStyle = sel ? '#FFFFFF' : 'rgba(60,50,80,0.35)';
      ctx.lineWidth = sel ? 6 : 2;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#3D304D';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.name, bx + bw / 2, by + bh / 2);

      this._addBtn(`dye_${d.id}`, bx, by, bw, bh, () => {
        this.state.dyeIndex = i;
        this.state.assignHotbar(this.state.hotbarIndex, 'dye_brush');
        if (this.audio) this.audio.playUiClick();
      });
    });
  }

  _drawVillageTab(ctx) {
    ctx.fillStyle = '#FFE4F0';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('空島ワープ・VR快適設定', 244, 62);

    // 4 Island Fast-Travel buttons
    ISLANDS.forEach((isl, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 240 + col * 376;
      const by = 96 + row * 102;
      const bw = 362;
      const bh = 88;
      ctx.fillStyle = this.hoveredId === `isl_${isl.id}` ? 'rgba(115,184,236,0.55)' : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 20); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`☁️ ${isl.name}`, bx + 22, by + 34);
      ctx.fillStyle = '#CFE8FF';
      ctx.font = '17px sans-serif';
      ctx.fillText(isl.subtitle, bx + 22, by + 64);

      this._addBtn(`isl_${isl.id}`, bx, by, bw, bh, () => {
        this.cb?.onTeleportIsland?.(isl.id);
        this.toggle(false);
      });
    });

    // Comfort & Sandbox Toggles
    const toggles = [
      { id: 'tog_loco', label: `移動: ${this.state.settings.locomotion === 'teleport' ? 'テレポート' : '連続移動'}`, fn: () => this.state.updateSetting('locomotion', this.state.settings.locomotion === 'teleport' ? 'smooth' : 'teleport') },
      { id: 'tog_seat', label: `座位モード: ${this.state.settings.seated ? 'ON' : 'OFF'}`, fn: () => this.state.updateSetting('seated', !this.state.settings.seated) },
      { id: 'tog_crea', label: `自由建築: ${this.state.settings.creative ? 'ON (∞)' : 'OFF'}`, fn: () => this.state.updateSetting('creative', !this.state.settings.creative) },
      { id: 'tog_save', label: '💾 いま保存する', fn: () => this.cb?.onSave?.() },
    ];
    toggles.forEach((t, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 240 + col * 376;
      const by = 320 + row * 94;
      const bw = 362;
      const bh = 80;
      ctx.fillStyle = this.hoveredId === t.id ? '#FFD7E5' : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill();
      ctx.fillStyle = this.hoveredId === t.id ? '#3B2B4A' : '#FFFFFF';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, bx + bw / 2, by + bh / 2);
      this._addBtn(t.id, bx, by, bw, bh, () => {
        t.fn();
        if (this.audio) this.audio.playUiClick();
      });
    });
  }

  _drawPager(ctx, totalPages) {
    if (totalPages <= 1) return;
    const drawP = (id, label, x, delta) => {
      ctx.fillStyle = this.hoveredId === id ? '#FFD7E5' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.roundRect(x, 34, 88, 44, 14); ctx.fill();
      ctx.fillStyle = this.hoveredId === id ? '#3B2B4A' : '#FFFFFF';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + 44, 56);
      this._addBtn(id, x, 34, 88, 44, () => {
        this.page += delta;
        if (this.audio) this.audio.playUiClick();
      });
    };
    drawP('pg_prev', '◀', 796, -1);
    drawP('pg_next', '▶', 896, 1);
  }
}
