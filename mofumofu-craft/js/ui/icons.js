// js/ui/icons.js — 100% bespoke pastel SVG isometric blocks, cozy furniture & tools
// matching 04_VRで家を建築.jpg, 05_VR操作とメニュー.jpg & 06_クラフトと持ち物.jpg (zero system emojis in hotbar!).
import { ITEMS } from '../core/constants.js';

function shade(hex, delta) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const CUSTOM_SVGS = {
  lantern: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <circle cx="24" cy="25" r="17" fill="#FFE694" opacity="0.35"/>
    <path d="M15 17 L24 9 L33 17 Z" fill="#8E6957" stroke="#FFF9F4" stroke-width="1.3" stroke-linejoin="round"/>
    <rect x="17" y="17" width="14" height="17" rx="4" fill="#FFF2B2" stroke="#8E6957" stroke-width="2.2"/>
    <ellipse cx="24" cy="25" rx="4.5" ry="6" fill="#FFFFFF" opacity="0.9"/>
    <rect x="14" y="34" width="20" height="4" rx="2" fill="#8E6957"/>
    <circle cx="24" cy="7" r="2.5" fill="none" stroke="#8E6957" stroke-width="2"/>
  </svg>`,

  roof_block: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <path d="M6 27 L24 11 L42 27 L38 30 L24 18 L10 30 Z" fill="#FFB8D2" stroke="#FFF9F4" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M10 30 L24 18 L38 30 L38 38 L10 38 Z" fill="#FFF4E8" stroke="#E8C9B8" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="24" cy="12" r="4" fill="#FFFFFF"/>
    <circle cx="19" cy="15" r="3" fill="#FFFFFF"/>
    <circle cx="29" cy="15" r="3" fill="#FFFFFF"/>
  </svg>`,

  stairs: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <path d="M8 38 L8 26 L20 26 L20 18 L32 18 L32 10 L40 10 L40 38 Z" fill="#F2E4D6" stroke="#C8A98E" stroke-width="2" stroke-linejoin="round"/>
    <path d="M8 26 L20 26 L20 29 L8 29 Z M20 18 L32 18 L32 21 L20 21 Z M32 10 L40 10 L40 13 L32 13 Z" fill="#FFFFFF" opacity="0.7"/>
  </svg>`,

  fence: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="10" y="10" width="7" height="30" rx="3" fill="#E2B280" stroke="#A6764C" stroke-width="1.6"/>
    <rect x="31" y="10" width="7" height="30" rx="3" fill="#E2B280" stroke="#A6764C" stroke-width="1.6"/>
    <rect x="6" y="17" width="36" height="6" rx="2.5" fill="#EAC195" stroke="#A6764C" stroke-width="1.5"/>
    <rect x="6" y="28" width="36" height="6" rx="2.5" fill="#EAC195" stroke="#A6764C" stroke-width="1.5"/>
  </svg>`,

  window_block: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <path d="M10 39 L10 22 A14 14 0 0 1 38 22 L38 39 Z" fill="#FFF3BD" stroke="#C99362" stroke-width="3.2" stroke-linejoin="round"/>
    <line x1="24" y1="9" x2="24" y2="39" stroke="#C99362" stroke-width="2.6"/>
    <line x1="10" y1="25" x2="38" y2="25" stroke="#C99362" stroke-width="2.6"/>
  </svg>`,

  bed: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="6" y="26" width="36" height="10" rx="3" fill="#D9A878" stroke="#A4744A" stroke-width="1.6"/>
    <rect x="8" y="19" width="32" height="10" rx="4" fill="#FFF9F4" stroke="#E5D5CE" stroke-width="1.2"/>
    <rect x="18" y="19" width="22" height="11" rx="4" fill="#FFBCD6"/>
    <rect x="9" y="15" width="11" height="7" rx="3" fill="#FFFFFF" stroke="#E0D2DF" stroke-width="1"/>
  </svg>`,

  table: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <ellipse cx="24" cy="18" rx="17" ry="7" fill="#E8BD8C" stroke="#A9784E" stroke-width="1.8"/>
    <rect x="13" y="24" width="4" height="15" rx="2" fill="#C99464"/>
    <rect x="31" y="24" width="4" height="15" rx="2" fill="#C99464"/>
  </svg>`,

  flowerpot: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <path d="M15 26 L33 26 L30 40 L18 40 Z" fill="#E69B75" stroke="#B66F4D" stroke-width="1.6" stroke-linejoin="round"/>
    <line x1="24" y1="26" x2="24" y2="17" stroke="#7CC658" stroke-width="3" stroke-linecap="round"/>
    <circle cx="19" cy="15" r="4.5" fill="#FFBCD6"/><circle cx="29" cy="15" r="4.5" fill="#FFBCD6"/>
    <circle cx="24" cy="10" r="4.5" fill="#FFBCD6"/><circle cx="24" cy="19" r="4.5" fill="#FFBCD6"/>
    <circle cx="24" cy="15" r="4" fill="#FFE46E"/>
  </svg>`,

  chest: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="8" y="14" width="32" height="24" rx="5" fill="#DFA975" stroke="#9F6E44" stroke-width="2"/>
    <line x1="8" y1="23" x2="40" y2="23" stroke="#9F6E44" stroke-width="2.2"/>
    <rect x="20" y="20" width="8" height="8" rx="2" fill="#FFE270" stroke="#B68B30" stroke-width="1.4"/>
  </svg>`,

  workbench: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="7" y="15" width="34" height="8" rx="3" fill="#F0CCA0" stroke="#A67448" stroke-width="1.8"/>
    <rect x="11" y="23" width="26" height="16" rx="2" fill="#D5A06E" stroke="#A67448" stroke-width="1.8"/>
    <rect x="16" y="8" width="12" height="6" rx="2" fill="#8ED0F9" stroke="#5396CE" stroke-width="1.3"/>
  </svg>`,

  axe: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <line x1="12" y1="38" x2="32" y2="14" stroke="#C99260" stroke-width="5" stroke-linecap="round"/>
    <path d="M24 10 C32 8 39 14 37 24 C32 23 27 20 24 16 Z" fill="#9ED6FA" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`,

  pickaxe: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <line x1="13" y1="37" x2="31" y2="17" stroke="#C99260" stroke-width="5" stroke-linecap="round"/>
    <path d="M16 12 Q29 8 39 24 Q33 21 29 18 Q23 15 16 12 Z" fill="#8CEAFF" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`,

  watering_can: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="15" y="19" width="19" height="17" rx="5" fill="#7CC4F8" stroke="#FFFFFF" stroke-width="1.6"/>
    <path d="M15 24 L8 18 L10 15 L17 21" fill="#7CC4F8" stroke="#FFFFFF" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M34 22 C40 22 40 32 34 32" fill="none" stroke="#7CC4F8" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="7" cy="14" r="2" fill="#B5F2FF"/>
  </svg>`,

  dye_brush: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <line x1="11" y1="37" x2="29" y2="19" stroke="#D9A878" stroke-width="5" stroke-linecap="round"/>
    <path d="M27 17 C31 9 40 10 38 19 C35 23 30 22 27 17 Z" fill="#FFA6CE" stroke="#FFFFFF" stroke-width="1.6"/>
  </svg>`,

  house_blueprint: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="8" y="10" width="32" height="28" rx="5" fill="#6EC2FA" stroke="#FFF9F4" stroke-width="2.2"/>
    <path d="M14 27 L24 17 L34 27 L34 33 L14 33 Z" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="21" y="26" width="6" height="7" rx="1.5" fill="#FFE680"/>
    <line x1="12" y1="14" x2="36" y2="14" stroke="rgba(255,255,255,0.45)" stroke-width="1.4" stroke-dasharray="3 2"/>
    <circle cx="36" cy="12" r="4.5" fill="#FFB0D4" stroke="#FFFFFF" stroke-width="1.4"/>
  </svg>`,

  seed: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <path d="M24 37 L24 22" stroke="#7EC65A" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="17" cy="20" rx="8" ry="5" transform="rotate(-24 17 20)" fill="#A4E27A" stroke="#FFFFFF" stroke-width="1.4"/>
    <ellipse cx="31" cy="20" rx="8" ry="5" transform="rotate(24 31 20)" fill="#8FD668" stroke="#FFFFFF" stroke-width="1.4"/>
  </svg>`,

  music_box: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="9" y="21" width="30" height="17" rx="5" fill="#F2D4B0" stroke="#A67448" stroke-width="1.8"/>
    <path d="M24 10 L24 21 M24 10 L32 8 L32 16" fill="none" stroke="#FF8EB8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="22" cy="21" r="3" fill="#FF8EB8"/><circle cx="30" cy="17" r="3" fill="#8ED0F9"/>
  </svg>`,

  toy_clock: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="11" y="13" width="26" height="27" rx="6" fill="#EBBF8C" stroke="#A67448" stroke-width="1.8"/>
    <circle cx="24" cy="24" r="9" fill="#FFFDF8" stroke="#C99362" stroke-width="2"/>
    <line x1="24" y1="24" x2="24" y2="18" stroke="#4D3D5C" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="24" y1="24" x2="29" y2="25" stroke="#FF8EB8" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  plush_sofa: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="7" y="14" width="34" height="14" rx="7" fill="#FFBBD4" stroke="#E08AAA" stroke-width="1.6"/>
    <rect x="6" y="24" width="36" height="12" rx="5" fill="#FFD3E4" stroke="#E08AAA" stroke-width="1.6"/>
    <rect x="10" y="36" width="5" height="4" rx="2" fill="#C99362"/><rect x="33" y="36" width="5" height="4" rx="2" fill="#C99362"/>
  </svg>`,

  bookshelf: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="9" y="8" width="30" height="32" rx="4" fill="#DFAD7A" stroke="#9F6E44" stroke-width="1.8"/>
    <rect x="13" y="12" width="5" height="10" rx="1.5" fill="#FF9EC4"/>
    <rect x="19" y="13" width="5" height="9" rx="1.5" fill="#8ED0F9"/>
    <rect x="25" y="11" width="5" height="11" rx="1.5" fill="#FFE072"/>
    <rect x="13" y="26" width="6" height="10" rx="1.5" fill="#A4E27A"/>
    <rect x="21" y="25" width="5" height="11" rx="1.5" fill="#BBAFE7"/>
    <rect x="28" y="26" width="6" height="10" rx="1.5" fill="#FFBFA8"/>
  </svg>`,

  star_arch: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <path d="M10 40 L10 22 A14 14 0 0 1 38 22 L38 40" fill="none" stroke="#FFE584" stroke-width="6" stroke-linecap="round"/>
    <path d="M24 6 L26 12 L32 13 L27 17 L29 23 L24 19 L19 23 L21 17 L16 13 L22 12 Z" fill="#FFF2A0" stroke="#E8B028" stroke-width="1.3"/>
  </svg>`,

  royal_throne: `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
    <rect x="13" y="10" width="22" height="18" rx="6" fill="#BBAFE7" stroke="#E5B942" stroke-width="2.2"/>
    <rect x="9" y="25" width="30" height="12" rx="5" fill="#FFCCE0" stroke="#E5B942" stroke-width="2"/>
    <path d="M18 10 L21 5 L24 9 L27 5 L30 10 Z" fill="#FFE26A" stroke="#D89F24" stroke-width="1.2"/>
  </svg>`,
};

export function renderItemIconSvg(itemId) {
  const it = ITEMS[itemId];
  if (!it) return '☁️';
  if (CUSTOM_SVGS[itemId]) return CUSTOM_SVGS[itemId];

  if (it.kind === 'block') {
    const base = it.color || '#FFF6EB';
    const topCol = it.id === 'grass' ? '#A4E27B'
      : it.id === 'pink_plush' ? '#FFC5DA'
      : shade(base, 14);
    const leftCol = it.id === 'grass' ? '#ECC49E'
      : it.id === 'pink_plush' ? '#FFF1E2'
      : shade(base, -8);
    const rightCol = it.id === 'grass' ? '#DFB38B'
      : it.id === 'pink_plush' ? '#F3DFCF'
      : shade(base, -24);

    const extra = it.id === 'grass'
      ? `<path d="M8 17 L24 25 L24 31 L8 23 Z" fill="#95D66B"/><path d="M40 17 L24 25 L24 31 L40 23 Z" fill="#82C659"/>`
      : it.id === 'pink_plush'
      ? `<path d="M8 17 L24 25 L24 32 L8 24 Z" fill="#FFB8D2"/><path d="M40 17 L24 25 L24 32 L40 24 Z" fill="#F2A4C2"/>`
      : it.id === 'crystal_block' || it.id === 'star_block'
      ? `<path d="M24 12 L26 18 L32 20 L26 22 L24 28 L22 22 L16 20 L22 18 Z" fill="#FFFFFF" opacity="0.92"/>`
      : it.id === 'flower_block'
      ? `<circle cx="20" cy="17" r="2.6" fill="#FFF9F4"/><circle cx="28" cy="19" r="2.6" fill="#FFC5DA"/><circle cx="24" cy="14" r="2.2" fill="#FFE37A"/>`
      : '';

    return `<svg viewBox="0 0 48 48" class="iso-ico" aria-hidden="true">
      <path d="M24 7 L40 16 L24 25 L8 16 Z" fill="${topCol}" stroke="rgba(255,255,255,0.9)" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M8 16 L24 25 L24 41 L8 32 Z" fill="${leftCol}" stroke="rgba(255,255,255,0.6)" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M40 16 L24 25 L24 41 L40 32 Z" fill="${rightCol}" stroke="rgba(255,255,255,0.48)" stroke-width="1.2" stroke-linejoin="round"/>
      ${extra}
    </svg>`;
  }

  return `<span class="emoji-ico">${it.icon}</span>`;
}
