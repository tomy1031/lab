// js/ui/hud.js — Pastel Glassmorphic HUD, Hotbar, 4-Tab Wrist Menu Overlay (建築/クラフト/もちもの/むら・設定),
// Quest Tracker, Toast notifications & Island JSON Export/Import + Photo Snapshot.
import { ITEMS, RECIPES, DYE_COLORS, ISLANDS, QUESTS } from '../core/constants.js';
import { canCraft, craftRecipe } from '../systems/crafting.js';
import { renderItemIconSvg } from './icons.js';

export class HudUI {
  constructor(state, audio, callbacks) {
    this.state = state;
    this.audio = audio;
    this.cb = callbacks;

    this.menuOpen = false;
    this.activeTab = 'build';
    this._toastTimer = null;

    this.el = {
      hud: document.getElementById('hud'),
      hotbar: document.getElementById('hotbar'),
      questTitle: document.getElementById('quest-title'),
      questDesc: document.getElementById('quest-desc'),
      questBar: document.getElementById('quest-bar-fill'),
      islandBadge: document.getElementById('island-badge'),
      modeChips: document.getElementById('mode-chips'),
      contextHint: document.getElementById('context-hint'),
      holdRing: document.getElementById('hold-ring'),
      holdCircle: document.getElementById('hold-ring-circle'),
      toast: document.getElementById('toast'),
      menuModal: document.getElementById('wrist-modal'),
      menuBody: document.getElementById('wrist-body'),
      menuTabs: document.querySelectorAll('#wrist-tabs button'),
      btnCloseMenu: document.getElementById('btn-close-wrist'),
      btnOpenMenu: document.getElementById('btn-open-wrist'),
      importInput: document.getElementById('island-import-input'),
    };

    this._bindEvents();
    this.state.onChange(() => this.refresh());
    this.refresh();
  }

  _bindEvents() {
    this.el.menuTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.el.menuTabs.forEach((b) => b.classList.toggle('active', b === btn));
        this.renderMenuBody();
        this.audio?.playUiClick();
      });
    });

    this.el.btnCloseMenu?.addEventListener('click', () => this.setMenuOpen(false));
    this.el.btnOpenMenu?.addEventListener('click', () => this.setMenuOpen(!this.menuOpen));

    this.el.importInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        this.cb?.onImportIsland?.(data);
        this.toast('☁️ 空島のデータを読み込みました！');
      } catch {
        this.toast('ファイルの読み込みに失敗しました');
      }
      e.target.value = '';
    });
  }

  setMenuOpen(open) {
    this.menuOpen = !!open;
    this.el.menuModal?.classList.toggle('hidden', !this.menuOpen);
    if (this.menuOpen) {
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.renderMenuBody();
    }
    this.cb?.onMenuToggle?.(this.menuOpen);
  }

  setIslandName(name) {
    if (this.el.islandBadge) this.el.islandBadge.textContent = `☁️ ${name}`;
  }

  setContextHint(text) {
    if (!this.el.contextHint) return;
    if (this.el.contextHint.textContent !== text) {
      this.el.contextHint.textContent = text || '';
      this.el.contextHint.classList.toggle('hidden', !text);
    }
  }

  setHoldProgress(progress) {
    if (!this.el.holdRing || !this.el.holdCircle) return;
    const active = progress > 0.01;
    this.el.holdRing.classList.toggle('hidden', !active);
    if (active) {
      const circ = 2 * Math.PI * 20;
      this.el.holdCircle.style.strokeDasharray = `${circ}`;
      this.el.holdCircle.style.strokeDashoffset = `${circ * (1 - progress)}`;
    }
  }

  toast(msg, duration = 3400) {
    if (!this.el.toast) return;
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, duration);
  }

  refresh() {
    document.body.classList.toggle('large-text', this.state.settings.textSize === 'large');
    this.renderHotbar();
    this.renderQuest();
    this.renderModeChips();
    if (this.menuOpen) this.renderMenuBody();
  }

  renderHotbar() {
    if (!this.el.hotbar) return;
    this.el.hotbar.innerHTML = '';
    this.state.hotbar.forEach((itemId, idx) => {
      const it = ITEMS[itemId];
      if (!it) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot' + (idx === this.state.hotbarIndex ? ' active' : '');
      const cnt = it.kind === 'tool' ? '' : (this.state.settings.creative ? '∞' : this.state.getCount(itemId));
      const shortLabel = {
        roof_block: 'もふ屋根',
        lantern: 'ランプ',
        bridge_plank: 'くも橋',
        pickaxe: 'つるはし',
        watering_can: 'ジョウロ',
        dye_brush: '色ブラシ',
        lavender_plush: 'ラベンダー',
      }[itemId] || it.name;
      btn.innerHTML = `
        <span class="slot-key">${idx + 1}</span>
        <span class="slot-swatch">${renderItemIconSvg(itemId)}</span>
        <span class="slot-name">${shortLabel}</span>
        ${cnt !== '' ? `<span class="slot-cnt">${cnt}</span>` : ''}
      `;
      btn.addEventListener('click', () => {
        this.state.selectHotbar(idx);
        this.audio?.playUiClick();
      });
      this.el.hotbar.appendChild(btn);
    });
  }

  renderQuest() {
    const q = this.state.getActiveQuest();
    if (!this.el.questTitle) return;
    if (!q) {
      this.el.questTitle.textContent = '✨ すべての案内クエスト達成！';
      this.el.questDesc.textContent = 'あとは自由に島を飾ったり、住民と暮らして楽しもう♪';
      if (this.el.questBar) this.el.questBar.style.width = '100%';
      return;
    }
    this.el.questTitle.textContent = q.title;
    this.el.questDesc.textContent = `${q.desc} (${q.progress}/${q.target})`;
    if (this.el.questBar) {
      this.el.questBar.style.width = `${Math.round((q.progress / q.target) * 100)}%`;
    }
  }

  renderModeChips() {
    if (!this.el.modeChips) return;
    const dye = this.state.getCurrentDye();
    const timeLabel = this.state.settings.timeOfDay === 'day' ? '☀️ 昼' : this.state.settings.timeOfDay === 'sunset' ? '🌅 夕' : '🌙 星の夜';
    this.el.modeChips.innerHTML = `
      <span class="chip">↻ 向き ${this.state.rotation * 90}° <kbd>R</kbd></span>
      <span class="chip ${this.state.lineMode ? 'on' : ''}">📏 連続配置 ${this.state.lineMode ? 'ON' : 'OFF'} <kbd>L</kbd></span>
      <span class="chip"><i class="dot" style="background:${dye.hex}"></i>色:${dye.name} <kbd>C</kbd></span>
      <span class="chip">${timeLabel} <kbd>T</kbd></span>
      ${this.state.settings.creative ? '<span class="chip on">✨ 自由建築</span>' : ''}
    `;
  }

  renderMenuBody() {
    const body = this.el.menuBody;
    if (!body) return;

    if (this.activeTab === 'build') {
      const list = Object.values(ITEMS).filter((it) => it.kind === 'block' || it.kind === 'prop');
      body.innerHTML = `
        <p class="menu-lead">クリックすると今のスロットにセットしてすぐ置けます（合計 ${list.length} 種類）</p>
        <div class="card-grid">
          ${list.map((it) => {
            const cnt = this.state.settings.creative ? '∞' : this.state.getCount(it.id);
            const active = this.state.getSelectedItemId() === it.id ? 'active' : '';
            return `
              <button type="button" class="item-card ${active}" data-equip="${it.id}">
                <span class="ic-swatch">${renderItemIconSvg(it.id)}</span>
                <b>${it.name}</b>
                <small>${it.desc}</small>
                <span class="ic-cnt ${cnt === 0 ? 'zero' : ''}">所持: ${cnt}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
      body.querySelectorAll('[data-equip]').forEach((b) => {
        b.addEventListener('click', () => {
          this.state.assignHotbar(this.state.hotbarIndex, b.dataset.equip);
          this.audio?.playUiClick();
          this.toast(`${ITEMS[b.dataset.equip].name} を手元にセットしました`);
        });
      });
    } else if (this.activeTab === 'craft') {
      body.innerHTML = `
        <p class="menu-lead">集めた素材からブロック・家具・道具を作れます（作業台でも同じ画面が開きます）</p>
        <div class="recipe-grid">
          ${RECIPES.map((r) => {
            const ok = canCraft(this.state, r);
            const out = ITEMS[r.out];
            const mats = Object.entries(r.in).map(([mid, need]) => {
              const m = ITEMS[mid];
              const have = this.state.getCount(mid);
              const enough = this.state.settings.creative || have >= need;
              return `<span class="mat-pill ${enough ? 'ok' : 'ng'}">${m.icon}${m.name} ${this.state.settings.creative ? '∞' : have}/${need}</span>`;
            }).join('');
            return `
              <div class="recipe-card ${ok ? 'ok' : 'ng'}">
                <div class="rc-mats">${mats}</div>
                <div class="rc-arrow">→</div>
                <div class="rc-out">
                  <span class="ic-swatch">${renderItemIconSvg(out.id)}</span>
                  <div><b>${out.name} ×${r.count}</b><small>${out.desc}</small></div>
                </div>
                <button type="button" class="btn-craft ${ok ? '' : 'disabled'}" data-craft="${r.id}" ${ok ? '' : 'disabled'}>
                  ${ok ? '✓ つくる' : '✕ 素材不足'}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
      body.querySelectorAll('[data-craft]').forEach((b) => {
        b.addEventListener('click', () => {
          const res = craftRecipe(this.state, b.dataset.craft, this.audio);
          if (res.ok) {
            this.toast(`✨ ${res.item.name} ×${res.recipe.count} を作りました！`);
            this.renderMenuBody();
          }
        });
      });
    } else if (this.activeTab === 'tools') {
      const tools = Object.values(ITEMS).filter((it) => it.kind === 'tool' || it.kind === 'seed');
      const mats = Object.values(ITEMS).filter((it) => it.kind === 'material');
      body.innerHTML = `
        <h3 class="sec-h">どうぐ・畑の種（クリックで手元に装備）</h3>
        <div class="card-grid compact">
          ${tools.map((it) => `
            <button type="button" class="item-card ${this.state.getSelectedItemId() === it.id ? 'active' : ''}" data-equip="${it.id}">
              <span class="ic-swatch">${renderItemIconSvg(it.id)}</span>
              <b>${it.name}</b>
              <small>${it.desc}</small>
              ${it.kind === 'seed' ? `<span class="ic-cnt">所持: ${this.state.getCount(it.id)}</span>` : ''}
            </button>
          `).join('')}
        </div>
        <h3 class="sec-h">色かえブラシのカラー（フワリ直伝）</h3>
        <div class="dye-row">
          ${DYE_COLORS.map((d, idx) => `
            <button type="button" class="dye-btn ${this.state.dyeIndex === idx ? 'active' : ''}" data-dye="${idx}" style="background:${d.hex}">
              ${d.name}
            </button>
          `).join('')}
        </div>
        <h3 class="sec-h">集めた素材</h3>
        <div class="mat-bag">
          ${mats.map((m) => `
            <div class="bag-chip">
              <span>${m.icon} ${m.name}</span>
              <b>${this.state.settings.creative ? '∞' : this.state.getCount(m.id)}</b>
            </div>
          `).join('')}
        </div>
      `;
      body.querySelectorAll('[data-equip]').forEach((b) => {
        b.addEventListener('click', () => {
          this.state.assignHotbar(this.state.hotbarIndex, b.dataset.equip);
          this.audio?.playUiClick();
        });
      });
      body.querySelectorAll('[data-dye]').forEach((b) => {
        b.addEventListener('click', () => {
          this.state.dyeIndex = Number(b.dataset.dye);
          this.state.assignHotbar(this.state.hotbarIndex, 'dye_brush');
          this.audio?.playUiClick();
          this.toast(`🖌️ 色かえブラシを「${this.state.getCurrentDye().name}」にしました`);
          this.renderMenuBody();
        });
      });
    } else {
      // Village, Islands, Quests, Comfort & Save/Share
      const s = this.state.settings;
      body.innerHTML = `
        <h3 class="sec-h">空島への移動（橋をかけて渡ることも、すぐ移動することもできます）</h3>
        <div class="island-grid">
          ${ISLANDS.map((isl) => `
            <button type="button" class="island-btn" data-warp="${isl.id}">
              <b>☁️ ${isl.name}</b>
              <small>${isl.subtitle}</small>
            </button>
          `).join('')}
        </div>

        <h3 class="sec-h">クエストの進みぐあい（最初の20分＋探索ガイド）</h3>
        <div class="quest-list">
          ${QUESTS.map((q) => {
            const st = this.state.quests[q.id] || { progress: 0, done: false };
            return `<div class="ql-item ${st.done ? 'done' : ''}">
              <span>${st.done ? '✅' : '🌱'} <b>${q.title}</b> — ${q.desc}</span>
              <small>ごほうび: ${q.rewardText}</small>
            </div>`;
          }).join('')}
        </div>

        <h3 class="sec-h">あそびやすさ・VR酔い対策設定</h3>
        <div class="settings-grid">
          <label>VR移動方式
            <select id="set-loco">
              <option value="teleport" ${s.locomotion === 'teleport' ? 'selected' : ''}>テレポート（酔いにくい標準）</option>
              <option value="smooth" ${s.locomotion === 'smooth' ? 'selected' : ''}>連続移動（スティック）</option>
            </select>
          </label>
          <label>VR段階回転
            <select id="set-snap">
              <option value="45" ${s.snapTurn === 45 ? 'selected' : ''}>45° 段階回転（標準）</option>
              <option value="30" ${s.snapTurn === 30 ? 'selected' : ''}>30° 段階回転</option>
              <option value="0" ${s.snapTurn === 0 ? 'selected' : ''}>なめらか回転</option>
            </select>
          </label>
          <label>利き手
            <select id="set-hand">
              <option value="right" ${s.handedness === 'right' ? 'selected' : ''}>右利き</option>
              <option value="left" ${s.handedness === 'left' ? 'selected' : ''}>左利き</option>
            </select>
          </label>
          <label>空のじかん
            <select id="set-time">
              <option value="day" ${s.timeOfDay === 'day' ? 'selected' : ''}>☀️ 明るい昼</option>
              <option value="sunset" ${s.timeOfDay === 'sunset' ? 'selected' : ''}>🌅 ゆめいろ夕方</option>
              <option value="night" ${s.timeOfDay === 'night' ? 'selected' : ''}>🌙 星の夜</option>
            </select>
          </label>
          <label>文字サイズ
            <select id="set-text">
              <option value="normal" ${s.textSize === 'normal' ? 'selected' : ''}>標準</option>
              <option value="large" ${s.textSize === 'large' ? 'selected' : ''}>大きめ</option>
            </select>
          </label>
          <label>音量
            <input id="set-vol" type="range" min="0" max="1" step="0.05" value="${s.volume}">
          </label>
          <label class="tog"><input id="set-seated" type="checkbox" ${s.seated ? 'checked' : ''}> 座位モード（座ったまま建築）</label>
          <label class="tog"><input id="set-bgm" type="checkbox" ${s.bgm ? 'checked' : ''}> やさしいBGMを流す</label>
          <label class="tog"><input id="set-creative" type="checkbox" ${s.creative ? 'checked' : ''}> ✨ 自由建築モード（素材∞）</label>
        </div>

        <h3 class="sec-h">島の保存・共有・記念写真</h3>
        <div class="action-row">
          <button type="button" class="act-btn primary" id="btn-save-now">💾 いま保存する</button>
          <button type="button" class="act-btn" id="btn-photo-now">📸 記念写真を撮る</button>
          <button type="button" class="act-btn" id="btn-export-island">📤 島を書き出す (.json)</button>
          <button type="button" class="act-btn" id="btn-import-island">📥 島を読み込む</button>
          <button type="button" class="act-btn danger" id="btn-reset-world">🔄 島を初期状態に戻す</button>
        </div>
      `;

      body.querySelectorAll('[data-warp]').forEach((b) => {
        b.addEventListener('click', () => {
          this.cb?.onTeleportIsland?.(b.dataset.warp);
          this.setMenuOpen(false);
        });
      });
      body.querySelector('#set-loco')?.addEventListener('change', (e) => this.state.updateSetting('locomotion', e.target.value));
      body.querySelector('#set-snap')?.addEventListener('change', (e) => this.state.updateSetting('snapTurn', Number(e.target.value)));
      body.querySelector('#set-hand')?.addEventListener('change', (e) => this.state.updateSetting('handedness', e.target.value));
      body.querySelector('#set-time')?.addEventListener('change', (e) => {
        this.state.updateSetting('timeOfDay', e.target.value);
        this.cb?.onSetTime?.(e.target.value);
      });
      body.querySelector('#set-text')?.addEventListener('change', (e) => this.state.updateSetting('textSize', e.target.value));
      body.querySelector('#set-vol')?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        this.state.updateSetting('volume', v);
        this.audio?.setVolume(v);
      });
      body.querySelector('#set-seated')?.addEventListener('change', (e) => this.state.updateSetting('seated', e.target.checked));
      body.querySelector('#set-bgm')?.addEventListener('change', (e) => {
        this.state.updateSetting('bgm', e.target.checked);
        this.audio?.setBgm(e.target.checked);
      });
      body.querySelector('#set-creative')?.addEventListener('change', (e) => this.state.updateSetting('creative', e.target.checked));
      body.querySelector('#btn-save-now')?.addEventListener('click', () => this.cb?.onSave?.());
      body.querySelector('#btn-photo-now')?.addEventListener('click', () => { this.setMenuOpen(false); this.cb?.onPhoto?.(); });
      body.querySelector('#btn-export-island')?.addEventListener('click', () => this.cb?.onExportIsland?.());
      body.querySelector('#btn-import-island')?.addEventListener('click', () => this.el.importInput?.click());
      body.querySelector('#btn-reset-world')?.addEventListener('click', () => {
        if (confirm('つくった建築を初期状態にもどしますか？')) {
          this.cb?.onResetWorld?.();
          this.setMenuOpen(false);
        }
      });
    }
  }
}
