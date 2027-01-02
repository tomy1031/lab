// courses/phnompenh/landmarks.js — the great buildings, each at its place, turned and lit. Files come from
// tools/blender/courses/phnompenh; while one is missing a plain body of the right size stands in for it.
import { arch, build } from './arch.js';
import { bulbs } from './life.js';
import { AT, CITY } from './plan.js';

const D = 'courses/phnompenh/';
export const FILES = ['chanchhaya', 'gate', 'wall', 'throne', 'silver', 'monument', 'watphnom', 'market', 'museum', 'ounalom', 'memorial', 'yeaypenh', 'hotel', 'cruise', 'ferry', 'fisher', 'barge',
  'towers', 'kohpich', 'peninsula', 'quay1', 'quay2', 'villa', 'post', 'block', 'block2'].map((n) => D + n + '.glb');
const E = Math.PI / 2; // models look to +z: this turns their front to the east (+x)

export function landmarks(K) {
  const { kit } = K.ctx, S = kit.Shape, y = CITY;
  const put = (file, at, ry, stub, o = {}) => {
    const spot = [{ x: at[0], y: o.y ?? y, z: at[1], ry, s: o.s ?? 1 }];
    if (FILES.includes(D + file) && build(K, kit, D + file, spot, o)) return;
    const s = new S(); stub(s); K.place(s, spot, { name: 'pp-stub', keep: 80 });
  };
  const Y = '#f0c871', W = '#f6d79b', OR = '#d9932f', AU = '#d9a441';
  put('chanchhaya.glb', AT.chanchhaya, E, (s) => { s.box(40, 5, 14, { at: [0, 2.5, 0], c: W }).box(43, 0.4, 17, { at: [0, 10, 0], c: AU }); for (let i = -7; i <= 7; i++) s.box(0.55, 5, 0.55, { at: [i * 2.8, 7.5, 7], c: Y }); s.box(43, 2.6, 17, { at: [0, 11.6, 0], c: OR }).box(33, 3, 11, { at: [0, 14, 0], c: OR }).box(26, 3.6, 5, { at: [0, 17, 0], c: OR }).cyl(2.3, 0.1, 15, { at: [0, 19, 0], c: AU }); });
  put('gate.glb', AT.gate, E, (s) => s.box(9, 8, 2.4, { at: [0, 4, 0], c: W }).cyl(1.6, 0.1, 6, { at: [0, 8, 0], c: '#fff' }));
  put('throne.glb', AT.throne, E, (s) => s.box(20, 9, 34, { at: [0, 6, 0], c: '#efe8d8' }).box(18, 6, 34, { at: [0, 14, 0], c: '#d08f4a' }).cyl(3, 0.1, 22, { at: [0, 17, -2], c: AU }));
  put('silver.glb', AT.silver, E, (s) => s.box(14, 8, 24, { at: [0, 4, 0], c: '#efe8d8' }).box(12, 6, 24, { at: [0, 11, 0], c: OR }), { cast: false });
  put('museum.glb', AT.museum, E, (s) => s.box(34, 7, 18, { at: [0, 3.5, 0], c: '#a5503c' }).box(34, 3, 12, { at: [0, 8.4, 0], c: '#b77f64' }).cyl(5, 0.1, 9, { at: [0, 6, 6], c: '#a5503c', seg: 4 }));
  put('ounalom.glb', AT.ounalom, E, (s) => s.box(18, 6, 10, { at: [0, 3, -6], c: '#ecc668' }).box(19, 5, 8, { at: [0, 8, -6], c: '#cf6a3a' }));
  put('watphnom.glb', AT.watphnom, E, (s) => s.lathe([[7, 14], [7, 16], [5.4, 16], [5.2, 19], [3.4, 21], [2.6, 24], [1.8, 27], [0.8, 32], [0.1, 38]], { c: '#d9dbd2', seg: 20 }));
  put('monument.glb', AT.monument, 0, (s) => s.box(15, 4.4, 15, { at: [0, 2.2, 0], c: '#80544b' }).box(11, 12, 11, { at: [0, 10, 0], c: '#80544b' }).lathe([[8, 16], [6, 22], [4, 30], [0.1, 37]], { c: '#80544b', seg: 8 }));
  put('memorial.glb', AT.memorial, E, (s) => s.box(12, 2, 12, { at: [0, 1, 0], c: '#6b4a40' }).box(8, 8, 8, { at: [0, 6, 0], c: '#6b4a40' }).cyl(6, 0.2, 15, { at: [0, 10, 0], c: '#c06a4c', seg: 4 }));
  put('market.glb', AT.market, E, (s) => { s.lathe([[14, 0], [13, 8], [9, 13], [3, 16], [0, 16]], { c: '#efe4c6', seg: 8 }); for (const r of [1, 3, 5, 7]) s.box(12, 6, 30, { at: [Math.sin((r * Math.PI) / 4) * 26, 3, Math.cos((r * Math.PI) / 4) * 26], rot: [0, (r * Math.PI) / 4, 0], c: '#efe4c6' }); });
  put('yeaypenh.glb', AT.yeaypenh, E, (s) => s.box(6, 3, 6, { at: [0, 1.5, 0], c: '#b9aa92' }).cyl(1.6, 0.1, 8, { at: [0, 3, 0], c: '#b9aa92' }));
  put('hotel.glb', AT.hotel, 0, (s) => s.box(60, 34, 14, { at: [0, 17, 0], c: '#efece4' }));
  // the palace wall: both ways from the pavilion, turned at its ends
  { const spots = [], L = 5.1, [cx] = AT.gate; for (let z = 88; z > 23.5; z -= L) spots.push({ x: cx, y, z, ry: E }); for (let z = 11.6; z > 1; z -= L) spots.push({ x: cx, y, z, ry: E }); for (let z = -44.6; z > -50; z -= L) spots.push({ x: 8, y, z, ry: E });
    for (let x = cx - 2.6; x > -46; x -= L) spots.push({ x, y, z: 90.5, ry: 0 }); build(K, kit, D + 'wall.glb', spots, { lods: [['near', 70], ['far', 400]] });
    bulbs(K, [[arch(kit, D + 'chanchhaya.glb', 'near'), [{ x: AT.chanchhaya[0], y, z: AT.chanchhaya[1], ry: E }]], [arch(kit, D + 'wall.glb', 'near'), spots.filter((p) => p.ry)], [arch(kit, D + 'throne.glb', 'near'), [{ x: AT.throne[0], y, z: AT.throne[1], ry: E }]], [arch(kit, D + 'silver.glb', 'near'), [{ x: AT.silver[0], y, z: AT.silver[1], ry: E }]]]); }
}
