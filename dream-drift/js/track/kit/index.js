// track/kit/index.js — the scenery kit courses build with (ctx.kit)
import { Kit, PATHS, LEVELS, Pool, SURF, leafMaterial, solidMaterial, patch, kitTexture, WIND_GLSL } from './core.js';
import { Shape, roundedBox, tubeGeometry } from './shape.js';
import * as trees from './trees.js';
import * as scatter from './scatter.js';
import * as land from './land.js';
import { grass } from './grass.js';
import * as water from './water.js';
import * as life from './life.js';
import * as decor from './decor.js';
import * as models from './model.js';

const FNS = { trees: trees.trees, hedge: trees.hedgeAlong, grass, terrain: land.terrain, ground: land.patchOf, groundMaterial: land.groundMaterial,
  beside: scatter.beside, along: scatter.along, within: scatter.within, around: scatter.around, line: scatter.line, keep: scatter.keep, free: scatter.free, offRoad: scatter.offRoad,
  water: water.water, lotus: water.lotus, wake: water.wake, paddies: water.paddies,
  crowd: life.crowd, flock: life.flock,
  put: decor.put, flags: decor.flags, strings: decor.strings, cables: decor.cables, overRoad: decor.overRoad, signs: decor.signs, hotAir: decor.hotAir, balloons: decor.balloons, kites: decor.kites,
  model: models.placeModel, place: models.place, merge: models.merge, solid: solidMaterial, leaf: leafMaterial };
for (const [name, fn] of Object.entries(FNS)) Kit.prototype[name] = function (...a) { return fn(this, ...a); };
Kit.prototype.height = function (x, z) { return this.ground ? this.ground(x, z) : 0; };
Kit.prototype.setGround = function (fn) { this.ground = fn; return this; };

const open_ = new WeakMap();
export function open(ctx) { if (!open_.has(ctx)) open_.set(ctx, new Kit(ctx)); return open_.get(ctx); }
/** pictures the kit needs; ground(names) lists those of the ground layers a course uses */
export const groundAssets = (...names) => land.groundPaths(names.length ? names : ['grass', 'dirt', 'rock', 'meadow']);
export const KIT_ASSETS = [PATHS.leaves, PATHS.fronds, PATHS.surf, PATHS.water, PATHS.noise];
export const PALETTES = trees.PALETTES, SPECIES = trees.SPECIES, plantGeometry = trees.plantGeometry;
export { Kit, Pool, Shape, SURF, LEVELS, leafMaterial, solidMaterial, patch, kitTexture, roundedBox, tubeGeometry, WIND_GLSL };
export const { shapeDist, shapeBounds, roadFinder } = scatter;
export const { modelParts, joinGeometry } = models;
export const { WATERS } = water;
export const { CROWDS } = life, { THINGS, DESIGNS, thing } = decor;
export const GROUNDS = land.GROUNDS;
