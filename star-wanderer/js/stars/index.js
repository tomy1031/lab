// js/stars/index.js — the five planets
export const STAR_INFO = {
  home: { name: 'ふたば星', sub: '小さな 星と 一輪の 花', color: '#a8e890', light: 'ふたばの ともしび', R: 9 },
  wind: { name: '凪の 星 ユラ', sub: '風の 止まった 星', color: '#78bfff', light: '風の ともしび', R: 26 },
  lake: { name: 'みずかがみ星', sub: '星の 落ちた 湖', color: '#bfeaff', light: '水の ともしび', R: 24 },
  clock: { name: 'とけい坂の 星', sub: '時計の 止まった 街', color: '#ffc05a', light: '時の ともしび', R: 28 },
  smoke: { name: 'えんとつ星', sub: '空の 見えない 町', color: '#ff9346', light: '残り火の ともしび', R: 24 },
};

const loaders = {
  home: () => import('./home.js'),
  wind: () => import('./wind.js'),
  lake: () => import('./lake.js'),
  clock: () => import('./clock.js'),
  smoke: () => import('./smoke.js'),
};

export async function buildStar(app, id, opts = {}) {
  const mod = await loaders[id]();
  const p = await mod.build(app, opts);
  p.group.updateMatrixWorld(true);
  return p;
}
