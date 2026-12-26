// js/courses/khmer/index.js — the shared Cambodian parts. Every function takes the course's ctx first and draws through stage.js.
import { stage, PARTS } from './stage.js';

export { WORDS, word, fontsReady, boardTexture, SHOP, PICTURES } from './letters.js';
export { sign, signForm, gantry, milestone, SIGN_STYLES } from './signs.js';
export { stage, part, PARTS, Form } from './stage.js';
export { figure, outfit, sitting, standing, walking, monk } from './people.js';
export { umbrella, stool, chair, table, cart, hammock, petrolRack, sack, STALLS } from './market.js';
export { roof, chovea, column, petalBand, kbach, watGate, naga, nagaHead, flag, drawFlag, drawBuddhist, BUDDHIST } from './temple.js';
export { shophouses, shutters, wires } from './street.js';
export { zebu, chicken, hipRoof } from './farm.js';
export { beast, COATS } from './sculpted.js';
export { cycle, rickshaw, cyclo, tractor } from './rides.js';
export { weddingTent } from './wedding.js';
export { RIDES, bike, carriage } from './vehicles.js';
/** files under assets/ to preload: put them in the course's assets list */
export const KHMER_ASSETS = [];

/** put(ctx, 'remork', [{ x, z, ry, s?, variant?, c? }], opts): see PARTS for the names */
export const put = (ctx, name, spots, o) => stage(ctx).put(name, spots, o);
/** copies that travel along [[x, z], …]: drive(ctx, 'remork', path, { n, speed, closed }) */
export const drive = (ctx, name, path, o) => stage(ctx).drive(name, path, o);
/** a line beside the road, `off` metres outside the wall: side -1 left, 1 right; from, to: lap fractions */
export function roadside(ctx, { from = 0, to = 1, side = 1, off = 4, every = 8 } = {}) {
  const t = ctx.track, out = [], span = (to > from ? to - from : 1 - from + to) * t.N, n = Math.max(2, Math.round((span * t.step) / every));
  for (let i = 0; i <= n; i++) { const p = from * t.N + (span * i) / n, k = ((Math.round(p) % t.N) + t.N) % t.N, a = t.pointAt(p, side * (t.wallD(k) + off)); out.push([a.x, a.z]); } return out;
}
export const partNames = () => [...PARTS.keys()];
