// js/env/index.js — the list of worlds. Each world lives in its own module (js/env/<id>.js) and is loaded when needed.
// A module exports:  create({ renderer, quality: 'high'|'low', palette }) → Environment   (see js/core/types.js)
import { PALETTES } from '../core/constants.js';

/**
 * id          module name
 * lobby       the menu world (not offered as a stage)
 * palette     note colours used in this world when settings.palette is 'env'
 * swatch      three CSS colours for its card in the menu (far, mid, glow)
 */
export const ENVIRONMENTS = Object.freeze([
  { id: 'forge', lobby: true, name: '音の鍛冶場', en: 'THE FORGE', desc: '音を鍛える炉が燃える、星空の工房', palette: PALETTES.ember, swatch: ['#0b0f1c', '#3a1d10', '#ffa033'] },
  { id: 'aurora', name: '極光の社', en: 'AURORA SHRINE', desc: '凍った湖と、空を流れるオーロラ', palette: PALETTES.coral, swatch: ['#050b1a', '#0f4a4a', '#6dffb5'] },
  { id: 'abyss', name: '深海の庭', en: 'ABYSSAL GARDEN', desc: '光るクラゲと差しこむ光の筋', palette: PALETTES.gold, swatch: ['#020916', '#06305a', '#48d6ff'] },
  { id: 'nebula', name: '星雲航路', en: 'NEBULA DRIFT', desc: '輪のある惑星と、脈打つ星雲', palette: PALETTES.rose, swatch: ['#07030f', '#3b1457', '#ff8a4d'] },
  { id: 'crystal', name: '水晶洞', en: 'CRYSTAL HOLLOW', desc: '音で光る巨大な水晶の洞窟', palette: PALETTES.sun, swatch: ['#060810', '#1c2a5a', '#7ee8ff'] },
  { id: 'lantern', name: '天灯の空', en: 'LANTERN SKY', desc: '雲海の上、無数の灯りがのぼる夕暮れ', palette: PALETTES.crimson, swatch: ['#1a1030', '#7a3350', '#ffc46b'] },
]);

export const STAGE_ENVIRONMENTS = ENVIRONMENTS.filter((e) => !e.lobby);
export const LOBBY_ENV_ID = 'forge';

export function envById(id) { return ENVIRONMENTS.find((e) => e.id === id) || null; }

/**
 * Load a world's module and build it.
 * @param {string} id
 * @param {{renderer: import('three').WebGLRenderer, quality: 'high'|'low', palette: {left:number, right:number, accent:number}}} ctx
 * @returns {Promise<import('../core/types.js').Environment>}
 */
export async function createEnvironment(id, ctx) {
  const def = envById(id);
  if (!def) throw new Error(`unknown environment: ${id}`);
  const mod = await import(`./${def.id}.js`);
  const env = mod.create(ctx);
  env.id = def.id;
  return env;
}
