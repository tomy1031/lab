// js/places.js — アプリごとの 場所。空・光・時間帯は js/world.js と 同じ ものを つかい、まわりの けしきだけを 入れかえる。
//   keep: 湖の けしきの うち のこす もの、build: はじめて 行く ときに 作る、mats: ヨガマットを しくか
//   boats: 灯籠を うごかすか、water: 水面が あるか、wave: 波の 大きさ、shallow: 近くの 浅瀬の 色、milky: 天の川の こさ、night: いつも この 時間帯
import { peak } from './places/peak.js';
import { grove } from './places/grove.js';
import { sea } from './places/sea.js';
import { stars } from './places/stars.js';

export const PLACES = {
  lake: {},
  peak: { keep: ['sky', 'mist', 'motes'], build: peak, mats: false, water: false, after: (w) => { w.andon.visible = true; } },
  grove: { keep: ['sky', 'mist', 'motes'], build: grove, mats: false, water: false, after: (w) => { w.andon.visible = true; } },
  sea: { keep: ['sky', 'water', 'motes'], build: sea, wave: 1.9, deck: 0, shallow: .95 },
  stars: { keep: ['sky', 'water', 'lanterns'], build: stars, mats: false, wave: .16, deck: 0, milky: 1.0, night: 'night', tone: { cloud: .10, mist: .16 }, lampY: -.27, boats: true, after: (w) => { w.andon.visible = false; } },
};
